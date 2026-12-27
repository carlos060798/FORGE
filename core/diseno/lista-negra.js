// @ts-check
/**
 * core/diseno/lista-negra.js — M5 del estudio de diseño (340 §5.2; reglas de 310 §4.3 y 330 D2-05), ficha D2-B2.
 *
 * Rasgos que delatan una plantilla, buscados en el HTML y su CSS sin modelo:
 *   degradado-violeta-azul · linear-gradient con un extremo de matiz 250–290° y el otro de 200–290°
 *   sombra-unica           · el mismo box-shadow en más de 5 selectores
 *   tarjetas-anidadas      · contenedor con borde o sombra dentro de otro con borde o sombra (no cuentan el marco de un
 *                            dispositivo o ventana dibujados, ni un sello, botón o campo sin nada dentro)
 *   una-familia            · una sola font-family en todo el documento
 *   radio-unico            · el mismo border-radius (distinto de 0) en todas sus declaraciones, con 3 o más
 *   icono-en-baldosa       · 3 o más títulos precedidos por una baldosa de icono (clase con «icon»)
 * Prohíbe síntomas; no prueba que el diseño sea bueno.
 */

import { leerHtml, estiloDe } from "./html.js";
import { coloresEn, leerColor, matiz } from "./css.js";
import { hallazgo, estadoDe } from "./comun.js";

/** Etiquetas que, sin hijos, son un sello o un control y no una tarjeta. */
const HOJAS = new Set(["button", "input", "select", "textarea", "a", "span", "label", "kbd", "code", "mark", "small", "strong", "em", "b", "i", "img", "svg", "abbr", "time"]);

/**
 * ¿Es el marco de un dispositivo o ventana dibujado para enseñar una pantalla? Con «data-marco», o borde grueso y muy
 * redondeado (teléfono), o caja que recorta su contenido con proporción o alto de pantalla.
 * @param {import("./html.js").Elemento} el @param {Record<string,string>} e
 */
function esMarco(el, e) {
  if (el.atributos["data-marco"] !== undefined) return true;
  const grosor = parseFloat(/(\d*\.?\d+)px/.exec(e["border-width"] ?? e.border ?? "")?.[1] ?? "0");
  if (grosor >= 6 && parseFloat(e["border-radius"] ?? "0") >= 20) return true;
  const recorta = /^(hidden|clip)/i.test(e.overflow ?? "");
  return recorta && (e["aspect-ratio"] !== undefined || parseFloat(/^([\d.]+)px$/.exec(e["min-height"] ?? "")?.[1] ?? "0") >= 240);
}

export const REGLAS_LISTA_NEGRA = Object.freeze(["degradado-violeta-azul", "sombra-unica", "tarjetas-anidadas", "una-familia", "radio-unico", "icono-en-baldosa"]);

/** @param {string} css */
function degradadosVioletaAzul(css) {
  const n = [];
  for (const m of css.matchAll(/linear-gradient\(([^;{}]{0,400})\)/gi)) {
    const ms = coloresEn(m[1]).map((c) => leerColor(c)).filter(Boolean).map((c) => matiz(/** @type {any} */ (c)));
    if (ms.length < 2 || ms[0] === null || ms[ms.length - 1] === null) continue;
    const a = /** @type {number} */ (ms[0]), b = /** @type {number} */ (ms[ms.length - 1]);
    const violeta = (/** @type {number} */ h) => h >= 250 && h <= 290, azulVioleta = (/** @type {number} */ h) => h >= 200 && h <= 290;
    if ((violeta(a) && azulVioleta(b)) || (violeta(b) && azulVioleta(a))) n.push(m[0].slice(0, 80));
  }
  return n;
}

/**
 * @param {string} html @param {{ archivo?: string }} [o]
 */
export function comprobarListaNegra(html, o = {}) {
  const archivo = o.archivo ?? "";
  const { elementos, hoja, estilos } = leerHtml(html);
  const enLinea = elementos.map((e) => e.atributos.style ?? "").join(";");
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const h = (/** @type {string} */ regla, /** @type {string} */ detalle) => hallazgos.push(hallazgo("M5", `DIS-M5-${regla}`, detalle, { archivo, gravedad: "error" }));

  const deg = degradadosVioletaAzul(`${estilos};${enLinea}`);
  if (deg.length) h("degradado-violeta-azul", `Degradado violeta-azul: ${deg[0]}`);

  /** @type {Map<string, number>} */ const sombras = new Map();
  /** @type {string[]} */ const radios = [];
  /** @type {Set<string>} */ const familias = new Set();
  const decls = [...hoja.reglas.flatMap((r) => r.decls), ...elementos.flatMap((e) => e.estiloEnLinea)];
  for (const r of hoja.reglas) for (const d of r.decls) if (d.prop === "box-shadow" && !/^none$/i.test(d.valor)) sombras.set(d.valor.replace(/\s+/g, " "), (sombras.get(d.valor.replace(/\s+/g, " ")) ?? 0) + 1);
  for (const d of decls) {
    if (d.prop === "border-radius") radios.push(d.valor.replace(/\s+/g, " "));
    if (d.prop === "font-family") familias.add(d.valor.replace(/\s+/g, " ").toLowerCase());
    if (d.prop === "font") { const f = /\d[\w.%]*(?:\/[\w.]+)?\s+(.+)$/.exec(d.valor); if (f) familias.add(f[1].toLowerCase()); }
  }
  const repetida = [...sombras.entries()].find(([, n]) => n > 5);
  if (repetida) h("sombra-unica", `El mismo box-shadow en ${repetida[1]} selectores: ${repetida[0]}`);
  if (familias.size === 1) h("una-familia", `Una sola familia tipográfica en todo el documento: ${[...familias][0]}`);
  if (radios.length >= 3 && new Set(radios).size === 1 && !/^0(px)?$/.test(radios[0])) h("radio-unico", `El mismo border-radius (${radios[0]}) en todas sus ${radios.length} declaraciones.`);

  const estilosEl = new Map(elementos.map((e) => [e.i, estiloDe(e, hoja)]));
  const conHijos = new Set(elementos.map((e) => e.padre));
  const caja = (/** @type {number} */ i) => {
    const e = estilosEl.get(i) ?? {};
    const el = elementos[i];
    if (esMarco(el, e) || (HOJAS.has(el.tag) && !conHijos.has(i))) return false;
    const b = e.border ?? e["border-width"];
    return (b !== undefined && !/^(none|0)/i.test(b.trim())) || (e["box-shadow"] !== undefined && !/^none$/i.test(e["box-shadow"]));
  };
  const anidada = elementos.find((e) => caja(e.i) && (() => { for (let p = e.padre; p >= 0; p = elementos[p].padre) if (caja(p)) return true; return false; })());
  if (anidada) h("tarjetas-anidadas", `Contenedor con borde o sombra dentro de otro (<${anidada.tag} class="${anidada.clases.join(" ")}">).`);

  let baldosas = 0;
  for (let k = 1; k < elementos.length; k++) {
    const e = elementos[k];
    if (!/^h[1-6]$/.test(e.tag)) continue;
    const previo = elementos.slice(0, k).reverse().find((x) => x.padre === e.padre);
    const hijoIcono = (/** @type {import("./html.js").Elemento|undefined} */ x) => x && (x.clases.some((/** @type {string} */ c) => /icon/i.test(c)) || elementos.some((y) => y.padre === x.i && y.clases.some((/** @type {string} */ c) => /icon/i.test(c))));
    if (previo && hijoIcono(previo)) baldosas++;
  }
  if (baldosas >= 3) h("icono-en-baldosa", `${baldosas} títulos llevan una baldosa de icono delante.`);
  return { estado: estadoDe(hallazgos), hallazgos };
}
