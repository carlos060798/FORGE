/**
 * consumo-suscripcion.js — Tope de la vía por suscripción, por proyecto y día (ADR-80)
 *
 * El libro del ciclo cuenta por sesión: relanzar lo reiniciaba. Aquí se suma todo lo del día (hora local) en el mismo archivo que el
 * permiso, fuera del proyecto: borrarlo para empezar de cero quita también el permiso, que solo se concede en un terminal. Se mira
 * ANTES de lanzar el programa; una llamada fallida también cuenta, porque pudo gastar cupo. Ilegible o con cifras imposibles, no se
 * llama. Cada apunte va con candado: dos ejecuciones a la vez en el mismo proyecto no pierden llamadas ni pasan del tope.
 *
 * Antes de llamar se apartan también los tokens que la llamada puede gastar, y al terminar se cambian por los reales. Lo apartado
 * por un proceso que ya no existe se da por gastado. LÍMITE: el programa de la herramienta añade texto propio y no admite un
 * máximo de respuesta, así que lo previsto es una estimación y la última llamada puede gastar algo más.
 */

import { leerGuardado, guardar, conCandado } from './permiso-suscripcion.js';
import { topesDeSuscripcion } from '../libro-costos.js';
import { ErrorTopeDeSuscripcion } from './errores.js';
import { randomUUID } from 'node:crypto';
import { diaLocal as hoy } from '../gasto/dia.js';
import { reservaViva } from '../gasto/reservas.js';

/** @typedef {{ id: string, pid: number, ts: number, tokens: number }} Apartado */
/** @typedef {{ dia: string, llamadas: number, tokens: number, apartados?: Apartado[] }} Consumo */

/** @param {string} cwd @param {Record<string, string|undefined>} env @returns {Consumo} */
export function consumoDeHoy(cwd, env = process.env) {
  const nuevo = { dia: hoy(), llamadas: 0, tokens: 0 };
  const todo = leerGuardado(cwd, env);
  const v = todo?.consumo;
  if (todo !== null && v === undefined) return nuevo;
  const cuenta = (/** @type {unknown} */ n) => Number.isInteger(n) && /** @type {number} */ (n) >= 0;
  if (!cuenta(v?.llamadas) || !cuenta(v?.tokens)) throw new ErrorTopeDeSuscripcion('no se puede leer la cuenta del día de este proyecto');
  return v.dia === nuevo.dia ? v : nuevo;
}

/** @param {string} cwd @param {Record<string, string|undefined>} env @param {Consumo} consumo */
const anotar = (cwd, env, consumo) => guardar(cwd, env, { ...leerGuardado(cwd, env), consumo });

/** Los apartados de llamadas en marcha y, aparte, los tokens de las que murieron sin decir cuánto gastaron. @param {Consumo} v */
function repartir(v) {
  const todos = Array.isArray(v.apartados) ? v.apartados.filter((a) => Number.isInteger(a?.tokens) && a.tokens >= 0) : [];
  const vivos = todos.filter(reservaViva);
  const perdidos = todos.filter((a) => !vivos.includes(a)).reduce((n, a) => n + a.tokens, 0);
  return { vivos, perdidos };
}

/** @param {Consumo} v @param {number} tokens @param {Apartado[]} apartados @returns {Consumo} */
const conApartados = (v, tokens, apartados) => {
  const { apartados: _antes, ...resto } = v;
  return { ...resto, tokens, ...(apartados.length > 0 ? { apartados } : {}) };
};

/**
 * Cuenta una llamada antes de hacerla y aparta los tokens que puede gastar, o se detiene si no queda sitio.
 * @param {string} cwd @param {string} proveedor @param {Record<string, string|undefined>} env @param {number} [previstos] tokens que puede gastar
 * @returns {string|undefined} con qué se suelta en `anotarTokens`; sin `previstos`, nada
 */
export function apartarLlamada(cwd, proveedor, env = process.env, previstos = 0) {
  const id = previstos > 0 ? randomUUID() : undefined;
  conCandado(cwd, env, () => {
    const leido = consumoDeHoy(cwd, env);
    const { vivos, perdidos } = repartir(leido);
    const v = conApartados(leido, leido.tokens + perdidos, vivos);
    const enMarcha = vivos.reduce((n, a) => n + a.tokens, 0);
    const topes = topesDeSuscripcion(env);
    if (v.llamadas >= topes.llamadas || v.tokens >= topes.tokens) {
      throw new ErrorTopeDeSuscripcion(`hoy van ${v.llamadas} de ${topes.llamadas} llamadas y ${v.tokens} de ${topes.tokens} tokens en este proyecto con «${proveedor}»`);
    }
    if (v.tokens + enMarcha + previstos > topes.tokens) {
      throw new ErrorTopeDeSuscripcion(`hoy van ${v.tokens} de ${topes.tokens} tokens en este proyecto con «${proveedor}»${enMarcha > 0 ? `, hay ${enMarcha} apartados para llamadas en marcha` : ''} y la siguiente llamada puede gastar unos ${previstos}`);
    }
    anotar(cwd, env, conApartados({ ...v, llamadas: v.llamadas + 1 }, v.tokens, id ? [...vivos, { id, pid: process.pid, ts: Date.now(), tokens: previstos }] : vivos));
  });
  return id;
}

/** Apunta lo gastado y, a la vez, suelta lo apartado con `id`. @param {string} cwd @param {Record<string, string|undefined>} env @param {number} tokens @param {string} [id] */
export function anotarTokens(cwd, env, tokens, id) {
  conCandado(cwd, env, () => {
    const v = consumoDeHoy(cwd, env);
    const { vivos, perdidos } = repartir(v);
    anotar(cwd, env, conApartados(v, v.tokens + perdidos + (Number.isFinite(tokens) && tokens > 0 ? Math.round(tokens) : 0), vivos.filter((a) => a.id !== id)));
  });
}
