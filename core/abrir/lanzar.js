// @ts-check
/**
 * lanzar.js — Arranca el programa del proyecto en el equipo de la persona, espera a que responda y lo cierra entero
 *
 * Quien llama ya enseñó la orden y tiene la confirmación de la persona: aquí no se pregunta. El programa corre SIN aislamiento, con
 * un entorno sin variables que parezcan credenciales (la misma lista que las pruebas en el equipo); las suyas, las lee él de su
 * `.env`. Al terminar por cualquier vía se cierra todo su árbol de procesos, como con las pruebas en el equipo.
 */

import { spawn } from 'node:child_process';
import * as http from 'node:http';
import * as https from 'node:https';
import * as net from 'node:net';
import { existsSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { buscarPrograma, entornoDeFiar } from '../programas.js';
import { activarEntorno, anotarEnMarcha, entornoSinCredenciales, lineaDeWindows, terminarArbol } from '../sandbox/runner-local.js';
import { dividirComando } from '../sandbox/sandbox-runner.js';
import { direccionLocal } from './como-abrir.js';

const WINDOWS = process.platform === 'win32';
export const ESPERA_ARRANQUE_MS = 90_000;

/** Quita los colores y movimientos de cursor de lo que escribe el programa. @param {string} t */
export const sinEscapes = (t) => t.replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '').replace(/\u001b(?:\[[0-?]*[ -/]*[@-~]|[@-Z\\-_])/g, '').replace(/[^\P{Cc}\t\n]/gu, '');

/** Las direcciones de este equipo que anuncia una línea del programa. @param {string} linea @returns {string[]} */
export function direccionesEn(linea) {
  const escritas = [...linea.matchAll(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(?::\d{1,5})?(?:\/[\w\-./~]*)?/gi)].map((m) => direccionLocal(m[0]));
  const puerto = escritas.length > 0 ? null : /\b(?:port|puerto)\b[\s:=#]*(\d{2,5})\b/i.exec(linea)?.[1];
  if (puerto) escritas.push(direccionLocal(`http://localhost:${puerto}`));
  return /** @type {string[]} */ (escritas.filter((d) => d !== null));
}

/** El código con el que contesta una dirección, o null si no contesta. @param {string} url @returns {Promise<number|null>} */
export function preguntar(url) {
  return new Promise((fin) => {
    const cliente = url.startsWith('https:') ? https : http;
    // Un certificado hecho en casa es lo normal en local; solo se pregunta a este equipo y no se envía nada
    const p = cliente.get(url, { timeout: 5_000, rejectUnauthorized: false, headers: { accept: 'text/html,*/*' } }, (r) => { r.destroy(); fin(r.statusCode ?? null); });
    p.on('timeout', () => p.destroy());
    p.on('error', () => fin(null));
  });
}

/** @param {number} puerto @param {string} equipo */
const libreEn = (puerto, equipo) => new Promise((fin) => {
  const s = net.createServer();
  s.once('error', (/** @type {any} */ e) => fin(e.code === 'EADDRNOTAVAIL' || e.code === 'EAFNOSUPPORT')); // sin IPv6 no hay nada que ocupar
  s.listen({ port: puerto, host: equipo, exclusive: true }, () => s.close(() => fin(true)));
});

/** El primero que nadie usa, en IPv4 y en IPv6. @param {number[]} puertos */
export async function puertoLibre(puertos) {
  for (const p of puertos) if (await libreEn(p, '127.0.0.1') && await libreEn(p, '::1')) return p;
  return null;
}

/**
 * Qué se ejecuta exactamente. Un programa por su nombre sale del PATH de confianza; por su ruta, de dentro del proyecto. Si el
 * proyecto tiene su entorno de Python, se usa el suyo.
 * @param {string} orden @param {string} cwd
 * @returns {{ ok: true, ejecutable: string, argumentos: string[], literal: boolean, env: Record<string, string>, entorno: string|null } | { ok: false, motivo: string }}
 */
export function prepararOrden(orden, cwd) {
  let partes;
  try { partes = dividirComando(orden); } catch { return { ok: false, motivo: 'La orden de arranque lleva una comilla sin cerrar o un operador (&&, |, ;, >): tiene que ser una sola orden.' }; }
  if (partes.length === 0) return { ok: false, motivo: 'La orden de arranque está vacía.' };
  const { CI: _ci, ...limpio } = entornoSinCredenciales(entornoDeFiar(cwd), '');
  /** @type {Record<string, string>} */ let env = { ...limpio, BROWSER: 'none' }; // el navegador lo abre Fragua, una vez
  const entorno = ['.venv', 'venv'].map((n) => join(cwd, n)).find((d) => existsSync(join(d, 'pyvenv.cfg'))) ?? null;
  if (entorno) env = activarEntorno(env, entorno);
  const nombre = partes[0];
  if (/[\\/]/.test(nombre)) {
    const r = relative(resolve(cwd), resolve(cwd, nombre));
    if (isAbsolute(r) || r === '..' || r.startsWith(`..${sep}`)) return { ok: false, motivo: `«${nombre}» está fuera del proyecto.` };
  }
  const noEsta = { ok: /** @type {const} */ (false), motivo: `No se encuentra «${nombre}» en tu equipo.` };
  if (WINDOWS) {
    const l = lineaDeWindows(partes, env, cwd);
    if (l.ok === false) return l.causa === 'no_esta' ? noEsta : { ok: false, motivo: 'La orden de arranque lleva comillas o % que no se pueden pasar con seguridad en Windows.' };
    return { ok: true, ejecutable: l.ejecutable, argumentos: l.argumentos, literal: l.literal, env, entorno };
  }
  const propio = entorno === null ? '' : join(entorno, 'bin', nombre);
  const ejecutable = /\//.test(nombre) ? resolve(cwd, nombre) : propio && existsSync(propio) ? propio : buscarPrograma(nombre, { proyecto: cwd });
  if (ejecutable === null || !existsSync(ejecutable)) return noEsta;
  return { ok: true, ejecutable, argumentos: partes.slice(1), literal: false, env, entorno };
}

/**
 * @param {{ cwd: string, preparada: Extract<ReturnType<typeof prepararOrden>, { ok: true }>, puerto: number, direccion: string|null,
 *   escribir: (linea: string) => void, esperaMs?: number }} o  `puerto`: el que se le propone en PORT; `direccion`: la declarada, si la hay
 * @returns {{ listo: Promise<{ ok: true, url: string, codigo: number } | { ok: false, causa: 'termino'|'tiempo'|'cerrado'|'no_arranca', codigo?: number|null, detalle?: string }>,
 *   fin: Promise<number|null>, cerrar: () => void }}
 */
export function lanzarPrograma(o) {
  const { ejecutable, argumentos, literal, env } = o.preparada;
  const hijo = spawn(ejecutable, argumentos, {
    cwd: o.cwd, env: { ...env, PORT: String(o.puerto) }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, windowsVerbatimArguments: literal, detached: !WINDOWS,
  });
  // Atiende también el cierre de la ventana y las señales: el programa no se queda suelto
  const marcha = hijo.pid ? anotarEnMarcha(hijo.pid) : null;
  let cerrado = false;
  let error = '';
  let terminado = false;
  /** @type {string[]} */ const anunciadas = [];
  for (const flujo of [hijo.stdout, hijo.stderr]) {
    const lector = new StringDecoder('utf8');
    let resto = '';
    const linea = (/** @type {string} */ l) => {
      const t = sinEscapes(l.replace(/\r/g, '')).slice(0, 2_000);
      if (t.trim() !== '') o.escribir(t);
      for (const d of direccionesEn(t)) if (!anunciadas.includes(d) && anunciadas.length < 10) anunciadas.push(d);
    };
    flujo.on('data', (d) => {
      const lineas = (resto + lector.write(d)).split('\n');
      resto = (lineas.pop() ?? '').slice(-10_000);
      lineas.forEach(linea);
    });
    flujo.on('end', () => linea(resto));
  }
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    if (hijo.pid && marcha && !marcha.proceso.cortado) { marcha.proceso.cortado = true; terminarArbol(hijo.pid, o.cwd); }
  };
  /** @type {Promise<number|null>} */
  const fin = new Promise((resolver) => {
    const acabar = (/** @type {number|null} */ c) => {
      if (terminado) return;
      terminado = true;
      // Lo que dejó en su grupo no debe seguir vivo (en Windows el árbol ya no se recorre sin el padre)
      if (hijo.pid && !WINDOWS) { try { process.kill(-hijo.pid, 'SIGKILL'); } catch { /* no queda nadie */ } }
      marcha?.soltar();
      hijo.stdout.destroy();
      hijo.stderr.destroy();
      resolver(c);
    };
    hijo.on('error', (e) => { error = e.message; acabar(null); });
    hijo.on('close', (c) => acabar(c));
    // Un nieto con las tuberías abiertas retrasaría `close` sin límite
    hijo.on('exit', (c) => setTimeout(() => acabar(c), 2_000).unref());
  });
  const listo = (async () => {
    const limite = Date.now() + (o.esperaMs ?? ESPERA_ARRANQUE_MS);
    while (true) {
      if (cerrado) return /** @type {const} */ ({ ok: false, causa: 'cerrado' });
      if (terminado) return error ? /** @type {const} */ ({ ok: false, causa: 'no_arranca', detalle: error }) : /** @type {const} */ ({ ok: false, causa: 'termino', codigo: hijo.exitCode });
      // Con una dirección declarada solo vale esa; si no, el puerto que se le propuso o lo que él mismo anuncie
      for (const url of o.direccion ? [o.direccion] : [`http://localhost:${o.puerto}/`, ...anunciadas]) {
        const codigo = await preguntar(url);
        if (codigo !== null && !terminado && !cerrado) return /** @type {const} */ ({ ok: true, url, codigo });
      }
      if (Date.now() >= limite) return /** @type {const} */ ({ ok: false, causa: 'tiempo' });
      await Promise.race([fin, new Promise((r) => setTimeout(r, 250))]);
    }
  })();
  return { listo, fin, cerrar };
}
