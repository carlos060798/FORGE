// @ts-check
/**
 * vigente/documento.js — Lo que una especificación aporta a la descripción de hoy: sus requisitos, su área y qué cambia de otras
 *
 *   Área: cuentas                                              vale para los criterios que vienen detrás, hasta la siguiente
 *   ## Cambios en lo vigente
 *   - Cambia el criterio 001-02 de `2026-12-01-pagos` por CA-001-01
 *   - Retira el criterio 001-03 de `2026-12-01-pagos`
 *
 * El criterio ajeno se nombra sin «CA-»: con él, el resto de Fragua lo tomaría por un criterio de esta especificación.
 */

import { criteriosCompletos } from '../evidencia/criterios-completos.js';
import { criteriosDefinidos } from '../evidencia/criterios.js';
import { enSusPalabras } from '../pedido/lista.js';

/** @typedef {{ id: string, area: string|null, texto: string, bloque: string }} Requisito  `bloque`: entero, para saber si cambió */
/** @typedef {{ tipo: 'cambia'|'retira', spec: string, id: string, por: string[] }} Efecto */

const RE_AREA = /^[ \t]*(?:[>*-][ \t]+)*(?:\*\*)?[ÁA]rea[ \t]*(?::\*\*|\*\*[ \t]*:|:)[ \t]*(.+?)[ \t]*$/i;
const RE_TITULO = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*$/;
const RE_EFECTO = /^(cambia|retira)\s+(?:el\s+)?criterio\s+(?:CA-)?(\d{3}-\d{2})\s+de\s+`?([^`\s]+?)`?(?:\s+por\s+(.+?))?\s*\.?$/i;

/** Las líneas de «Cambios en lo vigente» y el documento sin ellas. @param {string} md */
function separar(md) {
  /** @type {string[]} */ const resto = [];
  /** @type {string[]} */ const cambios = [];
  let nivel = 0;
  for (const l of md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const t = RE_TITULO.exec(l);
    if (t && nivel > 0 && t[1].length <= nivel) nivel = 0;
    if (t && nivel === 0 && /^(?:[\d.]+\s+)?cambios en lo vigente$/i.test(t[2])) { nivel = t[1].length; continue; }
    (nivel > 0 ? cambios : resto).push(l);
  }
  return { resto: resto.join('\n'), cambios };
}

/** @param {string} t */
const limpiarArea = (t) => t.replace(/\s+#.*$/, '').replace(/[*_`#|<>\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/**
 * @param {string} md
 * @returns {{ requisitos: Requisito[], efectos: Efecto[], ilegibles: string[] }}
 */
export function leerDocumento(md) {
  const { resto, cambios } = separar(md);
  const ids = criteriosDefinidos(resto);
  /** @type {Map<string, string|null>} */ const areas = new Map();
  /** @type {string|null} */ let area = null;
  for (const l of resto.split('\n')) {
    const a = RE_AREA.exec(l);
    if (a) { area = limpiarArea(a[1]) || null; continue; }
    for (const id of criteriosDefinidos(l)) if (!areas.has(id)) areas.set(id, area);
  }
  /** @type {Efecto[]} */ const efectos = [];
  /** @type {string[]} */ const ilegibles = [];
  for (const l of cambios) {
    const punto = /^[ \t]*[-*+][ \t]+(.+?)[ \t]*$/.exec(l)?.[1];
    if (punto === undefined) continue;
    const m = RE_EFECTO.exec(punto);
    const tipo = m?.[1].toLowerCase();
    const por = m?.[4]?.match(/CA-\d{3}-\d{2}/g) ?? [];
    if (!m || (tipo === 'retira' && m[4] !== undefined)) ilegibles.push(punto.slice(0, 200));
    else efectos.push({ tipo: /** @type {'cambia'|'retira'} */ (tipo), id: `CA-${m[2]}`, spec: m[3], por });
  }
  return {
    requisitos: ids.map((id) => { const bloque = criteriosCompletos(resto, [id]).trim(); return { id, area: areas.get(id) ?? null, texto: enSusPalabras(bloque, id), bloque }; }),
    efectos, ilegibles,
  };
}
