// @ts-check
/**
 * shared/permiso-subir.js — El permiso estrecho para subir una rama de trabajo (ADR-94)
 *
 * Lo concede una persona con `fragua permitir subir` y vive en su estado de usuario, atado a la ruta real del proyecto: ni el
 * proyecto, ni una variable, ni una herramienta externa lo dan. Aquí solo se LEE y se comprueba; cualquier duda (archivo
 * ilegible, firma que no cuadra, caducado, otro proyecto, un remoto que cambió, una configuración de Git que mande la rama a
 * otro sitio) es «no hay permiso».
 *
 * Vive en guardian/shared porque la copia del guardián de un proyecto no lleva core/. La carpeta se calcula igual que en
 * core/estado-usuario.js (lo comprueba tests/guardian-permiso-subir.test.js).
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { accessSync, constants, existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { leerVariable } from './entorno.js';
import { encajaEnPatron, patronValido } from './guardian-reglas.js';

export const ARCHIVO_PERMISO = 'permiso-subir.json';
export const DIAS_MAXIMOS = 30;
const UN_DIA = 86_400_000;

const enWindows = process.platform === 'win32';
const comparable = (/** @type {string} */ p) => (enWindows ? p.toLowerCase() : p);
const real = (/** @type {string} */ p) => { try { return realpathSync(resolve(p)); } catch { return resolve(p); } };
const sha256 = (/** @type {string} */ t) => createHash('sha256').update(t).digest('hex');

/** La ruta del proyecto tal como se ata el permiso. @param {string} proyecto */
export const identidadDelProyecto = (proyecto) => comparable(real(proyecto));

function esCarpeta(/** @type {string} */ p) {
  try { return lstatSync(p).isDirectory(); } catch { return false; }
}

/** @param {Record<string, string|undefined>} env */
function raizDeEstado(env) {
  const propia = String(leerVariable('HOME', env) ?? '').trim();
  if (propia !== '') return join(resolve(propia), 'integraciones');
  let base = homedir();
  let nombres = ['.fragua', '.forge'];
  if (enWindows) {
    const declarada = String(env.LOCALAPPDATA ?? '').trim();
    base = declarada !== '' && isAbsolute(declarada) ? declarada : join(homedir(), 'AppData', 'Local');
    nombres = ['fragua', 'forge'];
  }
  const [nueva, antigua] = nombres.map((n) => join(base, n, 'integraciones'));
  return !esCarpeta(nueva) && esCarpeta(antigua) ? antigua : nueva;
}

/**
 * Dónde está el permiso de este proyecto. Lanza si el estado de usuario cae dentro del proyecto.
 * @param {string} proyecto @param {Record<string, string|undefined>} [env]
 */
export function rutaDelPermiso(proyecto, env = process.env) {
  const id = identidadDelProyecto(proyecto);
  const raiz = raizDeEstado(env);
  for (const r of [resolve(raiz), real(raiz)]) {
    if ((comparable(r) + sep).startsWith(id + sep)) throw new Error('el estado del usuario apunta dentro del proyecto');
  }
  return join(raiz, sha256(id).slice(0, 32), ARCHIVO_PERMISO);
}

/**
 * @typedef {{ proyecto: string, patron: string, remotos: Record<string, string>, concedido: string, caduca: string }} Permiso
 */

/** Lo que se firma, siempre en el mismo orden. @param {Permiso} p */
export function textoAFirmar(p) {
  const remotos = Object.keys(p.remotos).sort().map((n) => [n, p.remotos[n]]);
  return JSON.stringify(['fragua-permiso-subir', 1, p.proyecto, p.patron, remotos, p.concedido, p.caduca]);
}

/**
 * @param {string} proyecto @param {{ env?: Record<string, string|undefined>, ahora?: Date }} [o]
 * @returns {{ estado: 'ninguno'|'ilegible' } | { estado: 'vigente'|'caducado', permiso: Permiso }}
 */
export function leerPermiso(proyecto, { env = process.env, ahora = new Date() } = {}) {
  try {
    const ruta = rutaDelPermiso(proyecto, env);
    let st;
    try { st = lstatSync(ruta); } catch (e) { return { estado: /** @type {any} */ (e)?.code === 'ENOENT' ? 'ninguno' : 'ilegible' }; }
    if (!st.isFile()) return { estado: 'ilegible' };
    const dado = JSON.parse(readFileSync(ruta, 'utf8'));
    const clave = readFileSync(join(dirname(ruta), 'clave'), 'utf8').trim();
    if (!/^[0-9a-f]{64}$/.test(clave) || typeof dado?.firma !== 'string' || !/^[0-9a-f]{64}$/.test(dado.firma)) return { estado: 'ilegible' };
    const esperada = createHmac('sha256', Buffer.from(clave, 'hex')).update(textoAFirmar(dado)).digest();
    if (!timingSafeEqual(esperada, Buffer.from(dado.firma, 'hex'))) return { estado: 'ilegible' };
    const desde = Date.parse(dado.concedido), hasta = Date.parse(dado.caduca);
    if (dado.proyecto !== identidadDelProyecto(proyecto) || !patronValido(dado.patron) || !(hasta - desde <= DIAS_MAXIMOS * UN_DIA)) return { estado: 'ilegible' };
    const t = ahora.getTime();
    return { estado: t >= desde && t < hasta ? 'vigente' : 'caducado', permiso: dado };
  } catch { return { estado: 'ilegible' }; }
}

/** La ruta real, también desde un nombre corto de Windows. Aparte de `real`, que forma la identidad del permiso. */
const realDelSistema = (/** @type {string} */ p) => { try { return realpathSync.native(resolve(p)); } catch { return resolve(p); } };
const contiene = (/** @type {string} */ raiz, /** @type {string} */ p) => { const r = relative(raiz, p); return r === '' || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r)); };

/**
 * La ruta completa de `git`: de una carpeta absoluta del PATH, fuera de `en` y de los repositorios que la contienen, y nunca de
 * node_modules/.bin. Null si no hay. El criterio es el de core/programas.js, repetido porque esta copia viaja sin core/.
 * @param {string} en
 */
export function programaGit(en) {
  /** @type {string[]} */ const raices = [];
  for (const r of new Set([resolve(en), realDelSistema(en)])) {
    raices.push(r);
    for (let d = r; dirname(d) !== d; d = dirname(d)) if (existsSync(join(d, '.git'))) raices.push(d);
  }
  const personal = realDelSistema(homedir());
  // Si una raíz contiene la carpeta personal, casi todo el PATH estaría «dentro»: solo se excluye ella misma
  const ajena = (/** @type {string} */ p) => raices.some((r) => { const s = realDelSistema(r); return contiene(s, personal) || dirname(s) === s ? relative(r, p) === '' || relative(s, p) === '' : contiene(r, p) || contiene(s, p); });
  const deFiar = (/** @type {string} */ p) => [resolve(p), realDelSistema(p)].every((f) => !/(^|[\\/])node_modules[\\/]\.bin([\\/]|$)/i.test(f) && !ajena(f));
  const clave = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  for (const entrada of String(process.env[clave] ?? '').split(delimiter)) {
    const dir = entrada.replace(/^"(.*)"$/, '$1');
    if (!isAbsolute(dir)) continue;
    const ruta = join(dir, enWindows ? 'git.exe' : 'git');
    try {
      if (!statSync(ruta).isFile()) continue;
      if (!enWindows) accessSync(ruta, constants.X_OK);
    } catch { continue; }
    if (deFiar(dir) && deFiar(dirname(realDelSistema(ruta)))) return ruta;
  }
  return null;
}

/** `git` por su ruta completa, desde una carpeta de la persona y sin descargar objetos que falten: la variable, y para un git que no la conozca, ningún transporte. */
function git(/** @type {string} */ en, /** @type {string[]} */ args, /** @type {string} */ desde) {
  const programa = programaGit(en);
  if (programa === null) throw new Error('no se encuentra git en las carpetas del PATH que están fuera del proyecto');
  return execFileSync(programa, ['-C', en, ...args], { cwd: desde, env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: `ninguno${randomBytes(8).toString('hex')}` }, encoding: 'utf8', timeout: 10_000, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
}
const hay = (/** @type {() => unknown} */ f) => { try { f(); return true; } catch { return false; } };

/** La configuración de Git que rige, con todos sus valores por clave. @returns {Map<string, string[]>} */
function configuracionDeGit(/** @type {string} */ en, /** @type {string} */ desde) {
  /** @type {Map<string, string[]>} */ const mapa = new Map();
  for (const entrada of git(en, ['config', '--list', '-z'], desde).split('\0')) {
    if (entrada === '') continue;
    const corte = entrada.indexOf('\n');
    const clave = corte < 0 ? entrada : entrada.slice(0, corte);
    mapa.set(clave, [...(mapa.get(clave) ?? []), corte < 0 ? 'true' : entrada.slice(corte + 1)]);
  }
  return mapa;
}

/**
 * Los remotos configurados y la huella de a dónde sube cada uno (direcciones ya reescritas y programa de SSH). No guarda las
 * direcciones: pueden llevar una contraseña.
 * @param {string} proyecto @param {string} desde  carpeta desde la que se lanza git
 * @returns {{ nombres: Record<string, string>, direcciones: Record<string, string[]> }}
 */
export function remotosDe(proyecto, desde) {
  /** @type {Record<string, string>} */ const nombres = {};
  /** @type {Record<string, string[]>} */ const direcciones = {};
  const ssh = configuracionDeGit(proyecto, desde).get('core.sshcommand') ?? [];
  for (const n of git(proyecto, ['remote'], desde).split(/\r?\n/).filter(Boolean)) {
    direcciones[n] = git(proyecto, ['remote', 'get-url', '--push', '--all', n], desde).split(/\r?\n/).filter(Boolean);
    nombres[n] = sha256(JSON.stringify([direcciones[n], ssh]));
  }
  return { nombres, direcciones };
}

const activado = (/** @type {string} */ v) => !['false', 'no', 'off', '0', ''].includes(v.toLowerCase());

/** ¿Hay algo en la configuración que haga que `git push <remoto> <rama>` suba otra cosa o a otra rama? */
function configuracionQueDesvia(/** @type {Map<string, string[]>} */ c, /** @type {string} */ remoto) {
  const de = (/** @type {string} */ k) => c.get(k) ?? [];
  return de('push.default').some((v) => /^(upstream|tracking)$/i.test(v))
    || de(`remote.${remoto}.push`).length > 0 || de(`remote.${remoto}.receivepack`).length > 0 || de(`remote.${remoto}.vcs`).length > 0
    || de(`remote.${remoto}.mirror`).some(activado) || de('push.followtags').some(activado) || de('submodule.recurse').some(activado)
    || de('push.recursesubmodules').some((v) => !/^(false|no|off|0|check)$/i.test(v));
}

/**
 * ¿Cubre un permiso vigente esta subida? Devuelve el permiso, o null ante cualquier duda.
 * @param {{ proyecto: string, cwd: string, remoto: string, rama: string, env?: Record<string, string|undefined>, ahora?: Date }} o
 * @returns {Permiso|null}
 */
export function permiteSubir({ proyecto, cwd, remoto, rama, env = process.env, ahora }) {
  try {
    const leido = leerPermiso(proyecto, { env, ahora });
    if (leido.estado !== 'vigente' || !encajaEnPatron(leido.permiso.patron, rama)) return null;
    const dentro = relative(real(proyecto), real(cwd));
    if (dentro === '..' || dentro.startsWith(`..${sep}`) || isAbsolute(dentro)) return null;
    const desde = dirname(rutaDelPermiso(proyecto, env));
    const arbol = (/** @type {string} */ en) => comparable(real(git(en, ['rev-parse', '--show-toplevel'], desde).trim()));
    if (arbol(cwd) !== arbol(proyecto)) return null;
    if (!Object.hasOwn(leido.permiso.remotos, remoto) || remotosDe(cwd, desde).nombres[remoto] !== leido.permiso.remotos[remoto]) return null;
    if (configuracionQueDesvia(configuracionDeGit(cwd, desde), remoto)) return null;
    // Es una rama de verdad: ni etiqueta ni otra referencia con ese nombre, ni un enlace simbólico hacia otra rama
    const existe = (/** @type {string} */ ref) => hay(() => git(cwd, ['show-ref', '--verify', '--quiet', ref], desde));
    if (!existe(`refs/heads/${rama}`) || existe(`refs/tags/${rama}`) || existe(`refs/${rama}`)) return null;
    if (hay(() => git(cwd, ['symbolic-ref', '-q', `refs/heads/${rama}`], desde))) return null;
    return leido.permiso;
  } catch { return null; }
}
