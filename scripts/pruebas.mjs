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
 * Sin tocar el estado real (plan Fragua 2.0, J-03): la ejecución recibe además una casa de usuario desechable (aislar-estado.mjs).
 * Quien lance `node --test` a mano no pasa por aquí.
 *
 * Sin residuos (spec 2026-12-04-pruebas-sin-residuos): cada ejecución tiene su carpeta temporal propia, a la que apuntan
 * TEMP, TMP y TMPDIR, y se borra al terminar, también si las pruebas fallan o se interrumpe con una señal. El borrado
 * actúa solo sobre esa carpeta y no sigue enlaces. Una terminación forzosa (matar el proceso) no se puede atender.
 *
 * Fiabilidad de la suite completa (informe del arquitecto, 2026-12-03, §3). Nada de esto cambia una prueba ni su límite:
 *   - Archivos a la vez: el menor de núcleos−1 y memoria libre / 1,5 GiB (mínimo 1). `FRAGUA_PRUEBAS_CONCURRENCIA` lo fija.
 *   - Con `FORGE_TEST_DOCKER=1`, dos fases: primero el resto y después, de uno en uno, los archivos que leen ese interruptor.
 *     Antes de empezar y antes de la segunda se comprueba que Docker contesta; si no, se aborta (salida 4). Se cuentan los
 *     contenedores propios nuevos entre fases y al final (solo se cuentan: no se borra nada); si al final queda alguno, la
 *     pasada falla. El resumen final suma las dos fases y la salida no es 0 si cualquiera falla.
 *   - Tope de tiempo por archivo (scripts/tope-por-archivo.mjs): 3600 s; `FRAGUA_PRUEBAS_TOPE_ARCHIVO_S` lo cambia y 0 lo
 *     quita. Requiere Node ≥20.6. `--test-concurrency` requiere Node ≥20.10; sin él, la segunda fase va archivo a archivo.
 */

import { chmodSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { availableParallelism, freemem, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerVariable, leerVariableRestrictiva } from '../core/entorno.js';
import { aislarEstadoDeUsuario } from './aislar-estado.mjs';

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
 * @returns {Promise<{ codigo: number, carpeta: string, restos: string[], interrumpido: boolean }>}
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
      // J-03: con una casa de usuario desechable, ninguna prueba escribe en el estado real
      const hijo = spawn(process.execPath, o.argumentos, { cwd: o.raiz, env: aislarEstadoDeUsuario(entornoDeEjecucion(o.env, carpeta), carpeta), stdio: ['ignore', salida, salida], detached: enGrupo });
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
  return { codigo, carpeta, restos: limpiar(), interrumpido: interrumpido !== 0 };
}

// ---------------------------------------------------------------- orquestación de la suite

/** Memoria que se reserva por archivo en paralelo. Estimación, no medida. */
const MEMORIA_POR_ARCHIVO = 1.5 * 1024 ** 3;
/** Tope por archivo por defecto. El más lento observado bajo carga en Windows con Docker tardó 36 minutos. */
export const TOPE_POR_ARCHIVO_S = 3600;
/** Espera a cada consulta a Docker. Bajo carga se observó que `docker version` tardaba hasta 18 s. */
const ESPERA_DOCKER_MS = 30_000;
/** Con este texto dentro, un archivo va a la fase de Docker: el mismo criterio que usa la integración continua. */
const INTERRUPTOR_DOCKER = 'FORGE_TEST_DOCKER';
const CAMPOS_DEL_RESUMEN = /** @type {const} */ (['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo']);

/** @typedef {Record<typeof CAMPOS_DEL_RESUMEN[number], number>} Resumen */
/** @typedef {(args: string[]) => { codigo: number|null, salida: string, error: string }} Docker */

/** Opciones del ejecutor de pruebas que existen en esa versión. @param {string} version */
export function admiteOpciones(version) {
  const [mayor, menor] = version.split('.').map(Number);
  return { concurrencia: mayor > 20 || (mayor === 20 && menor >= 10), tope: mayor > 20 || (mayor === 20 && menor >= 6) };
}

/**
 * @param {{ nucleos: number, memoriaLibre: number, env: NodeJS.ProcessEnv }} o
 * @returns {{ valor: number, motivo: string }}
 */
export function concurrenciaDePruebas(o) {
  const fijada = leerVariable('PRUEBAS_CONCURRENCIA', o.env);
  if (fijada !== undefined) {
    if (!/^[1-9]\d{0,2}$/.test(fijada)) throw new Error(`FRAGUA_PRUEBAS_CONCURRENCIA debe ser un entero de 1 en adelante, no «${fijada}».`);
    return { valor: Number(fijada), motivo: 'fijada por la variable' };
  }
  const valor = Math.max(1, Math.min(o.nucleos - 1, Math.floor(o.memoriaLibre / MEMORIA_POR_ARCHIVO)));
  return { valor, motivo: `${o.nucleos} núcleos, ${(o.memoriaLibre / 1024 ** 3).toFixed(1)} GiB libres` };
}

/** @param {NodeJS.ProcessEnv} env @returns {number} milisegundos; 0 es sin tope */
export function topePorArchivoMs(env) {
  const v = leerVariable('PRUEBAS_TOPE_ARCHIVO_S', env);
  if (v === undefined) return TOPE_POR_ARCHIVO_S * 1000;
  if (!/^\d{1,6}$/.test(v)) throw new Error(`FRAGUA_PRUEBAS_TOPE_ARCHIVO_S debe ser un número entero de segundos (0 quita el tope), no «${v}».`);
  return Number(v) * 1000;
}

/** @param {string} raiz @param {string[]} archivos */
export function repartirPorDocker(raiz, archivos) {
  const pide = new Set(archivos.filter((a) => readFileSync(join(raiz, a), 'utf8').includes(INTERRUPTOR_DOCKER)));
  return { sinDocker: archivos.filter((a) => !pide.has(a)), conDocker: archivos.filter((a) => pide.has(a)) };
}

/** @param {NodeJS.ProcessEnv} env @returns {Docker} */
export function ejecutorDeDocker(env) {
  return (args) => {
    const r = spawnSync('docker', args, { encoding: 'utf8', timeout: ESPERA_DOCKER_MS, windowsHide: true, env });
    const fallo = /** @type {any} */ (r.error);
    const error = fallo ? (fallo.code === 'ETIMEDOUT' ? `no contestó en ${ESPERA_DOCKER_MS / 1000} s` : fallo.message) : String(r.stderr ?? '').trim();
    return { codigo: r.status, salida: String(r.stdout ?? ''), error };
  };
}

/** @param {Docker} docker @returns {{ ok: boolean, detalle: string }} */
export function comprobarDocker(docker) {
  const r = docker(['version', '--format', '{{.Server.Version}}']);
  const version = r.salida.trim();
  if (r.codigo === 0 && version) return { ok: true, detalle: version };
  return { ok: false, detalle: r.error.split(/\r?\n/)[0] || `salida ${r.codigo}` };
}

/**
 * Contenedores, en marcha o parados, con una etiqueta propia. Solo consulta.
 * @param {Docker} docker @param {readonly string[]} etiquetas
 * @returns {string[]|null} null si alguna consulta falla
 */
export function contenedoresPropios(docker, etiquetas) {
  const ids = new Set();
  for (const etiqueta of etiquetas) {
    const r = docker(['ps', '-aq', '--filter', `label=${etiqueta}`]);
    if (r.codigo !== 0) return null;
    for (const id of r.salida.split(/\s+/).filter(Boolean)) ids.add(id);
  }
  return [...ids].sort();
}

/** @param {string} texto informe en formato TAP @returns {Resumen|null} las cifras del final, o null si faltan */
export function leerResumenTap(texto) {
  const r = /** @type {Resumen} */ ({});
  for (const campo of CAMPOS_DEL_RESUMEN) {
    const todas = [...texto.matchAll(new RegExp(`^# ${campo} (\\d+)\\r?$`, 'gm'))];
    if (todas.length === 0) return null;
    r[campo] = Number(todas[todas.length - 1][1]);
  }
  return r;
}

/** @param {Resumen[]} lista @returns {Resumen} */
export function sumarResumenes(lista) {
  const r = /** @type {Resumen} */ (Object.fromEntries(CAMPOS_DEL_RESUMEN.map((c) => [c, 0])));
  for (const uno of lista) for (const c of CAMPOS_DEL_RESUMEN) r[c] += uno[c];
  return r;
}

const lineaDeResumen = (/** @type {Resumen} */ r) => `${r.tests} pruebas, ${r.pass} pasan, ${r.fail} fallan, ${r.cancelled} canceladas, ${r.skipped} saltadas, ${r.todo} por hacer`;

/**
 * Ejecuta `archivos` en una pasada, o en dos si se piden las pruebas con Docker real.
 * @param {{ raiz: string, archivos: string[], extra: string[], env: NodeJS.ProcessEnv, docker?: Docker, stdio?: 'inherit'|'ignore',
 *   nucleos?: number, memoriaLibre?: number, version?: string, atenderSenales?: boolean, anotar?: (t: string) => void }} o
 * @returns {Promise<number>} código de salida
 */
export async function ejecutarSuite(o) {
  const anotar = o.anotar ?? ((t) => console.log(t));
  const admite = admiteOpciones(o.version ?? process.versions.node);
  let concurrencia;
  let topeMs;
  try {
    concurrencia = concurrenciaDePruebas({ nucleos: o.nucleos ?? availableParallelism(), memoriaLibre: o.memoriaLibre ?? freemem(), env: o.env });
    topeMs = topePorArchivoMs(o.env);
  } catch (e) { anotar(`[pruebas] ${/** @type {Error} */ (e).message}`); return 2; }
  const tope = !admite.tope ? 'no disponible en esta versión de Node' : topeMs === 0 ? 'quitado' : `${topeMs / 1000} s`;
  anotar(`[pruebas] concurrencia ${admite.concurrencia ? `${concurrencia.valor} (${concurrencia.motivo})` : 'la del ejecutor: esta versión de Node no permite fijarla'}; tope por archivo: ${tope}`);
  const vigilante = admite.tope && topeMs > 0 ? [`--import=${new URL('./tope-por-archivo.mjs', import.meta.url).href}?ms=${topeMs}`] : [];
  const aLaVez = (/** @type {number} */ n) => (admite.concurrencia ? [`--test-concurrency=${n}`] : []);

  /** @param {string[]} argumentos */
  const lanzar = async (argumentos) => {
    const r = await ejecutarConCarpetaPropia({ raiz: o.raiz, argumentos: [...vigilante, '--test', ...argumentos], env: o.env, stdio: o.stdio, atenderSenales: o.atenderSenales });
    if (r.restos.length > 0) anotar(`[pruebas] no se pudo borrar del todo la carpeta temporal ${r.carpeta} (${r.restos.length} elemento(s), p. ej. ${r.restos[0]})`);
    return r;
  };

  const reparto = o.env[INTERRUPTOR_DOCKER] === '1' ? repartirPorDocker(o.raiz, o.archivos) : { sinDocker: o.archivos, conDocker: /** @type {string[]} */ ([]) };
  if (reparto.conDocker.length === 0) {
    return (await lanzar([...aLaVez(concurrencia.valor), ...argumentosDeRegistro(o.env), ...o.extra, ...o.archivos])).codigo;
  }

  const docker = o.docker ?? ejecutorDeDocker(o.env);
  const { ETIQUETAS } = await import('../core/sandbox/politica.js');
  const sinDocker = (/** @type {string} */ detalle, /** @type {string} */ que) => anotar(`[pruebas] Docker no contesta (${detalle}). ${que}: con ${INTERRUPTOR_DOCKER}=1 los resultados serían fallos falsos. Arranca Docker, o quita ${INTERRUPTOR_DOCKER} para ejecutar sin las pruebas de Docker real.`);
  const primera = comprobarDocker(docker);
  if (!primera.ok) { sinDocker(primera.detalle, 'No se ejecuta nada'); return 4; }
  const previos = contenedoresPropios(docker, ETIQUETAS);
  if (previos === null) { sinDocker('no se pudieron listar los contenedores', 'No se ejecuta nada'); return 4; }
  const nuevos = () => contenedoresPropios(docker, ETIQUETAS)?.filter((id) => !previos.includes(id)) ?? null;

  const registro = leerVariableRestrictiva('PRUEBAS_REGISTRO', o.env, '');
  const traeInforme = o.extra.some((a) => a === '--test-reporter' || a.startsWith('--test-reporter='));
  const traeDestino = o.extra.some((a) => a.startsWith('--test-reporter-destination'));
  const extra = traeInforme && !traeDestino ? [...o.extra, '--test-reporter-destination=stdout'] : o.extra;
  const informe = (/** @type {string} */ tipo, /** @type {string} */ destino) => [`--test-reporter=${tipo}`, `--test-reporter-destination=${destino}`];

  const apartado = mkdtempSync(join(tmpdir(), 'fragua-resumen-'));
  const quitarApartado = () => rmSync(apartado, { recursive: true, force: true });
  process.on('exit', quitarApartado);
  /** @type {string[]} */
  const partesDelRegistro = [];
  let lotes = 0;

  /** @param {string[][]} grupos @param {string[]} antes @param {string[]} despues */
  const fase = async (grupos, antes, despues) => {
    let codigo = 0;
    let completo = true;
    /** @type {Resumen[]} */
    const resumenes = [];
    for (const archivos of grupos) {
      const lote = ++lotes;
      const tap = join(apartado, `lote-${lote}.tap`);
      const parte = registro ? resolve(o.raiz, `${registro}.parte-${lote}`) : '';
      if (parte) partesDelRegistro.push(parte);
      const informes = [
        ...(registro || traeInforme ? [] : informe('spec', 'stdout')),
        ...(registro ? [...informe('spec', 'stdout'), ...informe('spec', parte)] : []),
        ...informe('tap', tap),
      ];
      const r = await lanzar([...antes, ...informes, ...extra, ...despues, ...archivos]);
      codigo ||= r.codigo;
      const resumen = existsSync(tap) ? leerResumenTap(readFileSync(tap, 'utf8')) : null;
      if (resumen) resumenes.push(resumen); else completo = false;
      if (r.interrumpido) return { codigo: r.codigo, resumen: null, interrumpida: true };
    }
    return { codigo, resumen: completo ? sumarResumenes(resumenes) : null, interrumpida: false };
  };

  try {
    const nombres = [`fase 1 (el resto, ${admite.concurrencia ? `${concurrencia.valor} a la vez` : 'en paralelo'})`, 'fase 2 (con Docker real, de uno en uno)'];
    /** @type {(Awaited<ReturnType<typeof fase>>|null)[]} */
    const hechas = [null, null];
    let abortada = false;

    if (reparto.sinDocker.length > 0) {
      anotar(`[pruebas] ${nombres[0]}: ${reparto.sinDocker.length} archivos`);
      hechas[0] = await fase([reparto.sinDocker], aLaVez(concurrencia.valor), []);
      if (hechas[0].interrumpida) return hechas[0].codigo;
    }
    const entre = nuevos();
    anotar(`[pruebas] contenedores propios nuevos entre fases: ${entre === null ? 'no se pudieron contar' : `${entre.length}${entre.length > 0 ? ` (${entre.join(', ')})` : ''}`}`);

    const segunda = comprobarDocker(docker);
    if (!segunda.ok) {
      sinDocker(segunda.detalle, 'No se ejecuta la segunda fase');
      abortada = true;
    } else {
      anotar(`[pruebas] ${nombres[1]}: ${reparto.conDocker.length} archivos`);
      const grupos = admite.concurrencia ? [reparto.conDocker] : reparto.conDocker.map((a) => [a]);
      // Después de las opciones de quien llama: en esta fase manda «de uno en uno»
      hechas[1] = await fase(grupos, [], aLaVez(1));
      if (hechas[1].interrumpida) return hechas[1].codigo;
    }

    const colgados = abortada ? [] : nuevos();
    anotar('[pruebas] resumen de las dos fases');
    const vacia = [reparto.sinDocker.length === 0, false];
    hechas.forEach((h, i) => {
      if (h) anotar(`[pruebas]   ${nombres[i]}: ${h.resumen ? lineaDeResumen(h.resumen) : 'sin resumen legible'}; salida ${h.codigo}`);
      else anotar(`[pruebas]   ${nombres[i]}: ${vacia[i] ? 'sin archivos' : 'no se ejecutó'}`);
    });
    const total = sumarResumenes(hechas.flatMap((h) => (h?.resumen ? [h.resumen] : [])));
    const cifras = CAMPOS_DEL_RESUMEN.map((c) => `ℹ ${c} ${total[c]}`);
    for (const l of cifras) anotar(l);
    if (registro) {
      const junto = partesDelRegistro.filter((p) => existsSync(p)).map((p) => readFileSync(p, 'utf8')).join('\n');
      writeFileSync(resolve(o.raiz, registro), `${junto}\n${cifras.join('\n')}\n`);
      for (const p of partesDelRegistro) rmSync(p, { force: true });
    }
    if (abortada) return 4;
    let codigo = hechas.reduce((c, h) => c || (h?.codigo ?? 0), 0);
    if (hechas.some((h) => h && !h.resumen)) codigo ||= 1;
    if (colgados === null) { anotar('[pruebas] no se pudieron contar los contenedores al terminar: la pasada cuenta como fallo.'); codigo ||= 1; }
    else if (colgados.length > 0) {
      anotar(`[pruebas] quedan ${colgados.length} contenedor(es) propios que no estaban antes: ${colgados.join(', ')}. Míralos con «docker ps -a --filter label=${ETIQUETAS[0]}». La pasada cuenta como fallo.`);
      codigo ||= 1;
    }
    return codigo;
  } finally {
    quitarApartado();
    process.off('exit', quitarApartado);
  }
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
  process.exit(await ejecutarSuite({ raiz, archivos, extra, env: process.env, atenderSenales: true }));
}

// Sin `await` en el nivel superior: haría asíncrono el módulo y quien lo importa (tests/helpers-sin-residuos.js) dejaría de
// ejecutarse antes que los demás imports de un archivo de prueba
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
