// @ts-check
/**
 * modos/graduacion.js — Qué falta para el modo siguiente (spec 2026-12-04-modos-en-init-y-diagnostico, CA-002-02 y CA-002-03;
 * HU-006 de 2026-11-27-modos-de-riesgo-y-persona). Puro. «existe» significa que el código lo hace cumplir (o, en la puerta de
 * seguridad, que además el proyecto la declara); lo que no está construido sale como «falta», nunca como cumplido.
 */

import { NOMBRES_RIESGO, PENDIENTES_POR_MODO, RIESGOS, rangoRiesgo } from './tabla.js';

/** @typedef {{ nombre: string, estado: 'existe'|'falta' }} PuertaDeModo */

const existe = (/** @type {string} */ nombre) => /** @type {PuertaDeModo} */ ({ nombre, estado: 'existe' });
const falta = (/** @type {string} */ nombre) => /** @type {PuertaDeModo} */ ({ nombre, estado: 'falta' });

export const CHECKLIST_DEL_BOCETO = Object.freeze([
  'El boceto se queda donde está: lo que quieras conservar se reescribe a partir de una especificación corta y sus pruebas.',
  'Nada del boceto cuenta como verificado hasta que pase por el ciclo.',
  'Ninguna especificación queda aprobada por cambiar de modo: la apruebas tú.',
]);

/**
 * @param {{ riesgo: string, puertas: readonly string[] }} e  puertas: nombres declarados en `puertas:` del proyecto
 * @returns {{ siguiente: string|null, puertas: PuertaDeModo[], checklist: string[], nota: string|null }}
 */
export function graduacion(e) {
  const i = rangoRiesgo(e.riesgo);
  const siguiente = i === -1 ? null : RIESGOS[i + 1] ?? null;
  const checklist = e.riesgo === 'prototipo' ? [...CHECKLIST_DEL_BOCETO] : [];
  if (siguiente === null) return { siguiente, puertas: [], checklist, nota: null };
  const pendientes = PENDIENTES_POR_MODO[siguiente].map(falta);
  if (siguiente === 'personal') {
    return {
      siguiente, checklist, nota: null,
      puertas: [existe('especificación aprobada antes de planificar'), existe('pruebas en rojo antes de implementar (ciclo verificado)'), existe('tope de gasto con parada dura en el ciclo'), ...pendientes],
    };
  }
  if (siguiente === 'mvp') {
    return {
      siguiente, checklist, nota: null,
      puertas: [
        existe('pruebas de mutación exigidas (motor.mutacion)'),
        existe('ejecución en contenedor sin red, sin modo clásico (exige Docker)'),
        existe('nivel mínimo de modelo para el rol de pruebas (motor.nivel_maximo)'),
        (e.puertas.includes('seguridad') ? existe : falta)('puerta de seguridad declarada en el proyecto (puertas.seguridad)'),
        ...pendientes,
      ],
    };
  }
  return {
    siguiente, checklist, puertas: pendientes,
    nota: `Fragua no cubre aún «${NOMBRES_RIESGO[siguiente].es}»: haría falta trabajo en equipo e integración continua. Se puede declarar, con puertas parciales.`,
  };
}
