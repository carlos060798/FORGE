// @ts-check
/**
 * defecto/pendiente.js — Lo ya demostrado, guardado para que la persona solo tenga que firmar
 *
 * Vale mientras no cambien el contenido del proyecto ni el commit con el que se comparó. Va sellado con la clave del usuario
 * (core/ciclo/sello.js): uno escrito a mano o traído por el repositorio no cuenta y se comprueba de nuevo.
 */

import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { sellar, selloValido } from '../ciclo/sello.js';
import { crearDirectorio, escribirArchivo, leerArchivo } from '../escritura-segura.js';

/**
 * @typedef {Object} Demostrado
 * @property {string} id
 * @property {string} contenido  huella del proyecto (core/evidencia/contenido.js)
 * @property {string} commit  el de antes del cambio
 * @property {string[]} pruebas  las que fallan sin el cambio y pasan con él
 * @property {string[]} archivos  código cambiado
 * @property {string} verificacion  archivo del registro
 * @property {string} garantia
 * @property {boolean} aislada
 * @property {string|null} avisosAceptados  el motivo de quien los aceptó
 * @property {string} cuando
 */

const carpeta = (/** @type {string} */ cwd) => join(cwd, '.sdd', 'motor', 'defectos');
const archivo = (/** @type {string} */ cwd, /** @type {string} */ id) => join(carpeta(cwd), `${id}.json`);

/** @param {string} cwd @param {Demostrado} d */
export function guardarDemostrado(cwd, d) {
  crearDirectorio(cwd, carpeta(cwd));
  escribirArchivo(cwd, archivo(cwd, d.id), `${JSON.stringify({ datos: d, sello: sellar({ defecto: d }) })}\n`, 0o600);
}

/** @param {string} cwd @param {string} id @returns {Demostrado|null} */
export function leerDemostrado(cwd, id) {
  try {
    const v = JSON.parse(leerArchivo(cwd, archivo(cwd, id), { maxBytes: 1024 * 1024 }) ?? 'null');
    return v && v.datos?.id === id && selloValido({ defecto: v.datos }, v.sello) ? v.datos : null;
  } catch { return null; }
}

/** @param {string} cwd @param {string} id */
export function olvidarDemostrado(cwd, id) {
  try { rmSync(archivo(cwd, id), { force: true }); } catch { /* si queda, deja de valer en cuanto cambie algo */ }
}
