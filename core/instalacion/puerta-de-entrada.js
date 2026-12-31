// @ts-check
/**
 * puerta-de-entrada.js — Por dónde se empieza y cuántas veces se firma en cada ruta (spec 2026-12-29-una-sola-puerta-de-entrada).
 *
 * Única fuente: `init`, `doctor`, `status`, `fragua` sin argumentos, `aprobar` y la ayuda sacan de aquí la primera orden y el
 * número de firmas; `tests/una-sola-puerta.test.js` comprueba que los documentos dicen lo mismo. Solo son textos: quién puede avanzar
 * lo deciden la máquina de etapas y la aprobación firmada, que cubre la especificación, el plan y las tareas a la vez (E3-07).
 */
import { ordenDe, ordenesDe } from './invocacion.js';

/** @typedef {import('../enrutador/perfiles.js').Perfil} Perfil @typedef {'guiado'|'tecnico'} Ruta */

/**
 * `firmas`: las que hacen falta si nada de lo firmado cambia. En la guiada se firma todo junto, con el plan y las tareas ya
 * escritos; en la técnica se firma la especificación y otra vez cuando llegan el plan y las tareas, que la primera no cubría.
 */
export const PUERTA = Object.freeze({
  guiado: Object.freeze({ comando: 'forge', firmas: 1, resumen: 'antes de construir firmas todo junto, una sola vez' }),
  tecnico: Object.freeze({ comando: 'sdd.especificar', firmas: 2, resumen: 'firmas la especificación y, después, las tareas: dos veces' }),
});

/** La primera orden del chat, como la pide la herramienta (o cada una de las herramientas). @param {Ruta} ruta @param {Perfil|null|undefined|readonly Perfil[]} [perfil] */
export function primeraOrden(ruta, perfil) {
  const { comando } = PUERTA[ruta];
  return Array.isArray(perfil) ? ordenesDe(perfil, comando) : ordenDe(/** @type {Perfil|null|undefined} */ (perfil), comando);
}

const CHAT = 'EN EL CHAT     ';
const TERMINAL = 'EN LA TERMINAL ';

/** Los pasos numerados, diciendo en cada uno dónde se escribe. @param {Ruta} ruta @param {Perfil|null} perfil @returns {string[]} */
export function pasosDeEntrada(ruta, perfil) {
  const o = (/** @type {string} */ c) => ordenDe(perfil, c);
  const pasos = ruta === 'guiado' ? [
    `${CHAT} ${primeraOrden(ruta, perfil)}   y cuenta tu idea con tus palabras`,
    `${TERMINAL} fragua aprobar spec   (lees y firmas todo junto, una sola vez)`,
    `${CHAT} di que ya firmaste, y el asistente construye`,
  ] : [
    `${CHAT} ${primeraOrden(ruta, perfil)}   y cuenta tu idea con tus palabras`,
    `${TERMINAL} fragua aprobar spec   (lees, y firmas tecleando el código)`,
    `${CHAT} ${o('sdd.planificar')}   y después   ${o('sdd.tareas')}`,
    `${TERMINAL} fragua aprobar spec   (otra vez: ahora firmas las tareas)`,
    `${CHAT} ${o('sdd.implementar')}`,
  ];
  return pasos.map((p, i) => `  ${i + 1}. ${p}`);
}

/** Con una plantilla la especificación ya está escrita: se lee antes, y la preparación solo añade el plan y las tareas. @param {Perfil|null} perfil @param {{ spec: string, aclaraciones: boolean }} plantilla */
export function pasosConPlantilla(perfil, { spec, aclaraciones }) {
  return [
    `La plantilla dejó una especificación en borrador y sin aprobar: ${spec}`,
    `  1. Léela y ajústala a lo que quieres.${aclaraciones ? ' Responde sus preguntas [NECESITA_ACLARACION] y quita la marca.' : ''}`,
    `  2. ${CHAT} ${primeraOrden('guiado', perfil)}   y pide que prepare el plan y las tareas`,
    `  3. ${TERMINAL} fragua aprobar spec   (lees y firmas todo junto, una sola vez)`,
    `  4. ${CHAT} di que ya firmaste, y el asistente construye`,
  ];
}
