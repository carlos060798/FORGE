// @ts-check
/**
 * carpeta-de-copias.js — Dónde se hace la copia de trabajo que Docker monta
 *
 * Docker Desktop en Windows sirve los discos al contenedor con el protocolo 9P, que nombra como mucho 16 carpetas por petición.
 * Si la carpeta MONTADA está a más niveles de la raíz del disco, el usuario sin privilegios del contenedor recibe «I/O error» al
 * leerla (root no). Medido el 2026-12-29 con Docker 29.7.2 y WSL 2: a 16 niveles se lee con 256 caracteres de ruta; a 17 falla
 * con 87. Lo que cuelga de la carpeta montada no cuenta: se lee a cualquier profundidad.
 *
 * Por eso, cuando la copia quedaría demasiado honda, se hace en la carpeta temporal de la persona en vez de en `.sdd/motor/`.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';

/** Niveles por debajo de la raíz del disco a los que Docker Desktop en Windows todavía lee una carpeta montada. */
export const NIVELES_DE_MONTAJE = 16;

/** @param {string} ruta  absoluta @param {string} [plataforma] */
export function niveles(ruta, plataforma = process.platform) {
  const p = plataforma === 'win32' ? path.win32 : path.posix;
  return ruta.slice(p.parse(ruta).root.length).split(/[\\/]/).filter(Boolean).length;
}

/** Los niveles de la ruta escrita o, si es mayor, de la real (el proyecto puede abrirse por una unión). @param {string} ruta @param {string} plataforma */
function nivelesDeVerdad(ruta, plataforma) {
  const escritos = niveles(ruta, plataforma);
  if (plataforma !== process.platform) return escritos;
  for (let d = ruta, resto = 0; ; d = path.dirname(d), resto++) {
    try { return Math.max(escritos, niveles(fs.realpathSync.native(d), plataforma) + resto); } catch { if (path.dirname(d) === d) return escritos; }
  }
}

/** ¿Se puede montar una copia hecha dentro de esta carpeta? @param {string} carpeta @param {string} [plataforma] */
export const montable = (carpeta, plataforma = process.platform) => plataforma !== 'win32' || nivelesDeVerdad(carpeta, plataforma) + 1 <= NIVELES_DE_MONTAJE;

/**
 * La carpeta temporal de un proyecto; dentro va una por sesión.
 * @param {string} proyecto @param {{ plataforma?: string, temporal?: string }} [o]
 */
export function carpetaTemporalDeCopias(proyecto, o = {}) {
  const windows = (o.plataforma ?? process.platform) === 'win32';
  const p = windows ? path.win32 : path.posix;
  const id = createHash('sha256').update(windows ? p.resolve(proyecto).toLowerCase() : p.resolve(proyecto)).digest('hex').slice(0, 12);
  return p.join(o.temporal ?? os.tmpdir(), `fragua-copias-${id}`);
}

const esEnlace = (/** @type {string} */ ruta) => { try { return fs.lstatSync(ruta).isSymbolicLink(); } catch { return false; } };

/**
 * La carpeta donde una sesión hace sus copias: `<dirMotor>/staging` o, si desde ahí Docker no podría leerlas, la temporal.
 * @param {string} dirMotor  `<proyecto>/.sdd/motor/<sesión>`
 * @param {{ plataforma?: string, temporal?: string }} [o]  solo para pruebas
 */
export function carpetaDeCopias(dirMotor, o = {}) {
  const plataforma = o.plataforma ?? process.platform;
  const p = plataforma === 'win32' ? path.win32 : path.posix;
  const propia = p.join(dirMotor, 'staging');
  if (montable(propia, plataforma)) return propia;
  const temporal = carpetaTemporalDeCopias(p.resolve(dirMotor, '..', '..', '..'), o);
  const fuera = p.join(temporal, p.basename(dirMotor));
  return montable(fuera, plataforma) && !esEnlace(temporal) && !esEnlace(fuera) ? fuera : propia;
}

/** Quita las carpetas temporales del proyecto que hayan quedado vacías. @param {string} proyecto @param {string} [sesion] */
export function recogerTemporales(proyecto, sesion) {
  const raiz = carpetaTemporalDeCopias(proyecto);
  if (esEnlace(raiz)) return;
  for (const d of [...(sesion === undefined ? [] : [path.join(raiz, sesion)]), raiz]) { try { fs.rmdirSync(d); } catch { /* no existe o tiene algo */ } }
}
