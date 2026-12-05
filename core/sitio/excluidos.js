// @ts-check
/**
 * sitio/excluidos.js — Qué escribe la instalación en la raíz de un proyecto y cuándo deja de poder apartarse
 * (spec 2026-12-06-sitio-sin-archivos-de-la-herramienta).
 *
 * Los destinos salen de los perfiles de herramientas: añadir una herramienta no obliga a tocar aquí. PURO: no lee archivos.
 */

import * as path from 'node:path';
import { PERFILES } from '../enrutador/perfiles.js';
import { analizarHtml } from './html.js';

/** Carpetas que también usan otras cosas del proyecto: de ellas solo se aparta lo que la instalación escribe, nunca entera. */
const COMPARTIDAS = new Set(['.github', '.vscode']);

/** Extensiones que son un programa o una página: se cuentan aparte en lo excluido. */
export const EXT_PROGRAMA = new Set(['.html', '.htm', '.xhtml', '.svg', '.js', '.mjs', '.cjs', '.wasm', '.php', '.py', '.sh', '.ps1', '.cmd', '.bat', '.exe']);

/** @returns {{ carpetas: Set<string>, archivos: Set<string> }} rutas relativas a la raíz del proyecto */
function destinos() {
  /** @type {Set<string>} */ const carpetas = new Set(['.forge-ui']);
  /** @type {Set<string>} */ const archivos = new Set();
  const apuntar = (/** @type {string|null|undefined} */ ruta, /** @type {boolean} */ esCarpeta) => {
    if (!ruta) return;
    const [primera, ...resto] = ruta.split('/');
    if (resto.length > 0 && primera.startsWith('.') && !COMPARTIDAS.has(primera)) carpetas.add(primera);
    else if (esCarpeta) carpetas.add(ruta);
    else if (resto.length > 0) carpetas.add(path.posix.dirname(ruta));
    else archivos.add(ruta);
  };
  for (const p of Object.values(PERFILES)) {
    for (const c of [p.skills.proyecto, p.comandos.carpeta, p.agentes.carpeta, p.copiaDelGuardian]) apuntar(c, true);
    for (const a of [p.hooks?.archivo, p.mcp?.archivo, p.instrucciones.archivo, p.instrucciones.puente?.archivo, ...p.archivosExtra.map((x) => x.destino)]) apuntar(a, false);
  }
  return { carpetas, archivos };
}

export const DESTINOS_DE_LA_HERRAMIENTA = destinos();

/** Extensiones de texto en las que se busca una ruta escrita (la prosa en Markdown no carga nada). */
const EXT_QUE_CARGAN = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.webmanifest']);
const escapar = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * ¿Cuáles de las rutas apartadas usa este archivo? Se miran los enlaces de las páginas ya resueltos y, además, cualquier ruta
 * escrita entre comillas o como valor (programas, estilos, dirección base). Ante la duda responde que sí: el resultado es
 * revisar más, nunca menos.
 * @param {string[]} rutas  apartadas; las carpetas terminan en `/`
 * @param {string} rel  archivo que se mira @param {string} ext @param {string} texto
 * @returns {string[]}
 */
export function referenciasA(rutas, rel, ext, texto) {
  if (rutas.length === 0 || !EXT_QUE_CARGAN.has(ext)) return [];
  /** @type {string[]} */ const resueltos = [];
  if (ext === '.html' || ext === '.htm') {
    for (const e of analizarHtml(texto).enlaces) {
      let v = e.valor.trim().split('#')[0].split('?')[0];
      try { v = decodeURIComponent(v); } catch { /* se mira tal cual */ }
      if (v !== '' && !/^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|\/)/.test(v)) resueltos.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), v)));
    }
  }
  return rutas.filter((ruta) => {
    const carpeta = ruta.endsWith('/');
    if (resueltos.some((d) => (carpeta ? `${d}/`.startsWith(ruta) : d === ruta))) return true;
    const fin = carpeta ? '' : '(?=["\'`)?#\\s>])';
    return new RegExp(`["'\`(=]\\s*(?:\\.{0,2}/)*${escapar(ruta)}${fin}`, 'i').test(texto);
  });
}
