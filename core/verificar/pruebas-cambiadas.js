// @ts-check
/**
 * verificar/pruebas-cambiadas.js — ¿El cambio que se juzga borró, saltó o adelgazó pruebas? (paquete de mejoras 2026-12-24)
 *
 * Un cambio puede pasar en verde porque quitó la prueba que lo detenía. Aquí se comparan los archivos de prueba de ahora con los
 * de la referencia, leyendo texto (en un lenguaje que no se sabe contar, solo si se borraron o cambiaron): no se ejecuta nada, no hace falta Docker y no se llama a ningún modelo.
 *
 * Solo AVISA: no cambia el veredicto ni el código de salida. Quitar una prueba puede ser legítimo, y contar por patrones no
 * entiende el código (una comprobación hecha con una función propia no se cuenta). Que no avise no demuestra que las pruebas valgan.
 */

import { cambiosDesde } from './cambios.js';
import { enmascarar, lenguajeDe } from '../ciclo/mutacion.js';
import { esRutaDePrueba } from '../ciclo/protocolo-archivos.js';
import * as fs from 'node:fs';
import * as path from 'node:path';

/** Pruebas de lenguajes que el ciclo no cubre: no se cuentan, pero se ve si se borran o cambian. */
const OTRAS_PRUEBAS = /(?:^|\/)(?:tests?|specs?|__tests__)\/|(?:Tests?|Spec|IT)\.(?:java|kt|kts|cs|fs|vb|php|swift|scala|groovy)$|[-_.](?:test|spec)\.\w+$/;
const esPrueba = (/** @type {string} */ ruta) => esRutaDePrueba(ruta) || OTRAS_PRUEBAS.test(ruta);
export const esArchivoDePruebas = esPrueba;
const esInstantanea = (/** @type {string} */ ruta) => /\.snap$|(?:^|\/)__snapshots__\//.test(ruta);

const JS = {
  pruebas: /(?<![\w$.])(?:test|it)(?:\.(?!skip\b|todo\b)\w+)*\s*\(/g,
  saltadas: /(?<![\w$.])(?:(?:test|it|describe|suite|context)\.(?:skip|todo)|x(?:it|test|describe))\s*\(|(?<![\w$])t\.(?:skip|todo)\s*\(|[{,]\s*(?:skip|todo)\s*:\s*(?!false\b|undefined\b|null\b)/g,
  comprobaciones: /(?<![\w$])(?:assert(?:\.\w+)*|expect(?:\.\w+)*)\s*\(/g,
};
/** Con una sola marcada, el ejecutor puede no pasar las demás. */
const SOLO_ESTA = /(?<![\w$.])(?:(?:test|it|describe|suite|context)(?:\.\w+)*\.only|f(?:it|describe))\s*\(|[{,]\s*only\s*:\s*true\b/g;
const marcadas = (/** @type {string} */ texto, /** @type {string} */ lenguaje) => (PATRONES[lenguaje] === JS ? [...enmascarar(texto, /** @type {any} */ (lenguaje)).matchAll(SOLO_ESTA)].length : 0);
/** @type {Record<string, { pruebas: RegExp, saltadas: RegExp, comprobaciones: RegExp }>} */
const PATRONES = {
  javascript: JS,
  typescript: JS,
  python: {
    pruebas: /^\s*(?:async\s+)?def\s+test\w*\s*\(/gm,
    saltadas: /@(?:pytest\.mark\.|unittest\.)?(?:skip\w*|xfail|expectedFailure)\b|\bpytest\.(?:skip|xfail)\s*\(|\bself\.skipTest\s*\(/g,
    comprobaciones: /^\s*assert\b|\bself\.assert\w+\s*\(|\bpytest\.raises\s*\(/gm,
  },
  go: {
    pruebas: /^func\s+Test\w*\s*\(/gm,
    saltadas: /\b[tb]\.Skip\w*\s*\(/g,
    comprobaciones: /\b[tb]\.(?:Error|Fatal|Fail)\w*\s*\(|\b(?:assert|require)\.\w+\s*\(/g,
  },
};

/**
 * Cuenta por patrones, con las cadenas y los comentarios tapados.
 * @param {string} contenido @param {string} lenguaje
 * @returns {{ pruebas: number, saltadas: number, comprobaciones: number }}
 */
export function contarPruebas(contenido, lenguaje) {
  const p = PATRONES[lenguaje];
  if (!p) return { pruebas: 0, saltadas: 0, comprobaciones: 0 };
  const texto = enmascarar(contenido, /** @type {any} */ (lenguaje));
  const cuantas = (/** @type {RegExp} */ re) => [...texto.matchAll(re)].length;
  return { pruebas: cuantas(p.pruebas), saltadas: cuantas(p.saltadas), comprobaciones: cuantas(p.comprobaciones) };
}

/** @param {string[]} l */
const lista = (l) => l.slice(0, 8).join(', ') + (l.length > 8 ? ` y ${l.length - 8} más` : '');

/**
 * Avisos sobre los archivos de prueba que cambiaron desde una referencia. Lista vacía: nada que avisar.
 * @param {string} cwd @param {string} referencia
 * @returns {Promise<string[]>}
 */
export async function avisosDePruebas(cwd, referencia) {
  const c = await cambiosDesde(cwd, referencia, { esValida: esPrueba });
  // La referencia ya se validó al preparar el rojo o la mutación: si aquí falla, se dice, no se calla
  if (c.ok === false) return [`Pruebas sin comparar con ${referencia}: ${c.error}`];
  const nuevos = new Set(c.nuevos);
  /** @type {string[]} */ const saltadas = [];
  /** @type {string[]} */ const deMenos = [];
  /** @type {string[]} */ const debiles = [];
  /** @type {string[]} */ const solas = [];
  /** @type {string[]} */ const instantaneas = [];
  /** @type {string[]} */ const tocadas = [];
  // Un archivo enorme no se lee: se dice que cambió y que no se comparó
  const sinLeer = [...c.demasiadoGrandes];
  for (const ruta of c.archivos) {
    const lenguaje = String(lenguajeDe(ruta));
    if (esInstantanea(ruta)) { if (!nuevos.has(ruta)) instantaneas.push(ruta); continue; }
    if (PATRONES[lenguaje] === undefined) { if (!nuevos.has(ruta)) tocadas.push(ruta); continue; }
    const original = nuevos.has(ruta) ? '' : c.originalDe(ruta);
    let actual;
    try { actual = fs.readFileSync(path.resolve(cwd, ruta), 'utf8'); } catch { actual = null; }
    if (original === null || actual === null) { sinLeer.push(ruta); continue; }
    const a = contarPruebas(original, lenguaje);
    const b = contarPruebas(actual, lenguaje);
    const yaDichas = saltadas.length + solas.length + deMenos.length + debiles.length;
    if (marcadas(actual, lenguaje) > marcadas(original, lenguaje)) solas.push(ruta);
    if (b.saltadas > a.saltadas) saltadas.push(`${ruta} (de ${a.saltadas} a ${b.saltadas})`);
    // Al saltar una prueba baja también el número de pruebas activas: se avisa una vez, como saltada
    if (b.pruebas + b.saltadas < a.pruebas + a.saltadas) deMenos.push(`${ruta} (de ${a.pruebas} a ${b.pruebas})`);
    if (b.comprobaciones < a.comprobaciones) debiles.push(`${ruta} (de ${a.comprobaciones} a ${b.comprobaciones})`);
    // Sin nada que contar en contra, aún puede haber cambiado lo que espera
    if (!nuevos.has(ruta) && saltadas.length + solas.length + deMenos.length + debiles.length === yaDichas) tocadas.push(ruta);
  }
  const revisa = 'Puede ser correcto: míralo tú.';
  /** @type {string[]} */
  const avisos = [];
  if (c.borrados.length > 0) avisos.push(`Pruebas borradas: ${lista(c.borrados)}. ${revisa}`);
  if (saltadas.length > 0) avisos.push(`Pruebas saltadas: ${lista(saltadas)}. ${revisa}`);
  if (solas.length > 0) avisos.push(`Pruebas marcadas para ejecutarse solas (only): ${lista(solas)}. Las demás pueden no haberse ejecutado. ${revisa}`);
  if (deMenos.length > 0) avisos.push(`Pruebas de menos: ${lista(deMenos)}. ${revisa}`);
  if (debiles.length > 0) avisos.push(`Pruebas con menos comprobaciones: ${lista(debiles)}. ${revisa}`);
  if (tocadas.length > 0) avisos.push(`Pruebas que ya existían y este cambio modificó: ${lista(tocadas)}. Mira si lo que esperan sigue siendo lo correcto.`);
  if (instantaneas.length > 0) avisos.push(`Pruebas con el resultado esperado regenerado (instantáneas): ${lista(instantaneas)}. Mira si el nuevo es el correcto.`);
  if (sinLeer.length > 0) avisos.push(`Pruebas sin comparar con ${referencia}: ${lista(sinLeer)}.`);
  return avisos;
}
