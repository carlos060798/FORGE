/**
 * consumo-suscripcion.js — Tope de la vía por suscripción, por proyecto y día (ADR-80)
 *
 * El libro del ciclo cuenta por sesión: relanzar lo reiniciaba. Aquí se suma todo lo del día (hora local) en el mismo archivo que el
 * permiso, fuera del proyecto: borrarlo para empezar de cero quita también el permiso, que solo se concede en un terminal. Se mira
 * ANTES de lanzar el programa; una llamada fallida también cuenta, porque pudo gastar cupo. Ilegible o con cifras imposibles, no se
 * llama. Cada apunte va con candado: dos ejecuciones a la vez en el mismo proyecto no pierden llamadas ni pasan del tope.
 */

import { leerGuardado, guardar, conCandado } from './permiso-suscripcion.js';
import { topesDeSuscripcion } from '../libro-costos.js';
import { ErrorTopeDeSuscripcion } from './errores.js';

const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** @param {string} cwd @param {Record<string, string|undefined>} env @returns {{ dia: string, llamadas: number, tokens: number }} */
export function consumoDeHoy(cwd, env = process.env) {
  const nuevo = { dia: hoy(), llamadas: 0, tokens: 0 };
  const todo = leerGuardado(cwd, env);
  const v = todo?.consumo;
  if (todo !== null && v === undefined) return nuevo;
  const cuenta = (/** @type {unknown} */ n) => Number.isInteger(n) && /** @type {number} */ (n) >= 0;
  if (!cuenta(v?.llamadas) || !cuenta(v?.tokens)) throw new ErrorTopeDeSuscripcion('no se puede leer la cuenta del día de este proyecto');
  return v.dia === nuevo.dia ? v : nuevo;
}

/** @param {string} cwd @param {Record<string, string|undefined>} env @param {{ dia: string, llamadas: number, tokens: number }} consumo */
const anotar = (cwd, env, consumo) => guardar(cwd, env, { ...leerGuardado(cwd, env), consumo });

/** Cuenta una llamada antes de hacerla, o se detiene si ya no queda. @param {string} cwd @param {string} proveedor @param {Record<string, string|undefined>} env */
export function apartarLlamada(cwd, proveedor, env = process.env) {
  conCandado(cwd, env, () => {
    const v = consumoDeHoy(cwd, env);
    const topes = topesDeSuscripcion(env);
    if (v.llamadas >= topes.llamadas || v.tokens >= topes.tokens) {
      throw new ErrorTopeDeSuscripcion(`hoy van ${v.llamadas} de ${topes.llamadas} llamadas y ${v.tokens} de ${topes.tokens} tokens en este proyecto con «${proveedor}»`);
    }
    anotar(cwd, env, { ...v, llamadas: v.llamadas + 1 });
  });
}

/** @param {string} cwd @param {Record<string, string|undefined>} env @param {number} tokens */
export function anotarTokens(cwd, env, tokens) {
  conCandado(cwd, env, () => {
    const v = consumoDeHoy(cwd, env);
    anotar(cwd, env, { ...v, tokens: v.tokens + (Number.isFinite(tokens) && tokens > 0 ? Math.round(tokens) : 0) });
  });
}
