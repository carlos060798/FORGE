/**
 * presupuesto.js — Libro de costos del ciclo verificado (ADR-06)
 *
 * El libro vive en core/libro-costos.js (común al ciclo, al motor clásico y a SessionBudget);
 * aquí se reexporta con lo que solo es del ciclo: los niveles de modelo y la degradación.
 */

import { limitarNivel, nivelInferior } from '../llm-providers/niveles.js';

export * from '../libro-costos.js';

// Los niveles viven en un solo sitio (F5): alto|medio|economico y sus alias opus|sonnet|haiku
export { limitarNivel };

/**
 * Modelo que debe usar la siguiente llamada.
 * @param {string} alias                       alias del agente (opus | sonnet | haiku | id directo)
 * @param {import('./estado.js').Presupuesto} p
 * @param {'escalon'|'local'} [degradarA]
 * @returns {{ alias: string, proveedorLocal: boolean, degradado: boolean }}
 */
export function modeloEfectivo(alias, p, degradarA = 'escalon') {
  if (p.estado !== 'degradado') return { alias, proveedorLocal: false, degradado: false };
  if (degradarA === 'local')    return { alias, proveedorLocal: true, degradado: true };
  const siguiente = nivelInferior(alias);
  return { alias: siguiente, proveedorLocal: false, degradado: siguiente !== alias };
}
