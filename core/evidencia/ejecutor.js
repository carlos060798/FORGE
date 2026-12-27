// @ts-check
/**
 * evidencia/ejecutor.js — En qué anfitrión y quién lanzó una verificación (E6-04)
 *
 * Sale solo de variables de entorno: es un dato que el entorno declara, no una identidad comprobada. No se deduce nunca que
 * fuera una persona: sin señal se anota `sin_dato`.
 */

import { PERFILES } from '../enrutador/perfiles.js';
import { hayOtraSenal } from '../instalacion/senal-entorno.js';
import { leerVariable } from '../entorno.js';

/** @typedef {{ anfitrion: string|null, ejecutor: 'agente'|'ci'|'sin_dato' }} Ejecutor */

/**
 * `FRAGUA_ANFITRION` lo fija quien usa una herramienta que no deja señal propia.
 * @param {Record<string, string|undefined>} env @returns {Ejecutor}
 */
export function quienEjecuta(env) {
  const dicho = String(leerVariable('ANFITRION', env) ?? '').trim().toLowerCase();
  const anfitrion = /^[a-z][a-z0-9-]{0,39}$/.test(dicho) ? dicho
    : Object.entries(PERFILES).find(([, p]) => hayOtraSenal(p, env))?.[0] ?? null;
  const ci = env.CI !== undefined && env.CI !== '' && env.CI !== 'false';
  return { anfitrion, ejecutor: ci ? 'ci' : anfitrion ? 'agente' : 'sin_dato' };
}
