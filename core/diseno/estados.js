// @ts-check
/**
 * core/diseno/estados.js — M7 del estudio de diseño (340 §5.2, ficha D2-B3).
 *
 * Cada pantalla o dirección HTML enseña su estado vacío y su estado de error en secciones marcadas
 * `data-estado="vacio"` y `data-estado="error"`. Una pantalla que no carga ni guarda datos puede marcar la sección con
 * `data-no-aplica="<motivo>"` (motivo no vacío). Se lee el árbol de etiquetas: un comentario o un script no cuentan.
 */

import { leerHtml } from "./html.js";
import { hallazgo, estadoDe } from "./comun.js";

export const ESTADOS_OBLIGATORIOS = Object.freeze(["vacio", "error"]);

/** @param {string} html @param {{ archivo?: string }} [o] */
export function comprobarEstados(html, o = {}) {
  const { elementos } = leerHtml(html);
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  for (const estado of ESTADOS_OBLIGATORIOS) {
    const secciones = elementos.filter((e) => (e.atributos["data-estado"] ?? "").trim().toLowerCase() === estado);
    const valida = secciones.some((e) => e.atributos["data-no-aplica"] === undefined || e.atributos["data-no-aplica"].trim() !== "");
    if (!valida) {
      hallazgos.push(hallazgo("M7", `DIS-M7-${estado}`, secciones.length
        ? `La sección data-estado="${estado}" dice «no aplica» sin motivo.`
        : `Falta la sección data-estado="${estado}" (o «data-no-aplica» con su motivo).`, { archivo: o.archivo ?? "" }));
    }
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}
