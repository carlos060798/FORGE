// @ts-check
/**
 * core/diseno/cascada.js — Color, fondo y tamaño que le tocan a cada texto de un HTML, sin navegador (M2).
 *
 * Es una cascada corta: selectores de etiqueta, clase, id y atributo, con descendiente e hijo; especificidad, orden,
 * estilo en línea, herencia y variables CSS. Reglas base (las de @media no cuentan: móvil primero). La norma es no
 * acusar sin saber: un selector que no se entiende, una imagen de fondo, una transparencia, una opacidad, un elemento
 * posicionado o una hoja aparte dejan el texto «sin determinar», para revisión humana. Lee texto no confiable.
 */

import { leerColor, coloresEn } from "./css.js";

/** Estados y pseudoelementos: la regla no describe el texto en reposo. */
const ESTADO = /^(hover|focus|focus-visible|focus-within|active|visited|disabled|checked|target|before|after|placeholder|selection|marker|first-line|first-letter|-)/;
const NOMBRES = /** @type {Record<string,string>} */ ({ white: "#ffffff", black: "#000000", gray: "#808080", grey: "#808080", silver: "#c0c0c0", lightgray: "#d3d3d3", lightgrey: "#d3d3d3", darkgray: "#a9a9a9", darkgrey: "#a9a9a9", dimgray: "#696969", gainsboro: "#dcdcdc", whitesmoke: "#f5f5f5", red: "#ff0000", blue: "#0000ff", green: "#008000", yellow: "#ffff00", orange: "#ffa500", navy: "#000080" });
const PROPS = new Set(["color", "background", "background-color", "background-image", "background-clip", "-webkit-background-clip", "-webkit-text-fill-color", "font", "font-size", "font-weight", "opacity", "filter", "mix-blend-mode", "text-shadow", "position", "display", "visibility", "color-scheme"]);
const CONTROLES = /** @type {Record<string,string>} */ ({ button: "#efefef", input: "#ffffff", select: "#ffffff", textarea: "#ffffff" });
const SIN_TEXTO = new Set(["head", "title", "style", "script", "meta", "noscript", "template", "svg", "option"]);
const MAX_TRABAJO = 20_000_000;

/** @typedef {import('./html.js').Elemento} Elemento */
/** @typedef {{ tag: string, clases: string[], id: string, atributos: [string, string|null][], hijo: boolean }} Compuesto */
/** @typedef {{ partes: Compuesto[], dudoso: boolean, peso: number }} Selector */
/** @typedef {{ prop: string, valor: string, peso: number, orden: number, dudoso: boolean }} Aplicada */

/** Parte una lista de selectores por las comas de primer nivel. @param {string} s */
function lista(s) {
  const out = []; let nivel = 0, ini = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(" || s[i] === "[") nivel++;
    else if (s[i] === ")" || s[i] === "]") nivel--;
    else if (s[i] === "," && nivel === 0) { out.push(s.slice(ini, i)); ini = i + 1; }
  }
  out.push(s.slice(ini));
  return out.map((x) => x.trim()).filter(Boolean);
}

/** @param {string} texto @returns {Selector|null} null si la regla no describe un elemento en reposo */
export function leerSelector(texto) {
  let dudoso = /[+~]/.test(texto.replace(/\[[^\]]*\]|\([^)]*\)/g, ""));
  const trozos = texto.replace(/\s*([>+~])\s*/g, " $1 ").split(/\s+(?![^[(]*[\])])/).filter(Boolean);
  /** @type {Compuesto[]} */ const partes = [];
  let hijo = false, ids = 0, clases = 0, tags = 0;
  for (const t of trozos) {
    if (t === ">") { hijo = true; continue; }
    if (t === "+" || t === "~") continue;
    /** @type {Compuesto} */ const c = { tag: "", clases: [], id: "", atributos: [], hijo };
    hijo = false;
    const re = /(::?)([\w-]+)(\([^)]*\))?|\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*["']?([^"'\]]*)["']?\s*)?\]|([.#])((?:\\.|[\w-])+)|(\*|[a-zA-Z][\w-]*)|(.)/g;
    let m;
    while ((m = re.exec(t))) {
      if (m[2]) {
        if (m[2] === "root") { c.tag = "html"; clases++; }
        else if (m[1] === "::" || ESTADO.test(m[2])) return null;
        else if (m[2] !== "link") { dudoso = true; clases++; }
      } else if (m[4]) {
        if (m[5] && m[5] !== "=") dudoso = true; else c.atributos.push([m[4].toLowerCase(), m[5] ? m[6] : null]);
        clases++;
      } else if (m[7] === ".") { c.clases.push(m[8]); clases++; }
      else if (m[7] === "#") { c.id = m[8]; ids++; }
      else if (m[9]) { if (m[9] !== "*") { c.tag = m[9].toLowerCase(); tags++; } }
      else dudoso = true;
    }
    partes.push(c);
  }
  return partes.length ? { partes, dudoso, peso: ids * 10_000 + clases * 100 + tags } : null;
}

/** @param {Compuesto} c @param {Elemento} e */
const casa = (c, e) => (!c.tag || c.tag === e.tag) && (!c.id || c.id === e.id) && c.clases.every((k) => e.clases.includes(k)) &&
  c.atributos.every(([n, v]) => e.atributos[n] !== undefined && (v === null || e.atributos[n] === v));

/** @param {Compuesto[]} partes @param {Elemento[]} cadena del elemento a la raíz */
function coincideCadena(partes, cadena) {
  const probar = (/** @type {number} */ p, /** @type {number} */ k) => {
    if (p < 0) return true;
    const hijo = partes[p + 1].hijo;
    for (let j = k + 1; j < cadena.length; j++) {
      if (casa(partes[p], cadena[j]) && probar(p - 1, j)) return true;
      if (hijo) return false;
    }
    return false;
  };
  return casa(partes[partes.length - 1], cadena[0]) && probar(partes.length - 2, 0);
}

/** @param {string} v @returns {string|null} «#rrggbb» si es un color opaco; null si no se sabe o es translúcido */
export function colorOpaco(v) {
  let s = String(v).trim().toLowerCase();
  s = NOMBRES[s] ?? s;
  const hex = /^#([0-9a-f]{3,8})$/.exec(s);
  if (hex && (hex[1].length === 4 && hex[1][3] !== "f" || hex[1].length === 8 && hex[1].slice(6) !== "ff")) return null;
  const alfa = /^(?:rgba?|hsla?)\(\s*[\d.]+(?:deg)?%?[\s,]+[\d.]+%?[\s,]+[\d.]+%?\s*[,/]\s*([\d.]+)(%?)/.exec(s);
  if (alfa && Number(alfa[1]) < (alfa[2] ? 100 : 1)) return null;
  const c = leerColor(s);
  return c ? `#${[c.r, c.g, c.b].map((x) => Math.min(255, Math.round(x)).toString(16).padStart(2, "0")).join("")}`.toUpperCase() : null;
}

/** Sustituye var(--x, reserva); null si falta una variable sin reserva. @param {string} v @param {Map<string,string>} vars @returns {string|null} */
function resolver(v, vars, n = 0) {
  if (!v.includes("var(")) return v;
  if (n > 8 || v.length > 2000) return null;
  let falta = false;
  const r = v.replace(/var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/g, (_, nombre, reserva) => {
    const x = vars.get(nombre) ?? reserva?.trim();
    if (x === undefined) falta = true;
    return x ?? "";
  });
  return falta ? null : resolver(r, vars, n + 1);
}

/** @param {string} v @param {number|null} padre @returns {number|null} px, o null si no se sabe sin navegador */
function px(v, padre) {
  const s = v.trim().toLowerCase();
  const f = /^(?:clamp|max|min)\((.*)\)$/.exec(s);
  if (f) {
    // El mayor de los valores legibles: ante la duda, texto grande (umbral menor)
    const n = f[1].split(",").map((x) => px(x, padre)).filter((x) => x !== null);
    return n.length ? Math.max(.../** @type {number[]} */ (n)) : null;
  }
  const m = /^([\d.]+)(px|rem|em|pt|%)$/.exec(s);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (m[2] === "px") return n;
  if (m[2] === "rem") return n * 16;
  if (m[2] === "pt") return (n * 4) / 3;
  return padre === null ? null : (padre * n) / (m[2] === "%" ? 100 : 1);
}

const TITULOS = /** @type {Record<string,number>} */ ({ h1: 2, h2: 1.5, h3: 1.17 });

/**
 * Textos visibles del documento con el color y los posibles fondos que les tocan.
 * @param {{ elementos: Elemento[], hoja: import('./css.js').Hoja }} doc
 * @returns {{ textos: { el: Elemento, color: string, fondos: string[], grande: boolean }[], sinDeterminar: number }}
 */
export function textosConColor(doc) {
  const { elementos, hoja } = doc;
  const ajena = hoja.imports.length > 0 || elementos.some((e) => e.tag === "link" && /stylesheet/i.test(e.atributos.rel ?? ""));
  /** @type {Map<string, { sel: Selector, decls: import('./css.js').Declaracion[], orden: number }[]>} */ const indice = new Map();
  let orden = 0;
  for (const r of hoja.reglas) {
    if (r.media) continue;
    const decls = r.decls.filter((d) => PROPS.has(d.prop) || d.prop.startsWith("--"));
    orden++;
    if (!decls.length) continue;
    for (const s of lista(r.selector)) {
      const sel = leerSelector(s);
      if (!sel) continue;
      const u = sel.partes[sel.partes.length - 1];
      const clave = u.id ? `#${u.id}` : u.clases.length ? `.${u.clases[0]}` : u.tag || "*";
      const l = indice.get(clave);
      if (l) l.push({ sel, decls, orden }); else indice.set(clave, [{ sel, decls, orden }]);
    }
  }

  const virtual = (/** @type {string} */ tag) => /** @type {Elemento} */ ({ i: -1, tag, clases: [], id: "", atributos: {}, estiloEnLinea: [], padre: -1, profundidad: 0, texto: "" });
  const raices = ["body", "html"].filter((t) => !elementos.some((e) => e.tag === t)).map(virtual);
  /** @param {Elemento} e */
  const cadenaDe = (e) => {
    const c = [e];
    for (let p = e.padre; p >= 0; p = elementos[p].padre) c.push(elementos[p]);
    return c.concat(raices.filter((r) => r.tag !== e.tag));
  };

  let trabajo = 0;
  /** @typedef {{ v: Map<string,string>, dudas: Set<string>, vars: Map<string,string>, tam: number|null }} Estilo */
  /** @type {Map<Elemento, Estilo>} */ const memo = new Map();
  /** @param {Elemento[]} cadena @returns {Estilo} */
  const estilo = (cadena) => {
    const e = cadena[0];
    const ya = memo.get(e);
    if (ya) return ya;
    const padre = cadena.length > 1 ? estilo(cadena.slice(1)) : null;
    /** @type {Aplicada[]} */ const aplicadas = [];
    for (const clave of [e.id ? `#${e.id}` : "", ...e.clases.map((k) => `.${k}`), e.tag, "*"]) {
      for (const r of indice.get(clave) ?? []) {
        trabajo++;
        if (!coincideCadena(r.sel.partes, cadena)) continue;
        for (const d of r.decls) aplicadas.push({ prop: d.prop, valor: d.valor, peso: r.sel.peso + (d.importante ? 10_000_000 : 0), orden: r.orden, dudoso: r.sel.dudoso });
      }
    }
    for (const d of e.estiloEnLinea) aplicadas.push({ prop: d.prop, valor: d.valor, peso: 1_000_000 + (d.importante ? 10_000_000 : 0), orden: 0, dudoso: false });
    aplicadas.sort((a, b) => a.peso - b.peso || a.orden - b.orden);

    /** @type {Map<string,string>} */ const v = new Map();
    /** @type {Map<string,number>} */ const gana = new Map();
    const vars = new Map(padre?.vars);
    const clave = (/** @type {string} */ p) => (p === "background" || p === "background-color" || p === "background-image" ? "fondo" : p === "font" ? "font-size" : p);
    for (const a of aplicadas) {
      if (a.dudoso) continue;
      gana.set(clave(a.prop), a.peso);
      if (a.prop.startsWith("--")) vars.set(a.prop, a.valor);
      else if (a.prop === "background") {
        v.set("fondo", a.valor);
        if (/gradient\(|url\(/i.test(a.valor)) v.set("imagen", a.valor); else v.delete("imagen");
      } else if (a.prop === "background-color") v.set("fondo", a.valor);
      else if (a.prop === "background-image") v.set("imagen", a.valor);
      else if (a.prop === "font") {
        const f = /(?:^|\s)([\d.]+(?:px|rem|em|pt|%)|clamp\([^)]*\))(?=[\s/])/.exec(a.valor);
        if (f) { v.set("font-size", f[1]); v.set("font-weight", /(^|\s)(bold|[7-9]00)\s/.test(a.valor) ? "bold" : "normal"); }
        else if (a.valor !== "inherit") v.set("font-size", "?");
      } else v.set(a.prop, a.valor);
    }
    const dudas = new Set(aplicadas.filter((a) => a.dudoso && a.peso >= (gana.get(clave(a.prop)) ?? -1)).map((a) => clave(a.prop)));

    let tam = padre ? padre.tam : 16;
    const fs = v.get("font-size");
    if (fs !== undefined && fs !== "inherit") tam = px(resolver(fs, vars) ?? "?", tam);
    else if (TITULOS[e.tag] && tam !== null) tam *= TITULOS[e.tag];
    if (dudas.has("font-size")) tam = null;
    const r = { v, dudas, vars, tam };
    memo.set(e, r);
    return r;
  };

  /** @type {{ el: Elemento, color: string, fondos: string[], grande: boolean }[]} */ const textos = [];
  let sinDeterminar = 0;
  for (const el of elementos) {
    if (!/[\p{L}\p{N}]/u.test(el.texto.replace(/&#?\w+;/g, " "))) continue;
    const cadena = cadenaDe(el);
    if (cadena.some((x) => SIN_TEXTO.has(x.tag) || x.atributos.hidden !== undefined || x.atributos.disabled !== undefined || x.atributos["aria-hidden"] === "true")) continue;
    if (trabajo > MAX_TRABAJO || ajena) { sinDeterminar++; continue; }
    const estilos = cadena.map((_, i) => estilo(cadena.slice(i)));
    if (estilos.some((s) => s.v.get("display") === "none" || s.v.get("visibility") === "hidden")) continue;
    const r = colorDe(cadena, estilos);
    if (r === "nada") continue;
    if (r === null) { sinDeterminar++; continue; }
    const propio = estilos[0];
    const negrita = (() => { for (let i = 0; i < cadena.length; i++) { const w = estilos[i].v.get("font-weight"); if (w && w !== "inherit") return /bold|[7-9]00/.test(w); if (/^(b|strong|th|h[1-6])$/.test(cadena[i].tag)) return true; } return false; })();
    // Tamaño desconocido: se exige solo el umbral de texto grande, para no acusar de más
    const grande = propio.tam === null || propio.tam >= 24 || (propio.tam >= 18.66 && negrita);
    textos.push({ el, ...r, grande });
  }
  return { textos, sinDeterminar };
}

/**
 * @param {Elemento[]} cadena
 * @param {{ v: Map<string,string>, dudas: Set<string>, vars: Map<string,string> }[]} estilos uno por elemento de la cadena
 * @returns {{ color: string, fondos: string[] } | null | 'nada'} null: no se puede saber; 'nada': nadie declaró color ni fondo
 */
function colorDe(cadena, estilos) {
  const turbio = (/** @type {string} */ p, /** @type {RegExp} */ ok) => estilos.some((s) => s.dudas.has(p) || (s.v.has(p) && !ok.test(/** @type {string} */ (s.v.get(p)))));
  if (turbio("opacity", /^(1(\.0+)?|100%)$/) || turbio("filter", /^none$/) || turbio("mix-blend-mode", /^normal$/) || turbio("text-shadow", /^none$/) ||
    turbio("-webkit-text-fill-color", /^$/) || turbio("background-clip", /^(?!.*text)/) || turbio("-webkit-background-clip", /^(?!.*text)/)) return null;

  let color = "#000000", declarado = false;
  for (let i = 0; i < cadena.length; i++) {
    const s = estilos[i], tag = cadena[i].tag;
    if (s.dudas.has("color")) return null;
    const crudo = s.v.get("color");
    if (crudo === undefined) {
      // Los controles y los enlaces tienen color propio del navegador: no heredan
      if (i === 0 && CONTROLES[tag]) break;
      if (tag === "a" && cadena[i].atributos.href !== undefined) return "nada";
      continue;
    }
    const v = resolver(crudo, s.vars)?.trim().toLowerCase();
    if (v === undefined) return null;
    if (/^(inherit|unset|currentcolor)$/.test(v)) continue;
    if (v !== "initial") { const c = colorOpaco(v); if (!c) return null; color = c; }
    declarado = true;
    break;
  }

  for (let i = 0; i < cadena.length; i++) {
    const s = estilos[i], tag = cadena[i].tag;
    if (s.dudas.has("fondo")) return null;
    const imagen = s.v.get("imagen");
    if (imagen !== undefined && !/^(none|initial)$/i.test(imagen.trim())) {
      const v = resolver(imagen, s.vars);
      if (v === null || /url\(|transparent|var\(/i.test(v) || !/gradient\(/i.test(v)) return null;
      const colores = coloresEn(v).map(colorOpaco);
      if (!colores.length || colores.some((c) => !c)) return null;
      return { color, fondos: /** @type {string[]} */ (colores) };
    }
    const crudo = s.v.get("fondo");
    if (crudo !== undefined) {
      const v = resolver(crudo, s.vars)?.trim().toLowerCase();
      if (v === undefined) return null;
      if (!/^(none|transparent|inherit|unset|initial|0)$/.test(v)) {
        const c = colorOpaco(v) ?? colorOpaco(v.split(/\s+(?![^(]*\))/).find((x) => colorOpaco(x)) ?? "");
        return c ? { color, fondos: [c] } : null;
      }
    } else if (i === 0 && CONTROLES[tag]) {
      return declarado ? { color, fondos: [colorOpaco(CONTROLES[tag]) ?? "#FFFFFF"] } : "nada";
    }
    if (/^(absolute|fixed|sticky)$/i.test(s.v.get("position") ?? "")) return null;
  }
  if (estilos.some((s) => /dark/i.test(s.v.get("color-scheme") ?? ""))) return null;
  // Sin fondo declarado en ningún antepasado: el lienzo del navegador es blanco
  return declarado ? { color, fondos: ["#FFFFFF"] } : "nada";
}
