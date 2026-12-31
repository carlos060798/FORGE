// @ts-check
/**
 * reservas.js — Apartar lo que una llamada puede costar ANTES de hacerla (spec 2026-12-29-gasto-antes-y-con-tope, P11)
 *
 * El libro (`gasto.jsonl`) solo sabe lo ya gastado: dos procesos a la vez, o una sola llamada cara con el tope casi alcanzado,
 * lo superaban. Aquí se aparta el máximo que puede costar la llamada; si lo gastado, lo apartado y eso no caben en el tope, no
 * se llama. Quien aparta anota después el gasto real en el libro y SOLO ENTONCES suelta: entre medias nunca falta nada.
 *
 * Vive junto al libro de la sesión. Una reserva de un proceso que ya no existe se retira: su gasto lo cuenta la intención sin
 * cerrar del diario (core/ciclo/index.js).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { adquirir, ErrorBloqueado, procesoVivo } from '../ciclo/candado.js';
import { esSinCosto, esSuscripcion, precioCompletoDe } from '../precio-llamada.js';

/** Lo más que se le pide de respuesta a un modelo en una llamada (`maxTokens` de core/agent-registry.js). */
export const MAX_TOKENS_DE_SALIDA = 8192;
/** Una reserva más vieja que esto es de una llamada que ya no puede estar en marcha, aunque su pid se haya reutilizado. */
const EDAD_MAXIMA_MS = 6 * 60 * 60 * 1000;
/** Holgura para que sumar decimales no niegue una llamada que cabe justa. */
const HOLGURA = 1e-9;

/** ¿Sigue en marcha quien apartó esto? @param {{ pid?: unknown, ts?: unknown }} r */
export function reservaViva(r) {
  const edad = Date.now() - Number(r?.ts);
  return Number.isInteger(r?.pid) && edad < EDAD_MAXIMA_MS && edad > -60_000 && procesoVivo(/** @type {number} */ (r.pid));
}

/**
 * Lo máximo que puede costar una llamada, en USD: toda la entrada al precio más caro de entrada (también el de guardarla en
 * caché) y la respuesta más larga que se pide. Cero si no se cobra por llamada (local, de pruebas o suscripción).
 * @param {{ proveedor: string, modelo: string }} destino @param {number} tokensEntrada
 * @param {{ precios?: Record<string, { input: number, output: number }>, maxSalida?: number }} [o]
 */
export function costeMaximo(destino, tokensEntrada, o = {}) {
  if (esSuscripcion(destino.proveedor)) return 0;
  if (esSinCosto(destino.proveedor) && !Object.hasOwn(o.precios ?? {}, destino.modelo)) return 0;
  const p = precioCompletoDe(destino.proveedor, destino.modelo, undefined, o.precios);
  const usd = Math.max(0, tokensEntrada) * Math.max(p.input, p.cacheWrite) + (o.maxSalida ?? MAX_TOKENS_DE_SALIDA) * p.output;
  // Un precio roto no puede dejar pasar la llamada: sin saber lo que cuesta, no cabe
  return Number.isFinite(usd) && usd >= 0 ? usd : Infinity;
}

const dormir = (/** @type {number} */ ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/**
 * @typedef {Object} Reserva
 * @property {true} ok
 * @property {(usd: number) => boolean} ampliar  aparta más para la misma llamada (un reintento); `false` si no cabe
 * @property {() => void} soltar                 cuando el gasto real ya está anotado, o si no se llegó a llamar
 */
/** @typedef {{ ok: false, gastado: number, apartado: number, tope: number, usd: number }} SinSitio */

export class Reservas {
  /** @param {string} dirMotor  carpeta de la sesión, la del libro de gasto */
  constructor(dirMotor) {
    this.archivo = path.join(dirMotor, 'reservas.json');
    this.candado = path.join(dirMotor, 'reservas.lock');
  }

  /** @template T @param {() => T} trabajo @returns {T} */
  _enExclusiva(trabajo) {
    const hasta = Date.now() + 10_000;
    for (;;) {
      let soltar;
      try { soltar = adquirir(this.candado, 'La cuenta del gasto'); } catch (e) {
        if (!(e instanceof ErrorBloqueado) || Date.now() > hasta) throw e;
        dormir(5 + Math.floor(Math.random() * 20));
        continue;
      }
      try { return trabajo(); } finally { soltar(); }
    }
  }

  /** @returns {{ id: string, pid: number, ts: number, usd: number }[]} */
  _vivas() {
    let v;
    try { v = JSON.parse(fs.readFileSync(this.archivo, 'utf8')); } catch (e) {
      if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return [];
      throw new Error(`No se puede leer ${this.archivo}, donde está apartado el gasto de las llamadas en marcha: no se llama a ningún modelo. Si no hay ninguna otra ejecución de Fragua abierta, borra ese archivo y repite.`);
    }
    return Array.isArray(v) ? v.filter((r) => reservaViva(r) && Number(r.usd) >= 0) : [];
  }

  /** @param {object[]} v */
  _guardar(v) {
    if (v.length === 0) { fs.rmSync(this.archivo, { force: true, maxRetries: 20, retryDelay: 10 }); return; }
    const temporal = `${this.archivo}.${process.pid}.tmp`;
    fs.writeFileSync(temporal, JSON.stringify(v), 'utf8');
    for (let i = 0; ; i++) {
      try { fs.renameSync(temporal, this.archivo); return; } catch (e) {
        if (i >= 50 || !['EPERM', 'EACCES', 'EBUSY'].includes(String(/** @type {any} */ (e).code))) throw e;
        dormir(10);
      }
    }
  }

  /**
   * Aparta `usd` si cabe. `gastado` se lee dentro del candado: fuera, otro proceso podría anotar entre medias.
   * @param {{ usd: number, tope: number, gastado: () => number }} o @returns {Reserva|SinSitio}
   */
  apartar({ usd, tope, gastado }) {
    if (usd === 0) return { ok: true, ampliar: (mas) => mas === 0, soltar: () => {} };
    const id = randomUUID();
    let miUsd = 0;
    const sumar = (/** @type {number} */ mas) => this._enExclusiva(() => {
      const vivas = this._vivas();
      const apartado = vivas.reduce((n, r) => n + r.usd, 0);
      const ya = gastado();
      if (!(ya + apartado + mas <= tope + HOLGURA)) return /** @type {SinSitio} */ ({ ok: false, gastado: ya, apartado, tope, usd: mas });
      miUsd += mas;
      this._guardar([...vivas.filter((r) => r.id !== id), { id, pid: process.pid, ts: Date.now(), usd: miUsd }]);
      return null;
    });
    const no = sumar(usd);
    if (no) return no;
    return {
      ok: true,
      ampliar: (mas) => sumar(mas) === null,
      soltar: () => this._enExclusiva(() => this._guardar(this._vivas().filter((r) => r.id !== id))),
    };
  }
}

/** Qué pasa, por qué y qué hacer, cuando la siguiente llamada no cabe. @param {SinSitio} n */
export function textoSinSitio(n) {
  const queda = Math.max(0, n.tope - n.gastado - n.apartado);
  return `La siguiente llamada puede costar hasta ${n.usd.toFixed(2)} USD y quedan ${queda.toFixed(2)} de tu tope de ${n.tope.toFixed(2)} USD`
    + `${n.apartado > 0 ? ` (hay ${n.apartado.toFixed(2)} apartados para llamadas en marcha)` : ''}. No se llamó al modelo y el trabajo está guardado. `
    + 'Para seguir, amplía el tope tú en tu terminal (te pedirá un código): fragua resume --decision continuar --presupuesto-extra <USD>';
}
