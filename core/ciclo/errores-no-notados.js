// @ts-check
/**
 * errores-no-notados.js — Los errores puestos a propósito que las pruebas no notaron, dichos en claro
 * (spec 2026-12-29-retomar-y-aportar-datos, RF-002).
 *
 * Al construir, Fragua cambia el código línea a línea y mira si alguna prueba falla. Lo que no notaron ya quedaba en el registro;
 * aquí se redacta una sola vez para `run`, `status` y la entrega. Solo informa: qué hacer con ello lo decide la persona.
 */

import { redactar } from './redactar.js';

/** @typedef {{ ruta: string, linea: number, antes: string, despues: string }} Lugar */
/** @typedef {{ probadas: number, detectadas: number, sobrevivientes: Lugar[] }} Medicion */

export const QUE_HACER = 'pide a tu asistente una prueba que falle si cambia alguna de esas líneas. Es un aviso: no detiene nada.';
const NADIE = 'ninguna prueba nota si esta línea cambia';

/** Viene de archivos del proyecto: sin controles ni secretos, en una línea y acotado. */
const limpio = (/** @type {unknown} */ v, max = 160) => redactar(String(v ?? '').slice(0, 2000)).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').trim().slice(0, max);

/**
 * La medición, si se puede contar. @param {any} m  `estado.mutacion`, el evento `ciclo:mutacion` o el campo del informe
 * @returns {Medicion|null}
 */
export function medicionDe(m) {
  if (!m || !Number.isInteger(m.probadas) || !Number.isInteger(m.detectadas) || m.probadas <= 0) return null;
  const vistos = new Set();
  /** @type {Lugar[]} */ const sobrevivientes = [];
  for (const s of Array.isArray(m.sobrevivientes) ? m.sobrevivientes : []) {
    if (typeof s?.ruta !== 'string' || !Number.isInteger(s.linea)) continue;
    const clave = `${s.ruta}:${s.linea}`;
    if (vistos.has(clave)) continue;   // dos cambios en la misma línea son un solo sitio al que mirar
    vistos.add(clave);
    sobrevivientes.push({ ruta: limpio(s.ruta), linea: s.linea, antes: limpio(s.antes, 80), despues: limpio(s.despues, 80) });
  }
  return { probadas: m.probadas, detectadas: m.detectadas, sobrevivientes };
}

/**
 * Lo medido en el ciclo: de cada tarea vale la última medición, y de una abortada, ninguna (su código ya no está).
 * @param {any[]} eventos  los del ciclo vigente
 * @returns {Medicion|null} todas juntas, o null si no se midió nada
 */
export function medicionDelCiclo(eventos) {
  /** @type {Map<string, Medicion>} */ const porTarea = new Map();
  for (const e of eventos) {
    if (!e?.taskId) continue;
    if (e.type === 'ciclo:mutacion_omitida' || (e.type === 'task_skipped' && e.payload?.motivo === 'abortada')) porTarea.delete(e.taskId);
    if (e.type !== 'ciclo:mutacion') continue;
    const m = medicionDe(e.payload);
    if (m) porTarea.set(e.taskId, m); else porTarea.delete(e.taskId);
  }
  if (porTarea.size === 0) return null;
  const todas = [...porTarea.values()];
  return medicionDe({ probadas: todas.reduce((n, m) => n + m.probadas, 0), detectadas: todas.reduce((n, m) => n + m.detectadas, 0), sobrevivientes: todas.flatMap((m) => m.sobrevivientes) });
}

/** «Las pruebas no notaron 9 de 40 errores puestos a propósito». @param {Medicion} m */
export const fraseDeNoNotados = (m) => `Las pruebas no notaron ${m.probadas - m.detectadas} de ${m.probadas} errores puestos a propósito`;

/**
 * Las líneas para la persona. Vacío si no se midió o si las pruebas los notaron todos.
 * @param {Medicion|null} m
 * @param {{ max?: number, detalle?: boolean, verTodos?: string }} [o]  `detalle`: todos y con el cambio que se hizo; `verTodos`: con qué orden se ven los demás
 * @returns {string[]}
 */
export function lineasDeNoNotados(m, { max = 10, detalle = false, verTodos } = {}) {
  if (!m || m.probadas <= m.detectadas) return [];
  const ver = detalle ? m.sobrevivientes : m.sobrevivientes.slice(0, max);
  const resto = m.sobrevivientes.length - ver.length;
  return [
    `${fraseDeNoNotados(m)}${ver.length > 0 ? ':' : '.'}`,
    ...ver.flatMap((s) => [`  ${s.ruta}:${s.linea} — ${NADIE}`, ...(detalle ? [`      se cambió «${s.antes}» por «${s.despues}» y todo siguió pasando`] : [])]),
    ...(resto > 0 ? [`  … y ${resto} más${verTodos ? ` (${verTodos})` : ''}`] : []),
    `  Qué hacer: ${QUE_HACER}`,
  ];
}
