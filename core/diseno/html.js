// @ts-check
/**
 * core/diseno/html.js — Lector mínimo de HTML para las comprobaciones de diseño (340 §6, D2-B2).
 *
 * Construye un árbol aproximado de etiquetas con clase, id, estilo en línea y atributos data-*. El contenido de
 * <script> se salta sin mirarlo (nunca se ejecuta) y el de <style> se devuelve aparte como texto. Tolera etiquetas sin
 * cerrar. Tope de elementos para no colgarse con entradas enormes.
 */

import { leerCss, leerDeclaraciones } from "./css.js";

const VACIAS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const MAX_ELEMENTOS = 20000;

/**
 * @typedef {{ i: number, tag: string, clases: string[], id: string, atributos: Record<string,string>,
 *   estiloEnLinea: import('./css.js').Declaracion[], padre: number, profundidad: number, texto: string }} Elemento
 */

/** @param {string} s @returns {Record<string,string>} */
function leerAtributos(s) {
  /** @type {Record<string,string>} */ const a = {};
  const re = /([^\s"'=<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(s))) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return a;
}

/**
 * @param {string} texto
 * @returns {{ elementos: Elemento[], estilos: string, hoja: import('./css.js').Hoja }}
 */
export function leerHtml(texto) {
  const s = String(texto ?? "").replace(/<!--[\s\S]*?-->/g, " ");
  /** @type {Elemento[]} */ const elementos = [];
  /** @type {number[]} */ const pila = [];
  /** @type {string[]} */ const estilos = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let ultimo = 0;
  let m;
  while ((m = re.exec(s)) && elementos.length < MAX_ELEMENTOS) {
    const textoPrevio = s.slice(ultimo, m.index).replace(/\s+/g, " ").trim();
    if (textoPrevio && pila.length) elementos[pila[pila.length - 1]].texto += (elementos[pila[pila.length - 1]].texto ? " " : "") + textoPrevio;
    ultimo = re.lastIndex;
    const cierra = m[1] === "/";
    const tag = m[2].toLowerCase();
    if (cierra) {
      const k = pila.map((x) => elementos[x].tag).lastIndexOf(tag);
      if (k !== -1) pila.length = k;
      continue;
    }
    if (tag === "script" || tag === "style") {
      const fin = s.toLowerCase().indexOf(`</${tag}`, re.lastIndex);
      const dentro = s.slice(re.lastIndex, fin === -1 ? s.length : fin);
      if (tag === "style") estilos.push(dentro);
      re.lastIndex = fin === -1 ? s.length : fin;
      ultimo = re.lastIndex;
      continue;
    }
    const atributos = leerAtributos(m[3]);
    const padre = pila.length ? pila[pila.length - 1] : -1;
    /** @type {Elemento} */
    const el = {
      i: elementos.length, tag, clases: (atributos.class ?? "").split(/\s+/).filter(Boolean), id: atributos.id ?? "",
      atributos, estiloEnLinea: leerDeclaraciones(atributos.style ?? ""), padre, profundidad: pila.length, texto: "",
    };
    elementos.push(el);
    if (!VACIAS.has(tag) && !/\/\s*$/.test(m[3])) pila.push(el.i);
  }
  const css = estilos.join("\n");
  return { elementos, estilos: css, hoja: leerCss(css) };
}

/**
 * ¿El último compuesto del selector (tras el último combinador) coincide con el elemento? Aproximación: no mira
 * ancestros ni pseudoclases; un selector con atributos o pseudoelementos no coincide.
 * @param {string} selector @param {Elemento} el
 */
export function coincide(selector, el) {
  const ultimo = selector.trim().split(/[\s>+~]+/).pop() ?? "";
  if (!ultimo || /[\[:]/.test(ultimo.replace(/:(hover|focus|focus-visible|active|visited|first-child|last-child)\b.*$/, ""))) return false;
  const limpio = ultimo.replace(/:.*$/, "");
  const partes = limpio.match(/[.#]?[^.#]+/g) ?? [];
  if (!partes.length) return false;
  for (const p of partes) {
    if (p === "*") continue;
    if (p.startsWith(".")) { if (!el.clases.includes(p.slice(1))) return false; }
    else if (p.startsWith("#")) { if (el.id !== p.slice(1)) return false; }
    else if (p.toLowerCase() !== el.tag) return false;
  }
  return true;
}

/**
 * Declaraciones que se aplican al elemento: reglas sin @media (base, móvil primero) que coinciden y su estilo en línea.
 * @param {Elemento} el @param {import('./css.js').Hoja} hoja
 * @returns {Record<string,string>}
 */
export function estiloDe(el, hoja) {
  /** @type {Record<string,string>} */ const e = {};
  for (const r of hoja.reglas) {
    if (r.media) continue;
    if (r.selector.split(",").some((sel) => coincide(sel, el))) for (const d of r.decls) e[d.prop] = d.valor;
  }
  for (const d of el.estiloEnLinea) e[d.prop] = d.valor;
  return e;
}

/** ¿El elemento está dentro (o es) una sección de estado `data-estado`? @param {Elemento} el @param {Elemento[]} todos */
export function enEstado(el, todos) {
  for (let /** @type {Elemento|undefined} */ x = el; x; x = x.padre >= 0 ? todos[x.padre] : undefined) if (x.atributos["data-estado"] !== undefined) return true;
  return false;
}
