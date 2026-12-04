// @ts-check
/**
 * color.js — ¿Se pueden escribir códigos de color? Solo en una terminal y si la persona no pidió salida sin color con `NO_COLOR`
 * (spec 2026-12-06-primeros-pasos-sin-tropiezos). Fuera de una terminal, esos códigos se leen como texto.
 */

/**
 * @param {{ isTTY?: boolean }} [flujo] @param {Record<string, string|undefined>} [env]
 * @returns {boolean}
 */
export const hayColor = (flujo = process.stdout, env = process.env) => Boolean(flujo.isTTY) && !env.NO_COLOR;
