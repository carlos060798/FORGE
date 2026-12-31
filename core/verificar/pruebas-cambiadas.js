// @ts-check
/**
 * verificar/pruebas-cambiadas.js — ¿El cambio que se juzga borró, saltó o adelgazó pruebas? (paquete de mejoras 2026-12-24)
 *
 * Un cambio puede pasar en verde porque quitó la prueba que lo detenía. Aquí se comparan los archivos de prueba de ahora con los
 * de la referencia, leyendo texto (en un lenguaje que no se sabe contar, solo si se borraron o cambiaron): no se ejecuta nada, no hace falta Docker y no se llama a ningún modelo.
 *
 * Una prueba borrada o saltada es GRAVE: sale además en `graves` y con ella el resultado no es un éxito (./graves.js). Lo demás solo
 * avisa. Quitar una prueba puede ser legítimo, y contar por patrones no entiende el código (una comprobación hecha con una función
 * propia no se cuenta). Que no avise no demuestra que las pruebas valgan.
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
const JS_SALTADAS = /(?<![\w$.])(?:(?:test|it)\.(?:skip|todo)|x(?:it|test))\s*\(/g;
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

/** Un archivo que por su nombre es de pruebas, no una ayuda ni datos de una carpeta `tests/`. */
const NOMBRE_DE_PRUEBA = /(?:^|\/)test[-_.][^/]*$|[-_.](?:test|spec)\.\w+$|_test\.(?:go|py)$|(?:Tests?|Spec|IT)\.\w+$/;

/** @typedef {{ nombre: string, lineas: string[] }} UnaPrueba  `lineas`: sus comprobaciones o, si no se le reconoce ninguna, su cuerpo */

/**
 * La comprobación entera que empieza en `i`: hasta cerrar su paréntesis y los que siguen encadenados (`expect(x).toBe(y)`), aunque
 * ocupe varias líneas o comparta línea con otras. @param {string} tapado @param {number} i @returns {number} dónde termina
 */
function finDeLlamada(tapado, i) {
  let k = tapado.indexOf('(', i);
  while (k !== -1) {
    let nivel = 0;
    for (; k < tapado.length; k++) { if (tapado[k] === '(') nivel++; else if (tapado[k] === ')' && --nivel === 0) break; }
    const sigue = /^\)(?:\s*\.\s*\w+)+\s*\(/.exec(tapado.slice(k, k + 200));
    if (!sigue) return Math.min(k + 1, tapado.length);
    k += sigue[0].length - 1;
  }
  return tapado.length;
}

/**
 * Las pruebas escritas en un archivo, también las saltadas, con lo que comprueba cada una.
 * @param {string} contenido @param {string} lenguaje @returns {UnaPrueba[]}
 */
function pruebasDe(contenido, lenguaje) {
  const p = PATRONES[lenguaje];
  if (!p) return [];
  const texto = contenido.replace(/\r\n/g, '\n');
  const tapado = enmascarar(texto, /** @type {any} */ (lenguaje));
  const js = p === JS;
  const inicios = [...tapado.matchAll(p.pruebas), ...(js ? tapado.matchAll(JS_SALTADAS) : [])].map((m) => ({ i: m.index ?? 0, fin: (m.index ?? 0) + m[0].length, texto: m[0] })).sort((a, b) => a.i - b.i);
  return inicios.map((x, k) => {
    const hasta = inicios[k + 1]?.i ?? texto.length;
    const titulo = js ? /^\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/.exec(texto.slice(x.fin, hasta))?.[2] : /(\w+)\s*\($/.exec(x.texto)?.[1];
    const original = texto.slice(x.i, hasta).split('\n');
    const visible = tapado.slice(x.i, hasta).split('\n');
    // Sin los espacios ni el título: cambiar el nombre o la sangría no es quitar la prueba
    const limpia = (/** @type {number} */ n) => original[n].replace(titulo ?? '\u0000', '').replace(/\s+/g, '');
    const entero = tapado.slice(x.i, hasta);
    const con = js ? [...entero.matchAll(p.comprobaciones)].map((m) => texto.slice(x.i + (m.index ?? 0), x.i + finDeLlamada(entero, m.index ?? 0)).replace(/\s+/g, '')) : visible.flatMap((l, n) => (new RegExp(p.comprobaciones.source, p.comprobaciones.flags.replace('g', '')).test(l) ? [limpia(n)] : []));
    const cuerpo = visible.flatMap((l, n) => (/\w/.test(l) && n > 0 ? [limpia(n)] : []));
    // Sin nada que se reconozca y en una sola línea, vale esa línea
    return { nombre: titulo ?? original[0].slice(x.texto.length).trim().slice(0, 60), lineas: con.length > 0 ? con : cuerpo.length > 0 ? cuerpo : [limpia(0)] };
  });
}

/** Cuántas veces sale cada uno. @param {string[]} l */
function cuenta(l) {
  /** @type {Map<string, number>} */ const m = new Map();
  for (const x of l) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
}

/** @typedef {{ ruta: string, antes: string|null, ahora: string|null }} ArchivoComparado  null: no existía o ya no está */
/** @typedef {{ codigo: 'pruebas_borradas'|'pruebas_saltadas', detalle: string, archivos: string[] }} GraveDePruebas */

/**
 * Compara los archivos de prueba de antes con los de ahora. No lee el disco ni ejecuta nada.
 *
 * Graves: una prueba que ya no está en ningún sitio y una que se salta. Una prueba «ya no está» si falta su nombre en los archivos
 * cambiados y más de la mitad de sus comprobaciones no aparecen en ellos: así no lo son una movida, una a la que se cambió el
 * nombre ni dos que se juntaron. Lo demás se dice y no es grave.
 * @param {ArchivoComparado[]} archivos
 */
export function compararPruebas(archivos) {
  const l = archivos.map((a) => ({ ...a, lenguaje: String(lenguajeDe(a.ruta)), de: a.ruta, nuevo: a.antes === null }))
    .filter((a) => PATRONES[a.lenguaje] !== undefined)
    .map((a) => ({ ...a, viejas: a.antes === null ? [] : pruebasDe(a.antes, a.lenguaje), nuevas: a.ahora === null ? [] : pruebasDe(a.ahora, a.lenguaje) }));
  // Un archivo borrado cuyas pruebas están casi todas en uno nuevo cambió de sitio: se compara con ese
  /** @type {Set<string>} */ const movidos = new Set();
  for (const b of l.filter((a) => a.ahora === null && a.viejas.length > 0)) {
    const nombres = new Set(b.viejas.map((x) => x.nombre));
    const destino = l.find((a) => a.nuevo && a.antes === null && a.lenguaje === b.lenguaje && a.nuevas.filter((x) => nombres.has(x.nombre)).length * 2 >= nombres.size);
    if (!destino) continue;
    destino.antes = b.antes; destino.viejas = b.viejas; destino.de = b.ruta;
    movidos.add(b.ruta);
  }
  const quedan = l.filter((a) => !movidos.has(a.ruta));

  // Lo que hay en total antes y ahora: lo que desaparece de un archivo puede estar en otro
  const nombresAntes = cuenta(quedan.flatMap((a) => a.viejas.map((x) => x.nombre)));
  const nombresAhora = cuenta(quedan.flatMap((a) => a.nuevas.map((x) => x.nombre)));
  const lineasAntes = cuenta(quedan.flatMap((a) => a.viejas.flatMap((x) => x.lineas)));
  const lineasAhora = cuenta(quedan.flatMap((a) => a.nuevas.flatMap((x) => x.lineas)));
  const sigue = (/** @type {UnaPrueba} */ x) => (nombresAhora.get(x.nombre) ?? 0) >= (nombresAntes.get(x.nombre) ?? 0)
    || (x.lineas.length > 0 && x.lineas.filter((t) => (lineasAhora.get(t) ?? 0) >= (lineasAntes.get(t) ?? 0)).length * 2 >= x.lineas.length);

  /** @type {string[]} */ const borrados = [];
  /** @type {{ ruta: string, texto: string }[]} */ const quitadas = [];
  /** @type {{ ruta: string, texto: string }[]} */ const saltadas = [];
  /** @type {string[]} */ const deMenos = [];
  /** @type {string[]} */ const debiles = [];
  /** @type {{ ruta: string, texto: string }[]} */ const solas = [];
  /** @type {string[]} */ const tocadas = [];
  for (const a of quedan) {
    const faltan = a.viejas.filter((x) => !a.nuevas.some((y) => y.nombre === x.nombre) || a.viejas.filter((y) => y.nombre === x.nombre).length > a.nuevas.filter((y) => y.nombre === x.nombre).length).filter((x) => !sigue(x));
    if (a.ahora === null) {
      // Una ayuda o unos datos no son una prueba; un archivo que se llama como una prueba y donde no se reconoce ninguna, sí
      if (faltan.length > 0 || (a.viejas.length === 0 && NOMBRE_DE_PRUEBA.test(a.ruta))) borrados.push(a.ruta);
      continue;
    }
    const x = contarPruebas(a.antes ?? '', a.lenguaje);
    const y = contarPruebas(a.ahora, a.lenguaje);
    const dichas = saltadas.length + solas.length + deMenos.length + debiles.length + quitadas.length;
    if (marcadas(a.ahora, a.lenguaje) > marcadas(a.antes ?? '', a.lenguaje)) solas.push({ ruta: a.ruta, texto: a.ruta });
    if (y.saltadas > x.saltadas) saltadas.push({ ruta: a.ruta, texto: `${a.ruta} (de ${x.saltadas} a ${y.saltadas})` });
    if (faltan.length > 0) quitadas.push({ ruta: a.ruta, texto: `${a.ruta} (${faltan.slice(0, 3).map((f) => `«${f.nombre.slice(0, 80)}»`).join(', ')}${faltan.length > 3 ? ` y ${faltan.length - 3} más` : ''})` });
    // Al saltar una prueba baja también el número de pruebas activas: se avisa una vez, como saltada
    else if (y.pruebas + y.saltadas < x.pruebas + x.saltadas) deMenos.push(`${a.ruta} (de ${x.pruebas} a ${y.pruebas})`);
    if (y.comprobaciones < x.comprobaciones) debiles.push(`${a.ruta} (de ${x.comprobaciones} a ${y.comprobaciones})`);
    // Sin nada que contar en contra, aún puede haber cambiado lo que espera
    if (!a.nuevo && dichas === saltadas.length + solas.length + deMenos.length + debiles.length + quitadas.length) tocadas.push(a.ruta);
  }
  return { borrados, quitadas, saltadas, solas, deMenos, debiles, tocadas };
}

/**
 * Lo que hay que decir de los archivos de prueba que cambiaron desde una referencia. `graves` no depende del texto de los avisos.
 * @param {string} cwd @param {string} referencia
 * @returns {Promise<{ avisos: string[], graves: GraveDePruebas[] }>}
 */
export async function revisarPruebas(cwd, referencia) {
  const c = await cambiosDesde(cwd, referencia, { esValida: esPrueba, conAusentes: true });
  // La referencia ya se validó al preparar el rojo o la mutación: si aquí falla, se dice, no se calla
  if (c.ok === false) return { avisos: [`Pruebas sin comparar con ${referencia}: ${c.error}`], graves: [] };
  const nuevos = new Set(c.nuevos);
  /** @type {string[]} */ const instantaneas = [];
  /** @type {string[]} */ const tocadas = [];
  /** @type {string[]} */ const borrados = [];
  /** @type {string[]} */ const datosBorrados = [];
  /** @type {ArchivoComparado[]} */ const comparados = [];
  // Un archivo enorme no se lee: se dice que cambió y que no se comparó
  const sinLeer = [...c.demasiadoGrandes];
  for (const ruta of c.archivos) {
    if (esInstantanea(ruta)) { if (!nuevos.has(ruta)) instantaneas.push(ruta); continue; }
    if (PATRONES[String(lenguajeDe(ruta))] === undefined) { if (!nuevos.has(ruta)) tocadas.push(ruta); continue; }
    const antes = nuevos.has(ruta) ? null : c.originalDe(ruta);
    let ahora;
    try { ahora = fs.readFileSync(path.resolve(cwd, ruta), 'utf8'); } catch { ahora = null; }
    if ((antes === null && !nuevos.has(ruta)) || ahora === null) { sinLeer.push(ruta); continue; }
    comparados.push({ ruta, antes, ahora });
  }
  for (const ruta of c.borrados) {
    const antes = PATRONES[String(lenguajeDe(ruta))] === undefined ? null : c.originalDe(ruta);
    if (antes !== null) comparados.push({ ruta, antes, ahora: null });
    else (NOMBRE_DE_PRUEBA.test(ruta) && !esInstantanea(ruta) ? borrados : datosBorrados).push(ruta);
  }
  const r = compararPruebas(comparados);
  borrados.push(...r.borrados);
  for (const x of comparados) if (x.ahora === null && !r.borrados.includes(x.ruta) && contarPruebas(String(x.antes), String(lenguajeDe(x.ruta))).pruebas === 0) datosBorrados.push(x.ruta);
  tocadas.push(...r.tocadas);

  const revisa = 'Puede ser correcto: míralo tú.';
  /** @type {string[]} */ const avisos = [];
  /** @type {GraveDePruebas[]} */ const graves = [];
  const grave = (/** @type {GraveDePruebas['codigo']} */ codigo, /** @type {string} */ detalle, /** @type {string[]} */ archivos) => { const frase = `${detalle}. ${revisa}`; graves.push({ codigo, detalle: frase, archivos }); avisos.push(frase); };
  const textos = (/** @type {{ texto: string }[]} */ l) => lista(l.map((x) => x.texto));
  const rutas = (/** @type {{ ruta: string }[]} */ l) => l.map((x) => x.ruta);
  if (borrados.length > 0) grave('pruebas_borradas', `Pruebas borradas: ${lista(borrados)}`, borrados);
  if (r.quitadas.length > 0) grave('pruebas_borradas', `Pruebas quitadas: ${textos(r.quitadas)}`, rutas(r.quitadas));
  if (r.saltadas.length > 0) grave('pruebas_saltadas', `Pruebas saltadas: ${textos(r.saltadas)}`, rutas(r.saltadas));
  if (r.solas.length > 0) grave('pruebas_saltadas', `Pruebas marcadas para ejecutarse solas (only): ${textos(r.solas)}. Las demás pueden no haberse ejecutado`, rutas(r.solas));
  if (r.deMenos.length > 0) avisos.push(`Pruebas de menos: ${lista(r.deMenos)}. Lo que comprobaban sigue estando en lo que cambió. ${revisa}`);
  if (r.debiles.length > 0) avisos.push(`Pruebas con menos comprobaciones: ${lista(r.debiles)}. ${revisa}`);
  if (tocadas.length > 0) avisos.push(`Pruebas que ya existían y este cambio modificó: ${lista(tocadas)}. Mira si lo que esperan sigue siendo lo correcto.`);
  if (instantaneas.length > 0) avisos.push(`Pruebas con el resultado esperado regenerado (instantáneas): ${lista(instantaneas)}. Mira si el nuevo es el correcto.`);
  if (datosBorrados.length > 0) avisos.push(`Archivos de ayuda o datos de las pruebas borrados: ${lista(datosBorrados)}.`);
  if (sinLeer.length > 0) avisos.push(`Pruebas sin comparar con ${referencia}: ${lista(sinLeer)}.`);
  return { avisos, graves };
}
