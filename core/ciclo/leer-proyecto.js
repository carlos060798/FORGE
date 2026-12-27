// @ts-check
/** leer-proyecto.js — Lectura de un documento del proyecto para armar un mensaje: dentro del proyecto y con tope. */

import * as fs from 'fs';
import * as path from 'path';

/** Un spec.md o plan.md mayor que esto no es normal: no se lee. */
const MAX_BYTES_DOCUMENTO = 1024 * 1024;

/**
 * Texto de un archivo que está de verdad dentro del proyecto (enlaces resueltos) y no pasa del tope; null si no.
 * @param {string} cwd @param {string} ruta  absoluta o relativa al proyecto @param {number} [max]
 * @returns {string|null}
 */
export function leerDelProyecto(cwd, ruta, max = MAX_BYTES_DOCUMENTO) {
  try {
    const real = fs.realpathSync(path.resolve(cwd, ruta));
    const rel = path.relative(fs.realpathSync(cwd), real);
    if (rel === '' || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return null;
    const st = fs.statSync(real);
    return st.isFile() && st.size <= max ? fs.readFileSync(real, 'utf8').replace(/^﻿/, '') : null;
  } catch { return null; }
}
