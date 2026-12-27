// @ts-check
/**
 * alcance.js — Qué rutas quedan fuera de los `archivos` que declara una tarea (D2-08). Solo decide: quien escribe es
 * el que tiene que preguntarlo y detenerse.
 */

import { leerDatosDeTarea, rutaDeTarea } from '../datos-tarea.js';
import { comoArchivo } from './dato-no-confiable.js';
import { globARegex } from '../glob.js';

/**
 * Las rutas que la tarea no puede escribir. Una tarea sin `archivos` no tiene control. Con `archivos`, cada patrón se
 * compara con la ruta completa (no con el nombre en cualquier carpeta) y una carpeta acabada en "/" abarca lo de dentro.
 * @param {unknown} tarea @param {string[]} rutas  relativas al proyecto
 * @returns {string[]}
 */
export function fueraDeAlcance(tarea, rutas) {
  const declarados = /** @type {{ archivos?: unknown }} */ (tarea ?? {}).archivos;
  if (!Array.isArray(declarados) || declarados.length === 0) return [];
  const patrones = (leerDatosDeTarea(tarea).datos.archivos ?? []).map((p) => globARegex(p.endsWith('/') ? `${p}**` : p));
  return rutas.filter((r) => {
    const limpia = rutaDeTarea(r);
    return limpia === null || !patrones.some((re) => re.test(limpia));
  });
}

/** Lo que el implementador sabe de antemano. Vacío si la tarea no declara `archivos`. @param {unknown} tarea */
export function seccionDeAlcance(tarea) {
  const declarados = /** @type {{ archivos?: unknown }} */ (tarea ?? {}).archivos;
  if (!Array.isArray(declarados) || declarados.length === 0) return '';
  const lista = (leerDatosDeTarea(tarea).datos.archivos ?? []).map((p) => `- ${p}`).join('\n');
  return `\n\n## Archivos que puedes escribir (solo estos)\n${comoArchivo('archivos de la tarea', lista)}\nSi un archivo queda fuera, no se escribe nada y la tarea se pausa.`;
}

/** El detalle de la pausa, con su código delante. Las rutas las propuso un modelo: van en una línea. @param {string[]} rutas */
export function detalleDeAlcance(rutas) {
  const lista = [...new Set(rutas)].map((r) => String(r).replace(/\p{Cc}+/gu, ' ').slice(0, 300)).join(', ');
  return `ALCANCE-FUERA: se intentó escribir fuera de los «archivos» que declara la tarea: ${lista}. Ese cambio no se escribió. `
    + 'Si la tarea debe tocarlos, añádelos a sus «archivos», vuelve a aprobar la especificación y continúa; si no, continúa para que lo resuelva dentro de lo declarado, o aborta.';
}
