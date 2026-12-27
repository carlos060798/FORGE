/**
 * aprobacion-documentos.js — Huellas de los documentos que se firman (especificación técnica, constitución, diseño y
 * tecnología). Solo lectura de archivos.
 *
 * Vive aparte de aprobacion-firma.js (que lo usa y reexporta) para que quien solo necesita la huella de los documentos
 * (`fragua verificar`, por las constancias) no arrastre los proveedores de modelo.
 */

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodificarTexto } from './config-proyecto.js';
import { rutaDeDecision } from './decision-tecnica.js';
import { specActiva } from './tareas.js';

const DISENO_SUELTOS = ['DESIGN.md', '.sdd/diseno/flujos.md', '.sdd/diseno/pantallas.md', '.sdd/diseno/microtexto.md', '.sdd/diseno/decision.md', '.sdd/diseno/index.html'];
const DISENO_CARPETAS = /** @type {[string, RegExp][]} */ ([['.sdd/diseno/pantallas', /\.html?$/i], ['.sdd/diseno/direcciones', /\.(md|html?)$/i]]);
/**
 * Huella de un archivo de texto; los finales de línea no cuentan (git puede cambiarlos). `null`: no existe.
 * @param {string} ruta
 */
export function huellaDeArchivo(ruta) {
  let bytes;
  try { bytes = readFileSync(ruta); } catch (e) {
    const codigo = /** @type {NodeJS.ErrnoException} */ (e).code;
    if (codigo === 'ENOENT' || codigo === 'ENOTDIR') return null;
    throw new Error(`No se puede leer ${ruta} (${codigo ?? 'error'}): sin leerlo no se sabe qué se firma.`);
  }
  return createHash('sha256').update(decodificarTexto(bytes).replace(/\r\n?/g, '\n')).digest('hex');
}

/** @param {string} cwd @param {Record<string, any>} estado */
export function huellaDeTecnologia(cwd, estado) {
  const ruta = rutaDeDecision(cwd, estado);
  return ruta ? huellaDeArchivo(join(cwd, ruta)) : null;
}

/** @param {string} cwd @returns {Record<string, string>} */
export function huellasDeDiseno(cwd) {
  const rutas = [...DISENO_SUELTOS];
  for (const [carpeta, patron] of DISENO_CARPETAS) {
    let entradas = [];
    try { entradas = readdirSync(join(cwd, carpeta), { withFileTypes: true }); } catch { continue; }
    rutas.push(...entradas.filter((e) => !e.isDirectory() && patron.test(e.name)).map((e) => `${carpeta}/${e.name}`));
  }
  /** @type {Record<string, string>} */ const r = {};
  for (const rel of rutas.sort()) {
    const h = huellaDeArchivo(join(cwd, rel));
    if (h !== null) r[rel] = h;
  }
  return r;
}

/**
 * Una sola huella de los documentos de la especificación activa (plan, constitución y diseño): la «revisión» contra la
 * que se verificó (E3-10). La especificación se compara aparte.
 * @param {string} cwd @param {Record<string, any>} estado
 */
export function huellaDeDocumentos(cwd, estado) {
  const spec = specActiva(estado);
  const documentos = [
    spec ? huellaDeArchivo(join(cwd, '.sdd', 'especificaciones', String(spec), 'plan.md')) : null,
    huellaDeArchivo(join(cwd, '.sdd', 'memoria', 'constitucion.md')),
    huellasDeDiseno(cwd),
  ];
  const tecnologia = huellaDeTecnologia(cwd, estado);
  if (tecnologia) documentos.push(tecnologia); // sin archivo, la misma huella que antes
  return createHash('sha256').update(JSON.stringify(documentos)).digest('hex');
}
