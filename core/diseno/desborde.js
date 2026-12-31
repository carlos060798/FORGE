// @ts-check
/**
 * core/diseno/desborde.js — M11 del estudio de diseño (340 §5.2, ficha D2-B6).
 *
 * Mide si la página desborda a 360 y 390 px de ancho (`scrollWidth > clientWidth`). Necesita un navegador; Fragua no
 * trae ninguno y D2-10 (elegir navegador sin dependencia nueva) aún no está resuelto, así que el medidor se inyecta.
 * Sin medidor, o si el medidor falla o devuelve algo que no son números, el resultado es «sin comprobar» y pasa a la
 * lista de revisión humana. Nunca se afirma «pasa» sin una medición.
 */

import { hallazgo, estadoDe } from "./comun.js";

export const ANCHOS = Object.freeze([360, 390]);

/**
 * @typedef {(html: string, ancho: number) => Promise<{ scrollWidth?: number, clientWidth?: number }>} Medidor
 * @param {string} html @param {{ archivo?: string, medir?: Medidor }} [o]
 */
export async function comprobarDesborde(html, o = {}) {
  const archivo = o.archivo ?? "";
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const sinComprobar = (/** @type {string} */ motivo) => {
    hallazgos.length = 0;
    hallazgos.push(hallazgo("M11", "DIS-M11-sin-comprobar", `Desborde a ${ANCHOS.join(" y ")} px sin comprobar: ${motivo}. Revísalo a mano.`, { archivo, gravedad: "sin-comprobar" }));
    return { estado: estadoDe(hallazgos), hallazgos };
  };
  if (typeof o.medir !== "function") return sinComprobar("no hay navegador");
  for (const ancho of ANCHOS) {
    let m;
    try { m = await o.medir(html, ancho); } catch (e) { return sinComprobar(`el navegador falló (${String(/** @type {any} */ (e)?.message ?? e).slice(0, 80)})`); }
    if (!m || !Number.isFinite(m.scrollWidth) || !Number.isFinite(m.clientWidth)) return sinComprobar("la medición no devolvió números");
    if (/** @type {number} */ (m.scrollWidth) > /** @type {number} */ (m.clientWidth)) {
      hallazgos.push(hallazgo("M11", "DIS-M11", `A ${ancho} px la página desborda (${m.scrollWidth} > ${m.clientWidth}).`, { archivo }));
    }
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}
