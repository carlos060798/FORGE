// @ts-check
/**
 * servidor-estatico.js — Enseña una página en el navegador, solo a este equipo
 *
 * Escucha en 127.0.0.1 y solo sirve archivos de la carpeta de la página. Se niega a dar: lo que empieza por punto (`.sdd`, `.git`,
 * `.env`…), lo que ya está vetado para los modelos (claves, `node_modules`) y las instrucciones de la herramienta de código.
 * La ruta pedida se juzga dos veces: como está escrita y, tras resolver enlaces y nombres cortos de Windows, donde está de verdad.
 * No lista carpetas, no ejecuta nada y no responde a otro nombre que no sea este equipo (evita que una web ajena lea la página
 * apuntando su dominio aquí). Límite: un enlace duro a un archivo de fuera no se distingue de un archivo normal.
 */

import { createServer } from 'node:http';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, join, relative, sep } from 'node:path';
import { esPortable, esVetada } from '../ciclo/protocolo-archivos.js';
import { DESTINOS_DE_LA_HERRAMIENTA } from '../sitio/excluidos.js';

const TIPOS = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
});

/** ¿Se puede enseñar esta ruta relativa (con «/»)? @param {string} rel */
export function sePuedeServir(rel) {
  if (rel === '') return true;
  const partes = rel.split('/');
  if (partes.some((p) => p === '' || p.startsWith('.')) || !esPortable(rel) || esVetada(rel)) return false;
  const { archivos, carpetas } = DESTINOS_DE_LA_HERRAMIENTA;
  const min = rel.toLowerCase();
  return ![...archivos].some((a) => a.toLowerCase() === min) && ![...carpetas].some((c) => min === c.toLowerCase() || min.startsWith(`${c.toLowerCase()}/`));
}

/**
 * El archivo que corresponde a la ruta de una petición, o por qué no.
 * @param {string} raiz  ruta real de la carpeta @param {string} url  tal como llega en la petición
 * @param {string} [prefijo]  la carpeta dentro del proyecto: también cuenta para lo que no se sirve
 * @returns {{ archivo: string, tamano: number } | { ir: string } | null}  `null`: no existe o no se enseña (no se distingue)
 */
export function resolverPeticion(raiz, url, prefijo = '') {
  if (!url.startsWith('/')) return null;
  let ruta;
  // Una sola descodificación: lo que siga llevando un «%2e» es el nombre de un archivo, no una ruta
  try { ruta = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  if (/[\\\p{Cc}]/u.test(ruta)) return null;
  const enCarpeta = ruta.endsWith('/');
  const rel = ruta.replace(/^\//, '').replace(/\/$/, '');
  const completa = (/** @type {string} */ r) => [prefijo, r].filter(Boolean).join('/');
  if (rel !== '' && !sePuedeServir(rel) || !sePuedeServir(completa(rel))) return null;
  try {
    let real = realpathSync.native(join(raiz, ...rel.split('/')));
    const dentro = () => {
      const r = relative(raiz, real);
      return r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r) && sePuedeServir(completa(r.split(sep).join('/')));
    };
    if (!dentro()) return null;
    if (statSync(real).isDirectory()) {
      // Sin la barra final, las rutas relativas de la página apuntarían a la carpeta de arriba
      if (!enCarpeta && rel !== '') return { ir: `/${rel.split('/').map(encodeURIComponent).join('/')}/` };
      real = realpathSync.native(join(real, 'index.html'));
      if (!dentro()) return null;
    } else if (enCarpeta) return null;
    const st = statSync(real);
    return st.isFile() ? { archivo: real, tamano: st.size } : null;
  } catch { return null; }
}

/**
 * @param {{ raiz: string, puertos: number[], prefijo?: string }} o  `puertos`: se prueban en orden; 0 = uno libre cualquiera
 * @returns {Promise<{ url: string, puerto: number, cerrar: () => Promise<void> }>}
 */
export async function servirCarpeta({ raiz, puertos, prefijo = '' }) {
  const real = realpathSync.native(raiz);
  let puerto = 0;
  const servidor = createServer((peticion, respuesta) => {
    const responder = (/** @type {number} */ codigo, /** @type {string} */ texto, /** @type {Record<string, string>} */ mas = {}) => {
      respuesta.writeHead(codigo, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...mas });
      respuesta.end(peticion.method === 'HEAD' ? undefined : texto);
    };
    if (![`127.0.0.1:${puerto}`, `localhost:${puerto}`].includes(String(peticion.headers.host).toLowerCase())) return responder(403, 'Esta página solo se enseña en este equipo.\n');
    if (peticion.method !== 'GET' && peticion.method !== 'HEAD') return responder(405, 'Solo se puede leer.\n', { Allow: 'GET, HEAD' });
    const r = resolverPeticion(real, peticion.url ?? '/', prefijo);
    if (r === null) return responder(404, 'No está en esta página.\n');
    if ('ir' in r) return responder(301, '', { Location: r.ir });
    respuesta.writeHead(200, {
      'Content-Type': TIPOS[extname(r.archivo).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': r.tamano,
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin', 'Referrer-Policy': 'no-referrer',
    });
    if (peticion.method === 'HEAD' || r.tamano === 0) return respuesta.end();
    // `end`: si el archivo crece mientras se envía, no se pasa de lo anunciado
    const lectura = createReadStream(r.archivo, { end: r.tamano - 1 });
    lectura.on('error', () => respuesta.destroy());
    respuesta.on('close', () => lectura.destroy());
    lectura.pipe(respuesta);
  });
  for (const [i, p] of puertos.entries()) {
    try {
      await new Promise((bien, mal) => { servidor.once('error', mal); servidor.listen({ host: '127.0.0.1', port: p, exclusive: true }, () => { servidor.off('error', mal); bien(undefined); }); });
      break;
    } catch (e) {
      if (i === puertos.length - 1 || !['EADDRINUSE', 'EACCES'].includes(/** @type {any} */ (e).code)) throw e;
    }
  }
  puerto = /** @type {import('node:net').AddressInfo} */ (servidor.address()).port;
  return {
    url: `http://127.0.0.1:${puerto}/`, puerto,
    cerrar: () => new Promise((fin) => { servidor.close(() => fin()); servidor.closeAllConnections(); }),
  };
}
