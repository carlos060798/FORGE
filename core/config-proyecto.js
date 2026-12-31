// @ts-check
/**
 * config-proyecto.js — El TEXTO de `.sdd/sdd.config.yaml`, antes de que lo interprete nadie
 * (spec 2026-12-04-configuracion-que-no-se-ignora).
 *
 * Fragua no trae un analizador YAML: cada sección tiene su lector por líneas. Un lector así tiene un modo de fallo
 * peligroso: lo que no reconoce no existe. Aquí está lo común a todos para que eso no pase con las secciones que
 * el motor lee:
 *   1. lo que solo cambia la forma (marca de orden de bytes, finales de línea, UTF-16 con marca, comillas en el
 *      nombre de una sección) se normaliza;
 *   2. lo que podría esconder una sección o una exigencia detiene la orden, con la línea y lo que hay que escribir;
 *   3. un archivo que existe y no se puede leer no equivale a «no hay archivo».
 * No es un validador de YAML: solo mira lo que puede hacer desaparecer algo sin avisar.
 */

import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { raizDeSdd } from './copia/raiz.js';

export const ARCHIVO_CONFIG = '.sdd/sdd.config.yaml';

/** Secciones de primer nivel que tienen lector en el motor. */
export const SECCIONES_DEL_MOTOR = Object.freeze([
  'modo', 'motor', 'sandbox', 'presupuesto', 'protecciones', 'puertas', 'perfiles', 'llm', 'modelos', 'precios', 'integraciones', 'revision',
]);
const PROTEGIDAS = new Set(SECCIONES_DEL_MOTOR);

/** Las que protegen: además de la forma, no se deja pasar un nombre casi igual (spec segunda-ronda-configuracion-y-forzados). */
const QUE_PROTEGEN = Object.freeze(['sandbox', 'modo', 'protecciones', 'puertas', 'presupuesto', 'revision']);
/** El singular o el plural equivocado de cada una. Solo cuentan si abren un bloque: «puerta: 8080» es un dato del usuario. */
const OTRO_NUMERO = Object.freeze(/** @type {Record<string, string>} */ ({
  sandboxes: 'sandbox', sandboxs: 'sandbox', modos: 'modo', proteccion: 'protecciones', puerta: 'puertas', presupuestos: 'presupuesto',
  revisiones: 'revision', revisions: 'revision',
}));

/** Claves que, colgadas de una sección que está dentro de otra, parecen exigir algo que nadie leería. */
const SOLO_EN_PRIMER_NIVEL = Object.freeze({
  sandbox: /^requerido$/,
  modo: /^(?:riesgo|datos)$/,
  puertas: /^(?:tipos|linter|seguridad|cobertura)$/,
  presupuesto: /^(?:tope_usd|sin_precio)$/,
  llm: /^(?:provider|base_url)$/,
  perfiles: /^(?:planner|qa|coder)_/,
  revision: /^(?:modo|pasos)$/,
});

/** Un valor que es un texto en bloque (`|` o `>`): lo que dice está en las líneas siguientes. */
export const VALOR_EN_BLOQUE = /^\s*(?:[&!]\S*\s+)*[|>][0-9+-]*\s*(?:#.*)?$/;

const INVISIBLES = /[\u00AD\u180E\u200B-\u200F\u2060-\u2064\uFEFF]/g;
const MARGEN = /^[\s\u00AD\u180E\u200B-\u200F\u2060-\u2064\uFEFF]*/;

export class ErrorConfig extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorConfig';
  }
}

/** @param {number} i línea, empezando en 0 @param {string} mensaje */
export const errorEnLinea = (i, mensaje) => new ErrorConfig(`${ARCHIVO_CONFIG}, línea ${i + 1}: ${mensaje}`);

/**
 * UTF-8 (con o sin marca) o UTF-16 con marca (el «Unicode» del Bloc de notas y `Out-File` de PowerShell 5.1).
 * @param {Buffer} b
 */
export function decodificarTexto(b) {
  let texto;
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) texto = b.subarray(2).toString('utf16le');
  else if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) texto = Buffer.from(b.subarray(2, b.length - (b.length % 2))).swap16().toString('utf16le');
  else texto = b.toString('utf8');
  return texto.replace(/^\uFEFF+/, '');
}

/** @param {string} ruta ¿No hay nada con ese nombre? Un enlace roto o una carpeta SÍ son algo. */
function noHayNada(ruta) {
  try { lstatSync(ruta); return false; } catch (e) { return /** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT'; }
}

/** @param {string} cwd Sin el archivo, pero con otro de nombre casi igual: es un nombre equivocado, no un proyecto sin configuración. */
function exigirNombreExacto(cwd) {
  let nombres;
  try { nombres = readdirSync(join(cwd, '.sdd')); } catch { return; }
  const parecido = nombres.find((n) => /^sdd\.config\.ya?ml(?:\.txt)?$/i.test(n));
  if (parecido !== undefined) {
    throw new ErrorConfig(`Hay un .sdd/${parecido} y Fragua lee ${ARCHIVO_CONFIG}: renómbralo (o bórralo si ya no vale). Con ese nombre no se leería nada de lo que pide.`);
  }
}

/**
 * Texto de `<cwd>/.sdd/sdd.config.yaml`; `''` solo si no existe. Cualquier otra imposibilidad de leerlo es un error.
 * En una copia de trabajo manda la configuración de la persona, la que firmó, no la que trajo Git.
 * @param {string} carpeta
 */
export function leerTextoDeConfig(carpeta) {
  const cwd = raizDeSdd(carpeta);
  const ruta = join(cwd, '.sdd', 'sdd.config.yaml');
  let datos;
  try { datos = readFileSync(ruta); } catch (e) {
    if (!noHayNada(ruta)) {
      throw new ErrorConfig(`${ARCHIVO_CONFIG} existe pero no se puede leer (${/** @type {NodeJS.ErrnoException} */ (e).code ?? 'error'}). Sin leerlo no se sabe qué exige el proyecto: corrige sus permisos, o quita la carpeta o el enlace roto que ocupa su sitio.`);
    }
    exigirNombreExacto(cwd);
    return '';
  }
  return decodificarTexto(datos);
}

/**
 * Quita lo que cambia la forma y no el significado: marcas de orden de bytes iniciales, finales de línea CRLF o CR
 * y comillas alrededor de un nombre sencillo en la primera columna.
 * @param {string} texto
 */
export function normalizarYaml(texto) {
  const t = String(texto ?? '').replace(/^\uFEFF+/, '').replace(/\r\n?/g, '\n');
  if (t.includes('\u0000')) {
    throw new ErrorConfig(`${ARCHIVO_CONFIG} no está en una codificación que Fragua lea (tiene bytes nulos, como un UTF-16 sin marca). Guárdalo como UTF-8.`);
  }
  const raro = /[\u0085\u2028\u2029]/.exec(t);
  if (raro) throw errorEnLinea(t.slice(0, raro.index).split('\n').length - 1, 'lleva un separador de línea que Fragua no lee (U+0085, U+2028 o U+2029). Cámbialo por un salto de línea normal.');
  return t.replace(/^(["'])([A-Za-z_][\w.-]*)\1(?=[ \t]*:)/gm, '$2');
}

/**
 * ¿Queda el valor entero en su línea? Si es así, nada sangrado puede colgar de esa clave. No lo es un valor vacío, un
 * texto en bloque, unas llaves o corchetes, un ancla suelta o unas comillas que se cierran más abajo.
 * @param {string} valor  lo que sigue a «clave:»
 */
function terminaEnSuLinea(valor) {
  const v = valor.trim().replace(/^(?:[&!]\S*(?:\s+|$))+/, ''); // las anclas y etiquetas no son el valor
  if (v === '' || v[0] === '#' || VALOR_EN_BLOQUE.test(v)) return false;
  if (v[0] === '"') return /^"(?:[^"\\]|\\.)*"/.test(v);
  if (v[0] === "'") return /^'(?:[^']|'')*'/.test(v);
  if (v[0] !== '[' && v[0] !== '{') return true;
  let abiertas = 0;
  for (const c of v.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '').replace(/\s#.*$/, '')) {
    if (c === '[' || c === '{') abiertas++;
    else if (c === ']' || c === '}') abiertas--;
  }
  return abiertas === 0;
}

/** El nombre sin lo que lo disfraza: caracteres invisibles, espacios, comillas y mayúsculas. @param {string} s */
const sinAdornos = (s) => s.replace(INVISIBLES, '').trim().replace(/^(["'])(.*)\1$/, '$2').trim().toLowerCase();

/** El nombre ya sin adornos, además sin tildes. @param {string} s */
const sinTildes = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');

/**
 * La sección que protege a la que se parece un nombre que no es el suyo: con tilde o con guiones, o en el singular o el
 * plural equivocado si abre un bloque. `null`: no se parece a ninguna.
 * @param {string} nombre  sin adornos (ver `sinAdornos`) @param {boolean} abreBloque
 * @returns {string|null}
 */
function seccionParecida(nombre, abreBloque) {
  const llano = sinTildes(nombre).replace(/[-_ ]/g, '');
  if (QUE_PROTEGEN.includes(llano)) return llano === nombre ? null : llano;
  return abreBloque && Object.hasOwn(OTRO_NUMERO, llano) ? OTRO_NUMERO[llano] : null;
}

/** ¿Empieza aquí un bloque de claves (nada en la línea, o unas llaves)? @param {string} valor lo que sigue a «clave:» */
const abreUnBloque = (valor) => /^\s*(?:[&!]\S*\s*)*(?:\{.*|(?:#.*)?)$/.test(valor);

/** @param {number} i @param {string} escrito @param {string} seccion */
const errorDeNombre = (i, escrito, seccion) => errorEnLinea(i, `«${escrito.slice(0, 40)}:» no se lee: la sección se llama «${seccion}:», tal cual, en minúsculas, sin tildes y sin otros caracteres. Corrige el nombre (si es un dato tuyo, llámalo de otra forma).`);

/** @param {number} i @param {string} clave @param {string} valor @param {{ sangria: number, clave: string }|undefined} padre @param {string} raiz  la sección de primer nivel */
function comprobarAnidada(i, clave, valor, padre, raiz) {
  const sinComentario = valor.replace(/(?:^|\s)#.*$/, '');
  const llana = sinTildes(clave);
  // `revision:` bajo `motor:`, o en cualquier otro sitio con un modo de revisión, quedaría desactivada sin aviso (spec
  // 2026-12-05-guardian-tercera-ronda, CA-007-01). Un dato propio con otro valor (`proyecto.revision: 2`) sigue valiendo.
  const modo = sinComentario.trim().replace(/^(["'])(.*)\1$/, '$2').trim();
  if (/^revisi(?:on|ones|ons)$/.test(llana) && raiz !== 'revision' && (sinTildes(raiz) === 'motor' || /^(?:informar|exigir)$/i.test(modo))) {
    throw errorEnLinea(i, `«${clave.slice(0, 40)}:» está dentro de «${raiz.slice(0, 40)}:» y ahí no se lee: la revisión quedaría desactivada. Escribe «revision:» en la primera columna y debajo, con dos espacios, «modo: informar» o «modo: exigir».`);
  }
  if ((clave === 'sandbox' && /requerido/i.test(sinComentario)) || /^sandbox[._-]requerido$/.test(llana)) {
    throw errorEnLinea(i, 'la exigencia de aislamiento está dentro de otra sección y ahí no se lee. Escribe «sandbox:» en la primera columna y debajo, con dos espacios, «requerido: true».');
  }
  const revisionEnLinea = /^revisi(?:on|ones|ons)$/.test(llana) && /^\s*(?:[&!]\S*\s+)*\{.*\b(?:modo|pasos)\b["']?\s*:/.test(sinComentario);
  if (revisionEnLinea || /^revisi(?:on|ones|ons)[._-](?:modo|pasos)$/.test(llana)) {
    throw errorEnLinea(i, 'la revisión está dentro de otra sección y ahí no se lee: quedaría desactivada. Escribe «revision:» en la primera columna y debajo, con dos espacios, «modo: informar» o «modo: exigir».');
  }
  if (!padre) return;
  // «Revisión:» anidada es la misma equivocación que «revision:» anidada
  const llano = sinTildes(padre.clave);
  const seccion = QUE_PROTEGEN.includes(llano) ? llano : /^revisi(?:ones|ons)$/.test(llano) ? 'revision' : padre.clave;
  const regla = /** @type {Record<string, RegExp|undefined>} */ (SOLO_EN_PRIMER_NIVEL)[seccion];
  if (regla?.test(clave)) {
    throw errorEnLinea(i, `«${padre.clave}.${clave.slice(0, 40)}» está dentro de otra sección (o sangrada) y ahí no se lee. Escribe «${seccion}:» en la primera columna y debajo, con dos espacios, la clave.`);
  }
}

/**
 * Ninguna sección que el motor lee puede estar escrita de forma que su lector no la vea.
 * @param {string} yaml  ya normalizado
 */
export function comprobarEstructura(yaml) {
  const lineas = yaml.split('\n');
  /** @type {Map<string, number>} */ const vistas = new Map();
  /** @type {{ protegida: boolean, nombre: string }|null} sección de primer nivel en curso */ let actual = null;
  /** @type {{ sangria: number, clave: string }[]} claves de las que cuelga la línea en curso */ let pila = [];
  let bloque = -1; // sangría de la clave cuyo texto en bloque se está saltando; -1: ninguno
  /** @type {string|null} clave de primer nivel ajena al motor que ya tiene su valor entero */ let cerrada = null;

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (linea.trim() === '') continue;
    const margen = /** @type {RegExpExecArray} */ (MARGEN.exec(linea))[0];
    if (bloque >= 0) {
      if (margen.length > bloque) continue;
      bloque = -1;
    }
    const cuerpo = linea.slice(margen.length);
    if (cuerpo === '' || cuerpo.startsWith('#')) continue;
    if (/[^ \t]/.test(margen)) throw errorEnLinea(i, 'empieza con un carácter invisible (un espacio duro o de ancho cero) que no cuenta como sangría. Bórralo y usa espacios normales.');

    if (margen !== '') {
      if (actual === null) throw errorEnLinea(i, 'está sangrada y no cuelga de ninguna sección: las secciones empiezan en la primera columna. Así no se leería nada de lo que hay debajo.');
      while (pila.length > 0 && pila[pila.length - 1].sangria >= margen.length) pila.pop();
      const m = /^(?:-[ \t]+)?([^:#]+?)[ \t]*:(.*)$/.exec(cuerpo);
      if (m) {
        const clave = sinAdornos(m[1]);
        if (cerrada !== null && pila.length === 0 && /^(?:\s|$)/.test(m[2])) {
          throw errorEnLinea(i, `está sangrada debajo de «${cerrada.slice(0, 40)}:», que ya tiene su valor: no pertenece a ninguna sección y no se leería. Súbela junto a las claves de su sección (puede que esa línea se haya metido en medio).`);
        }
        comprobarAnidada(i, clave, m[2], pila[pila.length - 1], actual.nombre);
        pila.push({ sangria: margen.length, clave });
        if (VALOR_EN_BLOQUE.test(m[2])) bloque = margen.length;
      } else if (cuerpo.startsWith('-') && VALOR_EN_BLOQUE.test(cuerpo.slice(1))) bloque = margen.length;
      continue;
    }

    pila = [];
    cerrada = null;
    if (actual === null && linea.startsWith('%')) continue;
    if (/^(?:---|\.\.\.)(?:[ \t]+#.*)?[ \t]*$/.test(linea)) { actual = null; continue; }
    if (/^(?:---|\.\.\.)[ \t]/.test(linea)) throw errorEnLinea(i, 'lleva contenido detrás de una marca de documento. Deja la marca sola en su línea.');
    if (/^-(?:[ \t]|$)/.test(linea)) {
      if (actual === null || actual.protegida) throw errorEnLinea(i, 'es un elemento de lista donde se esperaban claves, y ahí no se lee. Escribe «sección:» y debajo, con dos espacios, «clave: valor».');
      const m = /^-[ \t]+([^:#]+?)[ \t]*:/.exec(linea);
      if (m) pila.push({ sangria: 1, clave: sinAdornos(m[1]) });
      if (VALOR_EN_BLOQUE.test(linea.slice(1))) bloque = 0;
      continue;
    }
    if (/^[\]}]/.test(linea) && actual !== null && !actual.protegida) continue;
    if (/^(?:<<|[{}\[\]?&*!|>@`,])/.test(linea)) {
      throw errorEnLinea(i, 'usa en la primera columna una forma que Fragua no lee (llaves, anclas, referencias, fusiones o claves compuestas). Escribe cada sección como «nombre:» y debajo, con dos espacios, sus claves.');
    }
    if (/^["']/.test(linea)) {
      // Los nombres sencillos ya llegan sin comillas: lo que queda entrecomillado es otra cosa
      const q = /^(?:"((?:[^"\\]|\\.)*)"|'((?:[^']|'')*)')[ \t]*:(.*)$/.exec(linea);
      if (!q || q[1]?.includes('\\') || PROTEGIDAS.has(sinAdornos(q[1] ?? q[2]))) {
        throw errorEnLinea(i, 'es una línea entre comillas que Fragua no lee. Escribe el nombre de la sección sin comillas, seguido de «:».');
      }
      const casi = seccionParecida(sinAdornos(q[1] ?? q[2]), abreUnBloque(q[3]));
      if (casi !== null) throw errorDeNombre(i, q[1] ?? q[2], casi);
      actual = { protegida: false, nombre: sinAdornos(q[1] ?? q[2]) };
      if (VALOR_EN_BLOQUE.test(q[3])) bloque = 0;
      else if (terminaEnSuLinea(q[3])) cerrada = q[1] ?? q[2];
      continue;
    }

    const dos = linea.indexOf(':');
    if (dos === -1) {
      const primera = sinAdornos(linea).split(/[.= \t]/)[0];
      if (actual === null || actual.protegida || PROTEGIDAS.has(primera)) {
        throw errorEnLinea(i, `«${linea.trim().slice(0, 60)}» no es una línea «clave: valor» y cortaría la sección. Corrígela o coméntala con «#».`);
      }
      continue;
    }
    const escrito = linea.slice(0, dos).replace(/[ \t]+$/, '');
    const valor = linea.slice(dos + 1);
    const nombre = sinAdornos(escrito);
    if (PROTEGIDAS.has(nombre)) {
      if (escrito !== nombre) throw errorEnLinea(i, `«${escrito.slice(0, 40)}:» no se lee: la sección se llama «${nombre}:», tal cual, en minúsculas y sin otros caracteres.`);
      if (!/^(?:[ \t]*|[ \t]+#.*)$/.test(valor)) {
        throw errorEnLinea(i, `«${nombre}:» debe ser un bloque de claves, sin nada más en su línea (ni llaves, ni anclas, ni referencias). Escribe «${nombre}:» y debajo, con dos espacios, «clave: valor».`);
      }
      if (vistas.has(nombre)) throw errorEnLinea(i, `la sección «${nombre}:» aparece dos veces (la primera en la línea ${vistas.get(nombre)}). Deja una sola: si no, una parte pisaría a la otra sin avisar.`);
      vistas.set(nombre, i + 1);
      actual = { protegida: true, nombre };
      continue;
    }
    const raiz = nombre.split('.')[0];
    if (nombre !== raiz) {
      const seccion = PROTEGIDAS.has(raiz) ? raiz : seccionParecida(raiz, true);
      if (seccion !== null) throw errorEnLinea(i, `«${escrito.slice(0, 60)}:» no se lee. Escribe «${seccion}:» y debajo, con dos espacios, «${nombre.slice(raiz.length + 1, 60)}: …».`);
    }
    const casi = seccionParecida(nombre, abreUnBloque(valor));
    if (casi !== null) throw errorDeNombre(i, escrito, casi);
    if (/^revisi(?:on|ones|ons)[_-](?:modo|pasos)$/.test(sinTildes(nombre))) throw errorEnLinea(i, `«${escrito.slice(0, 40)}:» suelta no se lee. Escribe «revision:» y debajo, con dos espacios, la clave.`);
    if (/^(?:sandbox[_-])?requerido$/.test(nombre)) throw errorEnLinea(i, `«${escrito.slice(0, 40)}:» suelta no se lee. Escribe «sandbox:» y debajo, con dos espacios, «requerido: true».`);
    actual = { protegida: false, nombre };
    if (VALOR_EN_BLOQUE.test(valor)) bloque = 0;
    else if (terminaEnSuLinea(valor)) cerrada = escrito;
  }
}

/**
 * Normaliza y comprueba: lo que devuelve se puede leer por líneas sin que desaparezca nada.
 * @param {string} texto
 */
export function prepararYaml(texto) {
  const yaml = normalizarYaml(texto);
  comprobarEstructura(yaml);
  return yaml;
}
