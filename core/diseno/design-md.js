// @ts-check
/**
 * core/diseno/design-md.js — Validador de DESIGN.md (330 D2-02): frontmatter con tokens y secciones fijas, implementado
 * a partir de la idea del formato sin copiar su texto. Sin modelo, sin red, solo lectura de texto.
 *
 * En modo «estricto» una sección desconocida es error; en modo «aviso», aviso.
 */

import { leerBloqueTokens } from "./yaml-tokens.js";
import { razonContraste } from "./contraste.js";

/** Secciones en su orden: nombre en español y en inglés. */
export const SECCIONES = Object.freeze([
  ["Resumen", "Overview"], ["Colores", "Colors"], ["Tipografía", "Typography"], ["Composición", "Layout"],
  ["Elevación y profundidad", "Elevation & Depth"], ["Formas", "Shapes"], ["Movimiento", "Motion & Micro-interaction"],
  ["Voz y contenido", "Voice & Content Strategy"], ["Componentes", "Components"], ["Sí y no", "Do's and Don'ts"],
]);

/** Pares que todo DESIGN.md declara (323 §3.4), con su mínimo. */
export const PARES_OBLIGATORIOS = Object.freeze(/** @type {[string, string, number][]} */ ([
  ["texto", "fondo", 4.5], ["texto", "superficie", 4.5], ["texto-secundario", "fondo", 4.5],
  ["texto-sobre-acento", "acento", 4.5], ["acento", "fondo", 4.5], ["borde-campo", "fondo", 3], ["foco", "fondo", 3],
]));

/** @typedef {{ codigo: string, linea: number, mensaje: string }} Problema */
/** @typedef {{ primero: string, segundo: string, minimo: number, hexPrimero: string, hexSegundo: string, razon: number, tema: 'claro'|'oscuro' }} Par */

const norma = (/** @type {string} */ s) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ").trim();

/** @param {unknown} v @returns {v is Record<string, any>} */
const esMapa = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** @param {string} titulo @returns {number} posición en SECCIONES o -1 */
function seccionDe(titulo) {
  const m = /^(.*?)\s*(?:\(([^)]*)\))?$/.exec(titulo.trim());
  const nombres = [titulo, m?.[1] ?? "", m?.[2] ?? ""].map(norma).filter(Boolean);
  return SECCIONES.findIndex((par) => par.some((n) => nombres.includes(norma(n))));
}

/** Frontmatter inicial entre «---», o null (un DESIGN.md sin él no declara tokens). @param {string} texto */
export function leerFrontmatter(texto) {
  const s = String(texto ?? "").replace(/^﻿/, "");
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(s);
  return m ? { yaml: m[1], resto: s.slice(m[0].length), lineas: m[0].split("\n").length - 1 } : null;
}

/**
 * @param {string} texto
 * @param {{ modo?: 'estricto'|'aviso' }} [o]
 * @returns {{ ok: boolean, errores: Problema[], avisos: Problema[], pares: Par[], tokens: Record<string, any> }}
 */
export function validarDesignMd(texto, o = {}) {
  const modo = o.modo === "aviso" ? "aviso" : "estricto";
  /** @type {Problema[]} */ const errores = [];
  /** @type {Problema[]} */ const avisos = [];
  /** @type {Par[]} */ const pares = [];
  const error = (/** @type {string} */ codigo, /** @type {string} */ mensaje, linea = 0) => {
    // Un mismo ciclo o referencia rota se ve desde varios sitios: se informa una vez
    if (!errores.some((e) => e.codigo === codigo && e.mensaje === mensaje)) errores.push({ codigo, linea, mensaje });
  };
  const fm = leerFrontmatter(texto);
  if (!fm) {
    error("DIS-SIN-FRONTMATTER", "Falta el bloque de tokens entre «---» al principio del archivo.", 1);
    return { ok: false, errores, avisos, pares, tokens: {} };
  }
  const principal = leerBloqueTokens(fm.yaml, { primeraLinea: 2 });
  /** @type {Record<string, any>} */ const tokens = principal.tokens;
  errores.push(...principal.errores);
  if (tokens.version !== "alpha") error("DIS-VERSION", "El frontmatter debe declarar «version: alpha».");

  // Secciones y bloques ```yaml de dentro
  let ultima = -1, valla = "", desde = 0;
  let bloque = /** @type {string[]|null} */ (null);
  fm.resto.replace(/\r\n?/g, "\n").split("\n").forEach((l, k) => {
    const numero = fm.lineas + k + 1;
    const v = /^ {0,3}(`{3,}|~{3,})\s*([\w-]*)/.exec(l);
    if (valla) {
      if (v && v[1][0] === valla[0] && v[1].length >= valla.length && !v[2]) {
        if (bloque) {
          const r = leerBloqueTokens(bloque.join("\n"), { primeraLinea: desde });
          errores.push(...r.errores);
          for (const [clave, valor] of Object.entries(r.tokens)) {
            tokens[clave] = esMapa(tokens[clave]) && esMapa(valor) ? { ...tokens[clave], ...valor } : valor;
          }
        }
        valla = ""; bloque = null;
      } else if (bloque) bloque.push(l);
      return;
    }
    if (v) { valla = v[1]; bloque = /^ya?ml$/i.test(v[2]) ? [] : null; desde = numero + 1; return; }
    const h = /^##\s+(.+?)\s*$/.exec(l);
    if (!h) return;
    const n = seccionDe(h[1]);
    if (n < 0) {
      (modo === "estricto" ? errores : avisos).push({ codigo: "DIS-SECCION-DESCONOCIDA", linea: numero, mensaje: `La sección «${h[1].slice(0, 60)}» no es una de las fijas.` });
    } else if (n <= ultima) error("DIS-SECCION-ORDEN", `La sección «${h[1].slice(0, 60)}» está repetida o fuera de orden.`, numero);
    else ultima = n;
  });

  // Referencias {a.b}
  /** @param {unknown} v @param {Set<string>} vistas @returns {unknown} */
  const resolver = (v, vistas = new Set()) => {
    const m = typeof v === "string" ? /^\{([\w.-]+)\}$/.exec(v) : null;
    if (!m) return v;
    if (vistas.has(m[1])) {
      error("DIS-REF-CICLO", `La referencia {${[...vistas].sort()[0]}} forma un ciclo.`);
      return null;
    }
    vistas.add(m[1]);
    let x = /** @type {any} */ (tokens);
    for (const p of m[1].split(".")) x = x && Object.hasOwn(Object(x), p) ? x[p] : undefined;
    if (x === undefined) { error("DIS-REF-ROTA", `La referencia {${m[1]}} no apunta a ningún token.`); return null; }
    return resolver(x, vistas);
  };
  /** @param {unknown} v */
  const recorrer = (v) => {
    if (typeof v === "string") resolver(v);
    else if (v && typeof v === "object") Object.values(v).forEach(recorrer);
  };
  recorrer(tokens);

  // Pares de contraste
  const declarados = Array.isArray(tokens["contrast-pairs"]) ? tokens["contrast-pairs"] : [];
  const colores = esMapa(tokens.colors) ? tokens.colors : {};
  const temas = [/** @type {const} */ (["claro", colores])];
  if (esMapa(tokens["colors-dark"])) temas.push(/** @type {any} */ (["oscuro", { ...colores, ...tokens["colors-dark"] }]));
  for (const [a, b] of PARES_OBLIGATORIOS) {
    if (!declarados.some((/** @type {any} */ p) => Array.isArray(p) && p[0] === a && p[1] === b)) error("DIS-PARES-MINIMOS", `Falta en «contrast-pairs» el par obligatorio ${a}/${b}.`);
  }
  for (const p of declarados) {
    if (!Array.isArray(p) || p.length < 3 || !(Number(p[2]) > 0)) { error("DIS-PAR-FALLA", "Cada par es [primero, segundo, mínimo]."); continue; }
    const [primero, segundo] = [String(p[0]), String(p[1])];
    // El mínimo declarado no puede rebajar el obligatorio
    const obligatorio = PARES_OBLIGATORIOS.find(([a, b]) => a === primero && b === segundo)?.[2] ?? 0;
    const minimo = Math.max(Number(p[2]), obligatorio);
    for (const [tema, mapa] of temas) {
      const valorDe = (/** @type {string} */ n) => resolver(/^#/.test(n) ? n : /** @type {any} */ (mapa)[n]);
      const x = String(valorDe(primero)), y = String(valorDe(segundo));
      let razon;
      try { razon = razonContraste(x, y); } catch { error("DIS-PAR-FALLA", `El par ${primero}/${segundo} (tema ${tema}) no resuelve a dos colores hex.`); continue; }
      pares.push({ primero, segundo, minimo, hexPrimero: x, hexSegundo: y, razon, tema });
      if (razon < minimo) error("DIS-PAR-FALLA", `${primero}/${segundo} (tema ${tema}) da ${razon}:1 y el mínimo es ${minimo}:1.`);
    }
  }

  // Fuentes
  const fuentes = Array.isArray(tokens.fonts) ? tokens.fonts : [];
  if (!fuentes.length) error("DIS-FUENTE-SIN-LICENCIA", "Falta la lista «fonts» con familia y licencia.");
  for (const f of fuentes) {
    const nombre = String(f?.familia ?? "").trim();
    const licencia = String(f?.licencia ?? "").trim();
    if (!nombre || !licencia || (licencia !== "del sistema" && !String(f?.["url-licencia"] ?? "").trim())) {
      error("DIS-FUENTE-SIN-LICENCIA", `La fuente «${nombre || "?"}» no declara licencia y dirección de la licencia.`);
    }
  }
  return { ok: errores.length === 0, errores, avisos, pares, tokens };
}
