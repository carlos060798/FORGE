// @ts-check
/**
 * instalacion/al-terminar.js — «comprueba cuando el asistente dice que ha terminado»: el registro del gancho y el permiso
 *
 * Son dos cosas distintas y hacen falta las dos:
 *  - el REGISTRO vive en el proyecto, en el archivo de ganchos de la herramienta (dato del perfil, `hooks.alTerminar`);
 *  - el PERMISO vive en la carpeta de estado del usuario, firmado con su clave local, y lo da una persona en su terminal.
 * Un repositorio clonado puede traer el registro, pero no el permiso: sin él la orden no hace nada.
 */
import { existsSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PERFILES } from '../enrutador/perfiles.js';
import { escribirArchivo, leerArchivo } from '../escritura-segura.js';
import { claveLocal, directorioDeEstado, existeEstado, firmar, firmaValida, rutaDeEstado } from '../estado-usuario.js';
import { serializarComo } from './mcp-anfitrion.js';

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'cli', 'index.js');
const PERMISO = 'al-terminar.json';
const MARCHA = 'al-terminar-estado.json';

/**
 * @typedef {{ herramientas: string[], modo: 'docker'|'equipo', quien: string, cuando: string, ejecucion: import('../aprobacion-ejecucion.js').Huella }} Permiso
 * @typedef {{ archivos: Record<string, [number, number, string]>, huella: string, desde: string|null, seguidas: number, pendiente: string|null, agotado: boolean, dicho: string, visto: string|null }} Marcha
 *   `archivos`: tamaño, fecha y contenido de lo que cuenta como código; `desde`: el último commit bueno; `seguidas`: devoluciones sin un
 *   éxito en medio; `pendiente`: el motivo de la última; `dicho`: lo último que se dijo que no se pudo comprobar; `visto`: última ejecución
 */

/** Las herramientas con gancho de fin de turno. */
export const HERRAMIENTAS_AL_TERMINAR = Object.freeze(Object.keys(PERFILES).filter((c) => PERFILES[c].hooks?.alTerminar));

/** El gancho que se registra en cada una. @param {string} clave @returns {Record<string, unknown>} */
export function ganchoDe(clave) {
  const p = PERFILES[clave].hooks?.alTerminar;
  if (!p) throw new Error(`Fragua no tiene gancho de fin de turno para «${clave}».`);
  const args = ['comprobar', '--al-terminar', '--anfitrion', clave];
  const orden = p.registro === 'node'
    ? { command: 'node', args: [CLI.replaceAll('\\', '/'), ...args] }
    : { command: ['fragua', ...args].join(' '), commandWindows: ['fragua.cmd', ...args].join(' ') };
  return { type: 'command', ...orden, timeout: p.limite_s, statusMessage: 'Fragua comprueba tu cambio' };
}

/** ¿Es uno de los nuestros? @param {any} h */
export function esGanchoAlTerminar(h) {
  if (h === null || typeof h !== 'object' || typeof h.command !== 'string') return false;
  const orden = [h.command, ...(Array.isArray(h.args) ? h.args : [])].join(' ');
  return /(?:^|[\\/\s])(?:fragua(?:\.cmd)?|index\.js) comprobar --al-terminar --anfitrion [a-z]+$/.test(orden);
}

/**
 * El archivo de ganchos con el nuestro puesto (o quitado) y todo lo demás igual. Función pura.
 * @param {string|null} previo @param {string} clave @param {boolean} poner
 * @returns {{ ok: true, texto: string|null, cambiado: boolean } | { ok: false, error: string }}  `texto` null: no queda nada, se borra
 */
export function fusionarAlTerminar(previo, clave, poner) {
  const cuerpo = (previo ?? '{}\n').replace(/^\uFEFF/, '');
  /** @type {any} */ let todo;
  try { todo = JSON.parse(cuerpo); } catch { return { ok: false, error: 'no se puede leer como JSON (¿lleva comentarios?)' }; }
  const esObj = (/** @type {any} */ x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  if (!esObj(todo) || (todo.hooks !== undefined && !esObj(todo.hooks))) return { ok: false, error: 'no tiene la forma de un archivo de ganchos' };
  const evento = String(PERFILES[clave].hooks?.alTerminar?.evento);
  const lista = todo.hooks?.[evento] ?? [];
  if (!Array.isArray(lista)) return { ok: false, error: `«hooks.${evento}» no es una lista` };
  const grupos = lista.map((g) => (esObj(g) && Array.isArray(g.hooks) && g.hooks.some(esGanchoAlTerminar) ? { ...g, hooks: g.hooks.filter((/** @type {any} */ h) => !esGanchoAlTerminar(h)) } : g))
    .filter((g, i) => g === lista[i] || g.hooks.length > 0);
  if (poner) grupos.push({ hooks: [ganchoDe(clave)] });
  if (JSON.stringify(grupos) === JSON.stringify(lista)) return { ok: true, texto: previo, cambiado: false };
  const hooks = { ...todo.hooks, [evento]: grupos };
  if (grupos.length === 0) delete hooks[evento];
  const nuevo = { ...todo, hooks };
  if (Object.keys(hooks).length === 0) delete nuevo.hooks;
  if (Object.keys(nuevo).length === 0) return { ok: true, texto: null, cambiado: true };
  const texto = previo === null ? JSON.stringify(nuevo, null, 2) + '\n' : serializarComo(nuevo, cuerpo);
  return { ok: true, texto: (previo?.startsWith('\uFEFF') ? '\uFEFF' : '') + texto, cambiado: true };
}

/** @param {string} proyecto @param {string} clave */
const archivoDe = (proyecto, clave) => join(proyecto, ...String(PERFILES[clave].hooks?.alTerminar?.archivo).split('/'));
/** @param {string} proyecto @param {string} clave @returns {string|null} */
const leerRegistro = (proyecto, clave) => leerArchivo(proyecto, archivoDe(proyecto, clave));

/** Las herramientas que tienen el gancho puesto en este proyecto. @param {string} proyecto @returns {string[]} */
export function registradoEn(proyecto) {
  return HERRAMIENTAS_AL_TERMINAR.filter((c) => {
    try { const r = fusionarAlTerminar(leerRegistro(proyecto, c), c, false); return r.ok && r.cambiado; } catch { return false; }
  });
}

/**
 * Pone o quita el gancho de una herramienta. Lanza si no puede, sin dejar el archivo a medias.
 * @param {string} proyecto @param {string} clave @param {boolean} poner @returns {{ archivo: string, cambiado: boolean }}
 */
export function registrarAlTerminar(proyecto, clave, poner) {
  const archivo = String(PERFILES[clave].hooks?.alTerminar?.archivo);
  const r = fusionarAlTerminar(leerRegistro(proyecto, clave), clave, poner);
  if (r.ok === false) throw new Error(`${archivo} ${r.error}: no se ha tocado.`);
  const ruta = archivoDe(proyecto, clave);
  if (r.cambiado && r.texto !== null) escribirArchivo(proyecto, ruta, r.texto);
  else if (r.cambiado) {
    unlinkSync(ruta);
    try { rmdirSync(dirname(ruta)); } catch { /* tiene más cosas */ }
  }
  return { archivo, cambiado: r.cambiado };
}

/** @param {string} proyecto @param {string} nombre @param {Record<string, string|undefined>} env @returns {any} */
function leerFirmado(proyecto, nombre, env) {
  if (!existeEstado(proyecto, env)) return null;
  const dir = rutaDeEstado(proyecto, env);
  try {
    const { datos, firma } = JSON.parse(readFileSync(join(dir, nombre), 'utf8'));
    return firmaValida(claveLocal(dir), { nombre, datos }, firma) ? datos : null;
  } catch { return null; }
}
/** @param {string} proyecto @param {string} nombre @param {any} datos @param {Record<string, string|undefined>} env */
function guardarFirmado(proyecto, nombre, datos, env) {
  const dir = directorioDeEstado(proyecto, env);
  const temporal = join(dir, `${nombre}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
  writeFileSync(temporal, JSON.stringify({ datos, firma: firmar(claveLocal(dir), { nombre, datos }) }), { mode: 0o600 });
  try { renameSync(temporal, join(dir, nombre)); } catch (e) { try { unlinkSync(temporal); } catch { /* ya no está */ } throw e; }
}

/** El permiso de la persona para este proyecto; null si no lo hay o no lo firmó este usuario. @param {string} proyecto @returns {Permiso|null} */
export const leerPermiso = (proyecto, env = process.env) => leerFirmado(proyecto, PERMISO, env);
/** @param {string} proyecto @param {Permiso} permiso */
export const guardarPermiso = (proyecto, permiso, env = process.env) => guardarFirmado(proyecto, PERMISO, permiso, env);
/** @param {string} proyecto @returns {Marcha|null} */
export const leerMarcha = (proyecto, env = process.env) => leerFirmado(proyecto, MARCHA, env);
/** @param {string} proyecto @param {Marcha} marcha */
export const guardarMarcha = (proyecto, marcha, env = process.env) => guardarFirmado(proyecto, MARCHA, marcha, env);
/** @param {string} proyecto */
export const candadoAlTerminar = (proyecto, env = process.env) => join(directorioDeEstado(proyecto, env), 'al-terminar.lock');

/** Retira el permiso: aunque quede un registro, deja de hacer nada. @param {string} proyecto @returns {boolean} si lo había */
export function retirarPermiso(proyecto, env = process.env) {
  if (!existeEstado(proyecto, env)) return false;
  let habia = false;
  for (const n of [PERMISO, MARCHA]) {
    const ruta = join(rutaDeEstado(proyecto, env), n);
    if (existsSync(ruta)) { unlinkSync(ruta); habia ||= n === PERMISO; }
  }
  return habia;
}

/** La carpeta con permiso más cercana, subiendo desde `desde`. @param {string} desde @returns {string|null} */
export function proyectoConPermiso(desde, env = process.env) {
  for (let d = resolve(desde); ; d = dirname(d)) {
    try { if (leerPermiso(d, env)) return d; } catch { return null; }
    if (dirname(d) === d) return null;
  }
}
