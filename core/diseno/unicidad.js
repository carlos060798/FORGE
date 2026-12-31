// @ts-check
/**
 * core/diseno/unicidad.js — Distancia de paleta y pareja tipográfica (330 D2-05, decisión D-d). Sin modelo.
 *
 * Huella: los 5 colores con papel (fondo, superficie, texto, texto-secundario, acento) y las dos familias. Dos paletas
 * se parecen si el acento y el fondo están cerca a la vez (ΔE OKLab < 0,10). Calibrado en ADR-91: contar «3 de 5»
 * marcaba casi todo diseño claro, porque fondo, superficie y texto apenas cambian entre diseños. Es una condición mínima, no una prueba de calidad: el
 * resultado es siempre aviso, nunca parada. El registro de huellas es local (`.sdd/diseno/huellas.json`).
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deltaE } from "./oklab.js";
import { leerColor } from "./css.js";
import { leerBloqueTokens } from "./yaml-tokens.js";
import { leerFrontmatter } from "./design-md.js";

export const UMBRAL_DELTA_E = 0.10;
export const COLORES_DISTINTOS_MINIMOS = 3;
export const PAPELES = Object.freeze(["fondo", "superficie", "texto", "texto-secundario", "acento"]);

const GENERICAS = new Set(["system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "sans-serif", "serif", "monospace", "-apple-system"]);
const BASES = fileURLToPath(new URL("../../design-systems/", import.meta.url));

/** @typedef {{ paleta: (string|null)[], tipos: string[] }} Huella */

/** @param {Record<string, any>} tokens @returns {Huella} */
export function huella(tokens) {
  const colores = tokens?.colors ?? {};
  const paleta = PAPELES.map((p) => (typeof colores[p] === "string" && leerColor(colores[p]) ? String(colores[p]).toUpperCase() : null));
  const tipos = ["principal", "apoyo"]
    .map((k) => String(tokens?.typography?.[k] ?? "").split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase())
    .filter(Boolean);
  return { paleta, tipos };
}

/** ¿Hay papeles suficientes para comparar? @param {Huella} h */
const comparable = (h) => Array.isArray(h?.paleta) && h.paleta.filter(Boolean).length >= COLORES_DISTINTOS_MINIMOS;

/** Cuántos de los 5 colores con papel están lejos (0–5). Un papel que falta en alguna no cuenta. @param {Huella} a @param {Huella} b */
export function distanciaPaletas(a, b) {
  return PAPELES.filter((_, i) => {
    const x = leerColor(String(a.paleta[i])), y = leerColor(String(b.paleta[i]));
    return x !== null && y !== null && deltaE(x, y) >= UMBRAL_DELTA_E;
  }).length;
}

/** Parte de paleta de D-d calibrada (ADR-91). Sin acento o sin fondo en alguna, se cuenta como antes. @param {Huella} a @param {Huella} b */
export function paletasParecidas(a, b) {
  const [fondo, acento] = ["fondo", "acento"].map((papel) => {
    const i = PAPELES.indexOf(papel);
    const x = leerColor(String(a.paleta[i])), y = leerColor(String(b.paleta[i]));
    return x && y ? deltaE(x, y) : null;
  });
  if (fondo === null || acento === null) return distanciaPaletas(a, b) < COLORES_DISTINTOS_MINIMOS;
  return fondo < UMBRAL_DELTA_E && acento < UMBRAL_DELTA_E;
}

/** Misma pareja tipográfica (una pila solo genérica del sistema no cuenta: es el valor por defecto). @param {Huella} a @param {Huella} b */
function mismaPareja(a, b) {
  const ta = a.tipos ?? [], tb = b.tipos ?? [];
  return ta.some((t) => !GENERICAS.has(t)) && ta.join("|") === tb.join("|");
}

/**
 * @param {Record<string, any>} tokens
 * @param {{ bases: { nombre: string, huella: Huella }[], registro: Huella[] }} o
 * @returns {{ ok: boolean, avisos: { codigo: string, mensaje: string }[], comparado: boolean }}
 */
export function comprobarUnicidad(tokens, o) {
  const h = huella(tokens);
  /** @type {{ codigo: string, mensaje: string }[]} */ const avisos = [];
  if (!comparable(h)) return { ok: false, avisos, comparado: false };
  const parecida = (/** @type {Huella} */ x) => comparable(x) && (paletasParecidas(h, x) || mismaPareja(h, x));
  const base = o.bases.find((b) => parecida(b.huella));
  if (base) avisos.push({ codigo: "DIS-SIMILAR-BASE", mensaje: `Se parece a la base «${base.nombre}» (paleta o pareja tipográfica).` });
  if (o.registro.some(parecida)) avisos.push({ codigo: "DIS-SIMILAR-HUELLA", mensaje: "Repite la paleta o la pareja tipográfica de un diseño anterior de este proyecto." });
  return { ok: avisos.length === 0, avisos, comparado: true };
}

/**
 * Entre las direcciones: ningún par con la paleta cercana.
 * @param {Record<string, Record<string, any>>} porLetra
 */
export function comprobarDirecciones(porLetra) {
  const letras = Object.keys(porLetra);
  const hs = letras.map((l) => huella(porLetra[l]));
  /** @type {{ codigo: string, mensaje: string, letra: string }[]} */ const avisos = [];
  for (let i = 0; i < letras.length; i++) {
    for (let j = i + 1; j < letras.length; j++) {
      if (!comparable(hs[i]) || !comparable(hs[j])) continue;
      if (paletasParecidas(hs[i], hs[j])) avisos.push({ codigo: "DIS-DIRECCIONES-CERCANAS", letra: letras[j], mensaje: `${letras[i]} y ${letras[j]} usan casi la misma paleta (acento y fondo): cambia el acento o el fondo.` });
    }
  }
  return { avisos, comparadas: hs.filter(comparable).length };
}

/** Huellas de las bases del paquete (`design-systems/<nombre>/DESIGN.md`). @param {string} [carpeta] */
export function leerBases(carpeta = BASES) {
  /** @type {{ nombre: string, huella: Huella }[]} */ const bases = [];
  let nombres;
  try { nombres = readdirSync(carpeta).sort(); } catch { return bases; }
  for (const nombre of nombres) {
    let fm;
    try { fm = leerFrontmatter(readFileSync(join(carpeta, nombre, "DESIGN.md"), "utf8")); } catch { continue; }
    if (fm) bases.push({ nombre, huella: huella(leerBloqueTokens(fm.yaml).tokens) });
  }
  return bases;
}
