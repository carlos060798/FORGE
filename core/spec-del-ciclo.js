// @ts-check
/**
 * A qué especificación pertenece la etapa del proyecto y qué cuenta después de cambiar a otra
 * (spec 2026-12-04-segunda-especificacion, ADR-79). Desde la planificación, la etapa es de una especificación: con otra
 * activa solo se puede volver a planificar, y el plan, su aprobación y las tareas cerradas de la anterior no sirven.
 *
 * Solo lee y transforma el estado. `spec_del_ciclo` y `ciclo_desde` son campos de `.sdd/estado.json`: quien pueda escribir
 * ese archivo puede quitarlos. La aprobación firmada y la evidencia siguen siendo de cada especificación.
 */
import { specActivaDeEstado } from './aprobaciones-identidad.js';

/** Las etapas que ya son de una especificación concreta. */
export const ETAPAS_DE_CICLO = Object.freeze(['plan', 'tasks', 'code', 'done']);

/** La especificación sobre la que se trabaja: la activa o, si solo hay borrador, su ruta. */
export function idDeSpec(/** @type {Record<string, any>|null|undefined} */ estado) {
  const id = specActivaDeEstado(estado) ?? estado?.spec_draft_path;
  return id ? String(id) : null;
}

/** La especificación a la que pertenece la etapa. Sin la anotación, lo dice la ruta del plan que dejó. */
export function specDelCiclo(/** @type {Record<string, any>|null|undefined} */ estado) {
  if (typeof estado?.spec_del_ciclo === 'string' && estado.spec_del_ciclo !== '') return estado.spec_del_ciclo;
  const m = typeof estado?.plan_activo === 'string' ? /^\.sdd\/especificaciones\/([^/]+)\/plan\.md$/.exec(estado.plan_activo) : null;
  return m ? m[1] : null;
}

/**
 * ¿La etapa es de una especificación y la activa es otra? Si no se sabe de quién es, no se afirma.
 * @param {Record<string, any>|null|undefined} estado @param {unknown} etapa  la vigente
 * @returns {{ delCiclo: string, activa: string }|null}
 */
export function cicloAjeno(estado, etapa) {
  if (!ETAPAS_DE_CICLO.includes(String(etapa))) return null;
  const delCiclo = specDelCiclo(estado), activa = idDeSpec(estado);
  return delCiclo && activa && delCiclo !== activa ? { delCiclo, activa } : null;
}

/** @param {{ delCiclo: string, activa: string }} ajeno @param {unknown} etapa */
export function motivoCicloAjeno(ajeno, etapa) {
  return `La etapa «${etapa}» es de la especificación «${ajeno.delCiclo}» y la activa es «${ajeno.activa}»: lo de una no sirve para la otra. Planifica la nueva con fragua step plan (exige su aprobación: fragua aprobar spec).`;
}

/** Retira lo que era del ciclo anterior y anota desde cuándo cuenta el nuevo. Cambia el objeto recibido. */
export function abrirCicloNuevo(/** @type {Record<string, any>} */ estado, /** @type {string} */ cuando) {
  delete estado.plan_activo;
  delete estado.plan_aprobado;
  delete estado.tareas_generadas;
  estado.ciclo_desde = cuando;
}

/**
 * Los sucesos del motor que dicen algo del ciclo vigente: los identificadores de tarea se repiten entre especificaciones.
 * @template {{ ts?: unknown }} E
 * @param {E[]} eventos @param {Record<string, any>|null|undefined} estado
 * @returns {E[]}
 */
export function eventosDelCiclo(eventos, estado) {
  // Con la etapa de otra especificación, nada de lo anotado es de la activa
  if (cicloAjeno(estado, estado?.pipeline_step)) return [];
  const desde = estado?.ciclo_desde;
  return typeof desde === 'string' && desde !== '' ? eventos.filter((e) => String(e.ts) >= desde) : eventos;
}
