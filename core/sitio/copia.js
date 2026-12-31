// @ts-check
/**
 * sitio/copia.js — Copia de seguridad del sitio antes de un cambio (spec 2026-11-29-camino-ligero-sitio-estatico, RF-006).
 *
 * La copia va a `.sdd/sitio/copias/<id>/`, sin sobrescribir y sin seguir enlaces. No copia lo que no es del sitio
 * (`.sdd`, `.git`, `node_modules`) ni archivos de credenciales ni archivos de texto con aspecto de secreto: una copia no
 * debe duplicar un secreto (constitución: ningún secreto en copias de trabajo). Lo que se omite se dice.
 * No publica ni borra nada.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { crearArchivo, crearDirectorio } from '../escritura-segura.js';
import { CARPETAS_AJENAS, EXT_TEXTO, LIMITES_POR_DEFECTO, ErrorSitio, contieneSecreto, esArchivoSensible, resolverSitio } from './comprobar.js';

export const DIRECTORIO_COPIAS = '.sdd/sitio/copias';
/** Al lado, una nota por copia: de qué carpeta era y qué se dejó fuera. La necesita `fragua volver` para no quitar lo que no se copió. */
export const DIRECTORIO_NOTAS = '.sdd/sitio/notas-de-copias';

/**
 * @param {string} raiz
 * @param {{ sitio?: string, ahora?: () => Date }} [opciones]
 * @returns {{ ok: true, carpeta: string, archivos: number, omitidos: { archivo: string, motivo: string }[] } | { ok: false, error: string }}
 */
export function copiaDeSeguridad(raiz, opciones = {}) {
  let base;
  try { ({ real: base } = resolverSitio(raiz, opciones.sitio ?? '.')); } catch (e) {
    return { ok: false, error: e instanceof ErrorSitio ? e.message : `No se pudo preparar la copia: ${e instanceof Error ? e.message : String(e)}` };
  }
  const sello = (opciones.ahora ?? (() => new Date()))().toISOString().replace(/[-:.]/g, '').replace('T', '-').slice(0, 15);
  const carpeta = `${DIRECTORIO_COPIAS}/${sello}-${randomBytes(4).toString('hex')}`;
  /** @type {{ archivo: string, motivo: string }[]} */ const omitidos = [];
  /** @type {string[]} */ const aCopiar = [];
  let bytes = 0;
  let excedido = null;
  const recorrer = (/** @type {string} */ dir) => {
    for (const ent of fs.readdirSync(path.join(base, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const rel = dir === '' ? ent.name : `${dir}/${ent.name}`;
      if (ent.isDirectory()) { if (!CARPETAS_AJENAS.has(ent.name)) recorrer(rel); continue; }
      if (ent.isSymbolicLink()) { omitidos.push({ archivo: rel, motivo: 'es un enlace del sistema de archivos: no se sigue' }); continue; }
      if (!ent.isFile()) continue;
      if (esArchivoSensible(ent.name)) { omitidos.push({ archivo: rel, motivo: 'es un archivo de credenciales o de entorno: no se copia' }); continue; }
      const tam = fs.statSync(path.join(base, rel)).size;
      bytes += tam;
      if (aCopiar.length >= LIMITES_POR_DEFECTO.maxArchivos || bytes > LIMITES_POR_DEFECTO.maxBytesTotal) { excedido = 'El sitio es demasiado grande para una copia automática.'; return; }
      aCopiar.push(rel);
    }
  };
  try {
    recorrer('');
    if (excedido) return { ok: false, error: excedido };
    crearDirectorio(raiz, path.join(raiz, ...carpeta.split('/')));
    let copiados = 0;
    for (const rel of aCopiar) {
      const buf = fs.readFileSync(path.join(base, rel));
      if (EXT_TEXTO.has(path.posix.extname(rel).toLowerCase()) && buf.length <= LIMITES_POR_DEFECTO.maxBytesTexto && contieneSecreto(buf.toString('utf8'))) {
        omitidos.push({ archivo: rel, motivo: 'parece contener un secreto: no se copia' });
        continue;
      }
      crearDirectorio(raiz, path.join(raiz, ...carpeta.split('/'), ...path.posix.dirname(rel).split('/').filter((x) => x !== '.')));
      if (!crearArchivo(raiz, path.join(raiz, ...carpeta.split('/'), ...rel.split('/')), buf)) throw new Error(`ya existía ${rel} en la copia`);
      copiados++;
    }
    const nota = { sitio: path.relative(fs.realpathSync(raiz), base).split(path.sep).join('/') || '.', omitidos: omitidos.map((x) => x.archivo) };
    crearArchivo(raiz, path.join(raiz, ...DIRECTORIO_NOTAS.split('/'), `${path.posix.basename(carpeta)}.json`), JSON.stringify(nota));
    return { ok: true, carpeta, archivos: copiados, omitidos };
  } catch (e) {
    try { fs.rmSync(path.join(raiz, ...carpeta.split('/')), { recursive: true, force: true }); } catch { /* la copia a medias es nuestra */ }
    return { ok: false, error: `No se pudo hacer la copia: ${e instanceof Error ? e.message : String(e)}` };
  }
}
