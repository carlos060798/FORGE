// @ts-check
/**
 * modos/resolver.js — Exigencias efectivas = max(SUELO_NUCLEO, mínimos(riesgo ∪ disparadores), proyecto)
 * (spec 2026-11-27-modos-de-riesgo-y-persona RF-001, ADR-28 en propuesta).
 *
 * PURO: sin E/S, sin entorno, sin reloj (CA-002-05). Solo importa la tabla. La persona no es una entrada del
 * cálculo (RF-002): `exigenciasPara` la acepta y la descarta a propósito para que la prueba lo demuestre.
 *
 * Un valor del proyecto que no se entiende (tipo equivocado, NaN, fuera de rango) no baja nada: se ignora con
 * aviso, igual que uno por debajo del mínimo. El resultado es una copia: mutarlo no toca la tabla.
 */

import { CAMPOS, MINIMOS, SUELO_NUCLEO, RIESGOS, DATOS_QUE_EXIGEN_MVP, RIESGOS_NO_SOPORTADOS, RIESGO_POR_DEFECTO, rangoRiesgo } from './tabla.js';

/** @typedef {import('./tabla.js').Exigencias} Exigencias */
/** @typedef {import('./tabla.js').Riesgo} Riesgo */
/** @typedef {{ dato: string, fuente: string, detalle: string }} Disparador */

/**
 * ¿Es `v` un valor válido del campo? @param {string} campo @param {unknown} v
 */
function valido(campo, v) {
  const c = /** @type {any} */ (CAMPOS)[campo];
  if (!c) return false;
  if (c.tipo === 'orden') return typeof v === 'string' && c.orden.includes(v);
  if (c.tipo === 'mayor' || c.tipo === 'menor') return typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (c.tipo === 'booleano') return typeof v === 'boolean';
  if (c.tipo === 'conjunto') return Array.isArray(v) && v.every((x) => typeof x === 'string');
  return false;
}

/**
 * Compara dos valores de un campo en su orden de exigencia: >0 si `a` es más estricto, <0 si menos, 0 si igual.
 * Un valor no válido es el menos estricto de todos (así nunca gana un máximo).
 * @param {string} campo @param {unknown} a @param {unknown} b @returns {number}
 */
export function compararCampo(campo, a, b) {
  const va = valido(campo, a);
  const vb = valido(campo, b);
  if (!va || !vb) return va === vb ? 0 : va ? 1 : -1;
  const c = /** @type {any} */ (CAMPOS)[campo];
  if (c.tipo === 'orden') return c.orden.indexOf(a) - c.orden.indexOf(b);
  if (c.tipo === 'mayor') return Math.sign(/** @type {number} */ (a) - /** @type {number} */ (b));
  if (c.tipo === 'menor') return Math.sign(/** @type {number} */ (b) - /** @type {number} */ (a));
  if (c.tipo === 'booleano') return Number(a) - Number(b);
  // conjunto: superconjunto es más estricto; incomparables cuentan como «menos» para no ocultar una bajada
  const A = new Set(/** @type {string[]} */ (a));
  const B = new Set(/** @type {string[]} */ (b));
  const aContieneB = [...B].every((x) => A.has(x));
  const bContieneA = [...A].every((x) => B.has(x));
  if (aContieneB && bContieneA) return 0;
  if (aContieneB) return 1;
  return -1;
}

/** Máximo en el orden del campo (para conjuntos, la unión). @param {string} campo @param {any} a @param {any} b */
function maximo(campo, a, b) {
  if (/** @type {any} */ (CAMPOS)[campo].tipo === 'conjunto') {
    return [...new Set([...(valido(campo, a) ? a : []), ...(valido(campo, b) ? b : [])])].sort();
  }
  return compararCampo(campo, a, b) >= 0 ? a : b;
}

/** @param {Riesgo} a @param {Riesgo} b @returns {Riesgo} */
const mayorRiesgo = (a, b) => (rangoRiesgo(a) >= rangoRiesgo(b) ? a : b);

/** @param {unknown} v */
const mostrar = (v) => (typeof v === 'string' ? v : JSON.stringify(v));

/**
 * @param {{ riesgo?: string, datos?: readonly string[], proyecto?: Record<string, unknown> }} entrada
 *   riesgo: `modo.riesgo` ya validado (sin él, el de por defecto); datos: `modo.datos` declarados;
 *   proyecto: valores del proyecto por campo de CAMPOS (solo pueden subir).
 * @param {readonly Disparador[]} [disparadores]  detectados o del selector (solo suben)
 * @returns {{ riesgo: Riesgo, riesgoEfectivo: Riesgo, exigencias: Exigencias, avisos: string[],
 *   riesgoNoDeclarado: Disparador[], noSoportado: boolean }}
 */
export function resolverModo(entrada, disparadores = []) {
  const riesgo = /** @type {Riesgo} */ (RIESGOS.includes(/** @type {any} */ (entrada.riesgo)) ? entrada.riesgo : RIESGO_POR_DEFECTO);
  const declarados = (entrada.datos ?? []).map((dato) => ({ dato, fuente: 'modo.datos', detalle: 'declarado en .sdd/sdd.config.yaml' }));
  const todos = [...declarados, ...disparadores];
  const exigenMvp = todos.filter((d) => DATOS_QUE_EXIGEN_MVP.includes(/** @type {any} */ (d.dato)));
  const riesgoEfectivo = exigenMvp.length > 0 ? mayorRiesgo(riesgo, 'mvp') : riesgo;
  const riesgoNoDeclarado = rangoRiesgo(riesgo) < rangoRiesgo('mvp') ? exigenMvp.map((d) => ({ ...d })) : [];

  const minimos = MINIMOS[riesgoEfectivo];
  const proyecto = entrada.proyecto ?? {};
  /** @type {string[]} */ const avisos = [];
  /** @type {Record<string, any>} */ const exigencias = {};
  for (const campo of Object.keys(CAMPOS)) {
    const c = /** @type {any} */ (CAMPOS)[campo];
    let efectivo = maximo(campo, /** @type {any} */ (SUELO_NUCLEO)[campo], /** @type {any} */ (minimos)[campo]);
    if (Object.hasOwn(proyecto, campo) && proyecto[campo] !== undefined) {
      const pedido = proyecto[campo];
      if (!valido(campo, pedido)) avisos.push(`${c.clave} = ${mostrar(pedido)} no es un valor válido para el modo: se ignora (se usa ${mostrar(efectivo)}).`);
      else if (compararCampo(campo, pedido, efectivo) < 0) avisos.push(`${c.clave} = ${mostrar(pedido)} está por debajo del mínimo del modo ${riesgoEfectivo} (${mostrar(efectivo)}): se ignora. El proyecto solo puede subir exigencias.`);
      efectivo = maximo(campo, efectivo, pedido);
    }
    exigencias[campo] = Array.isArray(efectivo) ? [...efectivo] : efectivo;
  }
  return {
    riesgo, riesgoEfectivo, exigencias: /** @type {Exigencias} */ (exigencias), avisos, riesgoNoDeclarado,
    noSoportado: RIESGOS_NO_SOPORTADOS.includes(riesgoEfectivo),
  };
}

/**
 * Fachada para quien tenga la persona a mano: la persona NO entra en el cálculo (RF-002, CA-001-02).
 * @param {{ riesgo?: string, datos?: readonly string[], proyecto?: Record<string, unknown>, persona?: string, disparadores?: readonly Disparador[] }} e
 * @returns {Exigencias}
 */
export function exigenciasPara(e) {
  const { persona: _persona, disparadores = [], ...resto } = e;
  return resolverModo(resto, disparadores).exigencias;
}
