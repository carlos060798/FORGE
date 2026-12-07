// @ts-check
/**
 * integridad-guardian.js — ¿es el guardián del proyecto el que instala ESTA versión de Fragua?
 *
 * Verificación de seguridad 2026-12-05, N1. `fragua guardian probar` y `fragua doctor` ejecutan la orden registrada del guardián,
 * y esa orden lanza un script que vive en el PROYECTO (`.claude/hooks/pre-tool-guard.js`, `.fragua/guardian/entrada.js`). Un
 * repositorio ajeno puede traer ese script sustituido junto con un registro idéntico al de Fragua: reconocer la orden no prueba
 * nada sobre lo que la orden ejecuta. El sello de la copia (SELLO.json) tampoco: está en el mismo proyecto y se puede rehacer.
 *
 * La regla, única y compartida por `probar` y `doctor`: antes de ejecutar nada, TODOS los archivos que el hook carga se comparan,
 * byte a byte, con los que lleva el paquete instalado. Si alguno falta o difiere, no se ejecuta. Una instalación de una versión
 * anterior tampoco coincide: falla de forma segura y el mensaje dice qué hacer (`fragua update`); nunca se ejecuta «por si acaso».
 *
 * Límite: es una comprobación previa, no un candado. Quien pueda reescribir el guardián entre la comprobación y la ejecución
 * (otro proceso con permiso de escritura en el proyecto) no queda cubierto; eso lo acota que esas rutas sean críticas del guardián.
 */
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DIR_GUARDIAN, archivosDelGuardian, importacionesRelativas } from "./guardian-autonomo.js";
import { soloDifiereElFinDeLinea } from "../evidencia/sello-guardian.js";

/** Lo que se añade a un archivo distinto cuando lo único que cambia es el fin de línea. La comprobación sigue rechazándolo. */
const SOLO_FIN_DE_LINEA = "(solo cambia el fin de línea)";

/** Dónde deja `fragua init` el guardián de Claude Code dentro de un proyecto. */
const CARPETA_CLAUDE = ".claude/hooks";

/**
 * Los archivos que carga el hook de una herramienta, con la copia que lleva el paquete (`origen`) y su sitio en la carpeta del
 * hook (`destino`, relativo y con `/`).
 *  - Claude Code: `pre-tool-guard.js`, `package.json` y lo que el guardián importa (cierre de importaciones).
 *  - Las demás: toda la copia mínima de `.fragua/guardian/` (el punto de entrada, el adaptador, el guardián y `shared/`), porque
 *    `entrada.js` carga cada uno por una ruta de la propia carpeta.
 * @param {string} anfitrion
 * @param {{ raiz?: string }} [opc]
 * @returns {{ destino: string, origen: string }[]}
 */
export function archivosQueCarga(anfitrion, { raiz } = {}) {
  const lista = archivosDelGuardian({ ...(raiz ? { raiz } : {}), memoria: false });
  if (anfitrion !== "claude") return lista;
  const porDestino = new Map(lista.map((a) => [a.destino, a.origen]));
  /** @type {Set<string>} */ const cargados = new Set(["package.json", "pre-tool-guard.js"]);
  /** @type {string[]} */ const pendientes = ["pre-tool-guard.js"];
  while (pendientes.length > 0) {
    const destino = /** @type {string} */ (pendientes.pop());
    for (const spec of importacionesRelativas(readFileSync(/** @type {string} */ (porDestino.get(destino)), "utf8"))) {
      const dest = join(dirname(destino), spec).split(sep).join("/").replace(/^\.\//, "");
      if (porDestino.has(dest) && !cargados.has(dest)) { cargados.add(dest); pendientes.push(dest); }
    }
  }
  return lista.filter((a) => cargados.has(a.destino));
}

/** ¿Es `ruta` la raíz o está dentro de ella? */
function dentroDe(/** @type {string} */ raiz, /** @type {string} */ ruta) {
  const r = relative(raiz, ruta);
  return r === "" || (r !== ".." && !r.startsWith(`..${sep}`) && !isAbsolute(r));
}

/**
 * Compara los archivos de `carpeta` con los del paquete para esa herramienta.
 * @param {string} anfitrion  `claude` o una de las que usan `.fragua/guardian/`
 * @param {string} carpeta  la carpeta del hook en el proyecto
 * @param {{ raiz?: string }} [opc]
 * @returns {{ coincide: boolean, diferencias: string[] }}
 */
export function compararConElPaquete(anfitrion, carpeta, opc = {}) {
  /** @type {string[]} */ const diferencias = [];
  let base = carpeta;
  try { base = realpathSync.native(carpeta); } catch { /* sin carpeta: faltará todo */ }
  let esperados;
  try { esperados = archivosQueCarga(anfitrion, opc); } catch (e) {
    return { coincide: false, diferencias: [`el paquete no puede decir qué archivos lleva el guardián (${e instanceof Error ? e.message : String(e)})`] };
  }
  for (const { destino, origen } of esperados) {
    const ruta = join(carpeta, ...destino.split("/"));
    try {
      // Un enlace o una unión hacia otro sitio no es el archivo del paquete aunque hoy tenga el mismo contenido
      if (!lstatSync(ruta).isFile() || !dentroDe(base, realpathSync.native(ruta))) { diferencias.push(`${destino} (no es un archivo de esa carpeta)`); continue; }
      const actual = readFileSync(ruta), delPaquete = readFileSync(origen);
      // La igualdad sigue siendo exacta. Si lo único distinto es el fin de línea (un clon con core.autocrlf) solo se dice la causa
      if (!actual.equals(delPaquete)) diferencias.push(soloDifiereElFinDeLinea(actual, { contenido: delPaquete }) ? `${destino} ${SOLO_FIN_DE_LINEA}` : destino);
    } catch { diferencias.push(`${destino} (falta)`); }
  }
  return { coincide: diferencias.length === 0, diferencias };
}

/** El mensaje único con el que `probar` y `doctor` dicen que no ejecutan el guardián del proyecto. */
export function mensajeNoCoincide(/** @type {string[]} */ diferencias, actualizar = "fragua update") {
  const cuales = diferencias.slice(0, 4).join(", ") + (diferencias.length > 4 ? ` y ${diferencias.length - 4} más` : "");
  const soloFin = diferencias.length > 0 && diferencias.every((d) => d.endsWith(SOLO_FIN_DE_LINEA));
  if (soloFin) return `el guardián del proyecto no es el que instala esta versión de Fragua; no se ejecuta (${cuales}). Lo único que difiere es el fin de línea: lo más probable es que Git lo convirtiera al clonar (core.autocrlf). Reinstálalo con \`${actualizar}\`, que además marca .gitattributes con -text para que no se repita.`;
  return `el guardián del proyecto no es el que instala esta versión de Fragua; no se ejecuta (${cuales}). Si lo instaló una versión anterior, reinstálalo con \`${actualizar}\`; si no sabes por qué cambió, revisa esos archivos antes de ejecutar nada.`;
}

/**
 * La comprobación que hacen `probar` y `doctor` antes de ejecutar el guardián de un proyecto.
 * @param {string} anfitrion  `claude`, `codex`, `antigravity` u `opencode`
 * @param {string} proyecto
 * @param {{ raiz?: string, rutaClaude?: string|null, actualizar?: string }} [opc]
 *   `rutaClaude`: la ruta del guardián que nombra el registro de Claude Code (relativa al proyecto, o `~/…` si es el global)
 * @returns {{ ok: boolean, motivo?: string }}  si ok es false, motivo explica por qué no se ejecuta
 */
export function guardianEsElDelPaquete(anfitrion, proyecto, opc = {}) {
  const { raiz, rutaClaude = null, actualizar = "fragua update" } = opc;
  let carpeta;
  if (anfitrion === "claude") {
    const ruta = rutaClaude ?? `${CARPETA_CLAUDE}/pre-tool-guard.js`;
    if (ruta.startsWith("~/")) carpeta = join(homedir(), ...dirname(ruta.slice(2)).split("/"));
    else if (ruta === `${CARPETA_CLAUDE}/pre-tool-guard.js`) carpeta = join(proyecto, ...CARPETA_CLAUDE.split("/"));
    else {
      // El árbol de desarrollo del propio paquete es el paquete: no hay copia que comparar
      try { if (realpathSync.native(proyecto) === realpathSync.native(raiz ?? RAIZ_PAQUETE)) return { ok: true }; } catch { /* se trata como ajeno */ }
      return { ok: false, motivo: mensajeNoCoincide([`${ruta} (no es la ruta donde Fragua instala el guardián)`], actualizar) };
    }
  } else carpeta = join(proyecto, ...DIR_GUARDIAN.split("/"));
  const r = compararConElPaquete(anfitrion, carpeta, { ...(raiz ? { raiz } : {}) });
  return r.coincide ? { ok: true } : { ok: false, motivo: mensajeNoCoincide(r.diferencias, actualizar) };
}

/** La raíz del paquete (este archivo está en `core/instalacion/`). */
const RAIZ_PAQUETE = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
