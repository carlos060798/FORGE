// @ts-check
import { hayColor } from "../../core/color.js";
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { buscarPrograma } from "../../core/programas.js";
import { PERFILES, perfilesQue } from "../../core/enrutador/perfiles.js";
import { copiarArbol, copiarArchivo, crearArchivo, crearDirectorio, ErrorEnlace, escribirArchivo, leerArchivo } from "../../core/escritura-segura.js";


const __dirname = dirname(fileURLToPath(import.meta.url));
/** Raíz del plugin (un nivel arriba de cli/). */
export const PLUGIN_DIR = join(__dirname, "..", "..");

const tty = hayColor();
export const c = {
  verde: (s) => (tty ? `\x1b[0;32m${s}\x1b[0m` : s),
  amarillo: (s) => (tty ? `\x1b[1;33m${s}\x1b[0m` : s),
  rojo: (s) => (tty ? `\x1b[0;31m${s}\x1b[0m` : s),
  azul: (s) => (tty ? `\x1b[0;34m${s}\x1b[0m` : s),
};

/**
 * Cómo definir una variable de entorno en la plataforma dada (ADR-43: Windows es la plataforma admitida).
 * En Windows: `$env:` para la sesión de PowerShell y `setx` para las terminales nuevas; en el resto, `export`.
 * @param {string} nombre
 * @param {string} [plataforma]
 */
export function comandoParaDefinirVariable(nombre, plataforma = process.platform) {
  if (plataforma === "win32") return `$env:${nombre}="..." (esta sesión de PowerShell) o setx ${nombre} "..." (terminales nuevas)`;
  return `export ${nombre}=...`;
}

export const info = (msg) => console.log(`${c.verde("✓")} ${msg}`);
/** Lo que se dice pero no se ha comprobado, falta o se omite: sin ✓, que solo acompaña a lo hecho o comprobado. */
export const nota = (/** @type {string} */ msg) => console.log(`· ${msg}`);

/**
 * La vista corta de `init` en la ruta guiada: mientras está activa, aquí se apunta lo que esa pantalla tiene que decir.
 * `anadidos` y `conservados`: archivos que ya eran de la persona. null: se imprime todo, como siempre.
 * `notas`: lo que hay que saber sin tener que hacer nada. `claudeDesde`: la versión que hace falta cuando no se pudo saber la instalada.
 * @type {{ avisos: { msg: string, hacer?: string }[], notas: string[], claudeDesde: string | null, anadidos: Set<string>, conservados: Set<string> } | null}
 */
let corta = null;
export const vistaCorta = () => corta;
/** @param {typeof corta} v */
export const fijarVistaCorta = (v) => { corta = v; };
/**
 * Aviso: qué pasó y, en su propia línea, qué hacer (spec 2026-12-04-un-solo-nombre-y-avisos-accionables).
 * `llano`: cómo se dice en la vista corta; null si allí lo cuenta otra línea. Sin él, el aviso sale tal cual: callarlo se decide a mano.
 * @param {string} msg @param {string} [hacer] @param {{ que: string, hacer?: string } | null} [llano]
 * @param {boolean} [enUnaLinea]  para una pantalla con muchos avisos
 */
export const aviso = (msg, hacer, llano, enUnaLinea = false) => {
  if (corta && llano !== null) corta.avisos.push(llano ? { msg: llano.que, hacer: llano.hacer } : { msg, hacer });
  const paso = typeof hacer === "string" && hacer ? `Qué hacer: ${hacer}` : "";
  console.log(`${c.amarillo("⚠")}  ${msg}${paso && enUnaLinea ? ` ${paso}` : ""}`);
  if (paso && !enUnaLinea) console.log(`   ${paso}`);
};
export const titulo = (msg) => console.log(`${c.azul("❯")} ${msg}`);
/** @param {string} msg @param {number} [codigo] */
export function error(msg, codigo = 1) {
  console.error(`${c.rojo("✗")} ${msg}`);
  process.exit(codigo);
}

// ─── Escritura segura (revisión independiente de la fase 9, H-01) ───────────────────
//
// `fragua init` corre dentro de un repositorio que puede ser ajeno. Todo lo que escribe pasa por
// core/escritura-segura.js: no sigue enlaces simbólicos ni uniones (tampoco colgantes), no sale de
// la raíz de escritura y no sobrescribe a través de un enlace. Si el destino es un enlace, se
// informa y no se escribe.

/**
 * Raíces de escritura. Con `--global` hay un destino más por cada herramienta con carpeta propia (la carpeta personal que dice su perfil:
 * comandos, agentes, skills, hooks y la configuración de hooks) además del proyecto (`.sdd`, `.forge-ui`, ...). Cada ruta se escribe con la
 * raíz que la contiene; una ruta fuera de ellas se rechaza. Sin `fijarRaices`, la única raíz es el directorio actual.
 * @type {{ raiz: string, enlacesPermitidos?: string[] }[] | null}
 */
export let raices = null;

/** Directorio del proyecto, con las uniones ya resueltas (se fija en `fijarRaices`). */
export let PROYECTO = process.cwd();

/** Rutas que no se pudieron escribir en esta ejecución: el comando no puede acabar diciendo «listo». */
export const sinEscribir = /** @type {string[]} */ ([]);

/** Subcarpetas de la carpeta personal de una herramienta que pueden ser una unión del usuario (p. ej. a un repositorio de dotfiles). */
export const CARPETAS_GLOBALES_ENLAZABLES = ["commands", "agents", "skills", "hooks"];

/**
 * La carpeta propia de una herramienta con registro por plantilla (donde concentra lo suyo): en lo global, su carpeta personal
 * (`global.base` del perfil); en el proyecto, la primera carpeta de su copia del guardián (`copiaDelGuardian`).
 * @param {import("../../core/enrutador/perfiles.js").Perfil} perfil @param {boolean} global
 * @returns {string}
 */
export function carpetaPropiaDe(perfil, global) {
  if (global) return join(homedir(), ...String(perfil.global.base ?? "").replace(/^~\//, "").split("/"));
  return join(PROYECTO, perfil.copiaDelGuardian.split("/")[0]);
}

/**
 * Fija las raíces de escritura y devuelve la carpeta propia de la primera herramienta con registro por plantilla (la del proyecto, o
 * la personal con `--global`).
 * @param {{ global?: boolean }} [o]
 * @returns {string}
 */
export function fijarRaices(o = {}) {
  // Una raíz que es una unión (el proyecto abierto a través de una) se resuelve una sola vez y se usa esa
  try { PROYECTO = realpathSync(process.cwd()); } catch { PROYECTO = process.cwd(); }
  raices = [{ raiz: PROYECTO }];
  const conPlantilla = perfilesQue((p) => p.registro === "plantilla").map((c) => PERFILES[c]);
  if (o.global) {
    // Decisión (N-14): `commands` de la carpeta personal como unión a los dotfiles del usuario es un caso común y es
    // SUYA: solo esas cuatro subcarpetas, solo en lo global y solo si el enlace ya existía (FORGE nunca
    // crea enlaces). En un proyecto, ningún enlace se sigue.
    for (const p of conPlantilla) {
      if (!p.global.admitido || !p.global.base) continue;
      const personal = carpetaPropiaDe(p, true);
      raices.push({ raiz: personal, enlacesPermitidos: CARPETAS_GLOBALES_ENLAZABLES.map((d) => join(personal, d)) });
    }
  }
  return carpetaPropiaDe(conPlantilla[0], !!o.global);
}

/** La raíz de escritura que contiene `ruta`: la más específica. */
export function raizPara(ruta) {
  const todas = raices ?? [{ raiz: process.cwd() }];
  const abs = resolve(ruta);
  const minus = (s) => (process.platform === "win32" ? s.toLowerCase() : s);
  const contiene = (r) => { const rel = relative(minus(resolve(r.raiz)), minus(abs)); return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel)); };
  const candidatas = todas.filter(contiene).sort((a, b) => resolve(b.raiz).length - resolve(a.raiz).length);
  return candidatas[0] ?? todas[todas.length - 1];
}

/** Ejecuta una escritura o lectura; un enlace o un error del sistema de archivos se informa y se sigue con lo demás. @returns {any} */
export function protegido(fn, ruta = "") {
  try { return fn(); } catch (e) {
    const codigo = /** @type {any} */ (e)?.code;
    if (e instanceof ErrorEnlace) {
      aviso(`No se escribe: ${e.message}`, "sustituye el enlace por un archivo o carpeta normal y repite.");
      sinEscribir.push(e.ruta);
      return undefined;
    }
    // EISDIR, ENOTDIR, EBUSY, EPERM, EACCES, EEXIST...: un destino raro no tumba `init` con una traza
    if (typeof codigo === "string" && /^E[A-Z]+$/.test(codigo)) {
      const donde = ruta || /** @type {any} */ (e).path || "";
      aviso(`No se escribe${donde ? ` ${donde}` : ""}: ${codigo} (${/** @type {Error} */ (e).message.split(", ")[0]})`, "libera ese destino (permisos, archivo en uso o una carpeta donde va un archivo) y repite.");
      sinEscribir.push(String(donde || codigo));
      return undefined;
    }
    throw e;
  }
}

/** Un paso de `init` o `update` que no puede tumbar el resto. */
export function paso(nombre, fn) {
  try { return fn(); } catch (e) {
    aviso(`${nombre}: ${e instanceof Error ? e.message : e}`, "corrige lo que dice el aviso y repite la orden.");
    sinEscribir.push(nombre);
    return undefined;
  }
}

/**
 * Cierre de `init`/`update`: con rutas sin escribir NO se dice que quedó listo.
 * @returns {boolean} true si todo se escribió
 */
export function cerrarSiFalto(que) {
  if (sinEscribir.length === 0) return true;
  const unicas = [...new Set(sinEscribir)];
  console.log("");
  aviso(`${que} NO terminó bien: ${unicas.length} ruta(s) sin escribir (avisos «No se escribe» de arriba):`, "resuelve cada ruta de la lista y vuelve a ejecutar la orden.");
  for (const r of unicas.slice(0, 15)) console.log(`    - ${r}`);
  if (unicas.length > 15) console.log(`    ... y ${unicas.length - 15} más`);
  console.log("  Cada una es un enlace, una unión o un archivo que Fragua no escribe a través de; resuélvelo y vuelve a ejecutar el comando.");
  console.log("  Para instalar a mano, copia el contenido de commands/, agents/, skills/ y guardian/ del plugin a la carpeta que no se pudo escribir.");
  process.exitCode = 1;
  return false;
}

/** Crea un directorio dentro de la raíz de escritura. */
export function crearDir(dir) { return protegido(() => crearDirectorio(raizPara(dir), dir), dir); }

/** Crea un archivo que no existe (nunca sobrescribe). true si lo creó. */
export function crearNuevo(ruta, contenido) { return protegido(() => crearArchivo(raizPara(ruta), ruta, contenido), ruta) === true; }

/** Deja el archivo con este contenido (lo crea o lo reemplaza si es un archivo normal). true si lo escribió. */
export function escribirSeguro(ruta, contenido) { return protegido(() => { escribirArchivo(raizPara(ruta), ruta, contenido); return true; }, ruta) === true; }

/** Lee un archivo del proyecto sin seguir enlaces ni abrir tuberías. null si no existe o no se puede leer (con aviso). */
export function leerSeguro(ruta) {
  try { return leerArchivo(raizPara(ruta), ruta); } catch (e) {
    if (e instanceof ErrorEnlace) { aviso(`No se lee: ${e.message}`, "sustituye el enlace por un archivo normal y repite."); return null; }
    const codigo = /** @type {any} */ (e)?.code;
    if (typeof codigo === "string") { aviso(`No se lee ${ruta}: ${codigo}`, "revisa que exista, sea un archivo y tengas permiso, y repite."); return null; }
    throw e;
  }
}

// ─── Utilidades de copia ────────────────────────────────────────────────────────

/** Copia todos los .md de un directorio origen a uno destino. Devuelve cuántos. */
export function copyMd(srcDir, destDir, incluir = null) {
  if (crearDir(destDir) === undefined) return 0;
  const archivos = readdirSync(srcDir).filter((f) => f.endsWith(".md") && (incluir === null || incluir(f)));
  let n = 0;
  for (const f of archivos) {
    if (protegido(() => { copiarArchivo(raizPara(destDir), join(srcDir, f), join(destDir, f.normalize("NFC"))); return true; }, join(destDir, f))) n++;
  }
  return n;
}

/** Copia un directorio completo (recursivo). */
export function copyDir(srcDir, destDir) {
  const { bloqueados } = copiarArbol(raizPara(destDir), srcDir, destDir);
  for (const b of bloqueados) { aviso(`No se escribe: es un enlace o pasa por uno: ${b}`, "quita el enlace y repite."); sinEscribir.push(b); }
}

/** Copia un archivo suelto del plugin. true si lo copió. */
export function copiarSeguro(origen, destino) {
  return protegido(() => { copiarArchivo(raizPara(destino), origen, destino); return true; }, destino) === true;
}

export function pluginVersion() {
  try {
    const pkg = JSON.parse(
      readFileSync(join(PLUGIN_DIR, "package.json"), "utf8")
    );
    return pkg.version || "desconocida";
  } catch {
    return "desconocida";
  }
}

/** ¿Está esa orden en el PATH? El nombre sale del perfil (`ejecutable`); uno con caracteres de shell no se busca. @param {string} orden */
export function ejecutableEnPath(orden) {
  if (!/^[\w.-]+$/.test(orden)) return false;
  return buscarPrograma(orden, { extensiones: ["", ".com", ".exe", ".bat", ".cmd", ".ps1"] }) !== null;
}
