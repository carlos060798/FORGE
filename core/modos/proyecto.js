// @ts-check
/**
 * modos/proyecto.js — Lee `.sdd/sdd.config.yaml` del proyecto (solo un archivo normal, acotado) y su sección `modo:`.
 */

import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorModo, leerModoDeYaml, ARCHIVO_CONFIG } from './lector.js';

const MAX_BYTES = 1024 * 1024;

/** Texto del archivo de configuración ('' si no existe). @param {string} cwd */
export function textoDeConfig(cwd) {
  const ruta = join(cwd, '.sdd', 'sdd.config.yaml');
  let st;
  try { st = lstatSync(ruta); } catch { return ''; }
  if (!st.isFile() || st.isSymbolicLink()) throw new ErrorModo('config_no_normal', `${ARCHIVO_CONFIG} no es un archivo normal: no se lee.`);
  if (st.size > MAX_BYTES) throw new ErrorModo('config_grande', `${ARCHIVO_CONFIG} es demasiado grande (más de 1 MiB).`);
  return readFileSync(ruta, 'utf8');
}

/** @param {string} cwd */
export function leerModoDelProyecto(cwd) {
  return leerModoDeYaml(textoDeConfig(cwd));
}
