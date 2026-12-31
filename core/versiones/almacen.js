// @ts-check
/**
 * versiones/almacen.js — Guardar, listar y podar versiones del proyecto (spec 2026-12-29-volver-y-publicar, RF-001 y RF-002).
 *
 *   .sdd/versiones/<NNNNNN>.json     lista de archivos con su huella; se escribe al final y de una vez
 *   .sdd/versiones/objetos/ab/<sha>  contenido, una sola vez aunque salga en varias versiones
 *
 * Funciona con y sin Git, y no toca el repositorio: la carpeta se ignora a sí misma. Cada lista va sellada con la clave de la
 * persona (core/ciclo/sello.js): la que traiga un repositorio ajeno no se usa.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { crearDirectorio, escribirArchivo, verificarRuta } from '../escritura-segura.js';
import { adquirir } from '../ciclo/candado.js';
import { sellar, selloValido } from '../ciclo/sello.js';
import { redactarFormatos } from '../ciclo/redactar.js';
import { recorrer, secretosDe } from './alcance.js';

export const DIRECTORIO_VERSIONES = '.sdd/versiones';
/** Al pasar de aquí se quitan las más antiguas: primero las automáticas. Nunca las dos últimas. */
export const TOPES = Object.freeze({ maxVersiones: 30, maxBytes: 500 * 1024 * 1024 });

/**
 * @typedef {{ ruta: string, sha: string, tam: number, modo: number }} Archivo
 * @typedef {{ archivos: Archivo[], omitidos: import('./alcance.js').Omitido[] }} Inventario
 * @typedef {'a_mano'|'automatica'|'antes_de_volver'} Tipo
 * @typedef {Inventario & { v: 1, n: number, ts: string, tipo: Tipo, descripcion: string }} Version
 */

export class ErrorVersiones extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) { super(mensaje); this.name = 'ErrorVersiones'; }
}
/** Se pidió guardar a mano y no hay nada que guardar: no se crea la versión. */
export class ErrorSinArchivos extends ErrorVersiones {
  /** @param {import('./alcance.js').Omitido[]} omitidos  lo que se dejó fuera */
  constructor(omitidos) { super('No hay ningún archivo que guardar.'); this.name = 'ErrorSinArchivos'; this.omitidos = omitidos; }
}

const huella = (/** @type {Buffer} */ b) => createHash('sha256').update(b).digest('hex');
/** @param {string} raiz @param {string[]} partes */
export const enVersiones = (raiz, ...partes) => path.join(raiz, '.sdd', 'versiones', ...partes);
const rutaDeObjeto = (/** @type {string} */ raiz, /** @type {string} */ sha) => enVersiones(raiz, 'objetos', sha.slice(0, 2), sha);

/** Solo una operación a la vez sobre las versiones. @param {string} raiz */
export function bloquearVersiones(raiz) {
  prepararCarpeta(raiz);
  return adquirir(enVersiones(raiz, 'en-uso.lock'), 'Guardar o recuperar una versión');
}

/** La carpeta se excluye sola de Git: quien lo usa no la ve en su lista de cambios. @param {string} raiz */
function prepararCarpeta(raiz) {
  crearDirectorio(raiz, enVersiones(raiz, 'objetos'));
  if (!fs.existsSync(enVersiones(raiz, '.gitignore'))) escribirArchivo(raiz, enVersiones(raiz, '.gitignore'), '*\n');
}

/** Lo que se dice al leer un archivo que no se deja. @param {string} ruta @param {unknown} e */
const noSeLee = (ruta, e) => new ErrorVersiones(`No se pudo leer «${ruta}» (${/** @type {any} */ (e)?.code ?? 'error'}). Ciérralo si lo tienes abierto en otro programa y repite.`);

/**
 * Lo que hay ahora en el proyecto. Con `guardar`, copia además cada contenido que falte.
 * @param {string} raiz @param {{ guardar?: boolean, limites?: Partial<typeof import('./alcance.js').LIMITES> }} [o]
 * @returns {Inventario}
 */
export function inventariar(raiz, o = {}) {
  const r = recorrer(raiz, { limites: o.limites });
  if (r.excede !== null) throw new ErrorVersiones(`El proyecto ${r.excede}: no se puede guardar una versión. Si hay archivos que no son parte de él, muévelos fuera de la carpeta.`);
  /** @type {Archivo[]} */ const archivos = [];
  const omitidos = [...r.omitidos];
  for (const { ruta, modo } of r.archivos) {
    let b;
    try { b = fs.readFileSync(path.join(raiz, ruta)); } catch (e) { throw noSeLee(ruta, e); }
    const sha = huella(b);
    // Lo que ya está guardado pasó por aquí: solo se buscan secretos en los contenidos nuevos.
    if (leerObjeto(raiz, sha) === null) {
      if (secretosDe(b).length > 0) { omitidos.push({ ruta, clase: 'secreto', motivo: 'parece contener una clave o contraseña' }); continue; }
      if (o.guardar) escribirArchivo(raiz, rutaDeObjeto(raiz, sha), b, 0o600);
    }
    archivos.push({ ruta, sha, tam: b.length, modo });
  }
  return { archivos, omitidos };
}

/** El contenido guardado, o null si falta o está dañado. @param {string} raiz @param {string} sha @returns {Buffer|null} */
export function leerObjeto(raiz, sha) {
  if (!/^[0-9a-f]{64}$/.test(sha)) return null;
  try {
    const b = fs.readFileSync(verificarRuta(raiz, rutaDeObjeto(raiz, sha)));
    return huella(b) === sha ? b : null;
  } catch { return null; }
}

/** El mismo contenido, da igual cuándo se guardó. @param {Inventario} i */
export const huellaDe = (i) => huella(Buffer.from(JSON.stringify(i.archivos.map((a) => [a.ruta, a.sha, process.platform === 'win32' ? 0 : a.modo & 0o111]))));

/** Una línea legible: sin controles ni nada con aspecto de clave. @param {string} t */
const limpiar = (t) => redactarFormatos(t.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()).slice(0, 120);

/** @param {string} raiz */
function numeros(raiz) {
  try { return fs.readdirSync(enVersiones(raiz)).filter((f) => /^\d{6}\.json$/.test(f)).map((f) => Number(f.slice(0, 6))).sort((a, b) => a - b); } catch { return []; }
}
const archivoDe = (/** @type {number} */ n) => `${String(n).padStart(6, '0')}.json`;

/** Un JSON sellado de la carpeta de versiones; null si no existe, está dañado o no lo escribió esta persona en este equipo. @param {string} raiz @param {string} nombre @returns {any} */
export function leerSellado(raiz, nombre) {
  try {
    const { sello, ...datos } = JSON.parse(fs.readFileSync(verificarRuta(raiz, enVersiones(raiz, nombre)), 'utf8'));
    return selloValido({ de: 'versiones', nombre, datos }, sello) ? datos : null;
  } catch { return null; }
}

/** @param {string} raiz @param {string} nombre @param {Record<string, unknown>} datos */
export function escribirSellado(raiz, nombre, datos) {
  escribirArchivo(raiz, enVersiones(raiz, nombre), JSON.stringify({ ...datos, sello: sellar({ de: 'versiones', nombre, datos }) }), 0o600);
}

/** @param {string} raiz @param {number} n @returns {Version|null} */
export function leerVersion(raiz, n) {
  const v = Number.isInteger(n) && n > 0 && n < 1_000_000 ? leerSellado(raiz, archivoDe(n)) : null;
  return v?.v === 1 && v.n === n ? v : null;
}

/** De la más reciente a la más antigua. @param {string} raiz @returns {{ versiones: Version[], ilegibles: number }} */
export function listarVersiones(raiz) {
  const todas = numeros(raiz).reverse().map((n) => leerVersion(raiz, n));
  const versiones = /** @type {Version[]} */ (todas.filter((v) => v !== null));
  return { versiones, ilegibles: todas.length - versiones.length };
}

/**
 * Guarda el estado actual. Quien llama tiene el candado. Si nada cambió desde la última versión no crea otra: devuelve esa.
 * Una vacía solo se guarda si es de Fragua (antes de construir o de volver): sirve para deshacer hasta «no había nada».
 * @param {string} raiz
 * @param {{ tipo: Tipo, descripcion: string, ahora?: Date, conservar?: number[], topes?: Partial<typeof TOPES>, limites?: Partial<typeof import('./alcance.js').LIMITES> }} o
 * @returns {{ version: Version, nueva: boolean }}
 */
export function guardarConCandado(raiz, o) {
  prepararCarpeta(raiz);
  const actual = inventariar(raiz, { guardar: true, limites: o.limites });
  if (o.tipo === 'a_mano' && actual.archivos.length === 0) throw new ErrorSinArchivos(actual.omitidos);
  const ns = numeros(raiz);
  const ultima = ns.length > 0 ? leerVersion(raiz, ns[ns.length - 1]) : null;
  if (ultima && huellaDe(ultima) === huellaDe(actual) && JSON.stringify(ultima.omitidos) === JSON.stringify(actual.omitidos)) return { version: ultima, nueva: false };
  /** @type {Version} */
  const version = { v: 1, n: (ns[ns.length - 1] ?? 0) + 1, ts: (o.ahora ?? new Date()).toISOString(), tipo: o.tipo, descripcion: limpiar(o.descripcion), ...actual };
  escribirSellado(raiz, archivoDe(version.n), version);
  podar(raiz, new Set([version.n, ...(o.conservar ?? [])]), { ...TOPES, ...(o.topes ?? {}) });
  return { version, nueva: true };
}

/** @param {string} raiz @param {Parameters<typeof guardarConCandado>[1]} o */
export function guardarVersion(raiz, o) {
  if (hayVueltaAMedias(raiz)) throw new ErrorVersiones('Hay una vuelta a otra versión sin terminar. Ejecuta fragua versiones para resolverla.');
  if (o.tipo === 'a_mano') { // antes del candado: en una carpeta equivocada no se deja ni .sdd
    const r = recorrer(raiz, { limites: o.limites });
    if (r.excede === null && r.archivos.length === 0) throw new ErrorSinArchivos(r.omitidos);
  }
  const soltar = bloquearVersiones(raiz);
  try { return guardarConCandado(raiz, o); } finally { soltar(); }
}

/** @param {string} raiz */
export const hayVueltaAMedias = (raiz) => fs.existsSync(enVersiones(raiz, 'en-curso.json'));

/** Quita lo que sobra: primero las listas y después los contenidos que ya no usa ninguna. @param {string} raiz @param {Set<number>} conservar @param {typeof TOPES} topes */
function podar(raiz, conservar, topes) {
  let quedan = listarVersiones(raiz).versiones;                       // de reciente a antigua
  for (const v of quedan.slice(0, 2)) conservar.add(v.n);
  const ocupa = () => { const vistos = new Map(quedan.flatMap((v) => v.archivos.map((a) => /** @type {[string, number]} */ ([a.sha, a.tam])))); return [...vistos.values()].reduce((s, t) => s + t, 0); };
  while (quedan.length > topes.maxVersiones || ocupa() > topes.maxBytes) {
    const libres = quedan.filter((v) => !conservar.has(v.n));
    const sobra = libres.filter((v) => v.tipo === 'automatica').pop() ?? libres.pop();
    if (!sobra) break;
    fs.unlinkSync(enVersiones(raiz, archivoDe(sobra.n)));
    quedan = quedan.filter((v) => v !== sobra);
  }
  const usados = new Set(quedan.flatMap((v) => v.archivos.map((a) => a.sha)));
  const objetos = verificarRuta(raiz, enVersiones(raiz, 'objetos'));
  for (const d of fs.readdirSync(objetos, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(objetos, d.name))) if (!usados.has(f)) { try { fs.unlinkSync(path.join(objetos, d.name, f)); } catch { /* en uso: la próxima vez */ } }
  }
}
