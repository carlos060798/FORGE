// @ts-check
/**
 * revision/config.js — Sección `revision:` de sdd.config.yaml (spec 2026-12-05-revision-y-seguridad-en-el-ciclo, ADR-74)
 *
 * Es estricta, al revés que otras secciones: una clave desconocida, mal sangrada, repetida o con un valor no válido detiene
 * la orden. Quien escribe `modo: exigir` mal no debe creer que tiene una revisión que no se está haciendo.
 */

import { esNivel, NOMBRES_DE_NIVEL } from '../llm-providers/niveles.js';

export const MODOS_REVISION = Object.freeze(['no', 'informar', 'exigir']);
export const PASOS_REVISION = Object.freeze(['calidad', 'seguridad']);

/**
 * @typedef {Object} ConfigRevision
 * @property {'no'|'informar'|'exigir'} modo
 * @property {string[]} pasos
 * @property {string} nivel          nivel de modelo para los dos pasos; vacío: el que declara cada agente
 * @property {number} tope_usd       gasto máximo de revisión por tarea
 * @property {number} max_bytes      tamaño máximo del cambio que se envía
 * @property {number} max_hallazgos  hallazgos que se guardan por paso
 */

/** @type {Readonly<ConfigRevision>} */
export const POR_DEFECTO_REVISION = Object.freeze({ modo: 'no', pasos: /** @type {string[]} */ ([...PASOS_REVISION]), nivel: '', tope_usd: 0.5, max_bytes: 49152, max_hallazgos: 20 });

/** @param {number} linea @param {string} texto @returns {never} */
function fallar(linea, texto) {
  throw new Error(`.sdd/sdd.config.yaml, línea ${linea}: ${texto}`);
}

/** @param {string} crudo valor tras los dos puntos */
function valorDe(crudo) {
  const sinComentario = crudo.replace(/(^|\s)#.*$/, '').trim();
  return sinComentario.replace(/^(["'])(.*)\1$/, '$2').trim();
}

/** @param {number} linea @param {string} clave @param {string} v @param {number} min @param {number} max */
function entero(linea, clave, v, min, max) {
  const n = /^\d+$/.test(v) ? Number(v) : NaN;
  if (!(n >= min && n <= max)) fallar(linea, `revision.${clave} no válido: "${v}". Debe ser un entero entre ${min} y ${max}.`);
  return n;
}

/** @type {Record<keyof ConfigRevision, (v: string, linea: number) => unknown>} */
const CLAVES = {
  modo: (v, n) => (MODOS_REVISION.includes(v) ? v : fallar(n, `revision.modo desconocido: "${v}". Valores válidos: ${MODOS_REVISION.join(', ')}.`)),
  pasos: (v, n) => {
    const pasos = [...new Set(v.replace(/^\[(.*)\]$/, '$1').split(',').map((x) => valorDe(x)).filter(Boolean))];
    if (pasos.length === 0 || pasos.some((p) => !PASOS_REVISION.includes(p))) fallar(n, `revision.pasos no válido: "${v}". Escribe en la misma línea uno o varios de: ${PASOS_REVISION.join(', ')}.`);
    return pasos;
  },
  nivel: (v, n) => (esNivel(v) ? v : fallar(n, `revision.nivel desconocido: "${v}". Valores válidos: ${NOMBRES_DE_NIVEL.join(', ')}.`)),
  tope_usd: (v, n) => (/^(\d+(\.\d+)?|\.\d+)$/.test(v) ? Number(v) : fallar(n, `revision.tope_usd no válido: "${v}". Debe ser un número mayor o igual que 0.`)),
  max_bytes: (v, n) => entero(n, 'max_bytes', v, 1000, 500_000),
  max_hallazgos: (v, n) => entero(n, 'max_hallazgos', v, 1, 200),
};

/**
 * @param {string} yaml  contenido de sdd.config.yaml
 * @returns {ConfigRevision}
 */
export function leerConfigRevision(yaml) {
  /** @type {Record<string, unknown>} */
  const leido = {};
  let dentro = false;
  let vista = false;
  const lineas = yaml.replace(/^﻿/, '').split(/\r?\n/);
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    const n = i + 1;
    const cabecera = /^["']?revision["']?\s*:(.*)$/.exec(linea);
    if (cabecera) {
      if (vista) fallar(n, 'la sección revision está repetida.');
      if (valorDe(cabecera[1]) !== '') fallar(n, 'revision es una sección: escribe sus claves debajo, con 2 espacios.');
      dentro = vista = true;
      continue;
    }
    if (!dentro || linea.trim() === '' || /^\s*#/.test(linea)) continue;
    if (/^\S/.test(linea)) { dentro = false; continue; }
    const m = /^ {2}(["']?)([\w-]+)\1\s*:(.*)$/.exec(linea);
    if (!m) fallar(n, 'línea de la sección revision con una sangría o una forma que no se admite: usa exactamente 2 espacios y "clave: valor".');
    const [, , clave, resto] = m;
    if (!Object.hasOwn(CLAVES, clave)) fallar(n, `revision.${clave} no es una clave conocida. Claves: ${Object.keys(CLAVES).join(', ')}.`);
    if (Object.hasOwn(leido, clave)) fallar(n, `revision.${clave} está repetida.`);
    const valor = valorDe(resto);
    if (valor === '') fallar(n, `revision.${clave} no tiene valor.`);
    leido[clave] = CLAVES[/** @type {keyof ConfigRevision} */ (clave)](valor, n);
  }
  return /** @type {ConfigRevision} */ ({ ...POR_DEFECTO_REVISION, pasos: [...POR_DEFECTO_REVISION.pasos], ...leido });
}
