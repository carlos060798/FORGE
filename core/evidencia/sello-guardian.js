// @ts-check
/**
 * sello-guardian.js — sello y verificación de la copia autónoma del guardián (`.fragua/guardian/`).
 *
 * Spec 2026-11-29-guardian-autonomo, §4.3. Sin dependencias fuera de `node:*`: se copia tal cual a
 * `.fragua/guardian/shared/sello-guardian.js` (el proyecto no tiene `core/`), y la usa `entrada.js` en cada llamada.
 *
 * El sello (`SELLO.json`) dice qué versión de Fragua escribió la copia, qué versión del contrato de evento usa, el sha256 de
 * cada archivo y para qué herramientas se generó. NO es una defensa contra quien pueda escribir en la carpeta (reescribiría
 * también el sello): eso lo cubre que `.fragua/guardian/` sea ruta crítica del guardián. Defiende de copias a medias y de
 * descuidos.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const NOMBRE_SELLO = "SELLO.json";
/** Versión del contrato de evento (docs/contrato/evento-herramienta.md) */
export const CONTRATO_DE_EVENTO = 1;
/** Lo que se añade al motivo cuando lo único que cambió es el fin de línea: la causa más probable y qué hacer */
export const MENSAJE_FIN_DE_LINEA = "solo difiere el fin de línea (CRLF/LF): lo más probable es que Git lo convirtiera al clonar (core.autocrlf). Ejecuta `fragua update`, que reescribe la copia y marca .gitattributes con -text para que no se repita";

/** @param {Buffer|string} contenido */
export const sha256 = (contenido) => createHash("sha256").update(contenido).digest("hex");

/**
 * Los mismos bytes con cada CRLF cambiado por LF. NO toca un CR suelto: en JavaScript un CR separa líneas y esconder código tras él
 * cambiaría el sentido del archivo, así que no se normaliza.
 * @param {Buffer} contenido @returns {Buffer}
 */
export const conLf = (contenido) => Buffer.from(contenido.toString("latin1").replaceAll("\r\n", "\n"), "latin1");

/**
 * ¿Es lo único que distingue `actual` de lo esperado el fin de línea (CRLF frente a LF)? Solo sirve para EXPLICAR una diferencia (causa
 * y remedio en el mensaje): una copia que difiere NUNCA se da por buena, tampoco si solo cambia el fin de línea.
 * @param {Buffer} actual  lo que hay en el proyecto
 * @param {{ hash: string }|{ contenido: Buffer }} esperado  el hash del sello, o los bytes del paquete
 * @returns {boolean}
 */
export function soloDifiereElFinDeLinea(actual, esperado) {
  const lf = conLf(actual);
  if ("contenido" in esperado) return !actual.equals(esperado.contenido) && lf.equals(conLf(esperado.contenido));
  // Con un hash no se sabe qué fin de línea llevaba el original: se prueba con LF y con CRLF
  const crlf = Buffer.from(lf.toString("latin1").replaceAll("\n", "\r\n"), "latin1");
  return sha256(actual) !== esperado.hash && (sha256(lf) === esperado.hash || sha256(crlf) === esperado.hash);
}

/**
 * @typedef {{ fragua: string, contrato: number, archivos: Record<string, string>, anfitriones: string[], generado: string }} Sello
 */

/**
 * Sello para un conjunto de archivos ya leídos.
 * @param {{ version: string, archivos: Record<string, Buffer|string>, anfitriones?: string[], ahora?: Date }} p
 * @returns {Sello}
 */
export function crearSello({ version, archivos, anfitriones = [], ahora = new Date() }) {
  /** @type {Record<string, string>} */
  const hashes = {};
  for (const ruta of Object.keys(archivos).sort()) hashes[ruta] = sha256(archivos[ruta]);
  return { fragua: version, contrato: CONTRATO_DE_EVENTO, archivos: hashes, anfitriones: [...anfitriones], generado: ahora.toISOString() };
}

/**
 * Compara dos versiones `x.y.z[-pre]` por sus números. Una versión que no se entiende cuenta como distinta de la otra, no
 * como anterior (así nunca se llama «vieja» a lo que no se sabe leer).
 * @param {string} a @param {string} b
 * @returns {number} negativo si `a` es anterior a `b`, 0 si iguales o no comparables, positivo si posterior
 */
export function compararVersiones(a, b) {
  const num = (/** @type {string} */ v) => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v)); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null; };
  const x = num(a); const y = num(b);
  if (!x || !y) return 0;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  // Mismo x.y.z: una versión con sufijo de prueba es anterior a la final; entre sufijos, sin comparar
  const pa = /-/.test(String(a)); const pb = /-/.test(String(b));
  return pa === pb ? 0 : (pa ? -1 : 1);
}

/**
 * @typedef {{
 *   estado: "al-dia"|"vieja"|"modificada"|"ausente", motivo: string, versionSello: string|null,
 *   faltan: string[], alterados: string[], soloFinDeLinea?: string[], sello: Sello|null,
 * }} ResultadoVerificacion
 */

/**
 * Verifica una copia del guardián.
 *  - `ausente`: la carpeta no existe.
 *  - `modificada`: la carpeta existe pero falta el sello o no se puede leer, falta un archivo o un hash no coincide.
 *    (Una copia sin sello no se distingue de una manipulada: se trata como modificada.)
 *  - `vieja`: íntegra, pero el sello es de una versión anterior a `versionActual`. SIGUE PROTEGIENDO: no se bloquea por esto.
 *  - `al-dia`: íntegra y de la versión actual (o sin `versionActual` con la que comparar).
 * @param {string} dir  `.fragua/guardian`
 * @param {{ versionActual?: string }} [opc]
 * @returns {ResultadoVerificacion}
 */
export function verificarCopia(dir, { versionActual } = {}) {
  /** @type {ResultadoVerificacion} */
  const base = { estado: "ausente", motivo: "", versionSello: null, faltan: [], alterados: [], sello: null };
  let esCarpeta = false;
  try { esCarpeta = statSync(dir).isDirectory(); } catch { /* no existe */ }
  if (!esCarpeta) return { ...base, motivo: `no existe ${dir}` };

  const rutaSello = join(dir, NOMBRE_SELLO);
  /** @type {any} */ let sello = null;
  try { sello = JSON.parse(readFileSync(rutaSello, "utf8")); } catch { /* ausente o ilegible */ }
  const valido = sello && typeof sello === "object" && typeof sello.fragua === "string" && sello.archivos && typeof sello.archivos === "object" && !Array.isArray(sello.archivos);
  if (!valido) return { ...base, estado: "modificada", motivo: existsSync(rutaSello) ? `${NOMBRE_SELLO} no se puede leer` : `falta ${NOMBRE_SELLO}` };
  // N13 (E1-03): un sello que no cubre ningún archivo no prueba nada; no es «al día»
  if (Object.keys(sello.archivos).length === 0) return { ...base, estado: "modificada", motivo: `${NOMBRE_SELLO} no cubre ningún archivo`, versionSello: sello.fragua, sello };

  const faltan = []; const alterados = []; const soloFinDeLinea = [];
  for (const [ruta, esperado] of Object.entries(/** @type {Record<string,string>} */ (sello.archivos))) {
    // Una ruta del sello que sale de la carpeta no es de esta copia: se trata como alterada
    if (typeof ruta !== "string" || ruta.split(/[\\/]/).includes("..") || /^([\\/]|[A-Za-z]:)/.test(ruta)) { alterados.push(String(ruta)); continue; }
    const archivo = join(dir, ...ruta.split("/"));
    if (!existsSync(archivo)) { faltan.push(ruta); continue; }
    const actual = readFileSync(archivo);
    if (sha256(actual) !== esperado) { alterados.push(ruta); if (soloDifiereElFinDeLinea(actual, { hash: esperado })) soloFinDeLinea.push(ruta); }
  }
  const versionSello = sello.fragua;
  if (faltan.length > 0 || alterados.length > 0) {
    const partes = [];
    if (faltan.length > 0) partes.push(`faltan: ${faltan.join(", ")}`);
    if (alterados.length > 0) partes.push(`alterados: ${alterados.join(", ")}`);
    // Si TODO lo alterado difiere solo en el fin de línea (un clon con core.autocrlf) se dice la causa y el remedio. La copia sigue sin darse por buena.
    if (faltan.length === 0 && alterados.length > 0 && soloFinDeLinea.length === alterados.length) partes.push(MENSAJE_FIN_DE_LINEA);
    return { estado: "modificada", motivo: partes.join("; "), versionSello, faltan, alterados, soloFinDeLinea, sello };
  }
  if (versionActual !== undefined && compararVersiones(versionSello, versionActual) < 0) {
    return { estado: "vieja", motivo: `la copia es de la versión ${versionSello} y la instalada es la ${versionActual}`, versionSello, faltan, alterados, sello };
  }
  return { estado: "al-dia", motivo: "", versionSello, faltan, alterados, sello };
}
