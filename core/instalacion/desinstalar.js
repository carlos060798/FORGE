// @ts-check
/**
 * desinstalar.js — qué quitaría `fragua desinstalar` de un proyecto y cómo (spec 2026-12-06-quitar-fragua-del-proyecto, apartado 3.2).
 *
 * Reconocer lo propio: se instala Fragua en una carpeta temporal vacía, con las mismas herramientas, y se compara con el proyecto.
 * Un archivo del proyecto que sea igual que el de la referencia lo escribió Fragua; uno distinto es de la persona (o de otra versión)
 * y se deja. En los archivos de configuración que Fragua comparte con la persona (hooks, servidores MCP) solo se quita lo que coincide
 * con la referencia o lo que las funciones de reconocimiento de `doctor` y `guardian probar` dan por escrito por Fragua.
 *
 * Aquí no se ejecuta nada del proyecto ni de la copia del guardián: solo se leen y se comparan archivos. `.sdd/` no se mira nunca.
 */
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PERFILES } from "../enrutador/perfiles.js";
import { verificarCopia } from "../evidencia/sello-guardian.js";
import { clasificarRegistro, posteriorRegistrado } from "./guardian-claude.js";
import { ordenLegada } from "./hooks-anfitrion.js";
import { rutaEnDisco } from "./nombres-unicode.js";
import { quitarLineasLocales } from "./gitignore.js";
import { quitarLineasDeCopias } from "./gitattributes.js";
import { ANFITRIONES_PROBABLES, esExtensionDeFragua, esOrdenDeFragua } from "./prueba-guardian.js";
import { serializarComo } from "./mcp-anfitrion.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "cli", "index.js");

/** Nunca se mira ni se toca. */
const INTOCABLES = new Set([".sdd", ".git"]);
/** Archivos de instrucciones cuya sección se quita sin tocar el resto (los demás los trata la regla de contenido igual). */
const ARCHIVOS_DE_INSTRUCCIONES = new Set(Object.values(PERFILES).map((p) => p.instrucciones.archivo).filter((a) => a !== "AGENTS.md"));
/** Claves que Fragua escribe pero que la persona suele tener ya: no se quitan por coincidir, solo con el archivo entero igual. */
const NO_RESTAR = Object.freeze({ ".gemini/settings.json": ["context"] });
/** Los lugares de un archivo de configuración donde Fragua declara su servidor. */
const CONTENEDORES_MCP = new Set(["mcpServers", "servers", "mcp_servers"]);

/** @typedef {{ ruta: string, motivo: string }} Entrada */
/** @typedef {{ ruta: string, texto: string, quita: string[] }} Edicion */
/** @typedef {{ accion: "borrar"|"editar"|"dejar", texto?: string, quita?: string[], motivo?: string }} Decision */
/** @typedef {{ borrar: Entrada[], editar: Edicion[], dejar: Entrada[] }} Plan */

const normal = (/** @type {string} */ t) => t.replace(/\r\n/g, "\n");
const esObj = (/** @type {any} */ x) => x !== null && typeof x === "object" && !Array.isArray(x);
const VACIO = Symbol("vacio");

/** Forma canónica (claves ordenadas) para comparar dos valores de un JSON. @param {any} v @returns {any} */
function canonico(v) {
  if (Array.isArray(v)) return v.map(canonico);
  if (esObj(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonico(v[k])]));
  return v;
}
const iguales = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(canonico(a)) === JSON.stringify(canonico(b));

/**
 * ¿Es esta cadena una orden del guardián (o de la memoria) que escribe Fragua para alguna herramienta? Reutiliza el reconocimiento de
 * `doctor` y `guardian probar`: una orden parecida que la persona cambió no cuenta.
 * @param {string} orden
 */
function ordenDeFragua(orden) {
  return ANFITRIONES_PROBABLES.some((a) => esOrdenDeFragua(a, orden)) || ["codex", "gemini", "antigravity", "cursor", "copilot", "windsurf", "opencode"].some((a) => orden === ordenLegada(a));
}

/**
 * ¿Es este manejador de hook uno que escribe Fragua? Los de Claude Code por su clasificación exacta (`actual` o `anterior`); los de las
 * demás herramientas por su orden. Un grupo con varios manejadores no cuenta: se mira cada uno.
 * @param {any} h
 */
function manejadorDeFragua(h) {
  if (!esObj(h) || Array.isArray(h.hooks)) return false;
  const tipo = clasificarRegistro(h).tipo;
  if (tipo === "actual" || tipo === "anterior" || posteriorRegistrado(h) !== null) return true;
  return typeof h.command === "string" && h.args === undefined && ordenDeFragua(h.command);
}

/** ¿Es esta entrada de servidor la que declara Fragua (`fragua mcp ...`, con la orden o con la ruta de la instalación local)? */
function servidorDeFragua(/** @type {any} */ v) {
  if (!esObj(v)) return false;
  const partes = [v.command, ...(Array.isArray(v.args) ? v.args : [])].flat().filter((x) => typeof x === "string");
  return partes.includes("mcp") && partes.some((x) => /(^|[\\/])fragua(\.cmd)?$|cli[\\/]index\.js$/.test(x)) && partes.length <= 8;
}

/**
 * Quita de `a` lo que coincide con `f` (la referencia). El resultado es `VACIO` si no queda nada, `a` mismo si no cambió, o una copia.
 * @param {any} a lo del proyecto @param {any} f lo de la referencia @param {string[]} ruta
 * @param {{ noRestar: string[] }} ctx
 * @returns {any}
 */
function restar(a, f, ruta, ctx) {
  if (iguales(a, f)) return VACIO;
  if (ctx.noRestar.includes(ruta.join("."))) return a;
  if (esObj(a) && esObj(f)) {
    const r = { ...a };
    let cambio = false;
    for (const k of Object.keys(f)) {
      if (!Object.hasOwn(r, k)) continue;
      const v = restar(r[k], f[k], [...ruta, k], ctx);
      if (v === VACIO) { delete r[k]; cambio = true; } else if (v !== r[k]) { r[k] = v; cambio = true; }
    }
    // El servidor de Fragua, aunque la orden con que se lanza sea otra (instalación local o global)
    if (CONTENEDORES_MCP.has(ruta[ruta.length - 1] ?? "") && Object.hasOwn(r, "fragua") && servidorDeFragua(r.fragua)) { delete r.fragua; cambio = true; }
    if (!cambio) return a;
    return Object.keys(r).length === 0 ? VACIO : r;
  }
  if (Array.isArray(a) && Array.isArray(f)) {
    const r = [];
    let cambio = false;
    for (const e of a) {
      if (f.some((x) => iguales(x, e)) || manejadorDeFragua(e)) { cambio = true; continue; }
      if (esObj(e) && Array.isArray(e.hooks)) {
        const grupo = f.find((x) => esObj(x) && Array.isArray(x.hooks) && x.matcher === e.matcher);
        const quedan = e.hooks.filter((/** @type {any} */ h) => !(grupo?.hooks ?? []).some((/** @type {any} */ x) => iguales(x, h)) && !manejadorDeFragua(h));
        if (quedan.length !== e.hooks.length) {
          cambio = true;
          if (quedan.length > 0) r.push({ ...e, hooks: quedan });
          continue;
        }
      }
      r.push(e);
    }
    if (!cambio) return a;
    return r.length === 0 ? VACIO : r;
  }
  return a;
}

/**
 * Qué hacer con un archivo de configuración compartido.
 * @param {string} rel @param {string} actual @param {string} referencia
 * @returns {{ accion: "borrar"|"editar"|"dejar", texto?: string, quita?: string[], motivo?: string }}
 */
function reconciliarJson(rel, actual, referencia) {
  const cuerpo = actual.replace(/^﻿/, "");
  let a, f;
  try { a = JSON.parse(cuerpo); } catch { return { accion: "dejar", motivo: "no se puede leer como JSON estricto (¿lleva comentarios?): quita a mano lo de Fragua" }; }
  try { f = JSON.parse(referencia); } catch { return { accion: "dejar", motivo: "la referencia no se pudo leer" }; }
  const r = restar(a, f, [], { noRestar: /** @type {Record<string, string[]>} */ (NO_RESTAR)[rel] ?? [] });
  if (r === VACIO) return { accion: "borrar" };
  if (r === a) return { accion: "dejar", motivo: "no contiene nada que Fragua reconozca como suyo (es tuyo o de otra versión)" };
  const quita = Object.keys(a).filter((k) => !Object.hasOwn(r, k) || !iguales(a[k], r[k]));
  return { accion: "editar", texto: (actual.startsWith("﻿") ? "﻿" : "") + serializarComo(r, cuerpo), quita: quita.map((k) => `«${k}»`) };
}

/** Un archivo de texto con bloques de Fragua (TOML de Codex): se quita el bloque de la referencia si está tal cual. */
function reconciliarTexto(/** @type {string} */ actual, /** @type {string} */ referencia) {
  const eol = actual.includes("\r\n") ? "\r\n" : "\n";
  const a = normal(actual), f = normal(referencia).trim();
  const i = a.indexOf(f);
  if (f === "" || i === -1) return /** @type {Decision} */ ({ accion: "dejar", motivo: "no contiene el bloque tal como lo escribe Fragua (es tuyo o de otra versión)" });
  const resto = (a.slice(0, i) + a.slice(i + f.length)).replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").replace(/\n*$/, "\n");
  if (resto.trim() === "") return /** @type {Decision} */ ({ accion: "borrar" });
  return /** @type {Decision} */ ({ accion: "editar", texto: eol === "\r\n" ? resto.replace(/\n/g, "\r\n") : resto, quita: ["el bloque de Fragua"] });
}

/**
 * Un archivo de instrucciones (CLAUDE.md, GEMINI.md...): se quita la sección que escribió Fragua y, si no queda más que el
 * encabezado y el puente que Fragua añade, el archivo entero.
 * @param {string} actual @param {(texto: string) => {inicio: number, fin: number}|null} seccion
 */
function reconciliarInstrucciones(actual, seccion) {
  const eol = actual.includes("\r\n") ? "\r\n" : "\n";
  const s = seccion(actual);
  if (s === null) return /** @type {Decision} */ ({ accion: "dejar", motivo: "no tiene la sección que escribe Fragua" });
  const sin = (actual.slice(0, s.inicio).trimEnd() + "\n" + actual.slice(s.fin).replace(/^(\r?\n)+/, "")).replace(/\r\n/g, "\n").replace(/^\n+/, "");
  const residuo = sin.split("\n").filter((l) => l.trim() !== "" && l.trim() !== "# Instrucciones del proyecto" && !/^@\.?\/?AGENTS\.md$/.test(l.trim()));
  if (residuo.length === 0) return /** @type {Decision} */ ({ accion: "borrar" });
  const texto = sin.replace(/\n*$/, "\n");
  return /** @type {Decision} */ ({ accion: "editar", texto: eol === "\r\n" ? texto.replace(/\n/g, "\r\n") : texto, quita: ["la sección de Fragua"] });
}

/** Rutas relativas de todos los archivos de una carpeta, sin seguir enlaces. @param {string} raiz @returns {string[]} */
function listar(raiz, base = "") {
  /** @type {string[]} */ const salida = [];
  let entradas;
  try { entradas = readdirSync(join(raiz, base), { withFileTypes: true }); } catch { return salida; }
  for (const e of entradas) {
    const rel = base === "" ? e.name : `${base}/${e.name}`;
    if (base === "" && INTOCABLES.has(e.name)) continue;
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) salida.push(...listar(raiz, rel)); else if (e.isFile()) salida.push(rel);
  }
  return salida;
}

/**
 * Primer tramo del camino que es un enlace simbólico o una unión (también el propio archivo), o null.
 * @param {string} proyecto @param {string} rel
 */
function enlaceEnElCamino(proyecto, rel) {
  let ruta = proyecto;
  for (const parte of rel.split("/")) {
    ruta = join(ruta, parte);
    try { if (lstatSync(ruta).isSymbolicLink()) return relative(proyecto, ruta).replaceAll("\\", "/"); } catch { return null; }
  }
  return null;
}

/**
 * Instala Fragua en una carpeta temporal vacía con las herramientas dadas y devuelve su ruta (hay que borrarla con `borrarReferencia`).
 * Es una ejecución de `fragua init` del mismo paquete, sin estado ni claves del usuario.
 * `modo`: `con` (`--con-hooks --con-mcp`: guardián y servidor registrados en todas), `defecto` (sin opciones) o `sin` (`--sin-hooks`):
 * los textos de algunos comandos cambian con ello, así que un archivo vale si es igual al de cualquiera de las tres.
 * @param {{ claves: string[], modo?: "con"|"defecto"|"sin", cli?: string }} o
 * @returns {string}
 */
export function prepararReferencia({ claves, modo = "con", cli = CLI }) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-ref-"));
  const carpeta = join(raiz, "p");
  mkdirSync(carpeta);
  const casa = join(raiz, "casa");
  mkdirSync(casa);
  const r = spawnSync(process.execPath, [cli, "init", "--integracion", claves.join(","), "--perfil", "completo", ...(modo === "con" ? ["--con-hooks", "--con-mcp"] : modo === "sin" ? ["--sin-hooks"] : [])], {
    cwd: carpeta, encoding: "utf8", timeout: 180_000, windowsHide: true,
    env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, "estado") },
  });
  if (r.status !== 0 || !existsSync(join(carpeta, ".sdd"))) {
    borrarReferencia(raiz);
    throw new Error(`no se pudo preparar la referencia para reconocer lo de Fragua (fragua init salió con ${r.status ?? "sin código"}${r.error ? `: ${r.error.message}` : ""})`);
  }
  return carpeta;
}

/** Borra la carpeta temporal de una referencia (la propia y la de al lado), sin tocar nada fuera de ella. @param {string} carpeta */
export function borrarReferencia(carpeta) {
  const raiz = /fragua-ref-[^\\/]*$/.test(carpeta) ? carpeta : dirname(carpeta);
  if (!/fragua-ref-[^\\/]*$/.test(raiz)) return;
  rmSync(raiz, { recursive: true, force: true });
}

/**
 * Lo que se haría. No escribe nada.
 * @param {{ proyecto: string, referencias: string[], agentsMd?: string[], seccionDeInstrucciones: (texto: string) => {inicio: number, fin: number}|null }} o
 *   `referencias`: la primera (con guardián y servidor) manda en los archivos compartidos; un archivo entero vale si es igual a cualquiera
 *   `agentsMd`: los textos que Fragua generaría hoy para `AGENTS.md` en este proyecto
 * @returns {Plan}
 */
export function planificar({ proyecto, referencias, agentsMd = [], seccionDeInstrucciones }) {
  const referencia = referencias[0];
  /** @type {Plan} */ const plan = { borrar: [], editar: [], dejar: [] };
  const raiz = resolve(proyecto);

  // La copia autónoma del guardián: se reconoce por su sello (íntegra, aunque sea de una versión anterior)
  const dirGuardian = join(raiz, ".fragua", "guardian");
  /** @type {Set<string>} */ const delGuardian = new Set();
  if (existsSync(dirGuardian) || lstatExiste(dirGuardian)) {
    const enlace = enlaceEnElCamino(raiz, ".fragua/guardian");
    if (enlace) plan.dejar.push({ ruta: enlace, motivo: "es un enlace o una unión: no se sigue" });
    else {
      const v = verificarCopia(dirGuardian);
      if (v.estado === "al-dia" || v.estado === "vieja") {
        for (const k of [...Object.keys(v.sello?.archivos ?? {}), "SELLO.json"]) { delGuardian.add(`.fragua/guardian/${k}`); plan.borrar.push({ ruta: `.fragua/guardian/${k}`, motivo: "copia del guardián que escribió Fragua (su sello cuadra)" }); }
      } else plan.dejar.push({ ruta: ".fragua/guardian/", motivo: `la copia del guardián no coincide con su sello (${v.motivo || v.estado}): no se borra` });
    }
  }

  for (const deReferencia of listar(referencia)) {
    if (deReferencia.startsWith(".fragua/guardian/")) continue; // lo trata su sello, arriba
    // El mismo nombre puede estar en el proyecto con la eñe o la tilde en la otra forma Unicode
    const rel = rutaEnDisco(raiz, deReferencia) ?? deReferencia;
    const ruta = join(raiz, ...rel.split("/"));
    let st;
    try { st = lstatSync(ruta); } catch { continue; }
    const enlace = enlaceEnElCamino(raiz, rel);
    // Un enlace o una unión se avisa una vez, no una por cada archivo que cuelga de él
    if (enlace) { if (!plan.dejar.some((d) => d.ruta === enlace)) plan.dejar.push({ ruta: enlace, motivo: "es un enlace o una unión: no se sigue ni se borra" }); continue; }
    if (!st.isFile()) { plan.dejar.push({ ruta: rel, motivo: "no es un archivo normal" }); continue; }
    let actual, ref;
    /** @type {string[]} */ const otros = [];
    for (const r of referencias.slice(1)) { try { otros.push(readFileSync(join(r, ...deReferencia.split("/")), "utf8")); } catch { /* no está en esa referencia */ } }
    try { actual = readFileSync(ruta, "utf8"); ref = readFileSync(join(referencia, ...deReferencia.split("/")), "utf8"); } catch { plan.dejar.push({ ruta: rel, motivo: "no se pudo leer" }); continue; }

    /** @type {{ accion: "borrar"|"editar"|"dejar", texto?: string, quita?: string[], motivo?: string }} */
    let d;
    if (rel === "AGENTS.md") {
      d = agentsMd.some((t) => normal(t) === normal(actual)) ? { accion: "borrar" } : { accion: "dejar", motivo: "no es igual a lo que Fragua generaría hoy: es tuyo o lo cambiaste" };
    } else if (ARCHIVOS_DE_INSTRUCCIONES.has(rel)) {
      d = [ref, ...otros].some((x) => normal(actual) === normal(x)) ? { accion: "borrar" } : reconciliarInstrucciones(actual, seccionDeInstrucciones);
    } else if ([ref, ...otros].some((x) => normal(actual) === normal(x))) {
      d = { accion: "borrar" };
    } else if (rel === ".opencode/plugins/fragua-guardian.js") {
      d = esExtensionDeFragua(actual, raiz) ? { accion: "borrar" } : { accion: "dejar", motivo: "no es la extensión que escribe Fragua" };
    } else if (rel.endsWith(".json") && esConfiguracionCompartida(rel)) {
      d = reconciliarJson(rel, actual, ref);
    } else if (rel.endsWith(".toml") && esConfiguracionCompartida(rel)) {
      d = reconciliarTexto(actual, ref);
    } else {
      d = { accion: "dejar", motivo: "distinto de lo que escribe esta versión de Fragua: lo cambiaste o es de otra versión" };
    }
    if (d.accion === "borrar") plan.borrar.push({ ruta: rel, motivo: "lo escribió Fragua (igual que la referencia)" });
    else if (d.accion === "editar") plan.editar.push({ ruta: rel, texto: d.texto ?? "", quita: d.quita ?? [] });
    else plan.dejar.push({ ruta: rel, motivo: d.motivo ?? "no es de Fragua" });
  }

  quitarPuente(raiz, plan);

  // .gitignore: solo las líneas que añadió Fragua
  const gi = join(raiz, ".gitignore");
  try {
    if (lstatSync(gi).isFile()) {
      const q = quitarLineasLocales(readFileSync(gi, "utf8"));
      if (q.cambiado) { if (q.vacio) plan.borrar.push({ ruta: ".gitignore", motivo: "solo tenía las líneas de Fragua" }); else plan.editar.push({ ruta: ".gitignore", texto: q.texto, quita: q.quitadas }); }
    }
  } catch { /* sin .gitignore */ }
  // .gitattributes: solo el bloque con el encabezado de Fragua (las copias del guardián sin conversión de fin de línea)
  const ga = join(raiz, ".gitattributes");
  try {
    if (lstatSync(ga).isFile()) {
      const q = quitarLineasDeCopias(readFileSync(ga, "utf8"));
      if (q.cambiado) { if (q.vacio) plan.borrar.push({ ruta: ".gitattributes", motivo: "solo tenía las líneas de Fragua" }); else plan.editar.push({ ruta: ".gitattributes", texto: q.texto, quita: q.quitadas }); }
    }
  } catch { /* sin .gitattributes */ }
  return plan;
}

/**
 * La línea @AGENTS.md que Fragua pone al principio de un archivo de instrucciones ajeno (E2-13). Si AGENTS.md se borra o no
 * existe, la importación quedaría colgando y se quita; si AGENTS.md se queda, no se puede saber quién la escribió: se dice.
 * @param {string} raiz @param {Plan} plan
 */
function quitarPuente(raiz, plan) {
  const seQueda = existsSync(join(raiz, "AGENTS.md")) && !plan.borrar.some((b) => b.ruta === "AGENTS.md");
  const puente = /^(\uFEFF?)@AGENTS\.md\r?\n(\r?\n)?/;
  for (const e of plan.editar) {
    if (!ARCHIVOS_DE_INSTRUCCIONES.has(e.ruta) || !puente.test(e.texto)) continue;
    if (seQueda) plan.dejar.push({ ruta: e.ruta + " (línea @AGENTS.md)", motivo: "importa tu AGENTS.md y no se puede saber si la escribiste tú: bórrala si no la quieres" });
    else { e.texto = e.texto.replace(puente, "$1"); e.quita.push("la línea @AGENTS.md"); }
  }
}

/** Rutas de los archivos de configuración que Fragua comparte con la persona (los demás se comparan enteros). */
function esConfiguracionCompartida(/** @type {string} */ rel) {
  return !/(^|\/)(skills|agents|commands|hooks)\//.test(rel) || /(^|\/)\.github\/hooks\//.test(rel);
}

function lstatExiste(/** @type {string} */ ruta) { try { lstatSync(ruta); return true; } catch { return false; } }

/**
 * Hace lo que dice el plan: borra, edita y quita las carpetas que queden vacías. Vuelve a mirar cada ruta antes de tocarla (que siga
 * siendo un archivo normal y sin enlaces en el camino) y no sale del proyecto ni toca `.sdd/`.
 * @param {string} proyecto @param {Plan} plan
 * @returns {{ borrados: string[], editados: string[], carpetas: string[], fallos: Entrada[] }}
 */
export function aplicar(proyecto, plan) {
  const raiz = resolve(proyecto);
  const salida = { borrados: /** @type {string[]} */ ([]), editados: /** @type {string[]} */ ([]), carpetas: /** @type {string[]} */ ([]), fallos: /** @type {Entrada[]} */ ([]) };
  const seguro = (/** @type {string} */ rel) => {
    const partes = rel.split("/");
    return !partes.includes("..") && !INTOCABLES.has(partes[0]) && enlaceEnElCamino(raiz, rel) === null && lstatSync(join(raiz, ...partes)).isFile();
  };
  /** @type {Set<string>} */ const carpetas = new Set();
  for (const { ruta } of plan.borrar) {
    try { if (!seguro(ruta)) { salida.fallos.push({ ruta, motivo: "ya no es un archivo normal: no se toca" }); continue; } unlinkSync(join(raiz, ...ruta.split("/"))); salida.borrados.push(ruta); carpetas.add(dirname(ruta)); } catch (e) { salida.fallos.push({ ruta, motivo: e instanceof Error ? e.message : String(e) }); }
  }
  for (const { ruta, texto } of plan.editar) {
    try { if (!seguro(ruta)) { salida.fallos.push({ ruta, motivo: "ya no es un archivo normal: no se toca" }); continue; } writeFileSync(join(raiz, ...ruta.split("/")), texto); salida.editados.push(ruta); } catch (e) { salida.fallos.push({ ruta, motivo: e instanceof Error ? e.message : String(e) }); }
  }
  // Carpetas que quedaron vacías, de la más honda a la raíz; una con algo dentro o un enlace se queda
  const ordenadas = [...carpetas].flatMap((c) => { const tramos = c === "." ? [] : c.split("/"); return tramos.map((_, i) => tramos.slice(0, tramos.length - i).join("/")); });
  for (const c of [...new Set(ordenadas)].sort((x, y) => y.split("/").length - x.split("/").length)) {
    if (INTOCABLES.has(c.split("/")[0])) continue;
    try {
      const ruta = join(raiz, ...c.split("/"));
      if (lstatSync(ruta).isSymbolicLink() || readdirSync(ruta).length > 0) continue;
      rmdirSync(ruta);
      salida.carpetas.push(c);
    } catch { /* ya no está o no se puede: se deja */ }
  }
  return salida;
}
