// @ts-check
/**
 * copia/cambios.js — Qué cambió en la copia y qué chocaría al traerlo (spec 2026-12-29-construir-en-una-copia).
 *
 * Al crear la copia se anota la huella de cada archivo (`inicio.json`, sellado). «Cambió» es no ser ya ese contenido; así no
 * hace falta que Git compare, que ejecutaría filtros. Los finales de línea no cuentan: en Windows es normal que la carpeta de
 * la persona tenga unos y la copia otros.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { sellar, selloValido } from '../ciclo/sello.js';
import { recorrer, secretosDe } from '../versiones/alcance.js';
import { ErrorCopia, carpetaDe } from './raiz.js';

/** @typedef {{ ruta: string, tipo: 'nuevo'|'cambiado'|'borrado' }} Cambio */
/** @typedef {Record<string, string>} Inicio  ruta: huella */

const huella = (/** @type {Buffer} */ b) => createHash('sha256').update(b).digest('hex');
const esTexto = (/** @type {Buffer} */ b) => !b.includes(0);
/** Sin que cuenten los finales de línea. @param {Buffer} b */
export const huellaSinFinales = (b) => huella(esTexto(b) && b.includes('\r\n') ? Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1') : b);

/** Lo que hay en esa ruta: su contenido, null si no hay nada, 'otro' si no es un archivo normal. @param {string} raiz @param {string} ruta @returns {Buffer|null|'otro'} */
export function contenidoDe(raiz, ruta) {
  const partes = ruta.split('/');
  for (let i = 1; i <= partes.length; i++) {
    const abs = path.join(raiz, ...partes.slice(0, i));
    let st;
    try { st = fs.lstatSync(abs); } catch (e) {
      if (['ENOENT', 'ENOTDIR'].includes(/** @type {any} */ (e).code)) return null;
      throw e;
    }
    if (st.isSymbolicLink()) return 'otro';
    if (i === partes.length) return st.isFile() ? fs.readFileSync(abs) : 'otro';
    if (!st.isDirectory()) return 'otro';
  }
  return null;
}

/** @param {string} codigo */
function mirar(codigo) {
  const r = recorrer(codigo);
  if (r.excede !== null) throw new ErrorCopia(`El proyecto ${r.excede}: es demasiado grande para construir en una copia. Construye en tu carpeta: fragua run --sin-copia.`);
  return r;
}

/** Anota cómo es la copia recién creada. @param {string} id @param {string} codigo */
export function anotarInicio(id, codigo) {
  /** @type {Inicio} */ const archivos = {};
  for (const { ruta } of mirar(codigo).archivos) archivos[ruta] = huellaSinFinales(fs.readFileSync(path.join(codigo, ruta)));
  fs.writeFileSync(path.join(carpetaDe(id), 'inicio.json'), JSON.stringify({ archivos, sello: sellar({ de: 'copia-inicio', id, archivos }) }), { encoding: 'utf8', mode: 0o600 });
}

/** @param {string} id @returns {Inicio} */
function leerInicio(id) {
  try {
    const { archivos, sello } = JSON.parse(fs.readFileSync(path.join(carpetaDe(id), 'inicio.json'), 'utf8'));
    if (selloValido({ de: 'copia-inicio', id, archivos }, sello)) return archivos;
  } catch { /* se dice abajo */ }
  throw new ErrorCopia('No se sabe cómo empezó la copia: falta su lista de archivos o está dañada. No se cambia nada.\n  Qué hacer: mira la rama de la copia con Git, o ciérrala con fragua copia descartar.');
}

/**
 * @param {import('./raiz.js').Copia} c
 * @returns {{ cambios: Cambio[], sueltos: { ruta: string, motivo: string }[], inicio: Inicio }}
 *   `sueltos`: lo que hay en la copia y no se trae solo (claves, bases de datos, ignorados, archivos enormes)
 */
export function cambiosDeLaCopia(c) {
  const inicio = leerInicio(c.ficha.id);
  const r = mirar(c.codigo);
  const hay = new Set(r.archivos.map((a) => a.ruta));
  /** @type {Cambio[]} */ const cambios = [];
  for (const { ruta } of r.archivos) {
    if (!(ruta in inicio)) cambios.push({ ruta, tipo: 'nuevo' });
    else if (huellaSinFinales(fs.readFileSync(path.join(c.codigo, ruta))) !== inicio[ruta]) cambios.push({ ruta, tipo: 'cambiado' });
  }
  for (const ruta of Object.keys(inicio)) if (!hay.has(ruta) && contenidoDe(c.codigo, ruta) === null) cambios.push({ ruta, tipo: 'borrado' });
  const sueltos = r.omitidos.filter((o) => ['entorno', 'secreto', 'datos', 'ignorado', 'grande', 'enlace'].includes(o.clase) && !deGit(c, o.ruta)).map(({ ruta, motivo }) => ({ ruta, motivo }));
  return { cambios: cambios.sort((a, b) => (a.ruta < b.ruta ? -1 : 1)), sueltos, inicio };
}

/** Venía de Git al crear la copia: no se pierde nada al borrarla. @param {import('./raiz.js').Copia} c @param {string} ruta */
const deGit = (c, ruta) => (c.ficha.deGit ?? []).some((r) => r === ruta || r.startsWith(`${ruta}/`));

/**
 * Compara, archivo a archivo, la carpeta de la persona con la copia.
 * @param {import('./raiz.js').Copia} c
 * @returns {{ cambios: Cambio[], aplicar: Cambio[], yaEstan: string[], choques: { ruta: string, porque: string }[], sueltos: { ruta: string, motivo: string }[] }}
 */
export function compararConLaCarpeta(c) {
  const { cambios, sueltos, inicio } = cambiosDeLaCopia(c);
  /** @type {Cambio[]} */ const aplicar = [];
  /** @type {string[]} */ const yaEstan = [];
  /** @type {{ ruta: string, porque: string }[]} */ const choques = [];
  for (const k of cambios) {
    const tuyo = contenidoDe(c.ficha.proyecto, k.ruta);
    const suyo = k.tipo === 'borrado' ? null : /** @type {Buffer} */ (contenidoDe(c.codigo, k.ruta));
    if (tuyo === 'otro') choques.push({ ruta: k.ruta, porque: 'en tu carpeta hay ahí un enlace o una carpeta' });
    else if (tuyo === null && suyo === null) yaEstan.push(k.ruta);
    else if (tuyo !== null && suyo !== null && huellaSinFinales(tuyo) === huellaSinFinales(suyo)) yaEstan.push(k.ruta);
    else if (k.tipo === 'nuevo' ? tuyo === null : tuyo !== null && huellaSinFinales(tuyo) === inicio[k.ruta]) aplicar.push(k);
    else choques.push({ ruta: k.ruta, porque: tuyo === null ? 'tú lo has borrado y en la copia cambió' : k.tipo === 'nuevo' ? 'tú también lo has creado, con otro contenido' : k.tipo === 'borrado' ? 'tú lo has cambiado y en la copia se borró' : 'lo habéis cambiado los dos' });
  }
  return { cambios, aplicar, yaEstan, choques, sueltos };
}

/** Los nuevos o cambiados con algo que parece una clave: no van a la rama. @param {import('./raiz.js').Copia} c @param {Cambio[]} cambios */
export const conClaves = (c, cambios) => cambios.filter((k) => k.tipo !== 'borrado' && secretosDe(fs.readFileSync(path.join(c.codigo, k.ruta))).length > 0).map((k) => k.ruta);
