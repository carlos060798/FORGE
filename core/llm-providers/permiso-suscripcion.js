/**
 * permiso-suscripcion.js — Gastar la suscripción lo autoriza la PERSONA en su equipo, no un archivo del proyecto (ADR-80)
 *
 * `llm.provider` vive en el árbol del proyecto, que puede venir de un repositorio ajeno, y una variable de entorno la puede fijar
 * cualquier proceso, también un asistente. Ninguna de las dos autoriza: el permiso se concede en un terminal real, tecleando un código
 * (`fragua config set llm.provider suscripcion-*`, que `fragua init` usa por dentro). Se guarda fuera del proyecto, por proyecto y
 * proveedor. No es una barrera contra quien ya ejecuta código en tu equipo: puede escribir ese archivo a mano.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rutaDeEstado } from '../estado-usuario.js';
import { confirmarConCodigo, ErrorIdentidad } from '../confirmacion-persona.js';
import { adquirir, ErrorBloqueado } from '../ciclo/candado.js';

const ARCHIVO = 'suscripcion.json';

/**
 * Lo guardado en este equipo para este proyecto: el permiso y la cuenta del día. Sin archivo, vacío; ilegible, `null`.
 * @param {string} cwd @param {Record<string, string|undefined>} env
 * @returns {{ proveedores?: unknown, consumo?: any }|null}
 */
export function leerGuardado(cwd, env) {
  try {
    const v = JSON.parse(readFileSync(join(rutaDeEstado(cwd, env), ARCHIVO), 'utf8'));
    return v && typeof v === 'object' ? v : null;
  } catch (e) { return /** @type {any} */ (e)?.code === 'ENOENT' ? {} : null; }
}

/** Por archivo temporal: un corte no deja el archivo a medias. @param {string} cwd @param {Record<string, string|undefined>} env @param {object} v */
export function guardar(cwd, env, v) {
  const dir = rutaDeEstado(cwd, env);
  mkdirSync(dir, { recursive: true });
  const temporal = join(dir, `${ARCHIVO}.${process.pid}.tmp`);
  writeFileSync(temporal, JSON.stringify(v));
  // En Windows el cambio de nombre falla un instante si otro proceso está leyendo el destino
  for (let i = 0; ; i++) {
    try { renameSync(temporal, join(dir, ARCHIVO)); return; } catch (e) {
      if (i >= 50 || !['EPERM', 'EACCES', 'EBUSY'].includes(String(/** @type {any} */ (e).code))) throw e;
      esperar(10);
    }
  }
}

const esperar = (/** @type {number} */ ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/**
 * Leer, cambiar y guardar sin que otra ejecución se meta en medio. Espera su turno hasta 10 s; si no llega, lanza y no se hace nada.
 * @template T @param {string} cwd @param {Record<string, string|undefined>} env @param {() => T} trabajo @returns {T}
 */
export function conCandado(cwd, env, trabajo) {
  const candado = join(rutaDeEstado(cwd, env), 'suscripcion.lock');
  const hasta = Date.now() + 10_000;
  for (;;) {
    let soltar;
    try { soltar = adquirir(candado, 'La cuenta de la suscripción', { breve: true }); } catch (e) {
      if (!(e instanceof ErrorBloqueado) || Date.now() > hasta) throw e;
      esperar(5 + Math.floor(Math.random() * 20));
      continue;
    }
    try { return trabajo(); } finally { soltar(); }
  }
}

/** @param {string} cwd @param {Record<string, string|undefined>} env @returns {string[]} */
function permitidos(cwd, env) {
  const v = leerGuardado(cwd, env);
  return Array.isArray(v?.proveedores) ? v.proveedores : [];
}

/** @param {string} cwd @param {string} proveedor @param {Record<string, string|undefined>} [env] */
export function permitirSuscripcion(cwd, proveedor, env = process.env) {
  conCandado(cwd, env, () => {
    const proveedores = [...new Set([...permitidos(cwd, env), proveedor])];
    guardar(cwd, env, { ...leerGuardado(cwd, env), proveedores });
  });
}

/** @param {string} cwd @param {string} proveedor @param {Record<string, string|undefined>} [env] */
export function suscripcionPermitida(cwd, proveedor, env = process.env) {
  return permitidos(cwd, env).includes(proveedor);
}

/**
 * Concede el permiso solo si hay una persona: terminal real, fuera de integración continua y el código tecleado.
 * @param {{ cwd: string, proveedor: string, env?: Record<string, string|undefined>, stdin: { isTTY?: boolean }, stdout: { isTTY?: boolean },
 *   escribir: (t: string) => void, leerLinea: (pregunta: string) => Promise<string>, codigo?: string }} o
 * @returns {Promise<boolean>} `false` si no se concedió
 */
export async function concederConPersona(o) {
  const env = o.env ?? process.env;
  if (o.stdin?.isTTY !== true || o.stdout?.isTTY !== true || env.CI) return false;
  o.escribir(`Vas a permitir que Fragua gaste el cupo de tu suscripción («${o.proveedor}») en este proyecto.\n`);
  try { await confirmarConCodigo({ escribir: o.escribir, leerLinea: o.leerLinea, codigo: o.codigo }); } catch (e) {
    if (e instanceof ErrorIdentidad) return false;
    throw e;
  }
  permitirSuscripcion(o.cwd, o.proveedor, env);
  return true;
}

/**
 * Topes del día que la persona subió en su terminal para este proyecto (E1-12, ADR-81); `null` si no subió ninguno.
 * @param {string} cwd @param {Record<string, string|undefined>} [env]
 * @returns {{ llamadas?: number, tokens?: number }|null}
 */
export function topesConcedidos(cwd, env = process.env) {
  const t = /** @type {any} */ (leerGuardado(cwd, env))?.topes;
  if (!t || typeof t !== 'object') return null;
  const ok = (/** @type {unknown} */ n) => Number.isInteger(n) && /** @type {number} */ (n) >= 0;
  /** @type {{ llamadas?: number, tokens?: number }} */ const r = {};
  if (ok(t.llamadas)) r.llamadas = t.llamadas;
  if (ok(t.tokens)) r.tokens = t.tokens;
  return Object.keys(r).length > 0 ? r : null;
}

/**
 * Sube (o fija) los topes del día de la suscripción solo si hay una persona: terminal real, fuera de integración continua
 * y el código tecleado. Se recortan al máximo de libro-costos.js. Sin terminal devuelve `false` y no cambia nada.
 * @param {{ cwd: string, topes: { llamadas?: number, tokens?: number }, env?: Record<string, string|undefined>, stdin: { isTTY?: boolean }, stdout: { isTTY?: boolean },
 *   escribir: (t: string) => void, leerLinea: (pregunta: string) => Promise<string>, codigo?: string }} o
 * @returns {Promise<boolean>}
 */
export async function subirTopesConPersona(o) {
  const env = o.env ?? process.env;
  if (o.stdin?.isTTY !== true || o.stdout?.isTTY !== true || env.CI) return false;
  const { MAX_LLAMADAS_SUSCRIPCION, MAX_TOKENS_SUSCRIPCION } = await import('../libro-costos.js');
  const previos = topesConcedidos(o.cwd, env) ?? {};
  const nuevos = { ...previos };
  if (Number.isInteger(o.topes.llamadas) && /** @type {number} */ (o.topes.llamadas) >= 0) nuevos.llamadas = Math.min(/** @type {number} */ (o.topes.llamadas), MAX_LLAMADAS_SUSCRIPCION);
  if (Number.isInteger(o.topes.tokens) && /** @type {number} */ (o.topes.tokens) >= 0) nuevos.tokens = Math.min(/** @type {number} */ (o.topes.tokens), MAX_TOKENS_SUSCRIPCION);
  o.escribir(`Vas a fijar el tope diario de la suscripción en este proyecto: ${nuevos.llamadas ?? 'sin cambio'} llamadas, ${nuevos.tokens ?? 'sin cambio'} tokens.\n`);
  try { await confirmarConCodigo({ escribir: o.escribir, leerLinea: o.leerLinea, codigo: o.codigo }); } catch (e) {
    if (e instanceof ErrorIdentidad) return false;
    throw e;
  }
  conCandado(o.cwd, env, () => guardar(o.cwd, env, { ...leerGuardado(o.cwd, env), topes: nuevos }));
  return true;
}
