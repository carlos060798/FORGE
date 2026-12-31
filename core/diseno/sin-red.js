// @ts-check
/**
 * core/diseno/sin-red.js — M9 del estudio de diseño (340 §5.2; regla de 330 D2-07). Sin modelo.
 *
 * Una pieza de diseño se abre sin red: ningún `src`, `href`, `srcset`, `action`, `poster` ni `url(` hacia
 * `http(s):` o `//`, ninguna `@import`, y nada que apunte fuera del proyecto (`..`, rutas absolutas, `file:`).
 * Se admiten anclas `#…`, `data:` y rutas relativas dentro de la carpeta. No se sigue ningún enlace.
 */

import { leerHtml } from "./html.js";
import { hallazgo, estadoDe } from "./comun.js";

const ATRIBUTOS = ["src", "href", "srcset", "action", "poster", "data", "formaction", "xlink:href"];

/** @param {string} v @returns {'externo'|'fuera'|null} */
export function clasificarUrl(v) {
  const s = String(v).trim().replace(/^['"]|['"]$/g, "").trim();
  if (!s || s.startsWith("#") || /^data:/i.test(s)) return null;
  if (/^(https?:)?\/\//i.test(s) || /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^(mailto|tel|file):/i.test(s) && !/^[a-z]:[\/]/i.test(s)) return "externo";
  if (/^file:/i.test(s) || /^[\/]/.test(s) || /^[a-z]:[\/]/i.test(s) || /(^|[\/])\.\.([\/]|$)/.test(s)) return "fuera";
  return null;
}

/** @param {string} html @param {{ archivo?: string }} [o] */
export function comprobarSinRed(html, o = {}) {
  const archivo = o.archivo ?? "";
  const { elementos, hoja, estilos } = leerHtml(html);
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const anotar = (/** @type {string} */ tipo, /** @type {string} */ valor, /** @type {string} */ donde) => hallazgos.push(hallazgo("M9", tipo === "externo" ? "DIS-M9-externo" : "DIS-M9-fuera", `${donde} apunta ${tipo === "externo" ? "a la red" : "fuera del proyecto"}: ${valor.slice(0, 100)}`, { archivo }));
  for (const e of elementos) {
    for (const a of ATRIBUTOS) {
      const v = e.atributos[a];
      if (v === undefined) continue;
      const valores = a === "srcset" ? v.split(",").map((x) => x.trim().split(/\s+/)[0]) : [v];
      for (const x of valores) { const t = clasificarUrl(x); if (t) anotar(t, x, `<${e.tag} ${a}>`); }
    }
  }
  for (const i of hoja.imports) hallazgos.push(hallazgo("M9", "DIS-M9-import", `@import no se admite en una pieza autocontenida: ${i.slice(0, 100)}`, { archivo }));
  const enLinea = elementos.map((e) => e.atributos.style ?? "").join(";");
  for (const m of `${estilos};${enLinea}`.matchAll(/url\(\s*([^)]{0,500})\)/gi)) { const t = clasificarUrl(m[1]); if (t) anotar(t, m[1], "url()"); }
  return { estado: estadoDe(hallazgos), hallazgos };
}
