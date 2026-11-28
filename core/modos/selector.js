// @ts-check
/**
 * modos/selector.js — PUNTO DE EXTENSIÓN del selector guiado de seis preguntas (spec 2026-11-27-modos-de-riesgo-y-persona,
 * HU-009 / CA-009-04). En esta entrega NO existe el selector ni `init --modo/--persona`: los construye otra entrega
 * (depende de la spec `asistente-guiado-multiplataforma`, que arregla la lectura de la entrada estándar en Windows).
 *
 * Lo que sí existe es la regla que esa entrega debe usar, ya probada (CA-004-06): cada respuesta se traduce a
 * disparadores, y «No sé» — o cualquier respuesta que no sea un «no» explícito — cuenta como «Sí» (falla cerrado).
 * El resultado se pasa a `resolverModo(entrada, disparadores)` como cualquier otro disparador: solo sube.
 *
 * Contrato para el selector futuro:
 *   1. Preguntar (una por dato de DATOS, más contribuidores / API de terceros cuando exista el modo producto).
 *   2. `disparadoresDeRespuestas(respuestas)` → disparadores.
 *   3. Proponer `modo.riesgo` = riesgoEfectivo de `resolverModo({ riesgo: 'personal' }, disparadores)` y el porqué.
 *   4. Escribir `modo.riesgo` en .sdd/sdd.config.yaml y la persona con `guardarPersona` (core/modos/estado.js), nunca en el repo.
 */

import { DATOS } from './tabla.js';

/** @typedef {'si'|'no'|'no_se'} Respuesta */

/**
 * @param {Partial<Record<import('./tabla.js').Dato, Respuesta>>} respuestas
 * @returns {{ dato: string, fuente: string, detalle: string }[]}
 */
export function disparadoresDeRespuestas(respuestas) {
  /** @type {{ dato: string, fuente: string, detalle: string }[]} */ const r = [];
  for (const [dato, respuesta] of Object.entries(respuestas ?? {})) {
    if (!DATOS.includes(/** @type {any} */ (dato))) throw new Error(`Pregunta desconocida del selector: «${dato}». Válidas: ${DATOS.join(', ')}.`);
    if (respuesta === 'no') continue;
    r.push({ dato, fuente: 'selector', detalle: respuesta === 'si' ? 'respuesta: sí' : 'respuesta: no sé (cuenta como sí)' });
  }
  return r;
}
