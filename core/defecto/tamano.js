// @ts-check
/**
 * defecto/tamano.js — ¿Sigue siendo un defecto? Si no, hace falta una especificación normal
 *
 * Los límites son una señal, no una medida de la dificultad. Las pruebas y los documentos no cuentan: solo el código cambiado.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { lineasCambiadas } from '../ciclo/mutacion.js';
import { criteriosDefinidos } from '../evidencia/criterios.js';

export const LIMITES = Object.freeze({ archivos: 5, lineas: 120, criterios: 3 });

/**
 * @param {string} cwd @param {import('./documento.js').Defecto} d
 * @param {{ deCodigo: string[], dependencias: string[], revertir: { ruta: string, original: Buffer }[] }} plan  el de demostracion.js
 * @returns {string[]}  por qué ya no lo es; vacío si lo sigue siendo
 */
export function porQueNoEsUnDefecto(cwd, d, plan) {
  const originales = new Map(plan.revertir.map((x) => [x.ruta, x.original.toString('utf8')]));
  let lineas = 0;
  for (const ruta of plan.deCodigo) {
    const antes = originales.get(ruta) ?? '';
    let ahora = '';
    try { ahora = readFileSync(resolve(cwd, ruta), 'utf8'); } catch { /* borrado */ }
    // Una línea cambiada está en los dos lados: cuenta una vez
    lineas += Math.max(lineasCambiadas(antes, ahora).length, lineasCambiadas(ahora, antes).length);
  }
  const criterios = criteriosDefinidos(d.texto).length;
  const carpeta = join(cwd, '.sdd', 'especificaciones', d.id);
  return [
    ...(plan.deCodigo.length > LIMITES.archivos ? [`cambia ${plan.deCodigo.length} archivos de código (el máximo es ${LIMITES.archivos})`] : []),
    ...(lineas > LIMITES.lineas ? [`cambia ${lineas} líneas de código (el máximo es ${LIMITES.lineas})`] : []),
    ...(plan.dependencias.length > 0 ? [`cambia las dependencias (${plan.dependencias.slice(0, 3).join(', ')})`] : []),
    ...(criterios > LIMITES.criterios ? [`el documento pide ${criterios} requisitos (el máximo es ${LIMITES.criterios})`] : []),
    ...(['plan.md', 'tareas.md'].some((f) => existsSync(join(carpeta, f))) ? ['ya tiene plan o tareas'] : []),
  ];
}
