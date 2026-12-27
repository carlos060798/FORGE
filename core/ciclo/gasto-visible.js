/**
 * gasto-visible.js — Cuánto se lleva gastado, en texto: para cada pausa (E2-15) y para la línea de cada tarea (J-05).
 * Solo lee y redacta; no decide nada.
 */

import { LibroDeGasto } from './diario.js';
import { topesDeSuscripcion, usarTopesConcedidos } from '../libro-costos.js';
import { consumoDeHoy } from '../llm-providers/consumo-suscripcion.js';
import { topesConcedidos } from '../llm-providers/permiso-suscripcion.js';

const llamadas = (/** @type {number} */ n) => `${n} llamada${n === 1 ? '' : 's'}`;
const delTope = (/** @type {number} */ n, /** @type {number} */ tope) => `${tope > 0 ? Math.round((n / tope) * 100) : 100} % del tope`;

/**
 * @param {{ total: { usd: number, llamadas: number, llamadas_suscripcion?: number }, tarea?: { llamadas: number }, tope_usd: number,
 *   dia?: { llamadas: number, tokens: number }, topes?: { llamadas: number, tokens: number } }} d
 */
export function textoDeGasto({ total, tarea, tope_usd, dia, topes }) {
  const partes = [...(tarea ? [`esta tarea ${llamadas(tarea.llamadas)}`] : []), `la sesión ${llamadas(total.llamadas)}`];
  // Por suscripción no se miden dólares: si todo fue por esa vía, no se enseña un 0 que parecería gratis
  if (!total.llamadas_suscripcion || total.llamadas_suscripcion < total.llamadas) {
    partes.push(`${total.usd.toFixed(4)} de ${tope_usd.toFixed(2)} USD (${delTope(total.usd, tope_usd)})`);
  }
  if (dia && topes) partes.push(`suscripción, hoy: ${dia.llamadas} de ${topes.llamadas} llamadas (${delTope(dia.llamadas, topes.llamadas)}) y ${dia.tokens} de ${topes.tokens} tokens (${delTope(dia.tokens, topes.tokens)})`);
  return partes.join(' · ');
}

/**
 * Lee el libro de la sesión cada vez que se le pide.
 * @param {string} cwd @param {string} dirMotor @param {number} topeDeConfig
 * @returns {(taskId?: string) => string}
 */
export function lectorDeGasto(cwd, dirMotor, topeDeConfig) {
  const libro = new LibroDeGasto(dirMotor);
  return (taskId) => {
    const total = /** @type {any} */ (libro.total());
    let dia;
    let topes;
    if (total.llamadas_suscripcion) {
      try {
        usarTopesConcedidos(topesConcedidos(cwd, process.env));
        topes = topesDeSuscripcion();
        dia = consumoDeHoy(cwd);
      } catch { /* sin la cuenta del día se enseña solo lo de la sesión */ }
    }
    return textoDeGasto({
      total, tope_usd: Math.max(libro.tope() ?? 0, topeDeConfig), dia, topes,
      ...(taskId ? { tarea: libro.porTarea()[taskId] ?? { llamadas: 0 } } : {}),
    });
  };
}

/**
 * J-05: la línea de cada tarea de `fragua run`. Sin porcentaje de avance ni tiempo restante: no se saben.
 * @param {{ taskId: string, status: string, durationMs: number }} r @param {number} n @param {number} total @param {string} gasto
 */
export function lineaDeTarea(r, n, total, gasto) {
  const resultado = { completada: 'completada', fallida: 'fallida', en_revision: 'espera tu decisión', abortada: 'abortada', omitida: 'omitida' }[r.status] ?? r.status;
  return `[${n}/${total}] ${r.taskId} · ${resultado} · ${(r.durationMs / 1000).toFixed(1)} s · gasto acumulado: ${gasto}`;
}
