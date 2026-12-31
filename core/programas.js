// @ts-check
/**
 * programas.js — con qué archivo se lanza un programa de la persona (git, docker, node…)
 *
 * Lanzar un programa por su nombre deja la búsqueda en manos del sistema. En Windows esa búsqueda puede mirar la carpeta de
 * trabajo antes que el PATH, y `npx` y `npm run` añaden `node_modules/.bin` al PATH en cualquier sistema. Aquí se
 * decide el archivo exacto: solo carpetas absolutas del PATH, fuera del proyecto y nunca `node_modules/.bin`. Si no aparece, falla
 * con ENOENT: no se lanza el nombre suelto.
 *
 * Al importar este módulo se define además `NoDefaultCurrentDirectoryInExePath` en el proceso (Windows): cubre lo que pasa por
 * un intérprete y lo que lancen los hijos. No basta sola: Node 20 no la consulta. Por eso lo importa primero cli/index.js y
 * también cada módulo que lanza programas.
 */
import { accessSync, constants, existsSync, lstatSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join, relative, resolve, sep } from 'node:path';

const WINDOWS = process.platform === 'win32';
const VARIABLE = 'NoDefaultCurrentDirectoryInExePath';

/** La variable que quita la carpeta de trabajo de la búsqueda de programas en Windows; vacío en los demás sistemas. */
export const ENTORNO_DE_BUSQUEDA = Object.freeze(/** @type {Record<string, string>} */ (WINDOWS ? { [VARIABLE]: '1' } : {}));
// Con el descriptor entero: también vale si quien vigila el entorno lo envolvió en un Proxy
for (const [clave, value] of Object.entries(ENTORNO_DE_BUSQUEDA)) Object.defineProperty(process.env, clave, { value, configurable: true, enumerable: true, writable: true });

/** @param {string} ruta */
function real(ruta) { try { return realpathSync.native(ruta); } catch { return resolve(ruta); } }

/** ¿Está `dir` dentro de `raiz` (o es ella)? Compara el texto de las rutas. @param {string} raiz @param {string} dir */
function dentroDe(raiz, dir) {
  const r = relative(raiz, dir);
  return r === '' || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r));
}

/** @param {string} ruta */
function esEjecutable(ruta) {
  try {
    if (!statSync(ruta).isFile()) return false;
    if (!WINDOWS) accessSync(ruta, constants.X_OK);
    return true;
  } catch (e) {
    // Los alias de la tienda de Windows no se dejan leer (EACCES), pero existen y se pueden lanzar
    if (!WINDOWS || /** @type {any} */ (e).code !== 'EACCES') return false;
    try { return !lstatSync(ruta).isDirectory(); } catch { return false; }
  }
}

/** Los repositorios de git que contienen la carpeta: también el de fuera, si uno está dentro de otro. @param {string} dir @returns {string[]} */
function repositoriosDe(dir) {
  /** @type {string[]} */ const l = [];
  for (let d = dir; ; d = resolve(d, '..')) {
    if (existsSync(join(d, '.git'))) l.push(d);
    if (resolve(d, '..') === d) return l;
  }
}

/** La carpeta personal; un contenedor puede no tenerla. @returns {string|null} */
function carpetaPersonal() { try { return real(homedir()); } catch { return null; } }

const BINARIOS_DE_NPM = /(^|[\\/])node_modules[\\/]\.bin([\\/]|$)/i;

/**
 * Predicado: ¿es de fiar esta carpeta del PATH? Se mira la ruta escrita y la real (uniones, enlaces y nombres cortos de Windows).
 * Cuentan el proyecto,
 * la carpeta de trabajo y el repositorio de git que las contiene. Si uno contiene la carpeta personal (o es la raíz del disco), casi todo el PATH estaría «dentro»: entonces solo se
 * excluye la propia carpeta.
 * @param {string|undefined} proyecto
 */
function filtroDeCarpetas(proyecto) {
  /** @type {string[]} */
  const raices = proyecto === undefined ? [] : [resolve(proyecto)];
  try { raices.push(process.cwd()); } catch { /* la carpeta de trabajo ya no existe */ }
  // Desde una subcarpeta, el repositorio entero es ajeno; también si se llega a ella por una unión
  raices.push(...raices.flatMap((r) => [...repositoriosDe(r), ...repositoriosDe(real(r))]));
  const personal = carpetaPersonal();
  const zonas = [...new Set(raices)].map((r) => ({ texto: r, real: real(r) })).map((z) => ({ ...z, amplia: (personal !== null && dentroDe(z.real, personal)) || resolve(z.real, '..') === z.real }));
  return (/** @type {string} */ dir) => {
    if (!isAbsolute(dir)) return false;
    const formas = [resolve(dir), real(dir)];
    if (formas.some((f) => BINARIOS_DE_NPM.test(f))) return false;
    return !zonas.some((z) => formas.some((f) => [z.texto, z.real].some((raiz) => (z.amplia ? relative(raiz, f) === '' : dentroDe(raiz, f)))));
  };
}

/**
 * Predicado para quien busca un programa a su manera: ¿vale tomarlo de esta carpeta? El mismo criterio que `buscarPrograma`.
 * @param {string} [proyecto] @returns {(dir: string) => boolean}
 */
export const carpetaDeFiar = (proyecto) => { const f = filtroDeCarpetas(proyecto); return (dir) => isAbsolute(dir) && f(dir) && f(real(dir)); };

/** @param {NodeJS.ProcessEnv} env */
const claveDelPath = (env) => Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';

/** Las carpetas del PATH, sin las comillas que Windows admite. @param {NodeJS.ProcessEnv} env */
const carpetasDelPath = (env) => String(env[claveDelPath(env)] ?? '').split(delimiter).map((d) => d.replace(/^"(.*)"$/, '$1')).filter(Boolean);

/**
 * La ruta completa de un programa, o null si no está en ninguna carpeta de fiar.
 * @param {string} nombre  sin carpeta ni extensión
 * @param {{ proyecto?: string, env?: NodeJS.ProcessEnv, extensiones?: readonly string[] }} [o]
 *   `proyecto`: carpeta ajena de la que no se toma nada (además de la de trabajo); `extensiones`: solo Windows, `.exe` por defecto
 * @returns {string|null}
 */
export function buscarPrograma(nombre, o = {}) {
  if (nombre === '' || /[\\/\0]/.test(nombre)) return null;
  const env = o.env ?? process.env;
  const nombres = WINDOWS ? (o.extensiones ?? ['.exe']).map((e) => nombre + e) : [nombre];
  const deFiar = filtroDeCarpetas(o.proyecto);
  for (const dir of carpetasDelPath(env)) {
    const ruta = nombres.map((n) => join(dir, n)).find(esEjecutable);
    // El propio programa puede ser un enlace: también cuenta dónde está de verdad
    if (ruta && deFiar(dir) && deFiar(resolve(real(ruta), '..'))) return ruta;
  }
  return null;
}

/**
 * Como `buscarPrograma`, pero falla si no lo encuentra. Una ruta absoluta (elegida por quien llama) se devuelve igual.
 * @param {string} nombre @param {Parameters<typeof buscarPrograma>[1]} [o]
 * @returns {string}
 */
export function rutaDePrograma(nombre, o = {}) {
  if (isAbsolute(nombre)) return nombre;
  const ruta = buscarPrograma(nombre, o);
  if (ruta === null) throw Object.assign(new Error(`No se encuentra «${nombre}» en las carpetas del PATH que están fuera del proyecto`), { code: 'ENOENT' });
  return ruta;
}

/** Un programa propio de Windows, siempre el de System32. @param {string} archivo  p. ej. `taskkill.exe` */
export function rutaDeSistema(archivo) {
  return join(process.env.SystemRoot ?? process.env.SYSTEMROOT ?? 'C:\\Windows', 'System32', archivo);
}

/**
 * El entorno para un hijo que buscará otros programas por su nombre: el mismo, con el PATH reducido a las carpetas de fiar.
 * @param {string} [proyecto] @param {NodeJS.ProcessEnv} [env]
 * @returns {NodeJS.ProcessEnv}
 */
export function entornoDeFiar(proyecto, env = process.env) {
  return { ...env, ...ENTORNO_DE_BUSQUEDA, [claveDelPath(env)]: carpetasDelPath(env).filter(filtroDeCarpetas(proyecto)).join(delimiter) };
}
