// @ts-check
/**
 * puentes.js — Puentes que hacen llegar `AGENTS.md` (la fuente neutral de instrucciones) a las herramientas que no lo leen solas
 * (spec 2026-12-03-antigravity-y-mcp, requisito 002; `perfil.instrucciones.puente` de `core/enrutador/perfiles.js`).
 *
 *  - `importar` (Claude Code): una línea `@AGENTS.md` al principio de `CLAUDE.md`. Claude Code solo lee `AGENTS.md` si no hay
 *    `CLAUDE.md`; con `CLAUDE.md` hace falta importarlo.
 *  - `configuracion-json` (Gemini CLI): `context.fileName` de `.gemini/settings.json` con `AGENTS.md` y `GEMINI.md`.
 *    Gemini CLI documenta `context.fileName` como cadena o lista de cadenas.
 *
 * Funciones PURAS: reciben el texto previo (o null) y devuelven `{ texto, cambiado, error? }`; no tocan el disco. Idempotentes y
 * sin perder nada de lo que la persona ya tenía; lo que no se puede interpretar se devuelve con `error` y sin tocar.
 */

import { perfilDe } from '../enrutador/perfiles.js';
import { serializarComo } from './mcp-anfitrion.js';

/**
 * @typedef {Object} ResultadoPuente
 * @property {string} texto
 * @property {boolean} cambiado
 * @property {string} [error]
 */

/** @param {any} x */
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/**
 * Pone `linea` (p. ej. `@AGENTS.md`) al principio del archivo de instrucciones si no está ya como línea propia fuera de un bloque
 * de código (`@./AGENTS.md` cuenta como la misma).
 * @param {string|null|undefined} texto  contenido de `CLAUDE.md`, o null si no existe
 * @param {string} linea
 * @returns {ResultadoPuente}
 */
export function asegurarImport(texto, linea) {
  if (texto === null || texto === undefined || texto.trim() === '') return { texto: linea + '\n', cambiado: true };
  const bom = texto.startsWith('﻿');
  const cuerpo = bom ? texto.slice(1) : texto;
  const equivalente = (/** @type {string} */ l) => l.trim().replace(/^@\.\//, '@') === linea.replace(/^@\.\//, '@');
  let enBloque = false;
  for (const l of cuerpo.split(/\r?\n/)) {
    if (/^ {0,3}(```|~~~)/.test(l)) { enBloque = !enBloque; continue; }
    if (!enBloque && equivalente(l)) return { texto, cambiado: false };
  }
  const eol = cuerpo.includes('\r\n') ? '\r\n' : '\n';
  return { texto: (bom ? '﻿' : '') + linea + eol + eol + cuerpo, cambiado: true };
}

/**
 * Fusiona en un JSON de configuración una lista de valores bajo una ruta con puntos (`context.fileName`): el valor previo puede ser
 * una cadena o una lista de cadenas; se conserva y solo se añade lo que falta. No toca ninguna otra clave.
 * @param {string|null|undefined} texto  contenido del archivo, o null si no existe
 * @param {string} ruta
 * @param {readonly string[]} valor
 * @returns {ResultadoPuente}
 */
export function fusionarConfiguracionJson(texto, ruta, valor) {
  const falla = (/** @type {string} */ error) => ({ texto: texto ?? '', cambiado: false, error });
  const segmentos = ruta.split('.');
  if (ruta === '' || segmentos.some((s) => s === '')) return falla(`ruta no válida: «${ruta}»`);
  if (segmentos.some((s) => s === '__proto__' || s === 'constructor' || s === 'prototype')) return falla(`ruta no válida: «${ruta}»`);
  if (texto === null || texto === undefined || texto.trim() === '') {
    /** @type {Record<string, any>} */
    const raiz = {};
    let nodo = raiz;
    segmentos.forEach((s, i) => { if (i === segmentos.length - 1) nodo[s] = [...valor]; else { nodo[s] = {}; nodo = nodo[s]; } });
    return { texto: JSON.stringify(raiz, null, 2) + '\n', cambiado: true };
  }
  const bom = texto.startsWith('﻿');
  const cuerpo = bom ? texto.slice(1) : texto;
  let obj;
  try { obj = JSON.parse(cuerpo); } catch (e) { return falla(`no es un JSON estricto (${/** @type {Error} */ (e).message}); si lleva comentarios, añade el valor a mano`); }
  if (!esObjeto(obj)) return falla('no es un objeto JSON');

  let nodo = obj;
  for (const s of segmentos.slice(0, -1)) {
    if (nodo[s] === undefined) nodo[s] = {};
    else if (!esObjeto(nodo[s])) return falla(`«${s}» no es un objeto`);
    nodo = nodo[s];
  }
  const ultima = segmentos[segmentos.length - 1];
  const previo = nodo[ultima];
  /** @type {string[]} */
  let lista;
  if (previo === undefined) lista = [];
  else if (typeof previo === 'string') lista = [previo];
  else if (Array.isArray(previo) && previo.every((x) => typeof x === 'string')) lista = [...previo];
  else return falla(`«${ruta}» no es una cadena ni una lista de cadenas`);

  const faltan = valor.filter((v) => !lista.includes(v));
  if (previo !== undefined && faltan.length === 0) return { texto, cambiado: false };
  nodo[ultima] = [...lista, ...faltan];
  return { texto: (bom ? '﻿' : '') + serializarComo(obj, cuerpo), cambiado: true };
}

/**
 * @typedef {Object} PlanPuente
 * @property {'importar'|'configuracion-json'} tipo
 * @property {string} archivo  archivo que se escribe o completa (relativo al proyecto)
 * @property {(previo: string|null) => ResultadoPuente} aplicar
 */

/**
 * Puente que necesita una herramienta para leer `AGENTS.md`, según su perfil; null si no hace falta (o la clave no existe).
 * @param {string} clave
 * @returns {PlanPuente|null}
 */
export function planPuente(clave) {
  const puente = perfilDe(clave)?.instrucciones.puente;
  if (!puente) return null;
  if (puente.tipo === 'importar' && puente.linea) {
    const linea = puente.linea;
    return { tipo: 'importar', archivo: puente.archivo, aplicar: (previo) => asegurarImport(previo, linea) };
  }
  if (puente.tipo === 'configuracion-json' && puente.ruta && puente.valor) {
    const { ruta, valor } = puente;
    return { tipo: 'configuracion-json', archivo: puente.archivo, aplicar: (previo) => fusionarConfiguracionJson(previo, ruta, valor) };
  }
  return null;
}
