// @ts-check
/**
 * pasos.js — Qué hay que hacer en la pantalla para comprobar un criterio, escrito en un formato pequeño y cerrado
 *
 * Un archivo por criterio, `tests/navegador/CA-001-01.json`. Va en `tests/` a propósito: el motor ya impide que quien programa
 * escriba ahí, así que los pasos los pone quien prueba. Son datos: no hay forma de meter código, selectores ni direcciones de fuera.
 *
 *   { "criterio": "CA-001-01", "pasos": [
 *     { "abrir": "/" },
 *     { "escribir": "Comprar pan {unico}", "en": "Nueva tarea" },
 *     { "pulsar": "Guardar" },
 *     { "esperar_texto": "Guardado" },
 *     { "recargar": true },
 *     { "comprobar_texto": "Comprar pan {unico}" },
 *     { "capturar": "después de recargar" } ] }
 *
 * `{unico}` se cambia por unas letras distintas en cada ejecución: así un dato de otra vez no se confunde con el de ahora.
 * Lo que unos pasos no pueden demostrar se dice antes de ejecutarlos (`debilidad`): nunca acaban en verde.
 */

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { leerArchivo } from '../escritura-segura.js';
import { esRutaDePrueba } from '../ciclo/protocolo-archivos.js';

export const CARPETAS = Object.freeze(['tests/navegador', 'test/navegador']);
export const TOPES = Object.freeze({ archivos: 50, bytes: 32 * 1024, pasos: 40, texto: 500, nombre: 120, capturas: 5 });
const RE_ARCHIVO = /^(CA-\d{3}-\d{2})\.json$/;

/** ¿Es un archivo de pasos? Citar un criterio ahí no es una prueba automática. @param {string} ruta */
export const esArchivoDePasos = (ruta) => CARPETAS.some((c) => ruta.startsWith(`${c}/`) && RE_ARCHIVO.test(ruta.slice(c.length + 1)));

/** @typedef {{ accion: 'abrir'|'pulsar'|'esperar_texto'|'comprobar_texto'|'capturar', valor: string } | { accion: 'escribir', valor: string, en: string } | { accion: 'recargar' }} Paso */
/** @typedef {{ criterio: string, archivo: string, pasos: Paso[], debilidad: string|null } | { criterio: string, archivo: string, error: string }} Guion */

/** Una ruta dentro de la aplicación. @param {string} r */
const rutaPropia = (r) => /^\/(?![/\\])[^\\\s\p{Cc}]*$/u.test(r) && r.length <= TOPES.texto;

/** @param {unknown} crudo @param {number} n @returns {Paso} */
function leerPaso(crudo, n) {
  const mal = (/** @type {string} */ m) => new Error(`el paso ${n} ${m}`);
  if (crudo === null || typeof crudo !== 'object' || Array.isArray(crudo)) throw mal('no es un paso');
  const claves = Object.keys(crudo);
  const p = /** @type {Record<string, unknown>} */ (crudo);
  const accion = claves.find((c) => ['abrir', 'escribir', 'pulsar', 'recargar', 'esperar_texto', 'comprobar_texto', 'capturar'].includes(c));
  if (accion === undefined) throw mal(`no es de los admitidos (abrir, escribir, pulsar, recargar, esperar_texto, comprobar_texto, capturar)`);
  const sobra = claves.find((c) => c !== accion && !(accion === 'escribir' && c === 'en'));
  if (sobra !== undefined) throw mal(`lleva «${sobra.slice(0, 40)}», que no se admite`);
  if (accion === 'recargar') {
    if (p.recargar !== true) throw mal('tiene que ser "recargar": true');
    return { accion };
  }
  const texto = (/** @type {string} */ c, /** @type {number} */ max) => {
    const v = p[c];
    if (typeof v !== 'string' || v.trim() === '' || v.length > max || /[\p{Cc}]/u.test(v)) throw mal(`necesita un texto de una línea en «${c}» (máximo ${max} caracteres)`);
    return v;
  };
  if (accion === 'escribir') return { accion, valor: texto('escribir', TOPES.texto), en: texto('en', TOPES.nombre) };
  const valor = texto(accion, ['pulsar', 'capturar'].includes(accion) ? TOPES.nombre : TOPES.texto);
  if (accion === 'abrir' && !rutaPropia(valor)) throw mal('abre algo que no es una página de la aplicación: usa una ruta que empiece por «/»');
  return { accion: /** @type {any} */ (accion), valor };
}

/** El criterio habla de algo que tiene que seguir ahí después. */
const RE_PERDURA = /\b(?:guard|conserv|persist|recarg|perdur|permanec|recuerd|record)|no se pierd|vuelv\p{L}* a (?:abrir|entrar)|sigu\p{L}* (?:ahí|estando|guardad)/iu;

/**
 * Por qué estos pasos, aunque salgan bien, no demuestran el criterio; null si pueden hacerlo.
 * @param {Paso[]} pasos @param {string} criterio  el texto del criterio
 */
export function debilidadDe(pasos, criterio) {
  const ultimo = (/** @type {string} */ a) => pasos.map((p) => p.accion).lastIndexOf(/** @type {any} */ (a));
  if (ultimo('comprobar_texto') === -1) return 'los pasos no comprueban nada al final (falta comprobar_texto)';
  if (ultimo('comprobar_texto') < Math.max(ultimo('recargar'), ultimo('escribir'), ultimo('pulsar'))) return 'después del último cambio los pasos no comprueban nada';
  if (ultimo('recargar') < Math.max(ultimo('escribir'), ultimo('pulsar')) && RE_PERDURA.test(criterio)) return 'el criterio pide que algo se conserve y los pasos no recargan la página después de cambiarlo';
  return null;
}

/** @param {string} texto @param {string} id @param {string} criterio @returns {{ pasos: Paso[], debilidad: string|null }} */
export function leerPasos(texto, id, criterio) {
  let j;
  try { j = JSON.parse(texto.replace(/^\uFEFF/, '')); } catch { throw new Error('no es un JSON válido'); }
  if (j === null || typeof j !== 'object' || Array.isArray(j)) throw new Error('no es un objeto');
  const sobra = Object.keys(j).find((c) => !['criterio', 'pasos'].includes(c));
  if (sobra !== undefined) throw new Error(`lleva «${sobra.slice(0, 40)}», que no se admite`);
  if (j.criterio !== id) throw new Error(`su «criterio» tiene que ser ${id}, como el nombre del archivo`);
  if (!Array.isArray(j.pasos) || j.pasos.length === 0 || j.pasos.length > TOPES.pasos) throw new Error(`necesita entre 1 y ${TOPES.pasos} pasos`);
  const pasos = j.pasos.map((/** @type {unknown} */ p, /** @type {number} */ i) => leerPaso(p, i + 1));
  if (pasos[0].accion !== 'abrir') throw new Error('el primer paso tiene que ser abrir');
  if (pasos.filter((/** @type {Paso} */ p) => p.accion === 'capturar').length > TOPES.capturas) throw new Error(`pide más de ${TOPES.capturas} capturas`);
  return { pasos, debilidad: debilidadDe(pasos, criterio) };
}

/**
 * Los guiones de pasos del proyecto, por criterio. No sigue enlaces. Solo cuentan los de criterios de la especificación.
 * @param {string} cwd @param {Map<string, string>} criterios  identificador → texto
 * @returns {Map<string, Guion>}
 */
export function guionesDelProyecto(cwd, criterios) {
  /** @type {Map<string, Guion>} */ const salida = new Map();
  for (const carpeta of CARPETAS) {
    let nombres;
    try { nombres = readdirSync(join(cwd, carpeta)).sort(); } catch { continue; }
    for (const nombre of nombres) {
      const id = RE_ARCHIVO.exec(nombre)?.[1];
      const archivo = `${carpeta}/${nombre}`;
      const criterio = id === undefined ? undefined : criterios.get(id);
      if (id === undefined || criterio === undefined || salida.has(id) || salida.size >= TOPES.archivos || !esRutaDePrueba(archivo)) continue;
      try {
        const texto = leerArchivo(cwd, join(cwd, archivo), { maxBytes: TOPES.bytes });
        if (texto === null) throw new Error('no se puede leer');
        salida.set(id, { criterio: id, archivo, ...leerPasos(texto, id, criterio) });
      } catch (e) { salida.set(id, { criterio: id, archivo, error: e instanceof Error ? e.message : String(e) }); }
    }
  }
  return salida;
}
