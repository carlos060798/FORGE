/**
 * verificar/cambios.js — archivos cambiados desde una referencia de git SIN ejecutar nada del repositorio
 *
 * Receta del spike S0.2 (spikes/cambios-sin-ejecutar.md). Un repositorio de un tercero puede traer en
 * `.git/config`, `.gitattributes` o `.git/info/attributes` programas que git ejecuta al leer el índice
 * (`core.fsmonitor`) o el contenido filtrado del directorio de trabajo (`filter.*.clean`,
 * `diff.*.textconv`, `diff.external`). Por eso:
 *
 *  - solo se usan órdenes que leen OBJETOS o el índice y que el spike confirmó limpias, con
 *    `core.fsmonitor=false` fijado con `-c`: `rev-parse`, `ls-tree`, `ls-files -z` (solo nombres) y
 *    `cat-file blob`;
 *  - para elegir la base, `merge-base` (solo recorre commits) y los nombres de las ramas con `rev-parse`;
 *  - `diff`, `status`, `ls-files -m`, `cat-file --filters` y `show --textconv` NO son seguras y no se usan;
 *  - el directorio de trabajo se compara en Node: el id de blob de git (`sha1("blob <n>\0" + bytes)`)
 *    de cada archivo, sin filtros, contra el del árbol de la referencia;
 *  - a un clon parcial le pueden faltar objetos, y git iría a buscarlos con el programa que diga `remote.*.uploadpack`: el
 *    entorno lo prohíbe (`GIT_NO_LAZY_FETCH`, y `GIT_ALLOW_PROTOCOL` para un git que no la conozca; un `-c protocol.allow` no
 *    basta, porque la configuración del repositorio puede anularlo);
 *  - `execFile` sin shell y con la ruta completa de git (core/programas.js), entorno construido desde cero, con tiempo y tope de salida.
 *
 * Finales de línea: con `core.autocrlf` (lo habitual en Windows) git guarda LF y deja CRLF en el disco. Un archivo de
 * texto que solo difiere en eso NO cuenta como cambiado y va aparte, en `soloFinDeLinea`, para poder decirlo. No se
 * consulta la configuración de git: la del usuario no se lee a propósito, y casi siempre está ahí. Los originales
 * vuelven con el final de línea del archivo actual. Con git-lfs y con `ident` se compara lo que git guardaría; otro
 * filtro declarado en `.gitattributes` no se aplica (sería ejecutar un programa) y el archivo sale además en `filtrados`. Los borrados van en `borrados`, salvo los que solo cambiaron de sitio. No se recorren submódulos.
 */

import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomBytes } from 'crypto';
import { execFile } from 'child_process';
import { ENTORNO_DE_BUSQUEDA, entornoDeFiar, rutaDePrograma } from '../programas.js';

const NULO = process.platform === 'win32' ? 'NUL' : '/dev/null';
const SIN_GIT = 'no se encuentra git en las carpetas del PATH que están fuera del proyecto (¿está instalado?)';
/** El único transporte permitido no existe. Al azar en cada proceso: con un nombre fijo, un repositorio podría traer uno que se llamara así. */
const SIN_TRANSPORTE = `ninguno${randomBytes(8).toString('hex')}`;
const TIEMPO_MS = 30_000;
const MAX_SALIDA = 64 * 1024 * 1024;
/** Más archivos candidatos con original que esto: el resto se mide enteros (no se lee su original). */
const MAX_ORIGINALES = 200;
const MAX_BYTES_ARCHIVO = 4 * 1024 * 1024;
/** Hasta aquí un archivo grande se compara con la referencia; por encima se da por no comparado. */
const MAX_BYTES_COMPARABLE = 64 * 1024 * 1024;

/** Prefijo fijo de toda invocación: neutraliza lo que `-c` puede neutralizar. */
export const PREFIJO_GIT = Object.freeze([
  // Un `git replace` del repositorio podría hacer que una referencia muestre otro árbol y ocultar archivos
  // cambiados (revisión independiente, H-3): las referencias de reemplazo no se usan nunca
  '--no-replace-objects',
  '-c', 'core.fsmonitor=false',
  '-c', `core.hooksPath=${NULO}`,
  '-c', `core.attributesFile=${NULO}`,
  '-c', 'core.pager=cat',
  '-c', 'core.quotePath=false',
  '-c', 'core.untrackedCache=false',
  '-c', 'diff.external=',
  '-c', 'core.sshCommand=',
]);

/** Entorno propio: nada de `GIT_DIR`, `GIT_EXTERNAL_DIFF`, `GIT_PAGER`, `GIT_SSH*`, `GIT_ASKPASS` heredados. */
export function entornoGit(/** @type {string|undefined} */ cwd = undefined) {
  const base = entornoDeFiar(cwd);
  /** @type {Record<string, string>} */
  const e = {
    PATH: base.PATH ?? base.Path ?? '',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: NULO,
    GIT_OPTIONAL_LOCKS: '0',
    GIT_NO_REPLACE_OBJECTS: '1',
    GIT_NO_LAZY_FETCH: '1',
    GIT_ALLOW_PROTOCOL: SIN_TRANSPORTE,
    ...ENTORNO_DE_BUSQUEDA,
    GIT_TERMINAL_PROMPT: '0',
    GIT_PAGER: 'cat',
    LC_ALL: 'C',
  };
  for (const k of ['SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'TMPDIR', 'ComSpec']) {
    if (process.env[k]) e[k] = /** @type {string} */ (process.env[k]);
  }
  return e;
}

/**
 * @param {string} cwd @param {string[]} args
 * @returns {Promise<{ ok: true, stdout: Buffer } | { ok: false, error: string }>}
 */
function git(cwd, args) {
  return new Promise((resolver) => {
    let programa;
    try { programa = rutaDePrograma('git', { proyecto: cwd }); } catch { return resolver({ ok: false, error: SIN_GIT }); }
    execFile(programa, [...PREFIJO_GIT, ...args], {
      cwd, env: entornoGit(cwd), timeout: TIEMPO_MS, maxBuffer: MAX_SALIDA, windowsHide: true, encoding: 'buffer',
    }, (err, stdout, stderr) => {
      if (err) {
        const detalle = Buffer.from(stderr ?? '').toString('utf8').trim().split('\n').slice(-2).join(' ');
        const sinGit = /** @type {any} */ (err).code === 'ENOENT';
        return resolver({ ok: false, error: sinGit ? SIN_GIT : (detalle || err.message) });
      }
      resolver({ ok: true, stdout: Buffer.from(stdout) });
    });
  });
}

/** ¿Hay un `.git` en la carpeta o en alguna que la contiene? No dice si git lo puede leer. @param {string} cwd */
export function tieneRepositorio(cwd) {
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git'))) return true;
    if (path.dirname(d) === d) return false;
  }
}

/**
 * HEAD no lleva a ningún commit: ¿está estropeado o es un repositorio recién creado? Estropeado si apunta a un commit que falta o
 * si la referencia de su rama existe y no se puede leer; recién creado si esa referencia todavía no existe.
 * @param {string} cwd
 */
async function headEstropeado(cwd) {
  if ((await git(cwd, ['rev-parse', '--verify', '--quiet', 'HEAD'])).ok) return true;
  const rama = await git(cwd, ['symbolic-ref', '--quiet', 'HEAD']);
  if (!rama.ok) return true;
  const archivo = await git(cwd, ['rev-parse', '--git-path', rama.stdout.toString('utf8').trim()]);
  return archivo.ok && fs.existsSync(path.resolve(cwd, archivo.stdout.toString('utf8').trim()));
}

/**
 * Contra qué comparar cuando nadie lo dice: `HEAD` si hay cambios sin confirmar; si no, donde la rama se separó de la
 * principal; y en la principal, el commit anterior. `base: null`: no hay con qué, y `porque` lo explica.
 * @param {string} cwd @param {(ruta: string, nuevo: boolean) => boolean} [cuenta]  los archivos sin confirmar que cuentan como un cambio
 * @returns {Promise<{ base: { referencia: string, descripcion: string } } | { base: null, porque: string }>}
 */
export async function baseAutomatica(cwd, cuenta = () => true) {
  const leer = async (/** @type {string[]} */ args) => { const x = await git(cwd, args); return x.ok ? x.stdout.toString('utf8').trim() || null : null; };
  const commit = (/** @type {string} */ ref) => leer(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`]);
  const cabeza = await commit('HEAD');
  if (cabeza === null) {
    const dentro = await git(cwd, ['rev-parse', '--is-inside-work-tree']);
    if (dentro.ok === true && !await headEstropeado(cwd)) return { base: null, porque: 'el repositorio no tiene todavía ningún commit con el que comparar.' };
    // Hay repositorio pero git no lo lee (dueño distinto, formato que no admite, estropeado): se compara con HEAD, que dirá el error
    if ((dentro.ok === true || dentro.error !== SIN_GIT) && tieneRepositorio(cwd)) return { base: { referencia: 'HEAD', descripcion: 'HEAD, el último commit' } };
    return { base: null, porque: dentro.ok === false && dentro.error === SIN_GIT ? `${dentro.error}.` : 'esta carpeta no es un repositorio de git: no hay un «antes» con el que comparar.' };
  }
  const sucio = await cambiosDesde(cwd, cabeza);
  const nuevos = new Set(sucio.ok ? [...sucio.nuevos, ...sucio.filtrados] : []);   // lo filtrado tampoco se sabe si cambió
  if (!sucio.ok || [...sucio.archivos, ...sucio.demasiadoGrandes, ...sucio.borrados, ...sucio.enlaces].some((ruta) => cuenta(ruta, nuevos.has(ruta)))) return { base: { referencia: 'HEAD', descripcion: 'HEAD, el último commit (tienes cambios sin confirmar)' } };

  const actual = await leer(['rev-parse', '--symbolic-full-name', 'HEAD']);
  const remota = /^refs\/remotes\/origin\/(.+)$/.exec(await leer(['rev-parse', '--symbolic-full-name', '--verify', '--quiet', 'refs/remotes/origin/HEAD']) ?? '')?.[1];
  for (const nombre of new Set([...(remota ? [remota] : []), 'main', 'master'])) {
    const puntas = (await Promise.all([`refs/heads/${nombre}`, `refs/remotes/origin/${nombre}`].map(commit))).filter((x) => x !== null);
    if (puntas.length === 0) continue;
    if (actual === `refs/heads/${nombre}`) break;
    // Con la copia local y la del servidor, git elige el antepasado común más reciente
    const comun = await leer(['merge-base', cabeza, ...puntas]);
    if (comun !== null && comun !== cabeza) return { base: { referencia: comun.slice(0, 12), descripcion: `${comun.slice(0, 12)}, donde tu rama se separó de ${nombre}` } };
    break;
  }
  const anterior = await commit(`${cabeza}^`);
  if (anterior === null) return { base: null, porque: 'no hay un commit anterior con el que comparar (es el primero, o el repositorio se clonó sin historial).' };
  return { base: { referencia: anterior.slice(0, 12), descripcion: `${anterior.slice(0, 12)}, el commit anterior` } };
}

/**
 * Contra qué comparar una solicitud de cambio en integración continua, donde la base la dice la plataforma. Si lo copiado es la
 * unión de prueba de la solicitud (su segundo padre es `cabeza`), la base es el primer padre: el `base` del aviso puede haberse
 * quedado atrás, y entonces lo que otros unieron contaría como de esta solicitud. Si no, el punto en que se separaron.
 * Con el historial recortado no se adivina: se dice qué falta.
 * @param {string} cwd @param {{ base?: string, cabeza?: string }} o  commits completos; cualquier otra cosa no llega a git
 * @returns {Promise<{ ok: true, base: string } | { ok: false, codigo: 'sin_base'|'historial_incompleto', porque: string }>}
 */
export async function baseDeSolicitud(cwd, { base = '', cabeza = '' }) {
  const no = (/** @type {'sin_base'|'historial_incompleto'} */ codigo, /** @type {string} */ porque) => ({ ok: /** @type {const} */ (false), codigo, porque });
  const completo = (/** @type {string} */ x) => /^[0-9a-f]{40}$/.test(x);
  if (!completo(base)) return no('sin_base', 'no llegó el commit completo de la base de la solicitud.');
  const leer = async (/** @type {string[]} */ args) => { const x = await git(cwd, args); return x.ok ? x.stdout.toString('utf8').trim() || null : null; };
  const commit = (/** @type {string} */ ref) => leer(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`]);
  const actual = await commit('HEAD');
  if (actual === null) return no('sin_base', 'la copia del proyecto no es un repositorio de git que se pueda leer.');
  if (completo(cabeza) && await commit('HEAD^2') === cabeza) {
    const primero = await commit('HEAD^1');
    if (primero !== null) return { ok: true, base: primero };
  }
  const recortado = await leer(['rev-parse', '--is-shallow-repository']) !== 'false';
  const comun = await commit(base) === null ? null : await leer(['merge-base', actual, base]);
  // Con el historial recortado, el antepasado que se encuentra puede no ser el más reciente: solo vale si es la propia base
  if (comun !== null && (comun === base || !recortado)) return { ok: true, base: comun };
  if (recortado) return no('historial_incompleto', `el historial del proyecto está recortado y no permite saber desde dónde cambió (base ${base.slice(0, 12)}).`);
  return no('sin_base', `el commit base ${base.slice(0, 12)} no está en la copia del proyecto o no comparte historia con la solicitud.`);
}

/**
 * Todo lo que difiere entre `base` y HEAD en el repositorio entero, árbol contra árbol: añadido, borrado, cambiado o con otros
 * permisos. Un renombrado son dos entradas. Solo `ls-tree` y `cat-file`, que no ejecutan nada. null: no se pudo leer.
 * @param {string} cwd @param {string} base  commit completo
 * @returns {Promise<{ ruta: string, normales: boolean, contenidos: (() => Promise<string|null>)[] }[] | null>}  `ruta`: relativa a
 *   `cwd` si está dentro; `normales`: archivos corrientes, ni enlaces ni ejecutables ni submódulos, antes y después
 */
export async function entradasCambiadas(cwd, base) {
  if (!/^[0-9a-f]{40}$/.test(base)) return null;
  const arbol = async (/** @type {string} */ commit) => {
    const t = await git(cwd, ['ls-tree', '-r', '-z', '--full-tree', commit]);
    return t.ok ? new Map(t.stdout.toString('utf8').split('\0').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return /** @type {[string, string]} */ ([l.slice(i + 1), l.slice(0, i)]); })) : null;
  };
  const prefijo = await git(cwd, ['rev-parse', '--show-prefix']);
  const [antes, ahora] = [await arbol(base), await arbol('HEAD')];
  if (!prefijo.ok || antes === null || ahora === null) return null;
  const dentro = prefijo.stdout.toString('utf8').replace(/\r?\n$/, '');
  return [...new Set([...antes.keys(), ...ahora.keys()])].filter((r) => antes.get(r) !== ahora.get(r)).map((r) => {
    const lados = [antes.get(r), ahora.get(r)].filter((x) => x !== undefined);
    return {
      ruta: dentro !== '' && r.startsWith(dentro) ? r.slice(dentro.length) : r,
      normales: lados.every((x) => x.startsWith('100644 blob ')),
      contenidos: lados.map((x) => async () => { const c = await git(cwd, ['cat-file', 'blob', String(x.split(' ')[2])]); return c.ok ? c.stdout.toString('utf8') : null; }),
    };
  });
}

/** El commit actual, o null. @param {string} cwd */
export async function commitActual(cwd) {
  const r = await git(cwd, ['rev-parse', '--verify', '--quiet', '--end-of-options', 'HEAD^{commit}']);
  return r.ok ? r.stdout.toString('utf8').trim() || null : null;
}

/** ¿`antes` es `despues` o uno de sus antepasados? Con el historial recortado puede decir que no. @param {string} cwd @param {string} antes @param {string} despues */
export async function esAntepasado(cwd, antes, despues) {
  if (![antes, despues].every((x) => /^[0-9a-f]{40,64}$/.test(x))) return false;
  return (await git(cwd, ['merge-base', '--is-ancestor', antes, despues])).ok;
}

/**
 * El commit actual, y si `desde` es antepasado suyo (o él mismo). `cabeza` null: no hay commit o no se puede leer.
 * @param {string} cwd @param {string|null} desde @returns {Promise<{ cabeza: string|null, desciende: boolean }>}
 */
export async function avanceDesde(cwd, desde) {
  const leer = async (/** @type {string[]} */ args) => { const x = await git(cwd, args); return x.ok ? x.stdout.toString('utf8').trim() || null : null; };
  const cabeza = await leer(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']);
  if (cabeza === null || desde === null || !/^[0-9a-f]{40,64}$/.test(desde)) return { cabeza, desciende: false };
  return { cabeza, desciende: await leer(['merge-base', cabeza, desde]) === desde };
}

/** Id de blob de git de un contenido, sin filtros. @param {Buffer} bytes */
export function idDeBlob(bytes) {
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

/** CRLF → LF, byte a byte. Null si no hay CRLF o es binario (tiene bytes nulos). @param {Buffer} bytes */
function conLF(bytes) {
  if (bytes.includes(0) || !bytes.includes('\r\n')) return null;
  return Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

/** Lo que git guarda en lugar del contenido con git-lfs. @param {Buffer} bytes */
const punteroLfs = (bytes) => Buffer.from(`version https://git-lfs.github.com/spec/v1\noid sha256:${createHash('sha256').update(bytes).digest('hex')}\nsize ${bytes.length}\n`);
const ES_PUNTERO_LFS = /^version https:\/\/git-lfs\.github\.com\/spec\//;

/** ¿Solo difiere en lo que git-lfs o `ident` cambian al sacar el archivo? @param {Buffer} bytes @param {string} blob */
function soloFiltro(bytes, blob) {
  if (idDeBlob(punteroLfs(bytes)) === blob) return true;
  if (!bytes.includes('$Id: ') || bytes.includes(0)) return false;
  const sinMarca = bytes.toString('latin1').replace(/\$Id: [^$\r\n]*\$/g, '$$Id$$');
  return idDeBlob(Buffer.from(sinMarca, 'latin1')) === blob || idDeBlob(Buffer.from(sinMarca.replace(/\r\n/g, '\n'), 'latin1')) === blob;
}

/**
 * De esas rutas, las que tienen un filtro que Fragua no aplica. Solo lee `.gitattributes`: no lanza ningún filtro.
 * @param {string} cwd @param {string[]} rutas @returns {Promise<Set<string>>}
 */
async function conOtroFiltro(cwd, rutas) {
  /** @type {Set<string>} */ const con = new Set();
  for (let i = 0; i < rutas.length; i += 50) {
    const tanda = rutas.slice(i, i + 50);
    const r = await git(cwd, ['check-attr', '-z', 'filter', 'working-tree-encoding', '--', ...tanda]);
    if (!r.ok) { for (const ruta of tanda) con.add(ruta); continue; }
    const p = r.stdout.toString('utf8').split('\0');
    for (let k = 0; k + 2 < p.length; k += 3) {
      const permitido = p[k + 1] === 'filter' ? p[k + 2] === 'lfs' : /^utf-?8$/i.test(p[k + 2]);
      if (!permitido && !['unspecified', 'unset'].includes(p[k + 2])) con.add(p[k]);
    }
  }
  return con;
}

/**
 * Los enlaces que no son los de la referencia. Donde git no crea enlaces (lo habitual en Windows) deja un archivo con el destino
 * dentro: también vale. No se siguen.
 * @param {string} cwd @param {Map<string, string>} antes @param {string[]} presentes
 */
function enlacesCambiados(cwd, antes, presentes) {
  /** @type {Set<string>} */ const cambiados = new Set();
  const id = (/** @type {string} */ ruta) => {
    const abs = path.resolve(cwd, ruta);
    try {
      const st = fs.lstatSync(abs);
      if (st.isSymbolicLink()) return { enlace: true, id: idDeBlob(Buffer.from(fs.readlinkSync(abs).replace(/\\/g, '/'))) };
      return { enlace: false, id: st.isFile() && st.size < 65_536 ? idDeBlob(fs.readFileSync(abs)) : '' };
    } catch { return { enlace: false, id: '' }; }
  };
  for (const [ruta, blob] of antes) if (id(ruta).id !== blob) cambiados.add(ruta);
  for (const ruta of presentes) if (!antes.has(ruta) && esEnlace(cwd, ruta)) cambiados.add(ruta);
  return [...cambiados].sort();
}
/** @param {string} cwd @param {string} ruta */
function esEnlace(cwd, ruta) { try { return fs.lstatSync(path.resolve(cwd, ruta)).isSymbolicLink(); } catch { return false; } }

/**
 * Los archivos presentes: versionados y nuevos no ignorados. Solo nombres; sin filtros ni contenido.
 * @param {string} cwd
 * @returns {Promise<{ ok: true, archivos: string[] } | { ok: false, error: string }>}
 */
export async function archivosPresentes(cwd) {
  const l = await git(cwd, ['ls-files', '-z', '-c', '-o', '--exclude-standard']);
  if (l.ok === false) return l;
  return { ok: true, archivos: [...new Set(l.stdout.toString('utf8').split('\0').filter(Boolean))].sort() };
}

/**
 * @param {string} cwd  carpeta del proyecto (dentro de un repositorio git)
 * @param {string} referencia  rama, etiqueta o hash
 * @param {{ esValida?: (ruta: string) => boolean, conAusentes?: boolean }} [opciones]  filtro de rutas (validarRuta y lenguaje);
 *   `conAusentes`: leer también el original de los que estaban en la referencia y ya no están (todos o, si son demasiados, ninguno)
 * @returns {Promise<{ ok: true, archivos: string[], commit: string, originalDe: (ruta: string) => string|null, nuevos: string[], borrados: string[], soloFinDeLinea: string[], demasiadoGrandes: string[], ausentes: string[], enlaces: string[], filtrados: string[], bytesDe: (ruta: string) => Buffer|null }
 *   | { ok: false, error: string }>}  `enlaces`: enlaces simbólicos que se añadieron, se quitaron o apuntan a otro sitio; `filtrados`: git les aplica un filtro y el original puede no ser lo que había en el disco (de git-lfs no se da)
 */
export async function cambiosDesde(cwd, referencia, opciones = {}) {
  const sugerencia = ' Indica los archivos con --archivos <a,b>.';
  const ref = String(referencia ?? '');
  if (ref === '' || ref.startsWith('-') || /[\u0000-\u001f\u007f]/.test(ref)) {
    return { ok: false, error: `La referencia de --desde no es válida: "${ref.replace(/[\u0000-\u001f\u007f]/g, '?')}".${sugerencia}` };
  }
  const r = await git(cwd, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]);
  if (r.ok === false && r.error !== SIN_GIT && tieneRepositorio(cwd) && (!(await git(cwd, ['rev-parse', '--is-inside-work-tree'])).ok || (ref === 'HEAD' && await headEstropeado(cwd)))) return { ok: false, error: `git no pudo leer el repositorio de esta carpeta: ${r.error}. No se comparó nada.` };
  if (r.ok === false) return { ok: false, error: `No se pudo resolver la referencia "${ref}" de --desde (¿no es un repositorio git, o no existe?): ${r.error}.${sugerencia}` };
  const commit = r.stdout.toString('utf8').trim();
  if (!/^[0-9a-f]{40,64}$/.test(commit)) return { ok: false, error: `git devolvió un identificador inesperado para "${ref}".${sugerencia}` };

  // Árbol de la referencia (relativo a cwd): { ruta: id de blob }
  const t = await git(cwd, ['ls-tree', '-r', '-z', commit]);
  if (t.ok === false) return { ok: false, error: `No se pudo leer el árbol de "${ref}": ${t.error}.${sugerencia}` };
  /** @type {Map<string, string>} */
  const enReferencia = new Map();
  /** @type {Map<string, string>} enlaces de la referencia: { ruta: id del blob con su destino } */
  const enlacesAntes = new Map();
  for (const entrada of t.stdout.toString('utf8').split('\0')) {
    const m = /^(\d+) (\w+) ([0-9a-f]{40,64})\t([\s\S]+)$/.exec(entrada);
    if (m && m[2] === 'blob' && m[1] !== '120000') enReferencia.set(m[4], m[3]);
    else if (m && m[1] === '120000') enlacesAntes.set(m[4], m[3]);
  }

  const l = await archivosPresentes(cwd);
  if (l.ok === false) return { ok: false, error: `No se pudo listar los archivos del proyecto: ${l.error}.${sugerencia}` };
  const presentes = l.archivos;

  let enlaces = enlacesCambiados(cwd, enlacesAntes, presentes);
  /** @type {string[]} */
  const archivos = [];
  /** @type {string[]} */
  const soloFinDeLinea = [];
  /** @type {string[]} archivos nuevos o cambiados de más de 4 MB (o tan grandes que ni se comparan): no se lee su original */
  const demasiadoGrandes = [];
  /** @type {Set<string>} archivos con todas sus líneas en CRLF: su original se devuelve igual */
  const enCRLF = new Set();
  /** @type {Set<string>} ids de los archivos nuevos: un borrado con el mismo contenido solo cambió de sitio */
  const idsNuevos = new Set();
  for (const ruta of presentes) {
    if (opciones.esValida && !opciones.esValida(ruta)) continue;
    const abs = path.resolve(cwd, ruta);
    let bytes;
    try {
      const st = fs.lstatSync(abs);
      if (!st.isFile()) continue;   // enlaces y carpetas: fuera
      if (st.size > MAX_BYTES_COMPARABLE) { demasiadoGrandes.push(ruta); continue; }
      bytes = fs.readFileSync(abs);
    } catch { continue; }                                          // borrado entre medias
    const antes = enReferencia.get(ruta);
    const id = idDeBlob(bytes);
    if (antes === id) continue;
    const lf = conLF(bytes);
    const idLF = lf === null ? null : idDeBlob(lf);
    if (antes === undefined) {
      idsNuevos.add(id);
      if (idLF !== null) idsNuevos.add(idLF);
    } else if (antes === idLF) {
      soloFinDeLinea.push(ruta);
      continue;
    } else if (soloFiltro(bytes, antes)) continue;
    if (bytes.length > MAX_BYTES_ARCHIVO) { demasiadoGrandes.push(ruta); continue; }
    if (lf !== null && !/(?<!\r)\n/.test(bytes.toString('latin1'))) enCRLF.add(ruta);
    archivos.push(ruta);
  }

  // Los que ya no están: `ausentes` son todos; `borrados`, sin los que solo cambiaron de sitio
  // Donde no se distinguen mayúsculas, un archivo renombrado de `Calc.js` a `calc.js` «existe» con los dos nombres
  const recienLlegados = new Set([...archivos, ...demasiadoGrandes].filter((a) => !enReferencia.has(a)).map((a) => a.toLowerCase()));
  const falta = (/** @type {string} */ ruta) => {   // también si en su sitio hay ahora una carpeta o un enlace
    try { return !fs.lstatSync(path.resolve(cwd, ruta)).isFile(); } catch { return true; }
  };
  let ausentes = [...enReferencia.keys()].filter((ruta) => (!opciones.esValida || opciones.esValida(ruta)) && (falta(ruta) || recienLlegados.has(ruta.toLowerCase()))).sort();
  if (ausentes.length > 0 || enlaces.length > 0) {
    // Lo que `sparse-checkout` deja fuera del disco no está borrado (`S`: skip-worktree)
    const s = await git(cwd, ['ls-files', '-z', '-t']);
    const fuera = new Set(s.ok ? s.stdout.toString('utf8').split('\0').filter((x) => x.startsWith('S ')).map((x) => x.slice(2)) : []);
    ausentes = ausentes.filter((ruta) => !fuera.has(ruta));
    enlaces = enlaces.filter((ruta) => !fuera.has(ruta));
  }
  const borrados = ausentes.filter((ruta) => falta(ruta) && !idsNuevos.has(/** @type {string} */ (enReferencia.get(ruta))));

  // Originales (objetos, sin filtros) de los modificados; los nuevos no tienen
  /** @type {Map<string, Buffer>} */
  const originales = new Map();
  // De un archivo que ya no está no se sabe qué final de línea tenía en el disco: el del resto del proyecto
  if (opciones.conAusentes && soloFinDeLinea.length + enCRLF.size > 0) for (const ruta of ausentes) enCRLF.add(ruta);
  const conOriginal = [...archivos.filter((a) => enReferencia.has(a)).slice(0, MAX_ORIGINALES), ...(opciones.conAusentes && ausentes.length <= MAX_ORIGINALES ? ausentes : [])];
  const filtrados = await conOtroFiltro(cwd, conOriginal);
  for (const ruta of conOriginal) {
    const id = /** @type {string} */ (enReferencia.get(ruta));
    const c = await git(cwd, ['cat-file', 'blob', id]);
    if (!c.ok) continue;
    if (ES_PUNTERO_LFS.test(c.stdout.subarray(0, 60).toString('latin1'))) { filtrados.add(ruta); continue; }
    // Byte a byte: un binario tiene que volver idéntico
    originales.set(ruta, enCRLF.has(ruta) && !c.stdout.includes(0) ? Buffer.from(c.stdout.toString('latin1').replace(/\r?\n/g, '\r\n'), 'latin1') : c.stdout);
  }
  return { ok: true, archivos, commit, originalDe: (ruta) => originales.get(ruta)?.toString('utf8') ?? null, bytesDe: (ruta) => originales.get(ruta) ?? null, nuevos: [...archivos, ...demasiadoGrandes].filter((a) => !enReferencia.has(a)), borrados, ausentes, enlaces, soloFinDeLinea, demasiadoGrandes, filtrados: [...filtrados] };
}
