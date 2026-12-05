// @ts-check
/**
 * guardian-autonomo.js — copia del guardián dentro del proyecto (`.fragua/guardian/`).
 *
 * Spec 2026-11-29-guardian-autonomo (borrador; ADR-39 en propuesta), tareas T4. Para las seis herramientas con hook que no
 * son Claude Code, el hook ejecuta `node .fragua/guardian/entrada.js`, que solo necesita `node`: ni `fragua` en el PATH ni
 * `node_modules`. Aquí vive todo lo que NO toca el disco, más la copia atómica y el sello:
 *  - `archivosDelGuardian`: la lista de archivos a copiar, DERIVADA (carpeta `shared/` + importaciones de lo que se copia);
 *  - `instalarGuardianAutonomo`: escribe la copia en `.fragua/guardian.nuevo/` y la mueve a su sitio (nunca queda a medias);
 *  - `verificarGuardianAutonomo`: al día / vieja / modificada / ausente (lo que usarán `doctor` y `entrada.js`).
 * El cableado en `init`/`update` (T7) y en `doctor` (T11) no está aquí.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { NOMBRE_SELLO, crearSello, sha256, verificarCopia } from "../evidencia/sello-guardian.js";

/** Carpeta de la copia, relativa al proyecto (decisión D2 de la spec: propuesta pendiente del dueño) */
export const DIR_GUARDIAN = ".fragua/guardian";

/** Raíz del paquete (este archivo está en core/instalacion/) */
const RAIZ_PAQUETE = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * Archivos de `guardian/` que existen SOLO para la copia autónoma. `init` para Claude Code no debe copiarlos a
 * `.claude/hooks/`: ese camino no cambia (CA-A11, no regresión).
 */
export const SOLO_DEL_AUTONOMO = Object.freeze(["guardian-anfitrion.js", "guardian-entrada.js", "shared/hooks-anfitrion.js", "shared/sello-guardian.js"]);

/** Archivos de `guardian/` que solo usa el plugin (`hooks/hooks.json`): ningún proyecto recibe copia de ellos. */
export const SOLO_DEL_PLUGIN = Object.freeze(["plugin-hook.js"]);

/** @param {string} texto */
function sinComentarios(texto) {
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/).map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");
}

/**
 * Todo lo que un módulo importa (`import … from "x"`, `import "x"`, `export … from "x"`, `import("x")`), sin mirar comentarios.
 * @param {string} texto
 * @returns {string[]}
 */
export function importacionesDe(texto) {
  const t = sinComentarios(texto);
  const salida = /** @type {string[]} */ ([]);
  for (const re of [/\b(?:import|export)\b[^;"'`]*?\bfrom\s*["']([^"']+)["']/g, /\bimport\s*["']([^"']+)["']/g, /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g]) {
    for (const m of t.matchAll(re)) salida.push(m[1]);
  }
  return [...new Set(salida)];
}

/** Solo las importaciones relativas (`./x.js`, `../y.js`). */
export const importacionesRelativas = (/** @type {string} */ texto) => importacionesDe(texto).filter((s) => s.startsWith("./") || s.startsWith("../"));

/**
 * Lista de archivos de la copia, derivada del contenido de `guardian/` (no se escribe a mano):
 *  - `package.json` (`{"type":"module"}`), `entrada.js` (← `guardian-entrada.js`), `guardian-anfitrion.js`, `pre-tool-guard.js`;
 *  - con `memoria`: los hooks posteriores (`agent-memory.js`, `context-manager.js`, `post-write-conventions.js`) y los `.js` de
 *    `guardian/` que nombra entre comillas (p. ej. `model-registry.js`);
 *  - todo `shared/`; los que solo reexportan una fuente de `core/` (`export * from "../../core/…"`) se sustituyen por esa
 *    fuente, porque el proyecto no tiene `core/` (mismo patrón que `init` ya usa para `.claude/hooks/shared/`);
 *  - y, cerrando, todo módulo relativo que importe alguno de los anteriores.
 * Si una importación sale de la copia, lanza: es un defecto del paquete, no se copia a medias.
 * @param {{ raiz?: string, memoria?: boolean }} [opc]
 * @returns {{ destino: string, origen: string }[]}  `destino` relativo a `.fragua/guardian/`, con `/`
 */
export function archivosDelGuardian({ raiz = RAIZ_PAQUETE, memoria = true } = {}) {
  const hooks = join(raiz, "guardian");
  /** @type {Map<string, string>} */ const lista = new Map();
  /** @type {string[]} */ const pendientes = [];
  /** @param {string} destino @param {string} origen */
  const anadir = (destino, origen) => {
    if (lista.has(destino)) return;
    if (!existsSync(origen)) throw new Error(`guardian autónomo: falta ${relative(raiz, origen)} (necesario para ${destino})`);
    // Reexporte de la fuente única de core/: se copia la fuente
    let fuente = origen;
    if (origen.endsWith(".js")) {
      const m = /^\s*export\s+\*\s+from\s+["'](\.\.\/\.\.\/core\/[^"']+)["']\s*;?\s*$/m.exec(sinComentarios(readFileSync(origen, "utf8")));
      if (m) fuente = resolve(dirname(origen), m[1]);
    }
    if (!existsSync(fuente)) throw new Error(`guardian autónomo: falta ${relative(raiz, fuente)} (necesario para ${destino})`);
    lista.set(destino, fuente);
    if (destino.endsWith(".js")) pendientes.push(destino);
  };

  anadir("package.json", join(hooks, "package.json"));
  anadir("entrada.js", join(hooks, "guardian-entrada.js"));
  anadir("guardian-anfitrion.js", join(hooks, "guardian-anfitrion.js"));
  anadir("pre-tool-guard.js", join(hooks, "pre-tool-guard.js"));
  if (memoria) {
    anadir("agent-memory.js", join(hooks, "agent-memory.js"));
    // Hooks posteriores neutrales (spec 2026-12-03-hooks-y-guardian-neutrales): `entrada.js --contexto` y `--convenciones`
    anadir("context-manager.js", join(hooks, "context-manager.js"));
    anadir("post-write-conventions.js", join(hooks, "post-write-conventions.js"));
    // Módulos que el script carga por una ruta armada con `join()` (no por una importación estática): se derivan de los
    // nombres `.js` entre comillas que existen en guardian/
    const texto = readFileSync(join(hooks, "agent-memory.js"), "utf8");
    for (const m of sinComentarios(texto).matchAll(/["']([\w.-]+\.js)["']/g)) {
      if (existsSync(join(hooks, m[1])) && m[1] !== "agent-memory.js") anadir(m[1], join(hooks, m[1]));
    }
  }
  for (const f of readdirSync(join(hooks, "shared")).filter((n) => n.endsWith(".js")).sort()) anadir(`shared/${f}`, join(hooks, "shared", f));

  // Cierre de importaciones: lo que un módulo copiado importe tiene que estar también en la copia
  while (pendientes.length > 0) {
    const destino = /** @type {string} */ (pendientes.pop());
    const fuente = /** @type {string} */ (lista.get(destino));
    for (const spec of importacionesRelativas(readFileSync(fuente, "utf8"))) {
      const dest = join(dirname(destino), spec).split(sep).join("/").replace(/^\.\//, "");
      if (dest.startsWith("..")) throw new Error(`guardian autónomo: ${destino} importa ${spec}, que queda fuera de la copia`);
      // El origen se mide desde el archivo ORIGINAL del destino (no desde la fuente sustituida): para un módulo que viene de
      // core/ importa lo de su carpeta de core/
      anadir(dest, resolve(dirname(fuente), spec));
    }
  }
  return [...lista.entries()].map(([destino, origen]) => ({ destino, origen })).sort((a, b) => (a.destino < b.destino ? -1 : 1));
}

/** Versión del paquete en `raiz`. */
function versionDe(/** @type {string} */ raiz) {
  try { return JSON.parse(readFileSync(join(raiz, "package.json"), "utf8")).version ?? "desconocida"; } catch { return "desconocida"; }
}

/**
 * Escribe `.fragua/guardian/` en `proyecto`. La copia se escribe en `.fragua/guardian.nuevo/` y se mueve a su sitio: una
 * interrupción no deja una copia a medias donde el hook la busca. Si ya había una, se conserva hasta que la nueva está puesta.
 * @param {{ proyecto: string, raiz?: string, anfitriones?: string[], memoria?: boolean, version?: string, ahora?: Date }} p
 * @returns {{ dir: string, archivos: number, sello: import("../evidencia/sello-guardian.js").Sello }}
 */
export function instalarGuardianAutonomo({ proyecto, raiz = RAIZ_PAQUETE, anfitriones = [], memoria = true, version, ahora }) {
  const lista = archivosDelGuardian({ raiz, memoria });
  const base = join(proyecto, ".fragua");
  const dir = join(base, "guardian");
  const nuevo = join(base, "guardian.nuevo");
  const viejo = join(base, "guardian.viejo");
  mkdirSync(base, { recursive: true });
  rmSync(nuevo, { recursive: true, force: true });
  mkdirSync(nuevo, { recursive: true });
  /** @type {Record<string, Buffer>} */ const contenidos = {};
  for (const { destino, origen } of lista) {
    const bytes = readFileSync(origen);
    contenidos[destino] = bytes;
    const salida = join(nuevo, ...destino.split("/"));
    mkdirSync(dirname(salida), { recursive: true });
    writeFileSync(salida, bytes);
  }
  const sello = crearSello({ version: version ?? versionDe(raiz), archivos: contenidos, anfitriones, ahora });
  writeFileSync(join(nuevo, NOMBRE_SELLO), JSON.stringify(sello, null, 2) + "\n");

  // Poner la copia nueva en su sitio sin dejar un instante sin guardián ni una copia a medias
  rmSync(viejo, { recursive: true, force: true });
  const habiaCopia = existsSync(dir);
  if (habiaCopia) renameSync(dir, viejo);
  try { renameSync(nuevo, dir); } catch (e) {
    if (habiaCopia) { try { renameSync(viejo, dir); } catch { /* se informa el fallo original */ } }
    throw e;
  }
  rmSync(viejo, { recursive: true, force: true });
  return { dir, archivos: lista.length + 1, sello };
}

/**
 * ¿La copia de un proyecto tiene, archivo por archivo, lo que trae este paquete? Una copia íntegra pero distinta (de otra versión con
 * el mismo número, o anterior) sigue protegiendo con SUS reglas: `update` la renueva y `doctor` lo dice (spec
 * 2026-12-02-guardian-correcciones-de-auditoria, CA-003-05 y CA-003-06). Antes `update` no la tocaba mientras su sello cuadrara consigo
 * mismo, así que las reglas nuevas no llegaban a los proyectos instalados.
 * @param {string} proyecto
 * @param {{ raiz?: string }} [opc]
 */
export function copiaCoincideConPaquete(proyecto, { raiz = RAIZ_PAQUETE } = {}) {
  /** @type {Record<string, string>} */ let sello;
  try { sello = JSON.parse(readFileSync(join(proyecto, ".fragua", "guardian", NOMBRE_SELLO), "utf8")).archivos; } catch { return false; }
  if (sello === null || typeof sello !== "object") return false;
  const lista = archivosDelGuardian({ raiz, memoria: Object.hasOwn(sello, "agent-memory.js") });
  return lista.length === Object.keys(sello).length && lista.every(({ destino, origen }) => sello[destino] === sha256(readFileSync(origen)));
}

/**
 * Estado de la copia de un proyecto: al día, vieja, modificada o ausente (ver `verificarCopia`).
 * @param {string} proyecto
 * @param {{ versionActual?: string }} [opc]
 */
export function verificarGuardianAutonomo(proyecto, opc = {}) {
  return verificarCopia(join(proyecto, ".fragua", "guardian"), opc);
}
