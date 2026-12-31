// @ts-check
/**
 * core/diseno/oklab.js — Conversión entre sRGB y OKLab (fórmulas públicas de Björn Ottosson), para ajustar luminosidad
 * (D2-01) y medir distancia entre colores (D2-05). Puro y sin dependencias.
 */

/** @typedef {{ r: number, g: number, b: number }} Rgb */
/** @typedef {{ L: number, a: number, b: number }} Lab */

const lineal = (/** @type {number} */ v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const gamma = (/** @type {number} */ x) => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };

/** @param {Rgb} c @returns {Lab} */
export function aOklab(c) {
  const r = lineal(c.r), g = lineal(c.g), b = lineal(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Color de OKLab a «#RRGGBB» (los canales fuera de gama se recortan). @param {Lab} c */
export function aHex(c) {
  const l = (c.L + 0.3963377774 * c.a + 0.2158037573 * c.b) ** 3;
  const m = (c.L - 0.1055613458 * c.a - 0.0638541728 * c.b) ** 3;
  const s = (c.L - 0.0894841775 * c.a - 1.291485548 * c.b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb.map((x) => gamma(x).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/** Distancia ΔE en OKLab (escala 0–1). @param {Rgb} x @param {Rgb} y */
export function deltaE(x, y) {
  const a = aOklab(x), b = aOklab(y);
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}
