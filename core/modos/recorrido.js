// @ts-check
/**
 * modos/recorrido.js — El recorrido «cambio pequeño» (E4-07)
 *
 * Fragua lo propone en el chat y la persona lo confirma al firmar: se declara con una línea `Recorrido: cambio pequeño` en
 * `spec.md`, así que va dentro de lo firmado y nadie lo pone ni lo quita sin volver a firmar. Solo quita documentos. Aquí no
 * hay ninguna exigencia que relajar: ni el guardián, ni el motor, ni las etapas, ni la firma leen este módulo.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { specActiva } from '../tareas.js';

export const GARANTIAS_QUE_CONSERVA = Object.freeze([
  { id: 'firma', texto: 'La firma de la persona sobre la especificación, el plan y las tareas antes de construir.' },
  { id: 'rojo-antes-de-verde', texto: 'Cada prueba falla antes del cambio y pasa después.' },
  { id: 'tope', texto: 'El mismo tope de gasto.' },
  { id: 'guardian', texto: 'El guardián con las mismas reglas.' },
  { id: 'no-comprobado', texto: 'El informe sigue diciendo lo que no se comprobó.' },
]);

const MARCA = /^(?:\*\*)?Recorrido:(?:\*\*)?[ \t]*cambio peque(?:ñ|n)o[ \t]*$/imu;

/** @param {unknown} spec  texto de spec.md @returns {'completo'|'pequeno'} */
export function recorridoDeSpec(spec) {
  const sinBloques = String(spec ?? '').replace(/\r\n?/g, '\n').replace(/^```[\s\S]*?(?:^```|(?![\s\S]))/gm, '');
  return MARCA.test(sinBloques.normalize('NFC')) ? 'pequeno' : 'completo';
}

/** El de la especificación activa; si no se puede leer, el completo. @param {string} cwd @param {Record<string, any>} estado */
export function recorridoDelProyecto(cwd, estado) {
  const spec = specActiva(estado);
  if (!spec) return 'completo';
  try { return recorridoDeSpec(readFileSync(join(cwd, '.sdd', 'especificaciones', String(spec), 'spec.md'), 'utf8')); } catch { return 'completo'; }
}
