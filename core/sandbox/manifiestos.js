// @ts-check
/**
 * manifiestos.js — Leer los manifiestos de un proyecto y, si tiene varios paquetes, saber cuáles son
 *
 * Un «espacio» es un repositorio con varios paquetes de Node: la raíz los declara en `workspaces` (package.json) o en
 * `packages` (pnpm-workspace.yaml). Solo lee archivos: no ejecuta nada, no sigue enlaces y no sale del repositorio de git.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { globARegex } from '../glob.js';

/** El texto con finales de línea de Unix, o null. @param {string} raiz @param {string} archivo */
export function leerTexto(raiz, archivo) {
  try { return fs.readFileSync(path.join(raiz, archivo), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'); } catch { return null; }
}

/** El package.json como objeto; {} si no se entiende. @param {string} raiz @param {string} [archivo] @returns {Record<string, any>} */
export function leerPaquete(raiz, archivo = 'package.json') {
  try {
    const p = JSON.parse(leerTexto(raiz, archivo) ?? '');
    return p !== null && typeof p === 'object' && !Array.isArray(p) ? p : {};
  } catch { return {}; }
}

/**
 * Un YAML partido por sus claves de primer nivel, sin interpretar lo de dentro. null si tiene una forma que no se reconoce:
 * quien lo use no debe dar nada por entendido.
 * @param {string} texto @returns {Map<string, string>|null}  clave → sus líneas, incluida la de la clave
 */
export function bloquesYaml(texto) {
  /** @type {Map<string, string>} */ const bloques = new Map();
  let actual = null;
  for (const linea of texto.split('\n')) {
    if (/^\s*(?:#.*)?$/.test(linea)) continue;
    const m = /^([A-Za-z][\w-]*):(?:\s|$)/.exec(linea);
    if (m) {
      if (bloques.has(m[1])) return null;
      actual = m[1];
      bloques.set(actual, `${linea}\n`);
    } else if (actual !== null && /^(?:\s|- )/.test(linea)) bloques.set(actual, `${bloques.get(actual)}${linea}\n`);
    else return null;
  }
  return bloques;
}

/** Los elementos de una lista sencilla de YAML, en líneas o entre corchetes. @param {string} bloque */
function listaYaml(bloque) {
  const sinComillas = (/** @type {string} */ t) => t.trim().replace(/^(['"])(.*)\1$/, '$2');
  const enLinea = /^[\w-]+:\s*\[([\s\S]*)\]/.exec(bloque);
  if (enLinea) return enLinea[1].split(',').map(sinComillas).filter(Boolean);
  return [...bloque.matchAll(/^\s*-\s+(.+?)(?:\s+#.*)?$/gm)].map((m) => sinComillas(m[1]));
}

/** Los patrones con los que la raíz declara sus paquetes. @param {string} raiz @returns {string[]} */
function patronesDe(raiz) {
  const yaml = leerTexto(raiz, 'pnpm-workspace.yaml');
  const deYaml = yaml === null ? undefined : bloquesYaml(yaml)?.get('packages');
  const w = leerPaquete(raiz).workspaces;
  const lista = deYaml !== undefined ? listaYaml(deYaml) : Array.isArray(w) ? w : Array.isArray(w?.packages) ? w.packages : [];
  return lista.filter((/** @type {unknown} */ x) => typeof x === 'string');
}

const SIN_MIRAR = new Set(['node_modules', 'bower_components', '.git']);
/** Tope de carpetas que se miran: un patrón como `**` en un repositorio enorme no debe pararlo todo. */
const MAX_CARPETAS = 20_000;

/**
 * Las carpetas de los paquetes, relativas a la raíz y con «/», ordenadas. [] si no es un espacio.
 * @param {string} raiz @returns {string[]}
 */
export function paquetesDelEspacio(raiz) {
  const patrones = patronesDe(raiz).map((p) => ({ no: p.startsWith('!'), patron: p.replace(/^!/, '').replace(/^\.?\//, '').replace(/\/+$/, '') })).filter((p) => p.patron !== '' && p.patron !== '.');
  if (patrones.length === 0) return [];
  let vistas = 0;
  const hijas = (/** @type {string} */ rel) => {
    if (++vistas > MAX_CARPETAS) return [];
    try { return fs.readdirSync(path.join(raiz, rel), { withFileTypes: true }).filter((e) => e.isDirectory() && !SIN_MIRAR.has(e.name)).map((e) => e.name); } catch { return []; }
  };
  /** @type {Set<string>} */ const halladas = new Set();
  /** @param {string} rel @param {string[]} partes */
  const buscar = (rel, partes) => {
    if (partes.length === 0) { if (rel !== '' && fs.existsSync(path.join(raiz, rel, 'package.json'))) halladas.add(rel); return; }
    const [parte, ...resto] = partes;
    if (parte === '..') return;
    const re = parte === '**' ? null : globARegex(parte);
    if (re === null) buscar(rel, resto);
    for (const n of hijas(rel)) {
      if (n.startsWith('.') && !parte.startsWith('.')) continue;
      const hija = rel === '' ? n : `${rel}/${n}`;
      if (re === null) buscar(hija, partes); else if (re.test(n)) buscar(hija, resto);
    }
  };
  for (const { no, patron } of patrones) {
    if (!no) buscar('', patron.split('/').filter((p) => p !== '.' && p !== ''));
    else for (const h of [...halladas]) if (globARegex(patron).test(h)) halladas.delete(h);
  }
  // Un nombre con caracteres de control no puede ir en la lista de carpetas que lee el contenedor
  return [...halladas].filter((h) => !/[\u0000-\u001f]/.test(h)).sort();
}

/** El paquete que contiene una ruta (el más cercano), o '' si es de la raíz. @param {string} ruta @param {string[]} paquetes */
export function paqueteMasCercano(ruta, paquetes) {
  return paquetes.filter((p) => ruta === p || ruta.startsWith(`${p}/`)).sort((a, b) => b.length - a.length)[0] ?? '';
}

const BLOQUEOS_DE_NODE = ['npm-shrinkwrap.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb'];

/**
 * Si la carpeta es un paquete de un espacio, la raíz de ese espacio y su sitio en él. Sube como mucho hasta la raíz del
 * repositorio de git; sin repositorio no sube. Un paquete con su propio archivo de bloqueo va por su cuenta.
 * @param {string} cwd @returns {{ raiz: string, rel: string }|null}
 */
export function espacioDe(cwd) {
  const abs = path.resolve(cwd);
  const hay = (/** @type {string} */ d, /** @type {string} */ n) => fs.existsSync(path.join(d, n));
  if (!hay(abs, 'package.json') || BLOQUEOS_DE_NODE.some((b) => hay(abs, b))) return null;
  /** @type {string[]} */ const madres = [];
  for (let d = abs; !hay(d, '.git'); ) {
    const madre = path.dirname(d);
    if (madre === d) return null;
    madres.push(madre);
    d = madre;
  }
  for (const raiz of madres) {
    const rel = path.relative(raiz, abs).split(path.sep).join('/');
    if (paquetesDelEspacio(raiz).includes(rel)) return { raiz, rel };
  }
  return null;
}
