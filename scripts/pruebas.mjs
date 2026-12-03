#!/usr/bin/env node
/**
 * Ejecuta la suite completa, solo la rápida, solo la lenta o solo la cuarentena.
 *
 *   node scripts/pruebas.mjs [todo|rapido|lento|cuarentena] [opciones de node --test…]
 *
 * Los archivos lentos se listan en tests/lentos.txt; `todo` es lo que ejecuta `npm test`.
 * Los archivos en cuarentena (tests/cuarentena.txt; spec 2026-11-09-ci-verde-y-cuarentena, ADR-23) se
 * EXCLUYEN de todo, rapido y lento, y solo corren con el modo `cuarentena` (job de CI no bloqueante).
 * Cada entrada de cuarentena lleva incidencia, fecha y motivo; caduca a los DIAS_CADUCIDAD días; hay un tope.
 * No se mueve ningún archivo: las especificaciones citan las pruebas por su ruta.
 *
 * Sin residuos (spec 2026-12-04-pruebas-sin-residuos): cada ejecución tiene su carpeta temporal propia, a la que apuntan
 * TEMP, TMP y TMPDIR, y se borra al terminar, también si las pruebas fallan o se interrumpe con una señal. El borrado
 * actúa solo sobre esa carpeta y no sigue enlaces. Una terminación forzosa (matar el proceso) no se puede atender.
 */

import { chmodSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerVariableRestrictiva } from '../core/entorno.js';

/** Las carpetas de la suite (antes, los globs del script `test` de package.json). */
const CARPETAS = ['tests', 'tests/e2e', 'tests/evals'];

export const MODOS = Object.freeze(['todo', 'rapido', 'lento', 'cuarentena']);
/** Días que una entrada de cuarentena vale antes de tener que renovarse (CA-001-04). */
export const DIAS_CADUCIDAD = 30;
/** Entradas simultáneas como mucho (CA-001-05). */
export const MAX_CUARENTENA = 5;

/**
 * @typedef {{ archivo: string, incidencia: string, fecha: string, motivo: string, linea: number }} EntradaCuarentena
 */

/**
 * Lee el texto de tests/cuarentena.txt. Formato por línea: `ruta | #incidencia | AAAA-MM-DD | motivo`.
 * Comentarios con `#` al principio y líneas vacías se ignoran. No toca el disco.
 * @param {string} texto
 * @param {Date} [hoy]
 * @returns {{ entradas: EntradaCuarentena[], errores: string[] }}
 */
export function parsearCuarentena(texto, hoy = new Date()) {
  /** @type {EntradaCuarentena[]} */
  const entradas = [];
  /** @type {string[]} */
  const errores = [];
  const vistas = new Set();
  const lineas = texto.split(/\r?\n/);
  for (let i = 0; i < lineas.length; i++) {
    const cruda = lineas[i].trim();
    if (!cruda || cruda.startsWith('#')) continue;
    const n = i + 1;
    const campos = cruda.split('|').map((c) => c.trim());
    if (campos.length !== 4) {
      errores.push(`línea ${n}: hacen falta 4 campos separados por «|» (ruta | #incidencia | AAAA-MM-DD | motivo), hay ${campos.length}`);
      continue;
    }
    const [archivo, incidencia, fecha, motivo] = campos;
    if (!/^#\d+$/.test(incidencia)) { errores.push(`línea ${n}: la incidencia debe ser «#» y dígitos (ej. #12), no «${incidencia}»`); continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(`${fecha}T00:00:00Z`)) || new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) !== fecha) {
      errores.push(`línea ${n}: la fecha debe ser AAAA-MM-DD válida, no «${fecha}»`); continue;
    }
    if (!motivo) { errores.push(`línea ${n}: falta el motivo`); continue; }
    if (vistas.has(archivo)) { errores.push(`línea ${n}: ${archivo} está repetido`); continue; }
    const dias = Math.floor((Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()) - Date.parse(`${fecha}T00:00:00Z`)) / 86_400_000);
    if (dias < 0) { errores.push(`línea ${n}: la fecha ${fecha} de ${archivo} es futura`); continue; }
    if (dias > DIAS_CADUCIDAD) { errores.push(`línea ${n}: ${archivo} entró en cuarentena el ${fecha}, hace ${dias} días: caducada (máximo ${DIAS_CADUCIDAD}); renueva la fecha tras revisar la incidencia ${incidencia}, o sácala`); continue; }
    vistas.add(archivo);
    entradas.push({ archivo, incidencia, fecha, motivo, linea: n });
  }
  if (entradas.length > MAX_CUARENTENA) errores.push(`hay ${entradas.length} pruebas en cuarentena y el tope (máximo) es ${MAX_CUARENTENA}: arregla alguna antes de apartar otra`);
  return { entradas, errores };
}

/**
 * Código de salida cuando la lista a ejecutar queda vacía. Solo la cuarentena puede estar vacía (hoy lo está).
 * En los demás modos una lista vacía significa que el descubrimiento falló (carpeta renombrada, directorio de
 * trabajo distinto): salir con 0 dejaría `npm test` y la CI en verde sin ejecutar nada.
 * @param {string} modo
 * @returns {0|1}
 */
export function codigoSiNadaQueEjecutar(modo) {
  return modo === 'cuarentena' ? 0 : 1;
}

/**
 * @param {string} raiz
 * @param {Date} [hoy]
 * @returns {{ todos: string[], lentos: string[], rapidos: string[], cuarentena: string[], sobrantes: string[], sobrantesCuarentena: string[], erroresCuarentena: string[] }}
 *   `todos`, `lentos` y `rapidos` YA excluyen la cuarentena. `sobrantes`: entradas de tests/lentos.txt que no
 *   corresponden a ningún archivo; `sobrantesCuarentena`: lo mismo para tests/cuarentena.txt.
 */
export function clasificar(raiz, hoy = new Date()) {
  /** @type {string[]} */
  const descubiertos = [];
  for (const carpeta of CARPETAS) {
    const dir = join(raiz, carpeta);
    if (!existsSync(dir)) continue;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith('.test.js')) descubiertos.push(`${carpeta}/${e.name}`);
    }
  }
  descubiertos.sort();
  const existentes = new Set(descubiertos);

  const rutaCuarentena = join(raiz, 'tests', 'cuarentena.txt');
  const { entradas, errores: erroresCuarentena } = existsSync(rutaCuarentena) ? parsearCuarentena(readFileSync(rutaCuarentena, 'utf8'), hoy) : { entradas: [], errores: [] };
  const cuarentena = entradas.map((e) => e.archivo).filter((a) => existentes.has(a));
  const sobrantesCuarentena = entradas.map((e) => e.archivo).filter((a) => !existentes.has(a));
  const enCuarentena = new Set(cuarentena);
  const todos = descubiertos.filter((a) => !enCuarentena.has(a));

  const lista = join(raiz, 'tests', 'lentos.txt');
  const declarados = existsSync(lista)
    ? readFileSync(lista, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    : [];
  const lentos = declarados.filter((a) => existentes.has(a) && !enCuarentena.has(a));
  const sobrantes = declarados.filter((a) => !existentes.has(a));
  const esLento = new Set(lentos);
  const rapidos = todos.filter((a) => !esLento.has(a));
  return { todos, lentos, rapidos, cuarentena, sobrantes, sobrantesCuarentena, erroresCuarentena };
}

/**
 * Con `FRAGUA_PRUEBAS_REGISTRO=<archivo>` el mismo informe va además a ese archivo. La CI lo usa para publicar los nombres de
 * las pruebas que fallan en una anotación (los registros de un job exigen sesión de GitHub; las anotaciones son públicas).
 * @param {NodeJS.ProcessEnv} env
 * @returns {string[]}
 */
export function argumentosDeRegistro(env) {
  // Por el módulo central (acepta FRAGUA_ y FORGE_): ninguna lectura directa de estas variables fuera de core/entorno.js
  const destino = leerVariableRestrictiva('PRUEBAS_REGISTRO', env, '');
  if (!destino) return [];
  return ['--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=spec', `--test-reporter-destination=${destino}`];
}

/** Nombre de las carpetas de ejecución (corto a propósito: en Windows las rutas largas fallan). */
const PREFIJO_EJECUCION = 'ejec-';
const NOMBRE_DE_EJECUCION = /^ejec-[A-Za-z0-9]{6}$/;
const VARIABLES_TEMPORALES = ['TEMP', 'TMP', 'TMPDIR'];
/** Señales que se atienden, con el código de salida que les corresponde. */
const SENALES = Object.freeze({ SIGHUP: 129, SIGINT: 130, SIGTERM: 143, SIGBREAK: 149 });
/** Tiempo total que se insiste con lo que otro proceso aún tiene abierto. */
const PLAZO_DE_BORRADO_MS = 20_000;

/** @param {string} [base] zona temporal @returns {string} carpeta nueva, solo de esta ejecución */
export function crearCarpetaDeEjecucion(base = tmpdir()) {
  return mkdtempSync(join(realpathSync(base), PREFIJO_EJECUCION));
}

/**
 * Copia de `env` cuya zona temporal es `carpeta`.
 * @param {NodeJS.ProcessEnv} env @param {string} carpeta
 * @returns {NodeJS.ProcessEnv}
 */
export function entornoDeEjecucion(env, carpeta) {
  /** @type {NodeJS.ProcessEnv} */
  const copia = {};
  // En Windows los nombres no distinguen mayúsculas: una grafía distinta que quedara ganaría
  for (const [k, v] of Object.entries(env)) if (!VARIABLES_TEMPORALES.includes(k.toUpperCase())) copia[k] = v;
  for (const k of VARIABLES_TEMPORALES) copia[k] = carpeta;
  return copia;
}

const esperar = (/** @type {number} */ ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/**
 * Borra `ruta` sin atravesar nunca un enlace (tampoco una unión de Windows): del enlace se quita solo el enlace.
 * @param {string} ruta @param {{ restos: string[], fin: number }} estado
 */
function borrarSinSeguirEnlaces(ruta, estado) {
  let info;
  try { info = lstatSync(ruta); } catch (e) {
    if (/** @type {any} */ (e).code !== 'ENOENT') estado.restos.push(ruta);
    return;
  }
  const insistir = (/** @type {() => void} */ accion, /** @type {(() => void)|null} */ remedio) => {
    for (let i = 1; ; i++) {
      try { accion(); return; } catch (e) {
        if (/** @type {any} */ (e).code === 'ENOENT') return;
        if (i === 1 && remedio) { try { remedio(); continue; } catch { /* se insiste igual */ } }
        if (i >= 8 || Date.now() > estado.fin) { estado.restos.push(ruta); return; }
        esperar(50 * i);
      }
    }
  };
  if (info.isSymbolicLink()) {
    // Nunca se cambian permisos a través de un enlace: se cambiarían los de su destino
    insistir(() => { try { unlinkSync(ruta); } catch { rmdirSync(ruta); } }, null);
    return;
  }
  if (!info.isDirectory()) {
    insistir(() => unlinkSync(ruta), () => chmodSync(ruta, 0o600));
    return;
  }
  // Una carpeta sin permiso de escritura no deja quitar lo que contiene
  if ((info.mode & 0o700) !== 0o700) { try { chmodSync(ruta, 0o700); } catch { /* se verá al borrar */ } }
  let nombres = /** @type {string[]} */ ([]);
  insistir(() => { nombres = readdirSync(ruta); }, () => chmodSync(ruta, 0o700));
  for (const n of nombres) borrarSinSeguirEnlaces(join(ruta, n), estado);
  insistir(() => rmdirSync(ruta), () => chmodSync(ruta, 0o700));
}

/**
 * Borra una carpeta creada por `crearCarpetaDeEjecucion` en `base`. Cualquier otra ruta es un error y no se toca.
 * @param {string} carpeta @param {string} [base]
 * @returns {{ restos: string[] }} lo que no se pudo borrar
 */
export function borrarCarpetaDeEjecucion(carpeta, base = tmpdir()) {
  const ruta = resolve(carpeta);
  if (!carpeta || dirname(ruta) !== realpathSync(base) || !NOMBRE_DE_EJECUCION.test(basename(ruta))) {
    throw new Error(`«${carpeta}» no es una carpeta de ejecución de ${base}: no se borra.`);
  }
  const estado = { restos: /** @type {string[]} */ ([]), fin: Date.now() + PLAZO_DE_BORRADO_MS };
  borrarSinSeguirEnlaces(ruta, estado);
  return { restos: estado.restos };
}

/** Detiene un proceso y los que lanzó. @param {import('node:child_process').ChildProcess} hijo @param {boolean} enGrupo */
function detener(hijo, enGrupo) {
  if (hijo.pid === undefined || hijo.exitCode !== null) return;
  if (process.platform === 'win32') { spawnSync('taskkill', ['/pid', String(hijo.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true }); return; }
  try { process.kill(enGrupo ? -hijo.pid : hijo.pid, 'SIGKILL'); } catch { /* ya terminó */ }
}

/**
 * Lanza `node <argumentos>` con una carpeta temporal propia y la borra al terminar, pase lo que pase.
 * @param {{ raiz: string, argumentos: string[], env: NodeJS.ProcessEnv, baseTemporal?: string,
 *   stdio?: 'inherit'|'ignore', senal?: AbortSignal, atenderSenales?: boolean }} o
 * @returns {Promise<{ codigo: number, carpeta: string, restos: string[] }>}
 */
export async function ejecutarConCarpetaPropia(o) {
  const base = o.baseTemporal ?? tmpdir();
  const carpeta = crearCarpetaDeEjecucion(base);
  /** @type {string[]|null} */
  let restos = null;
  const limpiar = () => { restos ??= borrarCarpetaDeEjecucion(carpeta, base).restos; return restos; };
  // Si algo termina este proceso a mitad, la carpeta no se queda
  process.on('exit', limpiar);
  /** @type {[string, () => void][]} */
  const oyentes = [];
  let interrumpido = 0;
  let codigo = 1;
  try {
    // Con grupo propio (fuera de Windows) se puede detener todo el árbol; solo cuando hay quien reenvíe la interrupción
    const enGrupo = process.platform !== 'win32' && (o.atenderSenales === true || o.senal !== undefined);
    codigo = await new Promise((resolver) => {
      const salida = o.stdio ?? 'inherit';
      const hijo = spawn(process.execPath, o.argumentos, { cwd: o.raiz, env: entornoDeEjecucion(o.env, carpeta), stdio: ['ignore', salida, salida], detached: enGrupo });
      const cortar = (/** @type {number} */ c) => { interrumpido ||= c; detener(hijo, enGrupo); };
      if (o.atenderSenales === true) {
        for (const [nombre, c] of Object.entries(SENALES)) {
          const f = () => cortar(c);
          process.on(nombre, f);
          oyentes.push([nombre, f]);
        }
      }
      if (o.senal?.aborted) cortar(SENALES.SIGINT);
      else o.senal?.addEventListener('abort', () => cortar(SENALES.SIGINT), { once: true });
      hijo.on('error', () => resolver(1));
      hijo.on('close', (c) => resolver(interrumpido || (c ?? 1)));
    });
  } finally {
    limpiar();
    process.off('exit', limpiar);
    for (const [nombre, f] of oyentes) process.off(nombre, f);
  }
  return { codigo, carpeta, restos: limpiar() };
}

async function main() {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const [modo = 'todo', ...extra] = process.argv.slice(2);
  if (!MODOS.includes(modo)) {
    console.error(`Modo desconocido «${modo}». Usa: ${MODOS.join(', ')}.`);
    process.exit(2);
  }
  const { todos, lentos, rapidos, cuarentena, sobrantes, sobrantesCuarentena, erroresCuarentena } = clasificar(raiz);
  if (sobrantes.length) {
    console.error(`tests/lentos.txt nombra archivos que no existen: ${sobrantes.join(', ')}`);
    process.exit(2);
  }
  if (sobrantesCuarentena.length) {
    console.error(`tests/cuarentena.txt nombra archivos que no existen: ${sobrantesCuarentena.join(', ')}`);
    process.exit(2);
  }
  if (erroresCuarentena.length) {
    console.error(`tests/cuarentena.txt tiene errores:\n  ${erroresCuarentena.join('\n  ')}`);
    process.exit(2);
  }
  const archivos = modo === 'rapido' ? rapidos : modo === 'lento' ? lentos : modo === 'cuarentena' ? cuarentena : todos;
  console.log(`[pruebas] modo ${modo}: ${archivos.length} archivos (${rapidos.length} rápidos, ${lentos.length} lentos, ${cuarentena.length} en cuarentena)`);
  if (archivos.length === 0) {
    const codigo = codigoSiNadaQueEjecutar(modo);
    (codigo === 0 ? console.log : console.error)(`[pruebas] nada que ejecutar en el modo ${modo}${codigo === 0 ? '.' : ': el descubrimiento no encontró ningún archivo de prueba (¿carpeta renombrada o directorio de trabajo distinto?)'}`);
    process.exit(codigo);
  }
  const r = await ejecutarConCarpetaPropia({ raiz, argumentos: ['--test', ...argumentosDeRegistro(process.env), ...extra, ...archivos], env: process.env, atenderSenales: true });
  if (r.restos.length > 0) console.error(`[pruebas] no se pudo borrar del todo la carpeta temporal ${r.carpeta} (${r.restos.length} elemento(s), p. ej. ${r.restos[0]})`);
  process.exit(r.codigo);
}

// Sin `await` en el nivel superior: haría asíncrono el módulo y quien lo importa (tests/helpers-sin-residuos.js) dejaría de
// ejecutarse antes que los demás imports de un archivo de prueba
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
