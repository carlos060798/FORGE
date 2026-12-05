// @ts-check
/**
 * instalacion/guia.js — Dónde está la guía de 15 minutos en un proyecto instalado
 * (spec 2026-11-30-camino-ligero-accesible, CA-003-01).
 *
 * `init` copia la documentación a `.sdd/docs/`; los textos que citan la guía deben citar una ruta que EXISTA en el proyecto
 * del usuario y no la del repositorio de Fragua.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const RUTA_GUIA_EN_PROYECTO = '.sdd/docs/PRIMEROS-15-MINUTOS.md';

/**
 * @param {string} proyecto
 * @returns {string | null} la ruta relativa de la guía si existe en el proyecto; si no, null
 */
export function rutaDeLaGuia(proyecto) {
  return existsSync(join(proyecto, ...RUTA_GUIA_EN_PROYECTO.split('/'))) ? RUTA_GUIA_EN_PROYECTO : null;
}
