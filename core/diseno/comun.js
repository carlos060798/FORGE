// @ts-check
/**
 * core/diseno/comun.js — Piezas compartidas de las comprobaciones de diseño sin modelo (estudio 340 §5.2, M1–M11).
 *
 * Los archivos de diseño los escribe un modelo o la persona: son entrada NO confiable. Aquí solo se leen como texto,
 * con un tope de tamaño; nunca se ejecutan ni se siguen sus enlaces.
 */

/** Tope de bytes de un archivo de diseño que se analiza (fichas, HTML, crítica, microtexto). */
export const TAMANO_MAXIMO = 1024 * 1024;

/** Palabras que, solas, no deciden nada (340 §5.2 M1). */
export const PALABRAS_VACIAS = Object.freeze(["moderno", "moderna", "limpio", "limpia", "intuitivo", "intuitiva", "elegante", "profesional", "minimalista", "atractivo", "atractiva", "bonito", "bonita", "fresco", "fresca", "amigable", "sencillo", "sencilla", "vibrante", "dinámico", "dinamico", "dinámica", "dinamica"]);

const UNIONES = new Set(["y", "e", "o", "muy", "con", "un", "una", "de", "del", "la", "el", "lo", "a", "que", "más", "mas", "pero", "estilo", "diseño", "look", "toque", "aspecto", "sensación", "sensacion", "colores", "color", "tipografía", "tipografia", "legible", "vivos"]);

/**
 * ¿El texto solo contiene adjetivos vacíos y palabras de relleno? (al menos una palabra vacía y ninguna con contenido).
 * @param {string} texto
 */
export function esGenerico(texto) {
  const palabras = texto.toLowerCase().normalize("NFC").split(/[^a-záéíóúüñ]+/u).filter(Boolean);
  if (palabras.length === 0) return false;
  let vacias = 0;
  for (const p of palabras) {
    if (PALABRAS_VACIAS.includes(p)) vacias++;
    else if (!UNIONES.has(p)) return false;
  }
  return vacias > 0;
}

/**
 * @typedef {'error'|'aviso'|'sin-comprobar'} Gravedad
 * @typedef {{ id: string, codigo: string, archivo: string, detalle: string, gravedad: Gravedad, campo?: string }} Hallazgo
 */

/**
 * @param {string} id @param {string} codigo @param {string} detalle
 * @param {{ archivo?: string, gravedad?: Gravedad, campo?: string }} [o]
 * @returns {Hallazgo}
 */
export function hallazgo(id, codigo, detalle, o = {}) {
  /** @type {Hallazgo} */
  const h = { id, codigo, archivo: o.archivo ?? "", detalle, gravedad: o.gravedad ?? "error" };
  if (o.campo) h.campo = o.campo;
  return h;
}

/**
 * Estado de una comprobación a partir de sus hallazgos: falla si hay alguno de error o aviso; «sin-comprobar» si solo
 * hay hallazgos sin comprobar; pasa si no hay ninguno. Nunca «pasa» con algo sin comprobar.
 * @param {Hallazgo[]} hallazgos
 * @returns {'pasa'|'falla'|'sin-comprobar'}
 */
export function estadoDe(hallazgos) {
  if (hallazgos.some((h) => h.gravedad !== "sin-comprobar")) return "falla";
  if (hallazgos.length) return "sin-comprobar";
  return "pasa";
}
