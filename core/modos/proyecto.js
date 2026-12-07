// @ts-check
/**
 * modos/proyecto.js — Lee `.sdd/sdd.config.yaml` del proyecto (solo un archivo normal, acotado) y su sección `modo:`.
 */

import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorConfig, leerTextoDeConfig } from '../config-proyecto.js';
import { ErrorModo, leerModoDeYaml, ARCHIVO_CONFIG } from './lector.js';

const MAX_BYTES = 1024 * 1024;

/** Texto del archivo de configuración ('' si no existe). @param {string} cwd */
export function textoDeConfig(cwd) {
  const ruta = join(cwd, '.sdd', 'sdd.config.yaml');
  let st = null;
  try { st = lstatSync(ruta); } catch { /* no está, o no se puede mirar: lo distingue leerTextoDeConfig */ }
  if (st && (!st.isFile() || st.isSymbolicLink())) throw new ErrorModo('config_no_normal', `${ARCHIVO_CONFIG} no es un archivo normal: no se lee.`);
  if (st && st.size > MAX_BYTES) throw new ErrorModo('config_grande', `${ARCHIVO_CONFIG} es demasiado grande (más de 1 MiB).`);
  try { return leerTextoDeConfig(cwd); } catch (e) {
    if (e instanceof ErrorConfig) throw new ErrorModo('config_ilegible', e.message);
    throw e;
  }
}

/** @param {string} cwd */
export function leerModoDelProyecto(cwd) {
  return leerModoDeYaml(textoDeConfig(cwd));
}
