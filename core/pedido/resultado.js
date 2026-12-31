// @ts-check
/**
 * resultado.js — Lo que salió la última vez que se probó en el navegador, y si sigue valiendo
 *
 * Se guarda firmado en el estado del usuario, fuera del proyecto: un archivo del proyecto no puede fabricarlo, y las capturas (que
 * pueden enseñar datos) no acaban en Git ni en lo que se publica. Solo se conserva la última prueba de cada especificación.
 *
 * Deja de valer si cambia el criterio, sus pasos o cualquier archivo del proyecto. Excepción: los archivos de datos que la propia
 * aplicación escribió mientras se probaba (`datos.json`…) no cuentan, o la prueba se invalidaría a sí misma.
 */

import { createHash } from 'node:crypto';
import { chmodSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { esRutaDePrueba, esVetada } from '../ciclo/protocolo-archivos.js';
import { claveLocal, directorioDeEstado, existeEstado, firmar, firmaValida, rutaDeEstado } from '../estado-usuario.js';
import { coincide } from '../glob.js';
import { EXCLUIDOS_BASE } from '../sandbox/staging.js';

/** @typedef {Record<string, string|undefined>} Entorno */
/** @typedef {{ criterio: string, textoSha: string, pasosSha: string, estado: 'comprobado'|'no_cumple'|'miralo_tu', motivo: string, hecho: string[], capturas: string[], bloqueado: string[] }} Probado */
/** @typedef {{ version: 1, spec: string, cuando: string, navegador: string, contenidoAntes: string|null, codigo: string, pruebas: string, datos: string[], criterios: Probado[] }} Guardado */

export const sha = (/** @type {string|Buffer} */ t) => createHash('sha256').update(t).digest('hex');
const DE_DATOS = new Set(['.json', '.jsonl', '.ndjson', '.db', '.sqlite', '.sqlite3', '.csv', '.tsv', '.txt', '.log', '.xml', '.yaml', '.yml', '.dat', '.bak', '.tmp', '.png', '.jpg', '.jpeg', '.webp', '.pdf']);
/** Lo que dejan al arrancar los servidores de desarrollo. */
const GENERADAS = new Set(['.next', '.nuxt', '.svelte-kit', '.astro', '.vite', '.cache', '.parcel-cache', '.turbo', 'coverage']);
const MAX_ARCHIVOS = 20_000;
const MAX_BYTES = 256 * 1024 * 1024;

/** Archivo → huella, de lo que forma el proyecto. Null: demasiado grande o ilegible. @param {string} cwd @returns {Map<string, string>|null} */
export function fotoDelProyecto(cwd) {
  /** @type {Map<string, string>} */ const foto = new Map();
  let bytes = 0;
  const recorrer = (/** @type {string} */ rel) => {
    for (const e of readdirSync(join(cwd, rel), { withFileTypes: true })) {
      const hijo = rel ? `${rel}/${e.name}` : e.name;
      if (esVetada(hijo) || EXCLUIDOS_BASE.some((p) => coincide(hijo, p))) continue;
      const abs = join(cwd, hijo);
      if (e.isSymbolicLink()) foto.set(hijo, `enlace:${readlinkSync(abs)}`);
      else if (e.isDirectory()) { if (!GENERADAS.has(e.name)) recorrer(hijo); }
      else if (e.isFile()) {
        bytes += lstatSync(abs).size;
        if (bytes > MAX_BYTES || foto.size > MAX_ARCHIVOS) throw new Error('demasiado grande');
        foto.set(hijo, sha(readFileSync(abs)));
      }
    }
  };
  try { recorrer(''); } catch { return null; }
  return foto;
}

/** Qué cambió entre dos fotos. @param {Map<string, string>} a @param {Map<string, string>} b */
export function cambiosEntre(a, b) {
  const todos = [...new Set([...a.keys(), ...b.keys()])].filter((r) => a.get(r) !== b.get(r)).sort();
  const esDato = (/** @type {string} */ r) => DE_DATOS.has(extname(r).toLowerCase()) && !/(?:^|\/)package(?:-lock)?\.json$/.test(r) && !esRutaDePrueba(r);
  return { datos: todos.filter(esDato), codigo: todos.filter((r) => !esDato(r)) };
}

/** La huella del código y la de las pruebas, sin los archivos de datos dichos. @param {Map<string, string>} foto @param {string[]} datos */
export function huellasDe(foto, datos) {
  const sin = new Set(datos);
  const todo = [...foto].filter(([r]) => !sin.has(r)).sort(([a], [b]) => (a < b ? -1 : 1));
  const de = (/** @type {boolean} */ pruebas) => sha(JSON.stringify(todo.filter(([r]) => esRutaDePrueba(r) === pruebas)));
  return { codigo: de(false), pruebas: de(true) };
}

const nombre = (/** @type {string} */ spec) => sha(spec).slice(0, 16);
const rutaDe = (/** @type {string} */ dir, /** @type {string} */ spec) => join(dir, `pedido-${nombre(spec)}.json`);

/** La carpeta de las capturas de esta especificación. @param {string} dir @param {string} spec */
export const carpetaDeCapturas = (dir, spec) => join(dir, 'capturas', nombre(spec));

/**
 * Guarda las capturas de un criterio y devuelve sus rutas. @param {string} cwd @param {string} spec @param {string} criterio
 * @param {import('./recorrer.js').Captura[]} capturas @param {Entorno} [env]
 */
export function guardarCapturas(cwd, spec, criterio, capturas, env = process.env) {
  const carpeta = carpetaDeCapturas(directorioDeEstado(cwd, env), spec);
  mkdirSync(carpeta, { recursive: true, mode: 0o700 });
  return capturas.map((c, i) => {
    const ruta = join(carpeta, `${criterio}-${i + 1}.png`);
    writeFileSync(ruta, c.png, { mode: 0o600 });
    return ruta;
  });
}

/** Quita las capturas de la prueba anterior. @param {string} cwd @param {string} spec @param {Entorno} [env] */
export function quitarCapturas(cwd, spec, env = process.env) {
  rmSync(carpetaDeCapturas(directorioDeEstado(cwd, env), spec), { recursive: true, force: true });
}

/** @param {string} cwd @param {Guardado} g @param {Entorno} [env] */
export function guardar(cwd, g, env = process.env) {
  const dir = directorioDeEstado(cwd, env);
  const ruta = rutaDe(dir, g.spec);
  const temporal = `${ruta}.${process.pid}.tmp`;
  writeFileSync(temporal, `${JSON.stringify({ ...g, firma: firmar(claveLocal(dir), g) })}\n`, { mode: 0o600 });
  if (process.platform !== 'win32') chmodSync(temporal, 0o600);
  renameSync(temporal, ruta);
}

/**
 * Lo guardado, solo si la firma es de este usuario. No crea nada. @param {string} cwd @param {string} spec @param {Entorno} [env]
 * @returns {Guardado|null}
 */
export function leerGuardado(cwd, spec, env = process.env) {
  try {
    if (!existeEstado(cwd, env)) return null;
    const dir = rutaDeEstado(cwd, env);
    const { firma, ...g } = JSON.parse(readFileSync(rutaDe(dir, spec), 'utf8'));
    lstatSync(join(dir, 'clave')); // sin clave no hay firma que comprobar, y leer no la crea
    return g.version === 1 && g.spec === spec && firmaValida(claveLocal(dir), g, firma) ? g : null;
  } catch { return null; }
}
