// @ts-check
/** dia.js — El día (hora local) al que se apunta un consumo: el tope de la suscripción es por día. */

/** @param {Date} [d] */
export const diaLocal = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** ¿Es de hoy? Una marca que falta o no se entiende cuenta como de hoy: se cuenta de más, nunca de menos. @param {unknown} ts */
export function esDeHoy(ts) {
  const d = new Date(/** @type {any} */ (ts ?? NaN));
  return Number.isNaN(d.getTime()) || d.getTime() > Date.now() || diaLocal(d) === diaLocal();
}
