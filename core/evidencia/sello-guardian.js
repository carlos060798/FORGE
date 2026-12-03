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

/** @param {Buffer|string} contenido */
export const sha256 = (contenido) => createHash("sha256").update(contenido).digest("hex");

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
 *   faltan: string[], alterados: string[], sello: Sello|null,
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

  const faltan = []; const alterados = [];
  for (const [ruta, esperado] of Object.entries(/** @type {Record<string,string>} */ (sello.archivos))) {
    // Una ruta del sello que sale de la carpeta no es de esta copia: se trata como alterada
    if (typeof ruta !== "string" || ruta.split(/[\\/]/).includes("..") || /^([\\/]|[A-Za-z]:)/.test(ruta)) { alterados.push(String(ruta)); continue; }
    const archivo = join(dir, ...ruta.split("/"));
    if (!existsSync(archivo)) { faltan.push(ruta); continue; }
    if (sha256(readFileSync(archivo)) !== esperado) alterados.push(ruta);
  }
  const versionSello = sello.fragua;
  if (faltan.length > 0 || alterados.length > 0) {
    const partes = [];
    if (faltan.length > 0) partes.push(`faltan: ${faltan.join(", ")}`);
    if (alterados.length > 0) partes.push(`alterados: ${alterados.join(", ")}`);
    return { estado: "modificada", motivo: partes.join("; "), versionSello, faltan, alterados, sello };
  }
  if (versionActual !== undefined && compararVersiones(versionSello, versionActual) < 0) {
    return { estado: "vieja", motivo: `la copia es de la versión ${versionSello} y la instalada es la ${versionActual}`, versionSello, faltan, alterados, sello };
  }
  return { estado: "al-dia", motivo: "", versionSello, faltan, alterados, sello };
}
