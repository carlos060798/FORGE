// @ts-check
/**
 * aclaraciones.js — Aclaraciones pendientes de una especificación (spec 2026-12-05-aclaraciones-pendientes-no-se-aprueban)
 *
 * `/sdd.especificar` marca con `[NECESITA_ACLARACION]` lo que falta o se asumió; resolverlo es quitar la marca. Aquí se
 * cuenta cuántas quedan para que `fragua aprobar` no registre una especificación con preguntas abiertas.
 *
 * Qué NO cuenta: una marca citada como ejemplo, dentro de un bloque de código cerrado o entre comillas de código en mitad de
 * una frase. Sí cuenta si encabeza un punto entre comillas de código y lleva dos puntos (`- \`[NECESITA_ACLARACION]\`: …`),
 * porque ahí se usa como etiqueta. Un bloque de código sin cerrar no oculta nada, y los comentarios HTML cuentan.
 *
 * Límite: evita olvidos, no mala fe. Quien quiera aprobar puede borrar la marca o citarla; la persona aprueba lo que lee.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { sha256De } from './aprobaciones-identidad.js';
import { leerSeccion } from './ciclo/config.js';
import { redactar } from './ciclo/redactar.js';
import { leerArchivo } from './escritura-segura.js';

export const MARCA_DE_FABRICA = '[NECESITA_ACLARACION]';

/** La marca de fábrica y sus variantes escritas a mano: con espacio, con tilde, escapada en Markdown o con el texto dentro. */
const RE_DE_FABRICA = /\[\s*NECESITA(?:\\?_|\s+)ACLARACI[OÓ]N\s*\\?(?:\]|:)/iu;

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_LISTADAS = 20;
const MAX_TEXTO = 160;

/** Lo que puede ir delante de una etiqueta en un punto: cita, viñeta o número, casilla y negrita. */
const RE_ENCABEZADO = /^\s*(?:>\s*)*(?:(?:[-*+]|\d{1,3}[.)])\s+)?(?:\[[^\]\n]?\]\s+)?(?:\*\*|__)?/u;

/** @param {string} texto @param {string[]} marcas  marcas propias del proyecto, literales */
function contieneMarca(texto, marcas) {
  return RE_DE_FABRICA.test(texto) || marcas.some((m) => texto.includes(m));
}

/**
 * La línea sin sus citas en código. Se conserva la que encabeza el punto y va seguida de dos puntos.
 * @param {string} linea
 */
function sinCitasEnCodigo(linea) {
  const inicio = RE_ENCABEZADO.exec(linea)?.[0].length ?? 0;
  return linea.replace(/(`+)((?:(?!\1)[^])+?)\1(?!`)/g, (todo, _comillas, dentro, posicion) => {
    const etiqueta = posicion === inicio && /^(?:\*\*|__)?\s*:/.test(linea.slice(posicion + todo.length));
    return etiqueta ? dentro : ' ';
  });
}

/**
 * Marcas pendientes de un texto Markdown.
 * @param {string} texto
 * @param {{ marcas?: string[] }} [opciones]  marcas propias del proyecto, además de la de fábrica
 * @returns {{ linea: number, texto: string }[]}
 */
export function pendientesDeAclaracion(texto, opciones = {}) {
  const marcas = opciones.marcas ?? [];
  const lineas = String(texto).replace(/^﻿/, '').split(/\r?\n/);
  /** @type {Set<number>} */
  const enBloque = new Set();
  /** @type {{ cierre: string, desde: number }|null} */
  let abierto = null;
  lineas.forEach((l, i) => {
    const valla = /^\s*(`{3,}|~{3,})(.*)$/.exec(l);
    if (abierto === null) {
      if (valla) abierto = { cierre: valla[1], desde: i };
      return;
    }
    if (valla && valla[1][0] === abierto.cierre[0] && valla[1].length >= abierto.cierre.length && valla[2].trim() === '') {
      for (let j = abierto.desde; j <= i; j++) enBloque.add(j);
      abierto = null;
    }
  });
  /** @type {{ linea: number, texto: string }[]} */
  const pendientes = [];
  lineas.forEach((l, i) => {
    if (enBloque.has(i) || !contieneMarca(sinCitasEnCodigo(l), marcas)) return;
    pendientes.push({ linea: i + 1, texto: redactar(l.trim()).replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, MAX_TEXTO) });
  });
  return pendientes;
}

/**
 * Marca propia declarada en `comportamiento.marcador_clarificacion`. Se SUMA a la de fábrica: el proyecto puede pedir más,
 * nunca quitar la comprobación. Un valor de menos de 3 caracteres se ignora (marcaría casi cualquier línea).
 * @param {string} cwd
 * @returns {string[]}
 */
export function marcasDelProyecto(cwd) {
  const ruta = join(cwd, '.sdd', 'sdd.config.yaml');
  if (!existsSync(ruta)) return [];
  const propia = leerSeccion(readFileSync(ruta, 'utf8'), 'comportamiento').marcador_clarificacion?.trim() ?? '';
  return propia.length >= 3 && propia !== MARCA_DE_FABRICA ? [propia] : [];
}

/**
 * ¿Impide algo aprobar este archivo? Se mira el mismo contenido cuya huella se va a registrar.
 * @param {string} cwd
 * @param {string} rutaAbs
 * @param {string} shaEsperado  huella que se registraría
 * @returns {string|null}  el motivo para no aprobar, o null
 */
export function motivoDeAclaracionesPendientes(cwd, rutaAbs, shaEsperado) {
  const nombre = relative(cwd, rutaAbs).split('\\').join('/');
  let texto = null;
  try { texto = leerArchivo(cwd, rutaAbs, { maxBytes: MAX_BYTES }); } catch { texto = null; }
  if (texto === null) return `no se puede leer ${nombre} para comprobar sus aclaraciones pendientes.`;
  if (sha256De(texto) !== shaEsperado) return `${nombre} cambió mientras se comprobaba. Vuelve a ejecutar la orden.`;
  const pendientes = pendientesDeAclaracion(texto, { marcas: marcasDelProyecto(cwd) });
  if (pendientes.length === 0) return null;
  const cuantas = pendientes.length === 1 ? '1 aclaración pendiente' : `${pendientes.length} aclaraciones pendientes`;
  const lista = pendientes.slice(0, MAX_LISTADAS).map((p) => `  línea ${p.linea}: ${p.texto}`);
  if (pendientes.length > MAX_LISTADAS) lista.push(`  (y ${pendientes.length - MAX_LISTADAS} más)`);
  return `${nombre} tiene ${cuantas}:\n${lista.join('\n')}\nResuélvelas y quita la marca (con la orden de aclarar de tu herramienta o editando el archivo) y vuelve a aprobar.`;
}
