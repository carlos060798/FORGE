// @ts-check
/**
 * core/diseno/huella-composicion.js — M3 (y la parte de huellas de M6) del estudio de diseño (340 §5.2, D2-B2).
 *
 * Resume la composición de una pantalla HTML en 5 componentes, sin modelo y sin navegador:
 *   columnas  · pistas de la primera rejilla (`grid-template-columns`) de la base móvil (0 si no hay)
 *   ratio     · tamaño de letra del elemento mayor / cuerpo, por tramos
 *   posicion  · dónde cae el elemento mayor en el orden del documento (arriba/centro/abajo)
 *   cajas     · contenedores con borde o sombra, por tramos (0, 1-2, 3-5, 6+)
 *   anidado   · anidamiento máximo de esos contenedores
 * Las secciones `data-estado` (vacío, error) no cuentan: la huella es de la pantalla principal.
 * Dos diseños con distinta paleta y la misma maqueta dan la misma huella: eso es lo que M3 quiere ver.
 */

import { leerHtml, estiloDe, enEstado } from "./html.js";
import { hallazgo, estadoDe } from "./comun.js";

/** Componentes distintos que exige M3 entre cada par de direcciones. */
export const DISTANCIA_MINIMA = 2;

const TAMANO_TITULO = { h1: 32, h2: 24, h3: 18.72, h4: 16, h5: 13.28, h6: 10.72 };

/** @param {string} v @param {number} base @returns {number|null} */
export function tamanoEnPx(v, base = 16) {
  const s = String(v).trim().toLowerCase();
  const f = /^(?:clamp|max|min)\((.*)\)$/.exec(s);
  if (f) {
    const args = f[1].split(",").map((x) => tamanoEnPx(x, base)).filter((x) => x !== null);
    return args.length ? Math.max(...args) : null;
  }
  const m = /^([\d.]+)(px|rem|em|pt)?$/.exec(s);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2] === "rem" || m[2] === "em" ? n * base : m[2] === "pt" ? n * 4 / 3 : n;
}

/** @param {string} v */
export function contarPistas(v) {
  const s = String(v).trim();
  const rep = /^repeat\(\s*(\d+)\s*,/.exec(s);
  if (rep) return Number(rep[1]);
  let nivel = 0, n = 0, dentro = false;
  for (const c of s) {
    if (c === "(") nivel++;
    else if (c === ")") nivel--;
    if (/\s/.test(c) && nivel === 0) { dentro = false; continue; }
    if (!dentro) { n++; dentro = true; }
  }
  return n;
}

/** @param {Record<string,string>} e */
function tieneCaja(e) {
  const borde = e.border ?? e["border-width"] ?? e["border-style"];
  const conBorde = borde !== undefined && !/^(none|0(px)?)(\s|$)/i.test(borde.trim()) && !/^0\s*$/.test(borde.trim());
  const sombra = e["box-shadow"] !== undefined && !/^none$/i.test(e["box-shadow"].trim());
  return conBorde || sombra;
}

const tramoRatio = (/** @type {number} */ r) => (r < 2 ? "<2" : r < 3 ? "2-3" : r < 4.5 ? "3-4.5" : r < 6 ? "4.5-6" : "6+");
const tramoCajas = (/** @type {number} */ n) => (n === 0 ? "0" : n <= 2 ? "1-2" : n <= 5 ? "3-5" : "6+");

/**
 * @typedef {{ columnas: number, ratio: string, posicion: string, cajas: string, anidado: number }} Huella
 * @param {string} html @returns {Huella}
 */
export function huellaComposicion(html) {
  const { elementos, hoja } = leerHtml(html);
  const cuerpo = elementos.find((e) => e.tag === "body");
  const base = (cuerpo && tamanoEnPx(estiloDe(cuerpo, hoja)["font-size"] ?? "16px")) || 16;
  const principales = elementos.filter((e) => !enEstado(e, elementos) && !["html", "head", "body", "meta", "title", "link"].includes(e.tag));
  const estilos = new Map(principales.map((e) => [e.i, estiloDe(e, hoja)]));
  let columnas = 0;
  for (const e of principales) {
    const st = estilos.get(e.i);
    if (st?.display && /grid/.test(st.display) && st["grid-template-columns"]) { columnas = contarPistas(st["grid-template-columns"]); break; }
  }
  let mayor = -1, tamanoMayor = 0;
  const conTexto = principales.filter((e) => e.texto);
  conTexto.forEach((e, k) => {
    const st = estilos.get(e.i) ?? {};
    const t = (st["font-size"] && tamanoEnPx(st["font-size"], base)) || /** @type {Record<string,number>} */ (TAMANO_TITULO)[e.tag] || base;
    if (t > tamanoMayor) { tamanoMayor = t; mayor = k; }
  });
  const fr = conTexto.length > 1 && mayor >= 0 ? mayor / (conTexto.length - 1) : 0;
  const posicion = fr < 1 / 3 ? "arriba" : fr <= 2 / 3 ? "centro" : "abajo";
  const conCaja = new Set(principales.filter((e) => tieneCaja(estilos.get(e.i) ?? {})).map((e) => e.i));
  let anidado = 0;
  for (const i of conCaja) {
    let n = 0;
    for (let /** @type {import("./html.js").Elemento|undefined} */ x = elementos[i]; x; x = x.padre >= 0 ? elementos[x.padre] : undefined) if (conCaja.has(x.i)) n++;
    anidado = Math.max(anidado, n);
  }
  return { columnas, ratio: tramoRatio(tamanoMayor / base), posicion, cajas: tramoCajas(conCaja.size), anidado };
}

/** Componentes en que difieren dos huellas (0–5). @param {Huella} a @param {Huella} b */
export function distanciaHuellas(a, b) {
  return /** @type {(keyof Huella)[]} */ (["columnas", "ratio", "posicion", "cajas", "anidado"]).filter((k) => a[k] !== b[k]).length;
}

/**
 * M3 entre las piezas dadas y M6 (parte de huellas) contra un registro de huellas previas.
 * @param {Record<string,string>} htmlPorArchivo @param {{ registro?: Huella[] }} [o]
 */
export function comprobarHuellas(htmlPorArchivo, o = {}) {
  const nombres = Object.keys(htmlPorArchivo);
  /** @type {Record<string, Huella>} */ const huellas = {};
  for (const n of nombres) huellas[n] = huellaComposicion(htmlPorArchivo[n]);
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  for (let i = 0; i < nombres.length; i++) {
    for (let j = i + 1; j < nombres.length; j++) {
      const d = distanciaHuellas(huellas[nombres[i]], huellas[nombres[j]]);
      if (d < DISTANCIA_MINIMA) hallazgos.push(hallazgo("M3", "DIS-M3-cercanas", `${nombres[i]} y ${nombres[j]} tienen casi la misma composición (difieren en ${d} de 5 rasgos; hacen falta ${DISTANCIA_MINIMA}).`, { archivo: nombres[j], gravedad: "aviso" }));
    }
  }
  for (const n of nombres) {
    for (const previa of o.registro ?? []) {
      if (distanciaHuellas(huellas[n], previa) < DISTANCIA_MINIMA) {
        hallazgos.push(hallazgo("M6", "DIS-M6-huella", `${n} repite la composición de un proyecto anterior.`, { archivo: n, gravedad: "aviso" }));
        break;
      }
    }
  }
  return { estado: estadoDe(hallazgos), hallazgos, huellas };
}
