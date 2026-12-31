// @ts-check
/**
 * core/diseno/contraste.js — Razón de contraste (330 D2-01, parte que usa M2 de 340). Fórmula de luminancia relativa
 * de WCAG 2.x con el umbral 0,04045; resultado redondeado a 2 decimales. Sin dependencias.
 * `ajustarHastaContraste` mueve solo la luminosidad en OKLCH (mismo matiz y croma) hasta llegar al mínimo.
 */

import { leerColor, coloresEn } from "./css.js";
import { hallazgo, estadoDe } from "./comun.js";
import { textosConColor } from "./cascada.js";
import { leerHtml } from "./html.js";
import { aOklab, aHex } from "./oklab.js";

export const CONTRASTE_TEXTO = 4.5;
/** Texto grande: 24 px, o 18,66 px en negrita (WCAG 2.x). */
export const CONTRASTE_TEXTO_GRANDE = 3;

/** @param {string} hex */
function rgb(hex) {
  const s = String(hex).trim();
  const c = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s) ? leerColor(s) : null;
  if (!c) throw Object.assign(new Error(`Color hex mal formado: «${s.slice(0, 20)}»`), { codigo: "DIS-HEX" });
  return c;
}

/** @param {{ r: number, g: number, b: number }} c */
function luminancia(c) {
  const lin = (/** @type {number} */ v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** @param {string} hexA @param {string} hexB @returns {number} */
export function razonContraste(hexA, hexB) {
  const a = luminancia(rgb(hexA)), b = luminancia(rgb(hexB));
  const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return Math.round(r * 100) / 100;
}

/**
 * Color más cercano en luminosidad a `hex` que llega a `minimo` frente a `fondoHex`. Se oscurece sobre fondos claros y
 * se aclara sobre oscuros; si por ese lado no se llega, se prueba el otro.
 * @param {string} hex @param {string} fondoHex @param {number} minimo @param {number} [paso]
 * @returns {{ hex: string, razon: number, pasos: number }}
 */
export function ajustarHastaContraste(hex, fondoHex, minimo, paso = 0.02) {
  const inicial = razonContraste(hex, fondoHex);
  if (inicial >= minimo) return { hex, razon: inicial, pasos: 0 };
  const lab = aOklab(rgb(hex));
  const oscurecerPrimero = razonContraste(fondoHex, "#000000") >= razonContraste(fondoHex, "#FFFFFF");
  for (const sentido of oscurecerPrimero ? [-1, 1] : [1, -1]) {
    for (let pasos = 1; pasos <= 200; pasos++) {
      const L = Math.min(1, Math.max(0, lab.L + sentido * paso * pasos));
      const candidato = aHex({ ...lab, L });
      const razon = razonContraste(candidato, fondoHex);
      if (razon >= minimo) return { hex: candidato, razon, pasos };
      if (L <= 0 || L >= 1) break;
    }
  }
  throw Object.assign(new Error(`No hay luminosidad de «${hex}» que llegue a ${minimo}:1 sobre «${fondoHex}».`), { codigo: "DIS-CONTRASTE-imposible" });
}

/**
 * M2: pares declarados en la ficha («#texto/#fondo»), pares color/background de una misma regla CSS y, con el documento,
 * el color y el fondo que le tocan a cada texto (cascada.js: heredados, en otra regla o por defecto del navegador).
 * Sin ningún par legible, o con textos cuyo fondo no se puede saber, «sin comprobar».
 * @param {{ ficha?: string, hoja?: import('./css.js').Hoja, documento?: ReturnType<typeof leerHtml>, archivo?: string }} o
 */
export function comprobarContraste(o) {
  const archivo = o.archivo ?? "";
  /** @type {[string, string, string, number][]} */ const pares = [];
  for (const m of String(o.ficha ?? "").matchAll(/(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b\s*\/\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b/g)) pares.push([m[1], m[2], "ficha", CONTRASTE_TEXTO]);
  for (const r of o.documento?.hoja.reglas ?? o.hoja?.reglas ?? []) {
    const color = r.decls.filter((d) => d.prop === "color").pop();
    const fondo = r.decls.filter((d) => d.prop === "background-color" || d.prop === "background").pop();
    if (!color || !fondo) continue;
    const [c] = coloresEn(color.valor), fs = coloresEn(fondo.valor);
    const tam = /^([\d.]+)(px|rem)$/.exec(r.decls.filter((d) => d.prop === "font-size").pop()?.valor ?? "");
    const min = tam && Number(tam[1]) * (tam[2] === "rem" ? 16 : 1) >= 24 ? CONTRASTE_TEXTO_GRANDE : CONTRASTE_TEXTO;
    if (c && fs.length === 1 && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fs[0])) pares.push([c, fs[0], r.selector, min]);
  }
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  /** @type {Set<string>} */ const dichos = new Set();
  const falla = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ r, /** @type {number} */ min, /** @type {string} */ donde) => {
    const clave = (a + "|" + b).toUpperCase();
    if (dichos.has(clave)) return;
    dichos.add(clave);
    hallazgos.push(hallazgo("M2", "DIS-M2-par", `${a} sobre ${b} (${donde}) da ${r}:1; el mínimo para ${min === CONTRASTE_TEXTO ? "texto" : "texto grande"} es ${min}:1.`, { archivo }));
  };
  for (const [a, b, donde, min] of pares) {
    const r = razonContraste(a, b);
    if (r < min) falla(a, b, r, min, donde);
  }
  const cascada = o.documento ? textosConColor(o.documento) : { textos: [], sinDeterminar: 0 };
  for (const t of cascada.textos) {
    const min = t.grande ? CONTRASTE_TEXTO_GRANDE : CONTRASTE_TEXTO;
    // Con degradado solo se acusa si el texto falla frente a todos sus colores
    const razones = t.fondos.map((f) => razonContraste(t.color, f));
    const mejor = Math.max(...razones);
    if (mejor < min) {
      const clase = t.el.clases.length ? ` class="${t.el.clases.join(" ").slice(0, 60)}"` : "";
      falla(t.color, t.fondos[razones.indexOf(mejor)], mejor, min, `<${t.el.tag}${clase}> «${t.el.texto.slice(0, 40)}»`);
    }
  }
  const evaluados = pares.length + cascada.textos.length;
  if (!evaluados) {
    hallazgos.push(hallazgo("M2", "DIS-M2-sin-comprobar", "No hay pares de texto y fondo legibles sin navegador; el contraste queda para revisión humana.", { archivo, gravedad: "sin-comprobar" }));
  } else if (cascada.sinDeterminar) {
    hallazgos.push(hallazgo("M2", "DIS-M2-sin-comprobar", `${cascada.sinDeterminar} textos cuyo color o fondo no se puede saber sin navegador (imagen, transparencia, selector complejo u hoja aparte); revísalos a mano.`, { archivo, gravedad: "sin-comprobar" }));
  }
  return { estado: estadoDe(hallazgos), hallazgos, pares: evaluados };
}

/** M2 sobre un HTML completo. @param {string} html @param {{ ficha?: string, archivo?: string }} [o] */
export const comprobarContrasteDeHtml = (html, o = {}) => comprobarContraste({ ...o, documento: leerHtml(html) });
