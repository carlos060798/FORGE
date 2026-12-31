// @ts-check
/**
 * ejemplos/formato.js — «Con esto tiene que salir esto», en un archivo que se lee sin saber programar (spec 2026-12-29-ejemplos-acordados)
 *
 * Un archivo por cosa acordada, `.sdd/ejemplos/<nombre>.json`. Una función del proyecto:
 *
 *   { "formato": 1, "que": "El descuento es del 10 %",
 *     "archivo": "src/descuento.js", "funcion": "descuento", "margen": 0.01,
 *     "ejemplos": [ { "entrada": [100], "salida": 90 } ] }
 *
 * O un programa del proyecto, con sus argumentos, lo que se le teclea y su código de salida (0 si no se dice):
 *
 *   { "formato": 1, "que": "Avisa si no hay existencias", "programa": "src/tienda.py",
 *     "ejemplos": [ { "entrada": ["comprar", "0"], "teclado": "s\n", "salida": "No quedan", "codigo": 2 } ] }
 *
 * Son datos: ninguna clave admite código, órdenes ni patrones. Lo que no se reconoce se rechaza entero; un archivo que no se entiende
 * nunca cuenta como cumplido. La huella es de cada ejemplo, no del archivo: añadir otro al lado no toca los ya firmados.
 */

import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { esRutaDePrueba, validarRuta } from '../ciclo/protocolo-archivos.js';
import { leerArchivo } from '../escritura-segura.js';
import { canonico } from '../estado-usuario.js';

export const CARPETA = '.sdd/ejemplos';
export const TOPES = Object.freeze({ archivos: 50, bytes: 32 * 1024, porArchivo: 20, total: 100, texto: 4000, que: 200, profundidad: 8 });
const RE_NOMBRE = /^[a-z0-9][a-z0-9_-]{0,79}\.json$/i;
const RE_FUNCION = /^[\p{L}_$][\p{L}\p{N}_$]{0,99}$/u;
/** Lo que se puede ejecutar, por extensión. */
const LENGUAJE_DE = Object.freeze(/** @type {Record<string, 'node'|'python'>} */ ({ js: 'node', mjs: 'node', cjs: 'node', ts: 'node', mts: 'node', cts: 'node', py: 'python' }));

/** @typedef {null|boolean|number|string|any[]|Record<string, any>} Valor */
/** @typedef {{ en: string, que: string, codigo: string, funcion: string|null, entrada: Valor[], teclado: string, salida: Valor, fin: number, margen: number, interprete: 'node'|'python', id: string }} Ejemplo
 *   `en`: el archivo del ejemplo; `codigo`: el del proyecto; `fin`: código de salida esperado; `id`: huella de todo lo acordado */

/** @param {string} ruta @returns {'node'|'python'|null} */
export const interpreteDe = (ruta) => LENGUAJE_DE[/\.([a-z]+)$/i.exec(ruta)?.[1].toLowerCase() ?? ''] ?? null;

/** Un dato sencillo y exacto, o el motivo por el que no lo es. @param {unknown} v @param {number} [prof] @returns {string|null} */
export function problemaDeValor(v, prof = 0) {
  if (prof > TOPES.profundidad) return 'está demasiado anidado';
  if (v === null || typeof v === 'boolean') return null;
  // Por encima de esto dos números distintos se leen iguales
  if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER ? null : 'lleva un número demasiado grande para compararlo con exactitud';
  if (typeof v === 'string') return v.length <= TOPES.texto ? null : `lleva un texto de más de ${TOPES.texto} caracteres`;
  for (const x of Array.isArray(v) ? v : Object.values(/** @type {object} */ (v))) { const p = problemaDeValor(x, prof + 1); if (p) return p; }
  return null;
}

/** @param {any} o @param {string[]} admitidas @param {string} donde */
function soloEstas(o, admitidas, donde) {
  if (o === null || typeof o !== 'object' || Array.isArray(o)) throw new Error(`${donde} tiene que ser un objeto { … }`);
  const sobra = Object.keys(o).find((c) => !admitidas.includes(c));
  if (sobra !== undefined) throw new Error(`${donde} lleva «${sobra.slice(0, 40)}», que no se admite`);
}

/**
 * @param {string} cwd @param {string} texto @param {string} en  archivo del que sale
 * @returns {Ejemplo[]} lanza con el motivo si algo no vale
 */
export function leerTexto(cwd, texto, en) {
  let j;
  try { j = JSON.parse(texto.replace(/^\uFEFF/, '')); } catch { throw new Error('no es un JSON válido'); }
  soloEstas(j, ['formato', 'que', 'archivo', 'funcion', 'programa', 'margen', 'ejemplos'], 'el archivo');
  if (j.formato !== 1) throw new Error('su «formato» tiene que ser 1');
  if (typeof j.que !== 'string' || !/\p{L}{2}/u.test(j.que) || j.que.length > TOPES.que || /[\p{Cc}\p{Cf}]/u.test(j.que)) throw new Error(`necesita en «que» una frase de una línea que diga qué se acordó (máximo ${TOPES.que} caracteres)`);
  const esPrograma = j.programa !== undefined;
  if (esPrograma === (j.archivo !== undefined) || (j.archivo === undefined) !== (j.funcion === undefined)) throw new Error('necesita «archivo» y «funcion», o bien «programa»');
  const codigo = esPrograma ? j.programa : j.archivo;
  const v = typeof codigo === 'string' && !/[\p{Cc}\p{Cf}]/u.test(codigo) ? validarRuta(cwd, codigo) : { ok: false };
  if (v.ok === false) throw new Error(`«${esPrograma ? 'programa' : 'archivo'}» tiene que ser un archivo de código del proyecto, con su ruta relativa`);
  const ruta = /** @type {any} */ (v).rutaPosix;
  if (esRutaDePrueba(ruta)) throw new Error('apunta a un archivo de pruebas y tiene que apuntar al código');
  const interprete = interpreteDe(ruta);
  if (interprete === null) throw new Error('solo se pueden comprobar archivos de JavaScript, TypeScript (.js, .mjs, .cjs, .ts, .mts, .cts) y Python (.py)');
  if (!esPrograma && (typeof j.funcion !== 'string' || !RE_FUNCION.test(j.funcion))) throw new Error('«funcion» tiene que ser el nombre de una función, sin paréntesis');
  const margen = j.margen ?? 0;
  if (typeof margen !== 'number' || !(margen >= 0) || !Number.isFinite(margen) || (esPrograma && j.margen !== undefined)) throw new Error('«margen» tiene que ser un número de 0 en adelante, y solo vale con una función');
  if (!Array.isArray(j.ejemplos) || j.ejemplos.length === 0 || j.ejemplos.length > TOPES.porArchivo) throw new Error(`necesita entre 1 y ${TOPES.porArchivo} «ejemplos»`);
  return j.ejemplos.map((/** @type {any} */ e, /** @type {number} */ i) => {
    const donde = `el ejemplo ${i + 1}`;
    soloEstas(e, esPrograma ? ['entrada', 'teclado', 'salida', 'codigo'] : ['entrada', 'salida'], donde);
    if (!Array.isArray(e.entrada) || e.salida === undefined) throw new Error(`${donde} necesita «entrada» (una lista entre corchetes) y «salida»`);
    const malo = problemaDeValor(e.entrada) ?? problemaDeValor(e.salida) ?? problemaDeValor(e.teclado ?? '');
    if (malo) throw new Error(`${donde} ${malo}`);
    if (esPrograma && (e.entrada.some((/** @type {unknown} */ x) => typeof x !== 'string' || x.includes('\0')) || typeof e.salida !== 'string' || typeof (e.teclado ?? '') !== 'string')) throw new Error(`${donde} es de un programa: su entrada, su teclado y su salida son textos entre comillas`);
    const fin = e.codigo ?? 0;
    if (!Number.isInteger(fin) || fin < 0 || fin > 255) throw new Error(`${donde} tiene un «codigo» que no es un número de 0 a 255`);
    const x = { que: j.que, codigo: ruta, funcion: esPrograma ? null : j.funcion, entrada: e.entrada, teclado: e.teclado ?? '', salida: e.salida, fin, margen };
    return { en, ...x, interprete, id: createHash('sha256').update(canonico(x)).digest('hex') };
  });
}

/**
 * Todos los ejemplos del proyecto. No sigue enlaces.
 * @param {string} cwd
 * @returns {{ ejemplos: Ejemplo[], errores: { en: string, motivo: string }[] }}
 */
export function leerEjemplos(cwd) {
  /** @type {Ejemplo[]} */ const ejemplos = [];
  /** @type {{ en: string, motivo: string }[]} */ const errores = [];
  let nombres;
  try { nombres = readdirSync(join(cwd, CARPETA)).sort(); } catch (e) {
    if (/** @type {any} */ (e)?.code !== 'ENOENT') errores.push({ en: CARPETA, motivo: 'no se puede leer la carpeta' });
    return { ejemplos, errores };
  }
  if (nombres.length > TOPES.archivos) return { ejemplos, errores: [{ en: CARPETA, motivo: `hay más de ${TOPES.archivos} archivos` }] };
  for (const nombre of nombres) {
    const en = `${CARPETA}/${nombre.replace(/[\p{Cc}\p{Cf}]/gu, '?')}`;
    try {
      if (!RE_NOMBRE.test(nombre)) throw new Error('solo puede haber archivos .json con letras sin tilde, números y guiones en el nombre');
      const texto = leerArchivo(cwd, join(cwd, CARPETA, nombre), { maxBytes: TOPES.bytes });
      if (texto === null) throw new Error('no se puede leer');
      ejemplos.push(...leerTexto(cwd, texto, en));
    } catch (e) { errores.push({ en, motivo: e instanceof Error ? e.message : String(e) }); }
  }
  if (ejemplos.length > TOPES.total) return { ejemplos: [], errores: [...errores, { en: CARPETA, motivo: `hay más de ${TOPES.total} ejemplos` }] };
  /** @type {Map<string, Ejemplo>} */ const vistos = new Map();
  for (const e of ejemplos) {
    const clave = canonico([e.codigo, e.funcion, e.entrada, e.teclado]);
    const otro = vistos.get(clave);
    if (otro && canonico([otro.salida, otro.fin]) !== canonico([e.salida, e.fin])) errores.push({ en: e.en, motivo: `se contradice con otro ejemplo de ${otro.en}: la misma entrada (${llamada(e)}) no puede dar dos resultados` });
    vistos.set(clave, e);
  }
  return { ejemplos, errores };
}

const recorta = (/** @type {string} */ t, max = 160) => (t.length > max ? `${t.slice(0, max - 1)}…` : t).replace(/[\p{Cc}\p{Cf}]/gu, ' ');

/** Un valor en una línea: los textos, entre comillas. @param {unknown} v */
export const enTexto = (v) => recorta(JSON.stringify(v) ?? 'nada');

/** Lo que se ejecuta: `descuento(100)` o `src/tienda.py comprar 0`. @param {Ejemplo} e */
export function llamada(e) {
  if (e.funcion !== null) return recorta(`${e.funcion}(${e.entrada.map((x) => JSON.stringify(x)).join(', ')})`);
  return recorta(`${e.codigo}${e.entrada.map((x) => ` ${/^[\w./:=-]+$/.test(String(x)) ? x : JSON.stringify(x)}`).join('')}${e.teclado ? ` (tecleando ${JSON.stringify(e.teclado)})` : ''}`);
}

/** Lo que tiene que salir. @param {Ejemplo} e */
export const loEsperado = (e) => `${enTexto(e.salida)}${e.margen > 0 ? ` (con un margen de ${e.margen})` : ''}${e.funcion === null && e.fin !== 0 ? ` y terminar con el código ${e.fin}` : ''}`;

/**
 * ¿Es lo acordado? Sin conversiones: 90 no es "90". El margen solo afecta a los números.
 * @param {unknown} a @param {unknown} b @param {number} [margen] @returns {boolean}
 */
export function iguales(a, b, margen = 0) {
  if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) <= margen;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [ka, kb] = [Object.keys(a), Object.keys(b)];
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && iguales(/** @type {any} */ (a)[k], /** @type {any} */ (b)[k], margen));
}

/** Lo que escribe un programa, sin contar los finales de línea de Windows ni los saltos del final. @param {string} t */
export const textoDePrograma = (t) => t.replace(/\r\n/g, '\n').replace(/\n+$/, '');
