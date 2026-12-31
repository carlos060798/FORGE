/**
 * state-store.js — Port de persistencia del estado FORGE
 *
 * E1-08 (130 N6, 200 §3): este es el ÚNICO lector de `.sdd/estado.json` de las órdenes. Un estado ilegible (JSON roto,
 * escalar, lista o `null`) ya no se toma en silencio como vacío: lanza `ErrorEstadoIlegible`, la orden sale con 1 y
 * el archivo queda intacto (escribir encima de un estado ilegible también se niega). La marca de orden de bytes (BOM),
 * que dejan el Bloc de notas y PowerShell 5.1, se quita al leer: un archivo válido con BOM se lee bien.
 */

import * as fs from 'fs';
import * as path from 'path';
import { raizDeSdd } from './copia/raiz.js';

/**
 * @typedef {Object} StateStore
 * @property {() => import('./project-memory.js').ForgeEstado} read
 * @property {(estado: import('./project-memory.js').ForgeEstado) => void} write
 * @property {() => boolean} exists
 * @property {() => void} clear
 */

const BOM = '﻿';
/** Tope del estado: más grande no es un estado de Fragua, y leerlo entero no compensa. */
export const MAX_BYTES_ESTADO = 2 * 1024 * 1024;

/** El estado del proyecto existe pero no se puede leer como un objeto JSON. Lleva la ruta y el motivo. */
export class ErrorEstadoIlegible extends Error {
  /** @param {string} ruta @param {string} motivo */
  constructor(ruta, motivo) {
    super(`.sdd/estado.json no se puede leer (${motivo}). Ninguna orden lo toca hasta que se arregle: no lo borres; restaura una copia de .sdd/.snapshots/ o corrígelo a mano.`);
    this.name = 'ErrorEstadoIlegible';
    this.ruta = ruta;
    this.motivo = motivo;
  }
}

/**
 * Lee y valida el texto de un estado. Sin archivo devuelve `{}`; con archivo ilegible lanza `ErrorEstadoIlegible`.
 * @param {string} ruta  ruta de estado.json
 * @returns {Record<string, any>}
 */
export function leerEstadoDeRuta(ruta) {
  let st;
  try { st = fs.statSync(ruta); } catch (e) {
    if (/** @type {any} */ (e)?.code === 'ENOENT') return {};
    throw new ErrorEstadoIlegible(ruta, 'no se puede consultar el archivo');
  }
  if (!st.isFile()) throw new ErrorEstadoIlegible(ruta, 'no es un archivo normal');
  if (st.size > MAX_BYTES_ESTADO) throw new ErrorEstadoIlegible(ruta, `ocupa más de ${MAX_BYTES_ESTADO} bytes`);
  let texto;
  try { texto = fs.readFileSync(ruta, 'utf8'); } catch { throw new ErrorEstadoIlegible(ruta, 'no se puede leer el archivo'); }
  if (texto.startsWith(BOM)) texto = texto.slice(1);
  let v;
  try { v = JSON.parse(texto); } catch { throw new ErrorEstadoIlegible(ruta, 'no es un JSON válido'); }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new ErrorEstadoIlegible(ruta, 'debe ser un objeto JSON');
  return v;
}

/**
 * Estado del proyecto `cwd`, por el mismo camino que todas las órdenes.
 * @param {string} [cwd] @returns {Record<string, any>}
 */
export function leerEstadoProyecto(cwd = process.cwd()) {
  return leerEstadoDeRuta(path.join(raizDeSdd(cwd), '.sdd', 'estado.json'));
}

export class FileSystemStateStore {
  /** Crear el almacén no escribe nada: consultar el estado no deja carpetas (la crea `write`). @param {string} sddDir */
  constructor(sddDir) {
    this.sddDir = sddDir;
    this.estadoPath = path.join(sddDir, 'estado.json');
    this._cache = null;
    this._cacheMtime = 0;
    this._cacheSize = 0;
  }

  /** Sin archivo: `{}`. Ilegible: lanza `ErrorEstadoIlegible` (antes devolvía `{}` y la siguiente escritura lo pisaba). @returns {any} */
  read() {
    let stat = null;
    try { stat = fs.statSync(this.estadoPath); } catch { /* sin archivo: lo dice leerEstadoDeRuta */ }
    if (stat && this._cache !== null && stat.mtimeMs === this._cacheMtime && stat.size === this._cacheSize) return this._cache;
    const parsed = leerEstadoDeRuta(this.estadoPath);
    if (stat) { this._cache = parsed; this._cacheMtime = stat.mtimeMs; this._cacheSize = stat.size; }
    return parsed;
  }

  /** @param {object} estado */
  _saveSnapshot(estado) {
    try {
      const snapshotsDir = path.join(this.sddDir, '.snapshots');
      fs.mkdirSync(snapshotsDir, { recursive: true });
      const existing = fs.readdirSync(snapshotsDir)
        .filter(f => f.startsWith('estado-') && f.endsWith('.json'))
        .sort();
      if (existing.length >= 5) {
        fs.unlinkSync(path.join(snapshotsDir, existing[0]));
      }
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      fs.writeFileSync(
        path.join(snapshotsDir, `estado-${ts}.json`),
        JSON.stringify(estado, null, 2),
        'utf8'
      );
    } catch { /* no debe fallar el save principal */ }
  }

  /** @param {object} estado */
  write(estado) {
    this._cache = null;
    // Nunca se pisa un estado que no se puede leer: lanza antes de escribir nada
    leerEstadoDeRuta(this.estadoPath);
    fs.mkdirSync(this.sddDir, { recursive: true });
    this._saveSnapshot(estado);
    const tmp = this.estadoPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(estado, null, 2));
    fs.renameSync(tmp, this.estadoPath);
    this._cache = null;
  }

  exists() { return fs.existsSync(this.estadoPath); }

  clear() {
    if (fs.existsSync(this.estadoPath)) fs.unlinkSync(this.estadoPath);
    this._cache = null;
  }
}

export class InMemoryStateStore {
  constructor() {
    this.estado = {};
  }

  read() { return { ...this.estado }; }

  /** @param {object} estado */
  write(estado) { this.estado = { ...estado }; }

  exists() { return Object.keys(this.estado).length > 0; }

  clear() { this.estado = {}; }
}

/**
 * @param {string} [cwd]
 * @returns {FileSystemStateStore}
 */
export function createStateStore(cwd = process.cwd()) {
  return new FileSystemStateStore(path.join(cwd, '.sdd'));
}
