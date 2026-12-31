/**
 * precio-llamada.js — Precios por proveedor y modelo, y quién cuenta cero (ADR-19)
 *
 * Funciones puras de valoración, sin el bus de eventos: las usan el libro común de costos
 * (core/libro-costos.js) y el acumulador de la sesión (core/session-budget.js). Vivían en
 * session-budget.js; se separaron para que el libro no dependa del acumulador (importación circular).
 */

import { precioMasCaro, preciosCache, preciosCachePorDefecto, tablaPorToken } from './precios.js';

// Los precios viven en core/precios.js (ADR-19): aquí solo se leen
const TABLA_POR_TOKEN = tablaPorToken();

/**
 * Coste cero solo por declaración explícita (spec proveedores-agnosticos, CA-004-01), nunca por el
 * nombre del proveedor. Hay tres formas de declararlo:
 *   - `precios:` del proyecto con el modelo a cero (lo resuelve `precioDe`, como cualquier precio);
 *   - un proveedor Ollama cuyo `base_url` es de la propia máquina (loopback): lo registra su constructor;
 *   - el proveedor `stub`, que es de pruebas y no llama a ningún servicio.
 * Contra un Ollama remoto sin declarar se cuenta al precio más caro conocido, con aviso.
 */
const PROVEEDORES_DE_PRUEBAS = new Set(['stub']);

/** Vías por suscripción: no se facturan por llamada. No son «gratis»: gastan el cupo del plan y tienen su tope en tokens y llamadas. */
const POR_SUSCRIPCION = new Set(['suscripcion-claude', 'suscripcion-codex']);
/** @param {unknown} proveedor */
export function esSuscripcion(proveedor) { return POR_SUSCRIPCION.has(String(proveedor)); }

/** Destino de cada proveedor de modelos locales visto en esta sesión. Un destino remoto manda sobre uno local. */
const DESTINOS = new Map();

/**
 * ¿Es una URL de la propia máquina (localhost, 127.0.0.0/8, ::1)?
 * @param {string} url
 */
export function esDestinoLocal(url) {
  let host;
  try { host = new URL(String(url)).hostname.toLowerCase(); } catch { return false; }
  host = host.replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '::1' || /^127(\.\d{1,3}){3}$/.test(host);
}

/**
 * Un proveedor registra a dónde llama. Solo un destino local deja el proveedor sin coste; basta uno
 * remoto en la sesión para que se cuente (falla cerrado: nunca se cuenta de menos).
 * @param {string} proveedor
 * @param {string} baseUrl
 */
export function registrarDestino(proveedor, baseUrl) {
  if (!esDestinoLocal(baseUrl)) DESTINOS.set(proveedor, 'remoto');
  else if (DESTINOS.get(proveedor) !== 'remoto') DESTINOS.set(proveedor, 'local');
}

/** Solo para pruebas. */
export function olvidarDestinos() { DESTINOS.clear(); }

/**
 * ¿Cuenta este proveedor cero por sí mismo (sin mirar `precios:`)? Solo el stub y un Ollama local registrado.
 * @param {string} proveedor
 */
export function esSinCosto(proveedor) {
  return PROVEEDORES_DE_PRUEBAS.has(proveedor) || DESTINOS.get(proveedor) === 'local';
}

/**
 * ¿Es un recuento de tokens que se puede contabilizar? Un entero finito y no negativo. Todo lo
 * demás (NaN, Infinity, negativos, decimales, texto) es consumo no informado: si se sumara, el
 * gasto podría bajar o ser NaN y el tope (Principio VIII) no saltaría nunca (revisión H-03).
 * @param {unknown} n
 * @returns {n is number}
 */
export function esRecuentoValido(n) {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0;
}

/** Recuento de tokens de caché o de un acumulador: lo inválido cuenta cero (nunca resta). */
export const recuento = (n) => (esRecuentoValido(n) ? n : 0);

/** Precios de la lista incluida por proveedor y modelo, en USD por token (datos: core/precios.js). */
export const PRECIOS_POR_PROVEEDOR = TABLA_POR_TOKEN;

/**
 * ¿Es un precio del proyecto para un modelo fuera de la tabla que la persona no permitió? (E1-01; lo marca
 * `limitarPreciosDelProyecto`). Ese precio solo puede subir lo que se cobra y no hace «conocido» al modelo.
 * @param {unknown} p
 */
const sinPermiso = (p) => /** @type {any} */ (p)?.sinPermiso === true;

/** Precio que se aplica a un modelo desconocido: el más caro de la lista incluida. */
export const PRECIO_DESCONOCIDO = precioMasCaro();

/**
 * ¿Hay un precio para este modelo, en la configuración del proyecto o en la lista incluida?
 * Un proveedor sin costo declarado (stub, Ollama local) siempre lo tiene (cero).
 * @param {string} proveedor
 * @param {string} modelo
 * @param {Record<string, { input: number, output: number }>} [configurados]  `precios:` del proyecto, en USD por token
 */
export function tienePrecio(proveedor, modelo, configurados = {}) {
  return esSinCosto(proveedor)
    || (Object.hasOwn(configurados, modelo) && !sinPermiso(configurados[modelo]))
    || Object.hasOwn(PRECIOS_POR_PROVEEDOR[proveedor] ?? {}, modelo);
}

/**
 * Orden: precio configurado en el proyecto → proveedor sin costo declarado → lista incluida →
 * precio de modelo desconocido (el más caro conocido, contando lo configurado).
 * @param {string} proveedor
 * @param {string} modelo
 * @param {{ input: number, output: number }} [desconocido]
 * @param {Record<string, { input: number, output: number }>} [configurados]  `precios:` del proyecto, en USD por token
 * @returns {{ input: number, output: number }}
 */
export function precioDe(proveedor, modelo, desconocido, configurados = {}) {
  if (Object.hasOwn(configurados, modelo)) {
    const p = configurados[modelo];
    if (!sinPermiso(p)) return p;
    // E1-01: un precio del proyecto sin permiso de la persona solo sube lo que se cobra
    if (esSinCosto(proveedor)) return { input: p.input, output: p.output };
    const caro = desconocido ?? precioMasCaro(configurados);
    return { input: Math.max(p.input, caro.input), output: Math.max(p.output, caro.output) };
  }
  if (esSinCosto(proveedor)) return { input: 0, output: 0 };
  const incluidos = PRECIOS_POR_PROVEEDOR[proveedor] ?? {};
  if (Object.hasOwn(incluidos, modelo)) return incluidos[modelo];
  return desconocido ?? precioMasCaro(configurados);
}

/**
 * Los cuatro precios de una llamada, en USD por token: entrada, salida, escritura de caché
 * y lectura de caché (spec 2026-10-09-puesta-al-dia, CA-001-02 y CA-001-03).
 *
 * Orden para los de caché: los que indique el proyecto (`<id>_cache_escritura` y
 * `<id>_cache_lectura` en `precios:`) → los de la lista incluida, si el precio de entrada
 * también sale de ella → el precio de entrada (lectura) y el de entrada × 1,25 (escritura).
 * Así un modelo sin precios de caché nunca se cobra por debajo de lo que cobra el proveedor.
 * @param {string} proveedor
 * @param {string} modelo
 * @param {{ input: number, output: number }} [desconocido]
 * @param {Record<string, { input: number, output: number, cacheWrite?: number, cacheRead?: number }>} [configurados]
 * @returns {{ input: number, output: number, cacheWrite: number, cacheRead: number }}
 */
export function precioCompletoDe(proveedor, modelo, desconocido, configurados = {}) {
  const base = precioDe(proveedor, modelo, desconocido, configurados);
  const defecto = preciosCachePorDefecto(base.input);
  if (Object.hasOwn(configurados, modelo)) {
    const cfg = configurados[modelo];
    if (sinPermiso(cfg) && !esSinCosto(proveedor)) {
      return { input: base.input, output: base.output, cacheWrite: Math.max(cfg.cacheWrite ?? 0, defecto.escritura), cacheRead: Math.max(cfg.cacheRead ?? 0, defecto.lectura) };
    }
    return { input: base.input, output: base.output, cacheWrite: cfg.cacheWrite ?? defecto.escritura, cacheRead: cfg.cacheRead ?? defecto.lectura };
  }
  if (esSinCosto(proveedor)) return { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
  const incluidos = preciosCache(proveedor, modelo);
  return {
    input: base.input, output: base.output,
    cacheWrite: incluidos?.escritura ?? defecto.escritura,
    cacheRead:  incluidos?.lectura ?? defecto.lectura,
  };
}
