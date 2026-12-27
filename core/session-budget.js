/**
 * session-budget.js — Acumulador de costo de tokens por sesión
 *
 * Valora cada llamada con el proveedor y el modelo del evento, con la misma aritmética del libro
 * común (core/libro-costos.js), y además de avisar tiene un tope con parada dura (Principio VIII):
 * con el tope alcanzado `puedeLlamar()` devuelve false y quien inicia llamadas no debe iniciar otra.
 */

import { bus } from './event-bus.js';
import { TABLA, preciosCache, preciosCachePorDefecto } from './precios.js';
import { leerVariableRestrictiva } from './entorno.js';
import { PRECIOS_POR_PROVEEDOR, PRECIO_DESCONOCIDO, esSinCosto, esSuscripcion, esRecuentoValido, precioCompletoDe, recuento } from './precio-llamada.js';
import { TOPE_POR_DEFECTO_USD, esTopeValido, costoDe } from './libro-costos.js';

// Los precios y la regla del coste cero viven en core/precio-llamada.js; se reexportan para no romper a quien los importa de aquí
export {
  esDestinoLocal, registrarDestino, olvidarDestinos, esSinCosto, esRecuentoValido,
  PRECIOS_POR_PROVEEDOR, PRECIO_DESCONOCIDO, tienePrecio, precioDe, precioCompletoDe,
} from './precio-llamada.js';

/**
 * Precio de un modelo cuando el evento no dice de qué proveedor es. Ningún proveedor tiene preferencia (spec
 * 2026-12-03-hooks-y-guardian-neutrales, CA-005-05): se miran todas las tablas; si el identificador está en una, ese precio; si está en
 * varias con precios distintos, el más caro de ellos (entrada y salida por separado, para no marcar menos de lo real); y si no está en
 * ninguna, el más caro conocido (spec 2026-11-12-proveedor-no-fijado), como en el resto del motor.
 * @param {string} modelo
 * @param {Record<string, Record<string, { input: number, output: number }>>} [tablas]  por proveedor (por defecto, la lista incluida)
 * @returns {{ input: number, output: number }}
 */
export function precioParaModelo(modelo, tablas = PRECIOS_POR_PROVEEDOR) {
  const hallados = Object.values(tablas).filter((tabla) => Object.hasOwn(tabla, modelo)).map((tabla) => tabla[modelo]);
  if (hallados.length === 0) return PRECIO_DESCONOCIDO;
  if (hallados.length === 1) return hallados[0];
  return { input: Math.max(...hallados.map((p) => p.input)), output: Math.max(...hallados.map((p) => p.output)) };
}

/**
 * Precios de caché de un modelo cuando el evento no dice de qué proveedor es: de la tabla de cualquier proveedor que lo traiga, sin
 * preferir a ninguno; con varios, el más caro. `null` si ninguno los trae.
 * @param {string} modelo
 * @returns {{ escritura: number, lectura: number } | null}
 */
function preciosCacheParaModelo(modelo) {
  const hallados = Object.keys(TABLA).map((proveedor) => preciosCache(proveedor, modelo)).filter((c) => c !== null);
  if (hallados.length === 0) return null;
  return { escritura: Math.max(...hallados.map((c) => c.escritura)), lectura: Math.max(...hallados.map((c) => c.lectura)) };
}

export class SessionBudget {
  /**
   * @param {number} [umbral_usd]  gasto a partir del cual se emite `budget:warning`
   * @param {{ precios?: Record<string, { input: number, output: number, cacheWrite?: number, cacheRead?: number }>, tope_usd?: number }} [opciones]
   *   `tope_usd`: gasto en el que se detiene (parada dura). Sin él, el tope por defecto (2,00 USD) o el umbral si es mayor.
   */
  constructor(umbral_usd = 1.0, opciones = {}) {
    /** `precios:` del proyecto (USD por token); mandan sobre la lista incluida, como en el ciclo */
    this.precios = opciones.precios ?? {};
    this.tokens_input = 0;
    this.tokens_output = 0;
    this.costo_usd = 0;
    this.llamadas = 0;
    this.alertas_emitidas = 0;
    /** Llamadas de un proveedor con costo cuyo consumo no se pudo contabilizar: sin saber cuánto costaron, no se sigue */
    this.consumos_invalidos = 0;
    this.umbral_usd = umbral_usd;
    // Sin tope declarado nunca es 0 ni «sin límite»: el de por defecto, o el umbral si el usuario lo puso más alto
    this.tope_usd = esTopeValido(opciones.tope_usd) ? /** @type {number} */ (opciones.tope_usd) : Math.max(TOPE_POR_DEFECTO_USD, esTopeValido(umbral_usd) ? umbral_usd : 0);
    this._registrarListener();
  }

  /** Parada dura: false con el tope alcanzado o con un consumo que no se pudo contabilizar. */
  puedeLlamar() {
    return this.consumos_invalidos === 0 && this.costo_usd < this.tope_usd;
  }

  _registrarListener() {
    bus.on('agent:result', async (payload) => {
      // Un acumulador que baja o vale NaN no avisa ni detiene nunca: lo que no es un recuento válido cuenta cero...
      const entrada = recuento(payload.tokens_input);
      const salida = recuento(payload.tokens_output);
      // ...pero de un proveedor con costo es un consumo no informado: no se puede saber cuánto costó y se falla cerrado
      const sinCosto = typeof payload.proveedor === 'string' && esSinCosto(payload.proveedor) && !Object.hasOwn(this.precios, payload.modelo);
      if (!sinCosto && (!esRecuentoValido(payload.tokens_input) || !esRecuentoValido(payload.tokens_output))) this.consumos_invalidos++;
      let costo;
      if (sinCosto || esSuscripcion(payload.proveedor)) {
        costo = 0;
      } else if (typeof payload.proveedor === 'string' && payload.proveedor !== '') {
        // E6-10 (ADR-96): la cifra sale de `costoDe`, como en las otras tres cuentas. Lo que no es un recuento ya contó cero
        costo = costoDe({
          proveedor: payload.proveedor, modelo: payload.modelo, inputTokens: entrada, outputTokens: salida,
          cacheCreationTokens: recuento(payload.tokens_cache_escritura), cacheReadTokens: recuento(payload.tokens_cache_lectura),
        }, { precios: this.precios });
      } else {
        // Evento sin proveedor (quien lo emite no lo informa): la tabla de siempre
        const configurado = Object.hasOwn(this.precios, payload.modelo) ? precioCompletoDe('', payload.modelo, undefined, this.precios) : null;
        const precio = configurado ?? precioParaModelo(payload.modelo);
        // Con caché de prompts parte de la entrada llega aparte (guardada o reutilizada): si no se
        // contara, este acumulador registraría menos de lo que cobra el proveedor
        const cache = configurado ? { escritura: configurado.cacheWrite, lectura: configurado.cacheRead } : (preciosCacheParaModelo(payload.modelo) ?? preciosCachePorDefecto(precio.input));
        costo = entrada * precio.input + salida * precio.output
          + recuento(payload.tokens_cache_escritura) * cache.escritura
          + recuento(payload.tokens_cache_lectura) * cache.lectura;
      }
      this.tokens_input  += entrada;
      this.tokens_output += salida;
      this.costo_usd     += costo;
      this.llamadas++;
      if (this.costo_usd >= this.umbral_usd) {
        this.alertas_emitidas++;
        await bus.emit('budget:warning', {
          tokens_acumulados: this.tokens_input + this.tokens_output,
          costo_usd: this.costo_usd,
          umbral_usd: this.umbral_usd,
          tope_usd: this.tope_usd,
        });
      }
    });
  }

  snapshot() {
    return {
      tokens_input: this.tokens_input,
      tokens_output: this.tokens_output,
      costo_usd: Math.round(this.costo_usd * 1_000_000) / 1_000_000,
      llamadas: this.llamadas,
      alertas_emitidas: this.alertas_emitidas,
    };
  }

  /** Estado de la parada dura (aparte de snapshot(), cuya forma no cambia). */
  estado() {
    return { tope_usd: this.tope_usd, agotado: !this.puedeLlamar() };
  }

  reset() {
    this.tokens_input = 0;
    this.tokens_output = 0;
    this.costo_usd = 0;
    this.llamadas = 0;
    this.alertas_emitidas = 0;
    this.consumos_invalidos = 0;
  }

  resumen() {
    const s = this.snapshot();
    return `[budget] ${s.llamadas} llamadas · ${s.tokens_input + s.tokens_output} tokens · $${s.costo_usd.toFixed(4)} USD`;
  }
}

/** Tope de la sesión: el del usuario si lo fijó (FRAGUA_BUDGET_USD); si no, el de por defecto. Un valor inválido no lo deja en 0 ni ilimitado. */
const topeDeEntorno = (() => {
  const texto = leerVariableRestrictiva('BUDGET_USD', process.env);
  if (texto === undefined || texto === '') return undefined;
  const n = Number(texto);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
})();

export const sessionBudget = new SessionBudget(
  topeDeEntorno ?? 1.0,
  topeDeEntorno === undefined ? {} : { tope_usd: topeDeEntorno },
);
