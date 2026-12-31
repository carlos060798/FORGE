/**
 * libro-costos.js — Libro común de costos con parada dura (ADR-06; Principio VIII)
 *
 * El libro del ciclo verificado, extraído para que lo usen por igual el ciclo, el motor clásico,
 * SessionBudget y los componentes con modelo que vengan: una sola aritmética, un solo `costoDe`.
 * Funciones puras sobre un `Presupuesto` (core/ciclo/estado.js) y, encima, `LibroDeSesion`, un
 * contenedor con estado para quien no vive dentro del estado guardado del ciclo.
 */

import { esRecuentoValido, precioCompletoDe, tienePrecio, esSinCosto, esSuscripcion } from './precio-llamada.js';
import { leerVariable } from './entorno.js';

export class ErrorConsumo extends Error {
  /** @param {string} proveedor */
  constructor(proveedor) {
    super(`El proveedor "${proveedor}" respondió sin datos de consumo; no se puede contabilizar el gasto.`);
    this.name = 'ErrorConsumo';
  }
}

/** Tope de gasto por defecto (USD). El ciclo y el motor clásico lo usan; un archivo del proyecto solo puede bajarlo. */
export const TOPE_POR_DEFECTO_USD = 2.0;

/** @param {unknown} n  ¿Es un tope usable? Un número finito y no negativo. */
export const esTopeValido = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;

export class ErrorSinTope extends Error {
  constructor() {
    super('El libro de costos necesita un tope de gasto válido (número finito, no negativo): no se gasta sin límite.');
    this.name = 'ErrorSinTope';
  }
}

/** Topes de la vía por suscripción, donde no hay precio. Se cambian en el entorno; un archivo del proyecto no puede, un proceso sí. */
export const TOPE_TOKENS_SUSCRIPCION = 600_000;
export const TOPE_LLAMADAS_SUSCRIPCION = 60;
/** Por encima de esto un tope deja de serlo: se recorta. */
const MAX_TOKENS_SUSCRIPCION = 10_000_000;
const MAX_LLAMADAS_SUSCRIPCION = 500;

export { MAX_TOKENS_SUSCRIPCION, MAX_LLAMADAS_SUSCRIPCION };

/** Topes que la persona fijó en su terminal para el proyecto en uso (E1-12); los registra el proveedor por suscripción. */
let concedidos = /** @type {{ llamadas?: number, tokens?: number }|null} */ (null);
/** @param {{ llamadas?: number, tokens?: number }|null} t */
export function usarTopesConcedidos(t) { concedidos = t && typeof t === 'object' ? t : null; }

/**
 * E1-12 (ADR-81): la base es lo que la persona concedió en su terminal (o 60 llamadas y 600.000 tokens); una variable de
 * entorno (`FRAGUA_BUDGET_CALLS`, `FRAGUA_BUDGET_TOKENS`) solo puede BAJARLA: la fija cualquier proceso, también un asistente.
 * @param {Record<string, string|undefined>} [env]
 */
export function topesDeSuscripcion(env = process.env) {
  const base = (/** @type {unknown} */ n, /** @type {number} */ def, /** @type {number} */ max) => Math.min(Number.isInteger(n) && /** @type {number} */ (n) >= 0 ? /** @type {number} */ (n) : def, max);
  const leer = (/** @type {string} */ nombre, /** @type {number} */ techo) => {
    const texto = leerVariable(nombre, env);
    return texto !== undefined && /^\d+$/.test(texto) ? Math.min(Number(texto), techo) : techo;
  };
  return {
    tokens: leer('BUDGET_TOKENS', base(concedidos?.tokens, TOPE_TOKENS_SUSCRIPCION, MAX_TOKENS_SUSCRIPCION)),
    llamadas: leer('BUDGET_CALLS', base(concedidos?.llamadas, TOPE_LLAMADAS_SUSCRIPCION, MAX_LLAMADAS_SUSCRIPCION)),
  };
}

/**
 * @param {{ tope_usd: number, umbral_degradacion_usd: number, gastado_usd: number }} p
 * @returns {'ok'|'degradado'|'agotado'}
 */
export function estadoDe(p) {
  // Sin un tope válido no hay «sin límite»: se cuenta como agotado (falla cerrado, CA-005-02)
  if (!esTopeValido(p.tope_usd)) return 'agotado';
  if (p.gastado_usd >= p.tope_usd) return 'agotado';
  const s = /** @type {any} */ (p);
  if (s.llamadas_suscripcion > 0) {
    const topes = topesDeSuscripcion();
    if (s.llamadas_suscripcion >= topes.llamadas || s.tokens_suscripcion >= topes.tokens) return 'agotado';
  }
  if (p.gastado_usd >= p.umbral_degradacion_usd) return 'degradado';
  return 'ok';
}

/**
 * Lo gastado hoy por suscripción según el total de un libro. El tope es por día: una sesión de ayer se puede retomar hoy.
 * Vacío si no se usó la suscripción.
 * @param {any} total  el de `LibroDeGasto.total()`; sin la cuenta de hoy (datos antiguos), vale la de la sesión
 */
export function consumoDeHoyDe(total) {
  if (!total?.llamadas_suscripcion) return {};
  return {
    llamadas_suscripcion: total.llamadas_suscripcion_hoy ?? total.llamadas_suscripcion,
    tokens_suscripcion: total.tokens_suscripcion_hoy ?? total.tokens_suscripcion,
  };
}

/**
 * Comprobación previa a cada llamada: con el presupuesto agotado no se inicia ninguna.
 * @param {import('./ciclo/estado.js').Presupuesto} p
 */
export function puedeLlamar(p) {
  return p.estado !== 'agotado';
}

/** Tokens de caché de una respuesta: un proveedor que no los informa cuenta cero. */
const entero = (n) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/**
 * Costo en USD de una llamada, cada tipo de token a su precio (CA-001-02). En la API de
 * Anthropic `input_tokens` NO incluye los tokens de caché: son tres cantidades que se suman.
 * @param {{ proveedor: string, modelo: string, inputTokens?: number, outputTokens?: number, cacheCreationTokens?: number, cacheReadTokens?: number }} llamada
 * @param {{ precioDesconocido?: { input: number, output: number }, precios?: Record<string, { input: number, output: number, cacheWrite?: number, cacheRead?: number }> }} [opciones]
 * @returns {number}
 */
export function costoDe(llamada, opciones = {}) {
  // Por suscripción no hay precio por llamada; lo que limita son los tokens y las llamadas (estadoDe)
  if (esSuscripcion(llamada.proveedor)) {
    if (!esRecuentoValido(llamada.inputTokens) || !esRecuentoValido(llamada.outputTokens)) throw new ErrorConsumo(llamada.proveedor);
    return 0;
  }
  // Un proveedor sin costo declarado (stub, Ollama local) o un modelo declarado a cero en `precios:`
  // cuenta cero; el resto, nunca por debajo de lo que cobra el proveedor.
  if (esSinCosto(llamada.proveedor) && !Object.hasOwn(opciones.precios ?? {}, llamada.modelo)) return 0;
  // Entrada y salida inválidas (NaN, negativas, no finitas, decimales) son consumo no informado:
  // fallar cerrado, porque sumarlas haría bajar el gasto o dejarlo en NaN (revisión H-03)
  if (!esRecuentoValido(llamada.inputTokens) || !esRecuentoValido(llamada.outputTokens)) throw new ErrorConsumo(llamada.proveedor);
  const precio = precioCompletoDe(llamada.proveedor, llamada.modelo, opciones.precioDesconocido, opciones.precios);
  const usd = llamada.inputTokens * precio.input
    + llamada.outputTokens * precio.output
    + entero(llamada.cacheCreationTokens) * precio.cacheWrite
    + entero(llamada.cacheReadTokens) * precio.cacheRead;
  // Último cerrojo: un precio roto no puede hacer que el gasto baje ni valga NaN
  if (!Number.isFinite(usd) || usd < 0) throw new ErrorConsumo(llamada.proveedor);
  return usd;
}

/**
 * Los tokens de caché (`cacheCreationTokens`, `cacheReadTokens`) son opcionales: solo los
 * informa un proveedor con caché de prompts. Cuando llegan, el presupuesto gana los campos
 * `tokens_cache_escritura` y `tokens_cache_lectura`; sin ellos, su forma no cambia.
 * @param {import('./ciclo/estado.js').Presupuesto} p
 * @param {{ proveedor: string, modelo: string, inputTokens?: number, outputTokens?: number, cacheCreationTokens?: number, cacheReadTokens?: number }} llamada
 * @param {{ precioDesconocido?: { input: number, output: number }, precios?: Record<string, { input: number, output: number }> }} [opciones]
 *        `precios`: los de `precios:` del proyecto (USD por token); mandan sobre la lista incluida
 * @returns {import('./ciclo/estado.js').Presupuesto}
 */
/**
 * Cota de la estimación de una llamada cancelada: por encima de esto no es una estimación de entrada
 * creíble (ninguna ventana de contexto llega) y se trata como no informada (N4-10).
 */
export const MAX_TOKENS_ESTIMADOS = 2_000_000;

/**
 * Presupuesto tras una llamada cancelada por tiempo: suma la estimación de la entrada (el proveedor
 * pudo procesarla y cobrarla). Si no hay estimación válida, el presupuesto no cambia.
 * @param {import('./ciclo/estado.js').Presupuesto} p
 * @param {{ abortada?: boolean, tokensEstimados?: number, proveedor?: string, modelo?: string }} r
 * @param {{ precios?: Record<string, { input: number, output: number }> }} [opciones]
 * @returns {import('./ciclo/estado.js').Presupuesto}
 */
export function trasAbortada(p, r, opciones = {}) {
  if (r?.abortada !== true || !Number.isInteger(r.tokensEstimados) || Number(r.tokensEstimados) < 0 || Number(r.tokensEstimados) > MAX_TOKENS_ESTIMADOS) return p;
  try {
    return registrar(p, { proveedor: String(r.proveedor), modelo: String(r.modelo), inputTokens: r.tokensEstimados, outputTokens: 0 }, opciones);
  } catch { return p; }
}

export function registrar(p, llamada, opciones = {}) {
  const sinCosto = esSinCosto(llamada.proveedor);
  const faltaConsumo = !esRecuentoValido(llamada.inputTokens) || !esRecuentoValido(llamada.outputTokens);
  if (faltaConsumo && !sinCosto) throw new ErrorConsumo(llamada.proveedor);

  // Un proveedor sin costo que informe algo inválido cuenta cero tokens: el acumulador no se corrompe
  const tokensIn  = esRecuentoValido(llamada.inputTokens) ? llamada.inputTokens : 0;
  const tokensOut = esRecuentoValido(llamada.outputTokens) ? llamada.outputTokens : 0;
  const cacheEscritura = entero(llamada.cacheCreationTokens);
  const cacheLectura   = entero(llamada.cacheReadTokens);
  const hayCache = cacheEscritura > 0 || cacheLectura > 0 || 'tokens_cache_escritura' in p || 'tokens_cache_lectura' in p;

  const siguiente = {
    ...p,
    gastado_usd: p.gastado_usd + costoDe(llamada, opciones),
    llamadas:    p.llamadas + 1,
    tokens_in:   p.tokens_in + tokensIn,
    tokens_out:  p.tokens_out + tokensOut,
    ...(hayCache ? {
      tokens_cache_escritura: (/** @type {any} */ (p).tokens_cache_escritura ?? 0) + cacheEscritura,
      tokens_cache_lectura:   (/** @type {any} */ (p).tokens_cache_lectura ?? 0) + cacheLectura,
    } : {}),
    ...(esSuscripcion(llamada.proveedor) ? {
      llamadas_suscripcion: (/** @type {any} */ (p).llamadas_suscripcion ?? 0) + 1,
      tokens_suscripcion:   (/** @type {any} */ (p).tokens_suscripcion ?? 0) + tokensIn + tokensOut + cacheEscritura + cacheLectura,
    } : {}),
  };
  siguiente.estado = estadoDe(siguiente);
  return siguiente;
}

/**
 * ¿Se cobró esta llamada al precio de modelo desconocido? El ciclo deja entonces un aviso
 * con el nombre del modelo (ADR-19): cobrar de más en silencio esconde una tabla anticuada.
 * @param {{ proveedor: string, modelo: string }} llamada
 * @param {Record<string, { input: number, output: number }>} [precios]  `precios:` del proyecto
 */
export function sinPrecioConocido(llamada, precios) {
  return !tienePrecio(llamada.proveedor, llamada.modelo, precios);
}

/** Modelos sin precio ya avisados, por configuración del ciclo (una sesión = un objeto de configuración). */
const AVISADOS = new WeakMap();

/**
 * Aviso de modelo sin precio, UNA vez por sesión y modelo, con la clave de `precios:` que falta (F4).
 * Devuelve `null` si el modelo tiene precio o ya se avisó. No cambia lo que se cobra: sigue siendo
 * el más caro conocido; solo dice cómo declarar el precio (o el coste cero, de forma explícita).
 * @param {{ proveedor: string, modelo: string }} llamada
 * @param {{ precios?: Record<string, { input: number, output: number }> } | undefined} config  la del ciclo
 * @returns {{ modelo: string, proveedor: string, aviso: string, claves: string[] } | null}
 */
export function avisoSinPrecio(llamada, config) {
  if (esSuscripcion(llamada.proveedor)) return null;
  if (!sinPrecioConocido(llamada, config?.precios)) return null;
  const clave = `${llamada.proveedor}/${llamada.modelo}`;
  if (config && typeof config === 'object') {
    let vistos = AVISADOS.get(config);
    if (!vistos) AVISADOS.set(config, vistos = new Set());
    if (vistos.has(clave)) return null;
    vistos.add(clave);
  }
  const claves = [`${llamada.modelo}_entrada`, `${llamada.modelo}_salida`];
  return {
    modelo: llamada.modelo, proveedor: llamada.proveedor, claves,
    aviso: `El modelo "${llamada.modelo}" no tiene precio conocido: se cobra al más caro conocido. Añade ${claves.join(' y ')} (USD por millón de tokens) en precios: de sdd.config.yaml; si no cuesta nada, decláralo con 0 en ambas.`,
  };
}

/**
 * Amplía el tope tras una revisión humana (`--presupuesto-extra`).
 * @param {import('./ciclo/estado.js').Presupuesto} p
 * @param {number} extraUsd
 * @returns {import('./ciclo/estado.js').Presupuesto}
 */
export function ampliar(p, extraUsd) {
  const siguiente = { ...p, tope_usd: p.tope_usd + Math.max(0, extraUsd) };
  siguiente.estado = estadoDe(siguiente);
  return siguiente;
}

/**
 * E1-02 (P2): el libro de gasto del ciclo (`gasto.jsonl` de la sesión, core/ciclo/diario.js) con la forma de un
 * `LibroDeSesion`, para el orquestador. Con el ciclo verificado, las tareas que no son de código las ejecuta el
 * orquestador: así su gasto se anota en el MISMO libro que el del ciclo y el mismo tope las para.
 * @param {{ total: () => any, anotar: (l: any) => void, tope?: () => number|null }} gasto  un `LibroDeGasto`
 * @param {{ tope_usd: unknown, umbral_degradacion_usd?: number, precios?: Record<string, { input: number, output: number }>, etiqueta?: string }} opciones
 *   `etiqueta`: con qué tarea se anota (el orquestador no la pasa); por defecto «fuera-del-ciclo»
 */
export function libroSobreGasto(gasto, opciones) {
  if (!esTopeValido(opciones?.tope_usd)) throw new ErrorSinTope();
  const topeBase = /** @type {number} */ (opciones.tope_usd);
  const etiqueta = opciones.etiqueta ?? 'fuera-del-ciclo';
  const precios = { precios: opciones.precios };
  /** @returns {import('./ciclo/estado.js').Presupuesto} */
  const presupuesto = () => {
    const t = gasto.total();
    const tope = Math.max(topeBase, gasto.tope?.() ?? 0);
    const p = /** @type {any} */ ({
      gastado_usd: t.usd, llamadas: t.llamadas, tokens_in: t.tokens_in, tokens_out: t.tokens_out,
      ...consumoDeHoyDe(t),
      tope_usd: tope, umbral_degradacion_usd: Math.min(opciones.umbral_degradacion_usd ?? tope * 0.75, tope),
    });
    p.estado = estadoDe(p);
    return p;
  };
  /** @param {any} llamada @param {boolean} estimado */
  const anotar = (llamada, estimado) => {
    const antes = presupuesto();
    // `registrar` valida el consumo (ErrorConsumo) y calcula el costo con la misma aritmética que el resto
    const despues = registrar(antes, llamada, precios);
    gasto.anotar({
      taskId: etiqueta, usd: Math.max(0, despues.gastado_usd - antes.gastado_usd), proveedor: llamada.proveedor, modelo: llamada.modelo,
      inputTokens: despues.tokens_in - antes.tokens_in, outputTokens: despues.tokens_out - antes.tokens_out,
      ...(typeof llamada.cacheCreationTokens === 'number' || typeof llamada.cacheReadTokens === 'number'
        ? { cacheCreationTokens: entero(llamada.cacheCreationTokens), cacheReadTokens: entero(llamada.cacheReadTokens) } : {}),
      ...(estimado ? { estimado: true } : {}),
    });
    return presupuesto();
  };
  return {
    get presupuesto() { return presupuesto(); },
    puedeLlamar: () => puedeLlamar(presupuesto()),
    /** @param {Parameters<typeof registrar>[1]} llamada */
    registrar: (llamada) => anotar(llamada, false),
    /** @param {{ abortada?: boolean, tokensEstimados?: number, proveedor?: string, modelo?: string }} r */
    registrarAbortada: (r) => {
      if (r?.abortada !== true || !Number.isInteger(r.tokensEstimados) || Number(r.tokensEstimados) < 0 || Number(r.tokensEstimados) > MAX_TOKENS_ESTIMADOS) return presupuesto();
      try { return anotar({ proveedor: String(r.proveedor), modelo: String(r.modelo), inputTokens: r.tokensEstimados, outputTokens: 0 }, true); } catch { return presupuesto(); }
    },
  };
}

/**
 * Libro común con estado, para quien no vive dentro del estado guardado del ciclo: el motor clásico,
 * un componente con modelo, un consumidor de prueba. Misma aritmética que el ciclo (usa `registrar`,
 * `ampliar` y `estadoDe`). Sin tope válido no se construye.
 */
export class LibroDeSesion {
  /**
   * @param {{ tope_usd: unknown, umbral_degradacion_usd?: number, precios?: Record<string, { input: number, output: number }>, precioDesconocido?: { input: number, output: number }, inicial?: Partial<import('./ciclo/estado.js').Presupuesto>, alCambiar?: (p: import('./ciclo/estado.js').Presupuesto) => void }} opciones
   */
  constructor(opciones) {
    if (!esTopeValido(opciones?.tope_usd)) throw new ErrorSinTope();
    const tope = /** @type {number} */ (opciones.tope_usd);
    const umbral = Math.min(opciones.umbral_degradacion_usd ?? tope * 0.75, tope);
    /** @type {import('./ciclo/estado.js').Presupuesto} */
    this.presupuesto = { gastado_usd: 0, llamadas: 0, tokens_in: 0, tokens_out: 0, ...opciones.inicial, tope_usd: tope, umbral_degradacion_usd: umbral, estado: 'ok' };
    this.presupuesto.estado = estadoDe(this.presupuesto);
    this._opciones = { precios: opciones.precios, precioDesconocido: opciones.precioDesconocido };
    this._alCambiar = opciones.alCambiar;
  }

  /** Comprobación previa a cada llamada: con el tope alcanzado no se inicia ninguna. */
  puedeLlamar() { return puedeLlamar(this.presupuesto); }

  /**
   * Anota una llamada ya hecha. Un consumo inválido lanza `ErrorConsumo` y no cambia nada.
   * @param {Parameters<typeof registrar>[1]} llamada
   */
  registrar(llamada) {
    this.presupuesto = registrar(this.presupuesto, llamada, this._opciones);
    this._alCambiar?.(this.presupuesto);
    return this.presupuesto;
  }

  /** Anota la estimación de una llamada cancelada por tiempo (como el ciclo). @param {Parameters<typeof trasAbortada>[1]} r */
  registrarAbortada(r) {
    this.presupuesto = trasAbortada(this.presupuesto, r, this._opciones);
    this._alCambiar?.(this.presupuesto);
    return this.presupuesto;
  }

  /** Ampliación explícita del tope (`--presupuesto-extra`). @param {number} extraUsd */
  ampliar(extraUsd) {
    this.presupuesto = ampliar(this.presupuesto, extraUsd);
    this._alCambiar?.(this.presupuesto);
    return this.presupuesto;
  }
}
