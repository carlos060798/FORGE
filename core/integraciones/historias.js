/**
 * historias.js — Las historias de usuario de una especificación, listas para publicarse (ADR-73)
 *
 * Lee `.sdd/especificaciones/<id>/spec.md` y arma, por cada encabezado `### HU-001: Título` (o
 * `### HU-001 Título`), el título y el cuerpo que tendría su incidencia. No usa la red, no escribe y no
 * llama a ningún modelo.
 *
 * El texto de una especificación puede haberlo escrito cualquiera con acceso al repositorio, así que
 * sale como el resto de publicaciones: sin caracteres invisibles, redactado, sin menciones, referencias,
 * enlaces ni HTML activos, sin líneas que empiecen por «/» y con tope. Nada se recorta en silencio: lo
 * que no cabe o no se entiende detiene la preparación. El saneado puede ocultar texto que no era un
 * secreto (la vista previa muestra exactamente lo que saldría).
 *
 * Cada incidencia termina con una marca oculta, `<!-- forge:historia:<spec>/HU-001 -->`, con la que se
 * reconoce después y no se crea dos veces (`proveedores/github-historias.js`).
 */

import { join } from 'node:path';
import { redactar, redactarFormatos } from '../ciclo/redactar.js';
import { leerArchivo } from '../escritura-segura.js';
import { ErrorPublicacion, destinoDeReferencia, neutralizar } from './publicacion.js';

export const MAX_HISTORIAS = 50;
export const MAX_TITULO = 200;
export const MAX_CUERPO = 20000;
export const MAX_BYTES_ESPECIFICACION = 512 * 1024;

const ID_ESPECIFICACION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const ID_HISTORIA = /^HU-\d{1,6}$/;
const VALLA = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const ENCABEZADO = /^(#{1,6})(?:\s|$)/;
const HISTORIA = /^###\s+(HU-\d{1,6})(?::\s*|\s+[–—-]\s+|\s+)(?![:–—-])(\S.*?)\s*$/;
const PARECE_HISTORIA = /^#{2,4}\s+HU-\d/;
const INVISIBLES = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\u3164\u2800\u034F\u115F\u1160\uFFA0]/gu;
const HAY_INVISIBLES = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/** Las marcas que deja el saneado se conservan tal cual: cambiarlas haría que se volviera a redactar. */
const MARCA_DE_REDACCION = /(\[REDACTADO(?:: JWT|: clave privada)?\])/;
const CASILLA = /^(\s*[-*+]\s+\[[ xX]\])(\s.*|)$/;

/**
 * @typedef {{ id: string, marcador: string, titulo: string, cuerpo: string }} Historia
 * @typedef {{ id: string, titulo: string, lineas: string[] }} Seccion
 */

const marcadorDe = (/** @type {string} */ spec, /** @type {string} */ id) => `historia:${spec}/${id}`;
const etiquetaDe = (/** @type {string} */ marcador) => `<!-- forge:${marcador} -->`;
const fallo = (/** @type {string} */ codigo, /** @type {string} */ mensaje) => new ErrorPublicacion(codigo, mensaje);

/** @param {unknown} spec */
const especificacionValida = (spec) => typeof spec === 'string' && ID_ESPECIFICACION.test(spec) && !spec.includes('..');

/** @param {string} cwd @param {string} spec @returns {string} */
function leerEspecificacion(cwd, spec) {
  if (!especificacionValida(spec)) {
    throw fallo('especificacion_no_valida', 'El identificador de la especificación es el nombre de su carpeta en .sdd/especificaciones/ (letras, dígitos, «.», «_» y «-»).');
  }
  let texto;
  try {
    texto = leerArchivo(cwd, join(cwd, '.sdd', 'especificaciones', spec, 'spec.md'), { maxBytes: MAX_BYTES_ESPECIFICACION });
  } catch {
    throw fallo('especificacion_no_legible', `No se pudo leer de forma segura la especificación «${spec}» (enlace, no es un archivo normal o supera ${MAX_BYTES_ESPECIFICACION} bytes).`);
  }
  if (texto === null) throw fallo('especificacion_no_encontrada', `No existe .sdd/especificaciones/${spec}/spec.md.`);
  return texto;
}

/**
 * ¿Esta línea abre o cierra un bloque de código? Devuelve la valla que queda abierta.
 * @param {string} linea @param {string|null} abierta @returns {{ esValla: boolean, abierta: string|null }}
 */
function pasoDeValla(linea, abierta) {
  const v = VALLA.exec(linea);
  if (abierta) {
    const cierra = v !== null && v[1][0] === abierta[0] && v[1].length >= abierta.length && v[2].trim() === '';
    return { esValla: true, abierta: cierra ? null : abierta };
  }
  if (v === null || (v[1][0] === '`' && v[2].includes('`'))) return { esValla: false, abierta: null };
  return { esValla: true, abierta: v[1] };
}

/**
 * Las secciones de historia del documento. Una sección acaba en el siguiente encabezado de nivel 1 a 3;
 * lo que va dentro de un bloque de código es texto.
 * @param {string} documento @returns {Seccion[]}
 */
function secciones(documento) {
  /** @type {Seccion[]} */
  const halladas = [];
  /** @type {Seccion|null} */
  let actual = null;
  /** @type {string|null} */
  let valla = null;
  const lineas = documento.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  for (const [i, linea] of lineas.entries()) {
    const paso = pasoDeValla(linea, valla);
    valla = paso.abierta;
    const encabezado = paso.esValla ? null : ENCABEZADO.exec(linea);
    if (!encabezado) { actual?.lineas.push(linea); continue; }
    const h = HISTORIA.exec(linea);
    if (h) {
      actual = { id: h[1], titulo: h[2], lineas: [] };
      halladas.push(actual);
    } else if (PARECE_HISTORIA.test(linea)) {
      throw fallo('historia_no_reconocida', `La línea ${i + 1} tiene un encabezado de historia que no se reconoce: se espera «### HU-001: Título». No se preparó nada.`);
    } else if (encabezado[1].length <= 3) {
      actual = null;
    } else {
      actual?.lineas.push(linea);
    }
  }
  return halladas;
}

/** @param {Seccion[]} halladas @param {string} spec */
function exigirConjunto(halladas, spec) {
  if (halladas.length === 0) throw fallo('sin_historias', `La especificación «${spec}» no tiene ninguna historia («### HU-001: Título»).`);
  if (halladas.length > MAX_HISTORIAS) throw fallo('demasiadas_historias', `La especificación «${spec}» tiene ${halladas.length} historias y el tope es ${MAX_HISTORIAS}. No se preparó nada.`);
  const vistas = new Set();
  for (const s of halladas) {
    if (vistas.has(s.id)) throw fallo('historia_repetida', `La historia ${s.id} está repetida en «${spec}». No se preparó nada.`);
    vistas.add(s.id);
  }
}

const sinInvisibles = (/** @type {string} */ linea) => linea.replace(/\t/g, '    ').replace(INVISIBLES, '');
const sinSecretos = (/** @type {string} */ texto) => redactar(redactarFormatos(texto));

/** Una línea sin nada que GitHub active; las casillas de los criterios de aceptación se conservan. @param {string} linea */
function inerte(linea) {
  const casilla = CASILLA.exec(linea);
  const [prefijo, resto] = casilla ? [casilla[1], casilla[2]] : ['', linea];
  const neutro = resto.split(MARCA_DE_REDACCION)
    .map((trozo, i) => (i % 2 === 1 ? trozo : neutralizar(trozo)))
    .join('')
    .replace(/\](?=[([:])/g, '] ')            // una marca de redacción no puede convertirse en un enlace
    .replace(/\bwww\./gi, 'www․');
  return `${prefijo}${neutro}`.replace(/^(\s*)\//, '$1∕');
}

/** El texto de la sección, saneado y sin líneas vacías ni separadores en los extremos. @param {string[]} lineas */
function cuerpoSaneado(lineas) {
  const saneadas = sinSecretos(lineas.map(sinInvisibles).join('\n')).split('\n').map(inerte);
  const sobra = (/** @type {string} */ l) => /^\s*(?:-{3,})?\s*$/.test(l);
  while (saneadas.length > 0 && sobra(saneadas[0])) saneadas.shift();
  while (saneadas.length > 0 && sobra(saneadas[saneadas.length - 1])) saneadas.pop();
  return saneadas.join('\n');
}

/** @param {Seccion} s @param {string} spec @returns {Historia} */
function historiaDe(s, spec) {
  const marcador = marcadorDe(spec, s.id);
  const titulo = `${spec} · ${s.id}: ${inerte(sinSecretos(sinInvisibles(s.titulo).replace(/\s+/g, ' ').trim()))}`;
  const pie = `Generada por Fragua desde .sdd/especificaciones/${spec}/spec.md (${s.id}). Fragua no la actualiza ni la cierra.`;
  const cuerpo = [cuerpoSaneado(s.lineas), `---\n${pie}`, etiquetaDe(marcador)].filter(Boolean).join('\n\n');
  if (titulo.length > MAX_TITULO) throw fallo('historia_demasiado_larga', `${s.id}: el título supera ${MAX_TITULO} caracteres. Acórtalo; no se recorta en silencio.`);
  if (cuerpo.length > MAX_CUERPO) throw fallo('historia_demasiado_larga', `${s.id}: el texto supera ${MAX_CUERPO} caracteres. Divide la historia; no se recorta en silencio.`);
  for (const t of [titulo, cuerpo]) {
    if (sinSecretos(t) !== t) throw fallo('secreto_no_ocultable', `${s.id}: queda algo con forma de secreto que no se puede ocultar con seguridad. Quítalo de la especificación.`);
  }
  return { id: s.id, marcador, titulo, cuerpo };
}

/**
 * @param {string} cwd @param {string} spec  nombre de la carpeta en `.sdd/especificaciones/`
 * @returns {{ spec: string, historias: Historia[] }}
 * @throws {ErrorPublicacion}
 */
export function prepararHistorias(cwd, spec) {
  const halladas = secciones(leerEspecificacion(cwd, spec));
  exigirConjunto(halladas, spec);
  return { spec, historias: halladas.map((s) => historiaDe(s, spec)) };
}

/**
 * Lo que se deja en la cola de aprobación: exactamente las incidencias que se crearían.
 * @param {string} destino `owner/repo` @param {string} spec @param {Historia[]} historias
 */
export function publicacionDeHistorias(destino, spec, historias) {
  destinoDeReferencia('github', `${destino}#1`);
  return {
    proveedor: 'github',
    operacion: /** @type {const} */ ('crear_historias'),
    tipo: /** @type {const} */ ('historias'),
    destino,
    referencia: `${destino}@${spec}`,
    contenido: {
      tipo: /** @type {const} */ ('historias'),
      marcador: `historias:${spec}`,
      spec,
      historias: historias.map(({ id, marcador, titulo, cuerpo }) => ({ id, marcador, titulo, cuerpo })),
    },
  };
}

/** @param {any} h @param {string} spec @returns {boolean} */
function historiaCoherente(h, spec) {
  if (!h || typeof h !== 'object' || typeof h.id !== 'string' || !ID_HISTORIA.test(h.id)) return false;
  if (h.marcador !== marcadorDe(spec, h.id)) return false;
  if (typeof h.titulo !== 'string' || h.titulo.length > MAX_TITULO || HAY_INVISIBLES.test(h.titulo)) return false;
  if (!h.titulo.startsWith(`${spec} · ${h.id}: `)) return false;
  if (typeof h.cuerpo !== 'string' || h.cuerpo.length > MAX_CUERPO) return false;
  // La única marca es la propia, y cierra el cuerpo
  return h.cuerpo.endsWith(etiquetaDe(h.marcador)) && h.cuerpo.indexOf('<!--') === h.cuerpo.lastIndexOf('<!--');
}

/**
 * ¿Por qué no es coherente un pendiente de historias? `null` si lo es. La redacción y las líneas que
 * empiezan por «/» las comprueba `aprobacion.js`, como en cualquier otra publicación.
 * @param {{ proveedor: unknown, operacion: unknown, destino: unknown, referencia: unknown, contenido: any }} p
 * @returns {string|null}
 */
export function motivoDeIncoherencia(p) {
  const c = p.contenido;
  if (p.proveedor !== 'github') return 'las historias solo se publican en GitHub';
  if (p.operacion !== 'crear_historias' || c?.tipo !== 'historias') return 'la operación no corresponde al tipo de contenido';
  if (!especificacionValida(c.spec)) return 'la especificación no es válida';
  let destino;
  try { destino = destinoDeReferencia('github', `${p.destino}#1`); } catch { return 'el destino no tiene la forma owner/repo'; }
  if (destino !== p.destino || p.referencia !== `${destino}@${c.spec}`) return 'el destino no es el de la referencia';
  if (c.marcador !== `historias:${c.spec}`) return 'el identificador de idempotencia no es válido';
  if (!Array.isArray(c.historias) || c.historias.length === 0 || c.historias.length > MAX_HISTORIAS) return 'la lista de historias no es válida';
  if (!c.historias.every((/** @type {any} */ h) => historiaCoherente(h, c.spec))) return 'una historia no tiene la forma esperada';
  if (new Set(c.historias.map((/** @type {any} */ h) => h.id)).size !== c.historias.length) return 'hay historias repetidas';
  return null;
}
