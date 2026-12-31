// @ts-check
/**
 * modos/ofrecible.js — Qué se puede ofrecer según la ruta (E4-06, decisión 8)
 *
 * Guiado: solo lo que tiene una construcción completa registrada (`ofrecible.json`, cada entrada con su evidencia).
 * Técnico: decide la persona; se le avisa de lo que no está verificado y su elección no se toca. Aquí solo se redacta el
 * aviso: nada de este módulo cambia la decisión ni lo que detecta el motor.
 */

import { readFileSync } from 'node:fs';

/** @typedef {{ lenguaje: string, caso: string, evidencia: string }} Construccion */

/** @returns {Construccion[]} */
export function construccionesRegistradas() {
  return JSON.parse(readFileSync(new URL('./ofrecible.json', import.meta.url), 'utf8')).construcciones;
}

/**
 * La frase que la persona lee antes de firmar; `null` si no hay nada que decir. El sitio estático no se construye con el
 * ciclo: no tiene construcción que acreditar.
 * @param {'guiado'|'tecnico'} ruta @param {string} lenguaje @returns {string|null}
 */
export function avisoDeTecnologia(ruta, lenguaje) {
  if (lenguaje === 'estatico') return null;
  const lista = construccionesRegistradas();
  const suya = lista.find((c) => c.lenguaje === lenguaje);
  if (suya) {
    return ruta === 'guiado' ? `Con ${lenguaje} hay una construcción completa registrada («${suya.caso}», ${suya.evidencia}).` : null;
  }
  const probados = lista.map((c) => c.lenguaje).join(', ');
  return ruta === 'guiado'
    ? `Aviso: en modo guiado Fragua solo ofrece lo que tiene una construcción completa registrada (${probados}) y ${lenguaje} no la tiene. Si quieres ${lenguaje} por decisión tuya, firma sabiéndolo o pasa a la ruta técnica.`
    : `Aviso: no hay una construcción completa registrada con ${lenguaje}. Tu elección no se cambia.`;
}
