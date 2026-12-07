// @ts-check
/**
 * contenido.js — Huella del contenido del proyecto, para saber si lo verificado sigue siendo lo que hay
 *
 * Entra lo mismo que viaja a la copia en la que corren las pruebas (ni el estado de Fragua, ni dependencias instaladas,
 * ni secretos), menos lo que las propias herramientas dejan al ejecutarse. Cualquier otro archivo que cambie, aparezca o
 * desaparezca cambia la huella. Con demasiado contenido, o si algo no se puede leer, no hay huella: quien la pide
 * falla cerrado.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { coincide } from '../glob.js';
import { esRutaDePrueba, esVetada } from '../ciclo/protocolo-archivos.js';
import { EXCLUIDOS_BASE } from '../sandbox/staging.js';

/** Lo que dejan las herramientas al correr. Las dos primeras solo en la raíz: más adentro pueden ser código. */
const GENERADOS_EN_LA_RAIZ = ['coverage', '.nyc_output'];
const GENERADOS = ['.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox', '.eslintcache', '*.pyc', '*.tsbuildinfo', '.DS_Store', 'Thumbs.db'];

const MAX_ARCHIVOS = 50_000;
const MAX_BYTES = 512 * 1024 * 1024;

/**
 * @param {string} cwd
 * @returns {{ ok: true, contenido: string, pruebas: string|null } | { ok: false, motivo: string }}
 *   `pruebas`: huella solo de los archivos de prueba; null si no se reconoce ninguno
 */
export function huellaDeContenido(cwd) {
  const raiz = path.resolve(cwd);
  const todo = createHash('sha256');
  const pruebas = createHash('sha256');
  let archivos = 0;
  let bytes = 0;
  let conPruebas = 0;
  const trozo = Buffer.alloc(1024 * 1024);

  const anotar = (/** @type {string} */ rel, /** @type {string} */ huella) => {
    const linea = `${rel}\0${huella}\n`;
    todo.update(linea);
    if (esRutaDePrueba(rel)) { pruebas.update(linea); conPruebas++; }
    if (++archivos > MAX_ARCHIVOS) throw new Error(`el proyecto tiene más de ${MAX_ARCHIVOS} archivos`);
  };

  const huellaDeArchivo = (/** @type {string} */ ruta) => {
    const h = createHash('sha256');
    const fd = fs.openSync(ruta, 'r');
    try {
      for (let n = fs.readSync(fd, trozo, 0, trozo.length, null); n > 0; n = fs.readSync(fd, trozo, 0, trozo.length, null)) {
        h.update(trozo.subarray(0, n));
        bytes += n;
        if (bytes > MAX_BYTES) throw new Error(`el proyecto supera ${MAX_BYTES / 1024 / 1024} MB de contenido`);
      }
    } finally {
      fs.closeSync(fd);
    }
    return h.digest('hex');
  };

  const recorrer = (/** @type {string} */ rel) => {
    const entradas = fs.readdirSync(path.join(raiz, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entrada of entradas) {
      const hijo = rel ? `${rel}/${entrada.name}` : entrada.name;
      if (esVetada(hijo) || EXCLUIDOS_BASE.some((p) => coincide(hijo, p))) continue;
      if (GENERADOS.some((p) => coincide(hijo, p)) || (rel === '' && GENERADOS_EN_LA_RAIZ.includes(entrada.name))) continue;
      const abs = path.join(raiz, hijo);
      if (entrada.isSymbolicLink()) anotar(hijo, `enlace:${fs.readlinkSync(abs)}`);
      else if (entrada.isDirectory()) recorrer(hijo);
      else if (entrada.isFile()) anotar(hijo, huellaDeArchivo(abs));
    }
  };

  try {
    recorrer('');
  } catch (e) {
    return { ok: false, motivo: `no se pudo calcular la huella del contenido: ${e instanceof Error ? e.message : String(e)}` };
  }
  return { ok: true, contenido: todo.digest('hex'), pruebas: conPruebas > 0 ? pruebas.digest('hex') : null };
}
