// @ts-check
/**
 * core/diseno/css.js — Lector mínimo de CSS para las comprobaciones de diseño (340 §6, D2-B2).
 *
 * No es un motor CSS: separa reglas (selector, propiedad y valor), anota la regla «media» que las contiene, los
 * nombres de «keyframes» y las importaciones. Lo que no entiende lo salta. Lee texto no confiable: recorrido lineal, sin expresiones
 * regulares con retroceso sobre todo el texto y con tope de reglas.
 */

const MAX_REGLAS = 20000;

/**
 * @typedef {{ prop: string, valor: string, importante?: boolean }} Declaracion
 * @typedef {{ selector: string, decls: Declaracion[], media: string|null }} Regla
 * @typedef {{ reglas: Regla[], imports: string[], keyframes: string[], medias: string[] }} Hoja
 */

/** @param {string} cuerpo @returns {Declaracion[]} */
export function leerDeclaraciones(cuerpo) {
  /** @type {Declaracion[]} */ const decls = [];
  for (const trozo of cuerpo.split(";")) {
    const i = trozo.indexOf(":");
    if (i <= 0) continue;
    const prop = trozo.slice(0, i).trim().toLowerCase();
    const crudo = trozo.slice(i + 1);
    const valor = crudo.replace(/!important/i, "").trim();
    if (prop && valor) decls.push(/!important/i.test(crudo) ? { prop, valor, importante: true } : { prop, valor });
  }
  return decls;
}

/**
 * Busca la llave que cierra la abierta en `desde` (posición justo después de «{»).
 * @param {string} s @param {number} desde @returns {number}
 */
function cierre(s, desde) {
  let nivel = 1;
  for (let i = desde; i < s.length; i++) {
    const c = s[i];
    if (c === "{") nivel++;
    else if (c === "}" && --nivel === 0) return i;
  }
  return s.length;
}

/**
 * @param {string} texto CSS
 * @returns {Hoja}
 */
export function leerCss(texto) {
  const s = String(texto ?? "").replace(/\/\*[\s\S]*?\*\//g, " ");
  /** @type {Hoja} */ const hoja = { reglas: [], imports: [], keyframes: [], medias: [] };
  recorrer(s, null, hoja);
  return hoja;
}

/** @param {string} s @param {string|null} media @param {Hoja} hoja */
function recorrer(s, media, hoja) {
  let i = 0;
  while (i < s.length && hoja.reglas.length < MAX_REGLAS) {
    const llave = s.indexOf("{", i);
    const pyc = s.indexOf(";", i);
    // @import y otras at-reglas sin bloque terminan en «;» antes de la siguiente llave
    if (pyc !== -1 && (llave === -1 || pyc < llave)) {
      const sentencia = s.slice(i, pyc).trim();
      const m = /^@import\s+(.*)$/is.exec(sentencia);
      if (m) hoja.imports.push(m[1].trim());
      i = pyc + 1;
      continue;
    }
    if (llave === -1) break;
    const cabeza = s.slice(i, llave).trim();
    const fin = cierre(s, llave + 1);
    const cuerpo = s.slice(llave + 1, fin);
    if (cabeza.startsWith("@")) {
      const nombre = /^@([a-z-]+)\s*(.*)$/is.exec(cabeza);
      const tipo = nombre ? nombre[1].toLowerCase() : "";
      if (tipo === "media" || tipo === "supports" || tipo === "layer" || tipo === "container") {
        const condicion = nombre ? nombre[2].trim() : "";
        if (tipo === "media") hoja.medias.push(condicion);
        recorrer(cuerpo, tipo === "media" ? [media, condicion].filter(Boolean).join(" and ") : media, hoja);
      } else if (/keyframes$/.test(tipo)) {
        hoja.keyframes.push(nombre ? nombre[2].trim() : "");
      }
      // otras at-reglas con bloque (@font-face, @page…) se saltan
    } else if (cabeza) {
      hoja.reglas.push({ selector: cabeza, decls: leerDeclaraciones(cuerpo), media });
    }
    i = fin + 1;
  }
}

/**
 * Hex, rgb()/rgba() o hsl() → { r, g, b } en 0–255, o null si no se entiende (nombres de color incluidos: null).
 * @param {string} valor
 * @returns {{ r: number, g: number, b: number } | null}
 */
export function leerColor(valor) {
  const v = String(valor).trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(v);
  if (m) return { r: +m[1], g: +m[2], b: +m[3] };
  m = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(v);
  if (m) {
    const h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (/** @type {number} */ t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return { r: Math.round(f(h + 1 / 3) * 255), g: Math.round(f(h) * 255), b: Math.round(f(h - 1 / 3) * 255) };
  }
  return null;
}

/** Colores que aparecen en un valor (hex, rgb, hsl). @param {string} valor @returns {string[]} */
export function coloresEn(valor) {
  return String(valor).match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]{0,60}\)|hsla?\([^)]{0,60}\)/g) ?? [];
}

/** Matiz HSL en grados o null si es gris. @param {{ r: number, g: number, b: number }} c */
export function matiz(c) {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.08) return null;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}
