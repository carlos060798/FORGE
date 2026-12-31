// @ts-check
/**
 * copia/raiz.js — Dónde está el código y dónde está `.sdd/` cuando Fragua construye en una copia (ADR-100).
 *
 * `.sdd/` vive solo en la carpeta de la persona: sesiones, candado, gasto, registro, firmas y constancias. En la copia hay
 * código y nada más; si Git trae allí un `.sdd/`, es una foto vieja y no se lee nunca. Dos preguntas, un solo sitio:
 *
 *   raizDeCodigo(proyecto)  la copia en uso, o el propio proyecto si no hay ninguna
 *   raizDeSdd(copia)        el proyecto de la persona; con cualquier otra carpeta, la misma
 *
 *   <estado del usuario>/copias/<id>/ficha.json   de qué proyecto es, su rama y su commit de partida
 *   <estado del usuario>/copias/<id>/c            la copia (nombre corto: en Windows las rutas largas fallan)
 *   <proyecto>/.sdd/motor/copia.json              cuál está en uso y si se está retirando
 *
 * Las dos notas van selladas con la clave de la persona: ni el repositorio ni el modelo pueden señalar otra carpeta.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { raizDeEstado } from '../estado-usuario.js';
import { sellar, selloValido } from '../ciclo/sello.js';

export class ErrorCopia extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) { super(mensaje); this.name = 'ErrorCopia'; }
}

/**
 * @typedef {{ v: 1, id: string, proyecto: string, rama: string, base: string, repositorio: string, prefijo: string, creada: string, quitados: string[], deGit: string[] }} Ficha
 *   `repositorio`: su carpeta `.git` común; `prefijo`: dónde está el proyecto dentro del repositorio («apps/web» o «»);
 *   `quitados`: claves que Git traía y no se copiaron; `deGit`: lo que vino de Git y no se compara (enlaces, archivos enormes)
 * @typedef {{ ficha: Ficha, fase: 'activa'|'retirando', dir: string, codigo: string, entera: boolean }} Copia
 *   `dir`: la copia del repositorio; `codigo`: el proyecto dentro de ella; `entera`: sigue en su sitio
 */

const ID = /^[0-9a-f]{8}$/;
export const PREFIJO_RAMA = 'fragua/copia-';
const NOTA = path.join('.sdd', 'motor', 'copia.json');

/** @param {Record<string, string|undefined>} [env] */
export const carpetaDeCopias = (env = process.env) => path.join(path.dirname(raizDeEstado(env)), 'copias');
export const carpetaDe = (/** @type {string} */ id) => path.join(carpetaDeCopias(), id);
export const dirDe = (/** @type {string} */ id) => path.join(carpetaDe(id), 'c');
/** @param {Ficha} f */
export const codigoDe = (f) => (f.prefijo === '' ? dirDe(f.id) : path.join(dirDe(f.id), ...f.prefijo.split('/')));

const real = (/** @type {string} */ r) => { try { return fs.realpathSync.native(r); } catch { return path.resolve(r); } };
/** @param {string} r */
const clave = (r) => (process.platform === 'win32' || process.platform === 'darwin' ? real(r).toLowerCase() : real(r));
/** @param {string} a @param {string} b */
export const mismaCarpeta = (a, b) => clave(a) === clave(b);

/** @param {string} ruta @param {string} de @returns {any} null: no existe, está dañada o no la escribió esta persona aquí */
function leerSellada(ruta, de) {
  try {
    if (!fs.lstatSync(ruta).isFile()) return null;
    const { sello, ...datos } = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    return selloValido({ de, datos }, sello) ? datos : null;
  } catch { return null; }
}

/** Escritura de una vez: un corte no deja media nota. @param {string} ruta @param {string} de @param {Record<string, unknown>} datos */
function escribirSellada(ruta, de, datos) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const temporal = `${ruta}.${process.pid}.tmp`;
  fs.writeFileSync(temporal, JSON.stringify({ ...datos, sello: sellar({ de, datos }) }), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temporal, ruta);
}

/** @param {string} id @returns {Ficha|null} */
export function leerFicha(id) {
  if (!ID.test(id)) return null;
  const f = leerSellada(path.join(carpetaDe(id), 'ficha.json'), 'copia-ficha');
  return f?.v === 1 && f.id === id && String(f.rama).startsWith(PREFIJO_RAMA) ? f : null;
}
/** @param {Ficha} f */
export const escribirFicha = (f) => escribirSellada(path.join(carpetaDe(f.id), 'ficha.json'), 'copia-ficha', f);

/** @param {string} proyecto @param {string} id @param {'activa'|'retirando'} fase */
export const escribirNota = (proyecto, id, fase) => escribirSellada(path.join(proyecto, NOTA), 'copia-nota', { v: 1, id, fase, proyecto: clave(proyecto) });
/** @param {string} proyecto */
export const borrarNota = (proyecto) => fs.rmSync(path.join(proyecto, NOTA), { force: true });

/**
 * La copia en uso de este proyecto, o null.
 * @param {string} proyecto @returns {Copia|null}
 * @throws {ErrorCopia} hay una nota que no se puede creer: seguir en la carpeta de la persona sería cambiar de sitio sin decirlo
 */
export function copiaActiva(proyecto) {
  const nota = path.join(proyecto, NOTA);
  if (!fs.existsSync(nota)) return null;
  const n = leerSellada(nota, 'copia-nota');
  const f = n?.v === 1 ? leerFicha(String(n.id)) : null;
  if (n?.v !== 1 || n.proyecto !== clave(proyecto) || (f === null && fs.existsSync(carpetaDe(String(n.id)))) || (f !== null && !mismaCarpeta(f.proyecto, proyecto))) {
    throw new ErrorCopia('Este proyecto dice que se construye en una copia, pero esa nota no es de este equipo, es de otra carpeta o está dañada.\n  No se ha cambiado nada. Qué hacer: si no usas una copia, borra el archivo .sdd/motor/copia.json. Tus archivos no se tocan.');
  }
  if (f === null) throw new ErrorCopia('La copia en la que se construía este proyecto ya no está: alguien borró su carpeta.\n  Qué hacer: si hiciste commits en su rama, sigue en tu repositorio (git branch --list "fragua/*"). Para volver a trabajar en tu carpeta, borra el archivo .sdd/motor/copia.json.');
  const dir = dirDe(f.id);
  return { ficha: f, fase: n.fase === 'retirando' ? 'retirando' : 'activa', dir, codigo: codigoDe(f), entera: fs.existsSync(path.join(dir, '.git')) && fs.existsSync(codigoDe(f)) };
}

/**
 * La copia en uso y utilizable. Con una a medio retirar o a la que le falta algo, se para: nunca se sigue en otra carpeta.
 * @param {string} proyecto @returns {Copia|null}
 */
export function copiaUtilizable(proyecto) {
  const c = copiaActiva(proyecto);
  if (c === null) return null;
  if (c.fase === 'retirando') throw new ErrorCopia('La copia de trabajo se quedó a medio borrar; lo que tenía ya está traído o descartado.\n  Qué hacer: termina de borrarla con fragua copia limpiar.');
  if (!c.entera) throw new ErrorCopia(`A la copia de trabajo le falta su carpeta (${c.dir}).\n  Qué hacer: ciérrala con fragua copia descartar. Lo que tuviera un commit en su rama se puede recuperar.`);
  return c;
}

/** Dónde se lee y se escribe el código de este proyecto. @param {string} proyecto */
export const raizDeCodigo = (proyecto) => copiaUtilizable(proyecto)?.codigo ?? proyecto;

/** @type {Map<string, Ficha>} */ const conocidas = new Map();

/**
 * ¿Está esta carpeta dentro de una copia de Fragua? La ficha de esa copia, o null.
 * @param {string} cwd @returns {Ficha|null}
 * @throws {ErrorCopia} está en la carpeta de las copias y no se sabe de quién es
 */
export function fichaDeLaCarpeta(cwd) {
  const base = path.resolve(carpetaDeCopias());
  const igual = (/** @type {string} */ r) => (process.platform === 'win32' ? r.toLowerCase() : r);
  let rel = path.relative(igual(base), igual(path.resolve(cwd)));
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    if (!fs.existsSync(base)) return null;
    rel = path.relative(clave(base), clave(cwd));   // por un enlace, o con el nombre corto de Windows
    if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  }
  const [id, dentro] = rel.split(path.sep);
  if (dentro !== 'c') return null;
  const f = conocidas.get(id) ?? leerFicha(id);
  if (f === null) throw new ErrorCopia('Esta carpeta es una copia de trabajo de Fragua, pero su ficha falta o está dañada: no se sabe de qué proyecto es y no se usa.');
  conocidas.set(id, f);
  return f;
}

/** Dónde está el `.sdd/` de esta carpeta. @param {string} cwd */
export const raizDeSdd = (cwd) => fichaDeLaCarpeta(cwd)?.proyecto ?? cwd;

/** Lo que se dice a quien ejecuta dentro de la copia una orden que cambia el trabajo. @param {Ficha} f */
export const textoDentroDeLaCopia = (f) => `Esta carpeta es la copia en la que construye Fragua. Las tareas, el gasto y tus firmas están en tu proyecto: ejecútalo allí.\n  Qué hacer: cd "${f.proyecto}"`;

/** Una línea para `fragua status`; '' sin copia. @param {string} proyecto */
export function lineaDeLaCopia(proyecto) {
  try {
    const c = copiaUtilizable(proyecto);
    return c === null ? '' : `Se construye en una copia aparte (rama ${c.ficha.rama}); tu carpeta no se toca. Mírala con: fragua copia`;
  } catch (e) { if (e instanceof ErrorCopia) return `⚠ ${e.message}`; throw e; }
}

/** Para mirar, no para construir: con una copia que no se puede usar, la carpeta de la persona. @param {string} proyecto */
export function codigoOProyecto(proyecto) {
  try { return raizDeCodigo(proyecto); } catch (e) { if (e instanceof ErrorCopia) return proyecto; throw e; }
}
