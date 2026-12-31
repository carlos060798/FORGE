// @ts-check
/**
 * core/diseno/movimiento.js — M10 del estudio de diseño (340 §5.2, ficha D2-B3).
 *
 * Si algo se anima (`animation` o `transition` con duración mayor que 0, o un @keyframes en uso), el documento debe
 * declarar `@media (prefers-reduced-motion: …)`. No comprueba que la alternativa sea buena: eso es revisión humana.
 */

import { leerHtml } from "./html.js";
import { hallazgo, estadoDe } from "./comun.js";

/** ¿El valor de animation/transition dura algo? @param {string} prop @param {string} valor */
export function seMueve(prop, valor) {
  const v = valor.trim().toLowerCase();
  if (/^(none|initial|unset|inherit|0s?|0ms)$/.test(v)) return false;
  if (prop === "animation-duration" || prop === "transition-duration") return v.split(",").some((x) => parseFloat(x) > 0);
  if (prop === "animation-name") return v !== "none";
  const tiempos = v.match(/(\d*\.?\d+)(ms|s)\b/g);
  if (prop === "animation") return !tiempos || tiempos.some((t) => parseFloat(t) > 0);
  if (prop === "transition") return Boolean(tiempos && parseFloat(tiempos[0]) > 0);
  return false;
}

const PROPS = new Set(["animation", "animation-name", "animation-duration", "transition", "transition-duration"]);

/** @param {string} html @param {{ archivo?: string }} [o] */
export function comprobarMovimiento(html, o = {}) {
  const { elementos, hoja } = leerHtml(html);
  const reducido = hoja.medias.some((m) => /prefers-reduced-motion/i.test(m));
  const decls = [...hoja.reglas.filter((r) => !/prefers-reduced-motion/i.test(r.media ?? "")).flatMap((r) => r.decls), ...elementos.flatMap((e) => e.estiloEnLinea)];
  const mueve = decls.find((d) => PROPS.has(d.prop) && seMueve(d.prop, d.valor));
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  if (mueve && !reducido) {
    hallazgos.push(hallazgo("M10", "DIS-M10", `Hay movimiento (${mueve.prop}: ${mueve.valor.slice(0, 60)}) y no hay bloque @media (prefers-reduced-motion).`, { archivo: o.archivo ?? "" }));
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}
