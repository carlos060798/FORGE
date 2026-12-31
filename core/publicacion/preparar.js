// @ts-check
/**
 * publicacion/preparar.js — Una carpeta limpia, fuera del código, lista para subir (spec 2026-12-29-volver-y-publicar, RF-005).
 *
 * Se monta aparte y solo ocupa su nombre definitivo cuando ha pasado las comprobaciones: con un secreto o un error no queda
 * ninguna carpeta. Un hallazgo dice archivo, línea y tipo, nunca el valor. No abre red, no ejecuta el proyecto y no publica.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { crearArchivo, crearDirectorio, escribirArchivo, leerArchivo, verificarRuta } from '../escritura-segura.js';
import { sellar, selloValido } from '../ciclo/sello.js';
import { esRutaDePrueba } from '../ciclo/protocolo-archivos.js';
import { revisarEstatico } from '../revision/estatica.js';
import { comprobarSitio, resolverSitio } from '../sitio/comprobar.js';
import { recorrer, secretosDe } from '../versiones/alcance.js';

const NOTA = ['.sdd', 'publicacion', 'ultima.json'];
/** Lo que empieza por punto y sí hace falta en un servidor. */
const CON_PUNTO_QUE_SE_PUBLICAN = new Set(['.well-known', '.htaccess', '.nojekyll']);
const MANIFIESTOS = ['package.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'composer.json', 'Gemfile', 'Dockerfile'];
/** Dónde suele quedar una web ya construida. */
const CONSTRUIDAS = ['dist', 'build', 'out', 'public'];

/**
 * @typedef {{ archivo: string|null, linea: number|null, mensaje: string }} Problema
 * @typedef {{ ok: true, destino: string, tipo: 'pagina'|'programa', archivos: number, bytes: number, fuera: import('../versiones/alcance.js').Omitido[], avisos: Problema[], sinRevisar: string[], construida: string|null, construye: boolean }
 *   | { ok: false, motivo: string, problemas: Problema[] }} Resultado
 */

const sha = (/** @type {Buffer} */ b) => createHash('sha256').update(b).digest('hex');
/** @param {string} base @param {string} otra */
const contiene = (base, otra) => { const r = path.relative(base, otra); return r === '' || (r !== '..' && !r.startsWith(`..${path.sep}`) && !path.isAbsolute(r)); };

/** Página (se sube tal cual) o programa (hay que construirlo o arrancarlo); null si no se reconoce ninguno. @param {string} base @returns {{ tipo: 'pagina'|'programa', construye: boolean }|null} */
export function queEs(base) {
  const hay = (/** @type {string} */ f) => fs.existsSync(path.join(base, f));
  /** @type {any} */ let guiones = {};
  try { guiones = JSON.parse(fs.readFileSync(path.join(base, 'package.json'), 'utf8')).scripts ?? {}; } catch { /* sin package.json */ }
  const construye = typeof guiones.build === 'string';
  if (hay('index.html') && !construye && typeof guiones.start !== 'string') return { tipo: 'pagina', construye: false };
  return MANIFIESTOS.some(hay) ? { tipo: 'programa', construye } : null;
}

/** Los archivos de una carpeta con su huella; null si tiene un enlace o algo raro. @param {string} dir @returns {Record<string, string>|null} */
function contenido(dir) {
  /** @type {Record<string, string>} */ const r = {};
  /** @type {(rel: string) => boolean} */
  const mirar = (rel) => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).every((/** @type {fs.Dirent} */ e) => {
    const hijo = rel === '' ? e.name : `${rel}/${e.name}`;
    if (e.isDirectory()) return mirar(hijo);
    if (!e.isFile()) return false;
    r[hijo] = sha(fs.readFileSync(path.join(dir, hijo)));
    return true;
  });
  return mirar('') ? r : null;
}
const iguales = (/** @type {Record<string, string>} */ a, /** @type {Record<string, string>} */ b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => a[x] === b[x]); };

/** ¿La preparó Fragua desde este proyecto y sigue igual? Solo entonces se puede sustituir. @param {string} raiz @param {string} destino */
function esNuestraYSigueIgual(raiz, destino) {
  try {
    const { sello, ...nota } = JSON.parse(leerArchivo(raiz, path.join(raiz, ...NOTA), { maxBytes: 64 * 1024 * 1024 }) ?? 'null');
    const hay = selloValido(nota, sello) && nota.destino === destino ? contenido(destino) : null;
    return hay !== null && iguales(hay, nota.archivos);
  } catch { return false; }
}

/** @param {string} motivo @param {Problema[]} [problemas] @returns {Resultado} */
const no = (motivo, problemas = []) => ({ ok: false, motivo, problemas });

/**
 * @param {string} raizPedida  carpeta del proyecto
 * @param {{ carpeta?: string, destino?: string }} [o]  `carpeta`: la parte que se publica (por ejemplo `dist`)
 * @returns {Resultado}
 */
export function prepararPublicacion(raizPedida, o = {}) {
  const { raizReal: raiz, real: base } = resolverSitio(raizPedida, o.carpeta ?? '.');
  if (path.relative(raiz, base).split(path.sep)[0] === '.sdd') return no('La carpeta .sdd es de Fragua: no se publica.');
  const es = queEs(base);
  const construida = CONSTRUIDAS.find((c) => fs.existsSync(path.join(base, c, 'index.html'))) ?? null;
  const pista = construida ? ` Hay una página en «${construida}»: fragua preparar-publicacion ${construida}` : '';
  if (es === null) return no(`No encuentro qué publicar en esta carpeta: no hay una página (index.html) ni un programa.${pista}`);

  // Destino: fuera del proyecto, sin pasar por enlaces y sin pisar nada ajeno
  const pedido = path.resolve(raiz, o.destino ?? path.join('..', `${path.basename(raiz)}-para-publicar`));
  const madre = path.dirname(pedido);
  let destino;
  try { destino = path.join(fs.realpathSync(madre), path.basename(pedido)); } catch { return no(`No existe la carpeta ${madre}, donde iría la publicación. Créala o elige otra con --destino.`); }
  const minus = (/** @type {string} */ s) => (process.platform === 'win32' || process.platform === 'darwin' ? s.toLowerCase() : s);
  if (path.basename(pedido) === '' || contiene(minus(raiz), minus(destino)) || contiene(minus(destino), minus(raiz))) return no('La carpeta para publicar tiene que estar fuera de tu proyecto. Elige otra con --destino.');
  const padre = path.dirname(destino);
  verificarRuta(padre, destino);
  const existe = fs.existsSync(destino);
  if (existe && !(fs.lstatSync(destino).isDirectory() && (fs.readdirSync(destino).length === 0 || esNuestraYSigueIgual(raiz, destino)))) {
    return no(`Ya existe ${destino} y tiene cosas que no preparó Fragua o que cambiaron después: no se toca. Muévela o elige otra con --destino <carpeta>.`);
  }

  const r = recorrer(base);
  if (r.excede !== null) return no(`Lo que se publicaría ${r.excede}. Si hay archivos que no hacen falta, sácalos de la carpeta.`);
  /** @type {Problema[]} */ const problemas = [];
  const fuera = [];
  for (const x of r.omitidos) {
    const nombre = path.posix.basename(x.ruta);
    if (x.clase === 'secreto' && !nombre.startsWith('.')) problemas.push({ archivo: x.ruta, linea: null, mensaje: 'por su nombre, guarda claves o contraseñas. Sácalo de la carpeta que publicas.' });
    else if (x.clase === 'grande') problemas.push({ archivo: x.ruta, linea: null, mensaje: 'pesa más de 25 MB: no se pudo revisar.' });
    else fuera.push(x);
  }
  const archivos = r.archivos.filter(({ ruta }) => {
    const punto = es.tipo === 'pagina' ? ruta.split('/').find((s) => s.startsWith('.') && !CON_PUNTO_QUE_SE_PUBLICAN.has(s)) : undefined;
    if (punto) fuera.push({ ruta, clase: 'especial', motivo: 'es configuración, no parte de la página' });
    return !punto;
  });
  if (archivos.length === 0) return no('No queda ningún archivo que publicar.', problemas);

  const montaje = path.join(padre, `.${path.basename(destino)}.preparando-${randomBytes(4).toString('hex')}`);
  const quitar = (/** @type {string} */ d) => fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 });
  /** @type {Record<string, string>} */ const puestos = {};
  let bytes = 0;
  try {
    crearDirectorio(padre, montaje);
    for (const a of archivos) {
      const b = fs.readFileSync(path.join(base, a.ruta));
      for (const s of secretosDe(b)) problemas.push({ archivo: a.ruta, linea: s.linea, mensaje: `parece haber una clave o contraseña (${s.tipo}). No se muestra su valor. Quítala de ahí y cámbiala por otra.` });
      crearArchivo(montaje, path.join(montaje, ...a.ruta.split('/')), b, a.modo);
      puestos[a.ruta] = sha(b);
      bytes += b.length;
    }
    /** @type {Problema[]} */ let avisos = [];
    /** @type {string[]} */ let sinRevisar = [];
    if (es.tipo === 'pagina') {
      const c = comprobarSitio(montaje, { publicado: true });
      problemas.push(...c.errores.filter((e) => e.codigo !== 'secreto'));   // los secretos ya están arriba
      avisos = c.avisos;
    } else {
      const c = revisarEstatico(montaje, archivos.map((a) => a.ruta).filter((f) => !esRutaDePrueba(f) && !/\.min\.\w+$/.test(f)), { existeHerramienta: () => false });
      const conSecreto = new Set(problemas.map((p) => `${p.archivo}:${p.linea}`));
      for (const h of c.hallazgos) {
        if (conSecreto.has(`${h.archivo}:${h.linea}`)) continue;
        (h.gravedad === 'P0' || h.gravedad === 'P1' ? problemas : avisos).push(h);
      }
      sinRevisar = c.noComprobado.filter((x) => x !== 'dependencias');
    }
    if (problemas.length > 0) return no('Hay algo que arreglar antes de publicar.', problemas);

    const viejo = `${montaje}-anterior`;
    if (existe) fs.renameSync(destino, viejo);
    try { fs.renameSync(montaje, destino); } catch (e) { if (existe) fs.renameSync(viejo, destino); throw e; }
    if (existe) { try { quitar(viejo); } catch { avisos.push({ archivo: null, linea: null, mensaje: `no se pudo borrar la preparación anterior: ${viejo}` }); } }
    const nota = { destino, archivos: puestos };
    escribirArchivo(raiz, path.join(raiz, ...NOTA.slice(0, 2), '.gitignore'), '*\n');
    escribirArchivo(raiz, path.join(raiz, ...NOTA), JSON.stringify({ ...nota, sello: sellar(nota) }));
    return { ok: true, destino, tipo: es.tipo, archivos: archivos.length, bytes, fuera, avisos, sinRevisar, construida: es.tipo === 'programa' ? construida : null, construye: es.construye };
  } finally {
    if (fs.existsSync(montaje)) quitar(montaje);
  }
}
