// @ts-check
/** leer-proyecto.js — Lectura de un documento del proyecto para armar un mensaje: dentro del proyecto y con tope. */

import * as fs from 'fs';
import * as path from 'path';
import { raizDeSdd } from '../copia/raiz.js';

/** Un spec.md o plan.md mayor que esto no es normal: no se lee. */
const MAX_BYTES_DOCUMENTO = 1024 * 1024;

/**
 * Texto de un archivo que está de verdad dentro del proyecto (enlaces resueltos) y no pasa del tope; null si no.
 * @param {string} cwd @param {string} ruta  absoluta o relativa al proyecto @param {number} [max]
 * @returns {string|null}
 */
export function leerDelProyecto(cwd, ruta, max = MAX_BYTES_DOCUMENTO) {
  try {
    // Los documentos firmados son los de la persona, también cuando el código está en una copia de trabajo
    const raiz = path.isAbsolute(ruta) || /^(?:\.sdd[\\/]|DESIGN\.md$)/.test(ruta) ? raizDeSdd(cwd) : cwd;
    const real = fs.realpathSync(path.resolve(raiz, ruta));
    const rel = path.relative(fs.realpathSync(raiz), real);
    if (rel === '' || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return null;
    const st = fs.statSync(real);
    return st.isFile() && st.size <= max ? fs.readFileSync(real, 'utf8').replace(/^﻿/, '') : null;
  } catch { return null; }
}
