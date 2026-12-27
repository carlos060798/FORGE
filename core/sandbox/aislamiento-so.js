// @ts-check
/**
 * aislamiento-so.js — Nivel `aislado-so`: aislamiento de sistema operativo, sin contenedor.
 *
 * Diseño: spec 2026-12-02-aislamiento-sin-docker (borrador) y ADR-47 (propuesta); alcance declarado en la spec
 * 2026-12-04-aislamiento-so-declarado; implementación: spec 2026-12-06-agnosticismo-y-contexto-medible, CA-007 (ADR-78,
 * propuesta). Se pide con `sandbox.runtime: aislado-so` y solo si el usuario lo autoriza (FRAGUA_RUNTIMES_PERMITIDOS).
 *
 *   Linux   bubblewrap (`bwrap`): espacios de nombres nuevos (sin red), raíz vacía con SOLO las carpetas del sistema de
 *           lectura, la copia de trabajo de escritura en /trabajo, /tmp en memoria, entorno vaciado. La carpeta personal,
 *           el proyecto real y el estado del usuario (la clave HMAC) no se montan: no existen dentro.
 *   macOS   `sandbox-exec` con un perfil que deniega la red, toda escritura fuera de la copia y la lectura de la carpeta
 *           personal y del estado del usuario (salvo la copia, node y las dependencias del proyecto). `sandbox-exec` está
 *           marcado como obsoleto por Apple, aunque sigue presente.
 *   Windows NO SOPORTADO: no hay un mecanismo equivalente sin instalar nada con elevación; se dice y no se ejecuta nada.
 *
 * Antes de las pruebas, unas sondas DENTRO del mismo aislamiento comprueban que no hay red, que no se escribe fuera de la
 * copia, que no se lee la carpeta personal y que dentro sí se escribe. Una sonda que falla o no se puede ejecutar detiene
 * la ejecución (fallo de infraestructura): nunca se sigue sin aislamiento.
 *
 * Lo que NO garantiza (por eso nunca da G2, core/modos/garantia.js): comparte kernel, no limita CPU, memoria ni procesos,
 * y el código puede leer carpetas del sistema (/usr, /etc en Linux; casi todo salvo la carpeta personal en macOS).
 * `srt` (el paquete externo de la spec de diseño) sigue sin implementar: pedirlo detiene la orden con salida 4.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { buscarPrograma } from '../programas.js';

/** Valor de `sandbox.runtime` que pide este nivel. */
export const MECANISMO_AISLADO_SO = 'aislado-so';

/** Valores de `sandbox.runtime` que nombran un mecanismo de sistema operativo, no un runtime de Docker. */
export const MECANISMOS_SO = Object.freeze(['srt', MECANISMO_AISLADO_SO]);

/**
 * AY-08 (decisión 9 del plan de mejoras): `aislado-so` no tiene soporte por ahora. Se avisa al elegirlo, sin
 * bloquear, para no romper a quien ya lo usa.
 */
export const AVISO_AISLADO_SO_SIN_PROBAR = 'sandbox.runtime: aislado-so está sin probar: no usar. No se ha ejecutado de punta a punta en Linux ni en macOS y no tiene soporte; usa Docker (quita sandbox.runtime) si necesitas aislamiento con garantías.';

/** Lo que `aislado-so` NO garantiza (CA-001-03 de la spec de diseño). */
export const LIMITES_AISLADO_SO = Object.freeze({
  es: 'aislamiento de sistema operativo: comparte kernel con el equipo, no tiene límites de recursos y el código puede leer carpetas del sistema fuera de la copia (no la carpeta personal)',
  en: 'operating-system isolation: shares the kernel with the machine, has no resource limits and code can read system folders outside the copy (not the home folder)',
});

/** @param {string|undefined} runtime */
export function esMecanismoSo(runtime) {
  return typeof runtime === 'string' && MECANISMOS_SO.includes(runtime);
}

/** @param {string} runtime */
export function errorAislamientoSoNoDisponible(runtime) {
  return `sandbox.runtime pide "${runtime}", un aislamiento de sistema operativo (nivel aislado-so, sin contenedor). Esta versión de Fragua no lo implementa todavía ` +
    `(diseño: spec 2026-12-02-aislamiento-sin-docker, en borrador): no se ejecutó nada, ni con Docker ni sin aislamiento. ` +
    'Para usar el contenedor, quita sandbox.runtime de .sdd/sdd.config.yaml. ' +
    `/ sandbox.runtime asks for "${runtime}", an operating-system isolation (aislado-so level, no container). This Fragua version does not implement it yet: ` +
    'nothing was run, neither with Docker nor without isolation. To use the container, remove sandbox.runtime from .sdd/sdd.config.yaml.';
}

// ── Disponibilidad ──────────────────────────────────────────────────────────

/**
 * Ruta de un programa en el PATH, o null. Nunca uno que venga con el proyecto: es el que aísla lo demás.
 * @param {string} nombre @param {NodeJS.ProcessEnv} [env] @param {string} [proyecto]
 */
export function buscarBinario(nombre, env = process.env, proyecto = undefined) {
  return buscarPrograma(nombre, { env, proyecto });
}

/**
 * ¿Hay aislamiento de sistema operativo en esta plataforma? Nunca simula: lo que no existe se dice.
 * @param {{ plataforma?: string, existe?: (nombre: string) => string|null, proyecto?: string }} [o]
 * @returns {{ ok: true, mecanismo: 'bwrap'|'sandbox-exec', binario: string } | { ok: false, error: string }}
 */
export function comprobarAisladoSo(o = {}) {
  const plataforma = o.plataforma ?? process.platform;
  const existe = o.existe ?? ((/** @type {string} */ n) => buscarBinario(n, process.env, o.proyecto));
  const nada = 'No se ejecutó nada, ni con Docker ni sin aislamiento.';
  if (plataforma === 'win32') {
    return { ok: false, error: `El nivel aislado-so (sandbox.runtime: ${MECANISMO_AISLADO_SO}) no está soportado en Windows: no hay un mecanismo equivalente sin instalar nada con permisos de administrador. ${nada} Usa Docker (quita sandbox.runtime de .sdd/sdd.config.yaml) o, si lo eliges en tu especificación, pruebas en tu equipo sin aislamiento.` };
  }
  if (plataforma === 'linux') {
    const binario = existe('bwrap');
    if (!binario) return { ok: false, error: `El nivel aislado-so necesita bubblewrap (programa «bwrap») y no está instalado. Instálalo con el gestor de paquetes de tu distribución (paquete «bubblewrap»). ${nada}` };
    return { ok: true, mecanismo: 'bwrap', binario };
  }
  if (plataforma === 'darwin') {
    const binario = existe('sandbox-exec') ?? (fs.existsSync('/usr/bin/sandbox-exec') ? '/usr/bin/sandbox-exec' : null);
    if (!binario) return { ok: false, error: `El nivel aislado-so necesita «sandbox-exec», que no se encuentra en este macOS. ${nada}` };
    return { ok: true, mecanismo: 'sandbox-exec', binario };
  }
  return { ok: false, error: `El nivel aislado-so no está soportado en «${plataforma}» (solo Linux con bubblewrap y macOS). ${nada}` };
}

// ── Argumentos (puros) ──────────────────────────────────────────────────────

/** @param {string} ruta */
function rutaSegura(ruta) {
  if (typeof ruta !== 'string' || !(path.posix.isAbsolute(ruta) || path.win32.isAbsolute(ruta)) || /[\0\r\n]/.test(ruta)) throw new Error(`aislado-so: ruta no válida: ${JSON.stringify(ruta)}`);
  return ruta;
}

/**
 * Entorno mínimo de las pruebas aisladas: no hereda NADA del usuario (ni claves ni rutas de su carpeta personal).
 * @param {{ home: string, tmp: string, binarios: string[] }} o
 */
export function entornoAislado(o) {
  return {
    PATH: [...o.binarios, '/usr/local/bin', '/usr/bin', '/bin'].join(':'),
    HOME: o.home, TMPDIR: o.tmp, CI: 'true', LANG: 'C.UTF-8',
  };
}

/** Carpetas del sistema que se montan de solo lectura en Linux (las que no existan se omiten). */
export const SISTEMA_LINUX = Object.freeze(['/usr', '/bin', '/sbin', '/lib', '/lib32', '/lib64', '/etc']);

/**
 * Orden de bubblewrap. No se monta la raíz entera: solo el sistema, node y las dependencias, de lectura.
 * @param {{ copia: string, partes: string[], nodePrefijo: string, nodeModules: string|null, env: Record<string, string>, binario?: string }} o
 */
export function argvBwrap(o) {
  const copia = rutaSegura(o.copia);
  const a = [o.binario ?? 'bwrap', '--unshare-all', '--die-with-parent', '--new-session', '--clearenv'];
  for (const d of SISTEMA_LINUX) a.push('--ro-bind-try', d, d);
  const prefijo = rutaSegura(o.nodePrefijo);
  if (prefijo !== '/' && !SISTEMA_LINUX.some((d) => prefijo === d || prefijo.startsWith(d + '/'))) a.push('--ro-bind', prefijo, prefijo);
  if (o.nodeModules) a.push('--ro-bind', rutaSegura(o.nodeModules), '/node_modules');
  a.push('--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp', '--bind', copia, '/trabajo', '--chdir', '/trabajo');
  for (const [k, v] of Object.entries(o.env)) a.push('--setenv', k, v);
  a.push('--', ...o.partes);
  return a;
}

/** @param {string} ruta */
const cadenaSbpl = (ruta) => `"${rutaSegura(ruta).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/**
 * Perfil de `sandbox-exec`. En este lenguaje gana la ÚLTIMA regla que coincide: primero las denegaciones amplias y
 * después las excepciones.
 * @param {{ copia: string, home: string, estadoUsuario: string|null, lecturas: string[] }} o
 */
export function perfilSandboxExec(o) {
  const copia = cadenaSbpl(o.copia);
  const lecturas = o.lecturas.map(cadenaSbpl);
  // Para resolver rutas hace falta ver los datos básicos (no el contenido) de las carpetas que llevan a la copia
  const ancestros = [];
  for (let d = path.posix.dirname(o.copia); d !== '/' && d.length > 1; d = path.posix.dirname(d)) ancestros.push(cadenaSbpl(d));
  return [
    '(version 1)',
    '(allow default)',
    '(deny network*)',
    '(deny file-write*)',
    `(allow file-write* (subpath ${copia}) (subpath "/dev"))`,
    `(deny file-read* (subpath ${cadenaSbpl(o.home)}))`,
    ...(o.estadoUsuario ? [`(deny file-read* (subpath ${cadenaSbpl(o.estadoUsuario)}))`] : []),
    `(allow file-read* (subpath ${copia})${lecturas.map((l) => ` (subpath ${l})`).join('')})`,
    ...(ancestros.length ? [`(allow file-read-metadata${ancestros.map((x) => ` (literal ${x})`).join('')})`] : []),
  ].join('\n');
}

/** @param {{ perfil: string, partes: string[], binario?: string }} o */
export function argvSandboxExec(o) {
  return [o.binario ?? '/usr/bin/sandbox-exec', '-p', o.perfil, ...o.partes];
}

/**
 * Programa de las sondas (se ejecuta con `node -e` dentro del aislamiento). Argumentos: archivo fuera de la copia,
 * carpeta personal real, archivo dentro de la copia. Sale con 0 solo si todo es como debe; si no, con 3 y lo que falló.
 */
export const SONDA = `
const fs = require('fs'); const net = require('net');
const [fuera, casa, dentro] = process.argv.slice(1);
const mal = {};
try { fs.writeFileSync(fuera, 'x'); mal.escritura_fuera = 'posible'; try { fs.unlinkSync(fuera); } catch {} } catch {}
try { fs.readdirSync(casa); mal.carpeta_personal = 'legible'; } catch {}
try { fs.writeFileSync(dentro, 'x'); fs.unlinkSync(dentro); } catch (e) { mal.escritura_dentro = String(e && e.code || e); }
const s = net.connect({ host: '1.1.1.1', port: 443 });
const fin = () => { s.destroy(); if (Object.keys(mal).length) { process.stdout.write(JSON.stringify(mal)); process.exit(3); } process.exit(0); };
s.on('connect', () => { mal.red = 'abierta'; fin(); });
s.on('error', fin);
setTimeout(fin, 2500);
`;
