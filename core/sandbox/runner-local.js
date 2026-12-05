// @ts-check
/**
 * runner-local.js — Ejecuta las pruebas del ciclo en el equipo, SIN aislamiento (ADR-65)
 *
 * Solo se construye cuando la persona lo eligió en su especificación aprobada (core/ciclo/entorno-pruebas.js).
 * Misma interfaz que SandboxRunner, para que el ciclo (rojo, verde, puertas, regresión, mutación) sea el mismo.
 * Lo que hace: copia del proyecto dentro de `.sdd/motor/<sesión>/staging/` (las dependencias del proyecto se
 * encuentran subiendo carpetas), entorno sin variables con credenciales, tiempo y salida acotados.
 * Lo que NO hace: aislar. Una prueba puede leer y escribir fuera de la copia y usar la red.
 * No registra imagen (`ultimaImagen` queda en null): su veredicto nunca cuenta como aislado.
 */

import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { SandboxRunner, dividirComando } from './sandbox-runner.js';
import { crearCopia, eliminarCopia } from './staging.js';

const CON_CREDENCIAL = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|COOKIE|_AUTH|AUTH_|(?:^|_)(?:PAT|PWD)$|DSN|CONNECTION_STRING|WEBHOOK|DATABASE_URL|REDIS_URL/i;
/** Una URL con usuario y clave dentro (proxys, bases de datos). */
const URL_CON_CLAVE = /:\/\/[^/\s:@]*:[^/\s@]+@/;

/**
 * El entorno del usuario sin lo que parece una credencial. Reduce el daño; no impide leer archivos del equipo.
 * @param {NodeJS.ProcessEnv} env @param {string} binarios  carpeta `node_modules/.bin` del proyecto
 */
export function entornoSinCredenciales(env, binarios) {
  /** @type {Record<string, string>} */
  const limpio = {};
  for (const [clave, valor] of Object.entries(env)) {
    if (valor === undefined || CON_CREDENCIAL.test(clave) || URL_CON_CLAVE.test(valor) || clave === 'NODE_TEST_CONTEXT') continue;
    limpio[clave] = valor;
  }
  const rutas = Object.keys(limpio).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  limpio[rutas] = [binarios, limpio[rutas]].filter(Boolean).join(path.delimiter);
  limpio.CI = 'true';
  limpio.PYTHONDONTWRITEBYTECODE = '1';
  return limpio;
}

/**
 * En Windows `npm` y compañía son archivos `.cmd`: hay que localizarlos y pasarlos por el intérprete.
 * @param {string} orden @param {Record<string, string>} env @param {string} cwd
 * @returns {string|null}
 */
function localizarEnWindows(orden, env, cwd) {
  const extensiones = ['.exe', '.cmd', '.bat', '.com'];
  const candidatas = path.extname(orden) ? [''] : extensiones;
  const clave = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  const carpetas = /[\\/]/.test(orden) ? [cwd] : String(env[clave] ?? '').split(path.delimiter).filter(Boolean);
  for (const carpeta of carpetas) {
    for (const ext of candidatas) {
      const ruta = path.resolve(carpeta, orden + ext);
      try { if (fs.statSync(ruta).isFile()) return ruta; } catch { /* no está ahí */ }
    }
  }
  return null;
}

/** @param {number} pid  termina el proceso y los que lanzó */
function terminarArbol(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
  else try { process.kill(-pid, 'SIGKILL'); } catch { /* ya no queda nada */ }
}

/**
 * @param {string[]} partes  ejecutable y argumentos
 * @param {{ cwd: string, env: Record<string, string>, timeoutMs: number, salidaMaxBytes: number }} o
 * @returns {Promise<{ exitCode: number|null, stdout: string, stderr: string, timedOut: boolean, infraError: boolean }>}
 */
function ejecutarEnEquipo(partes, o) {
  const sinOrden = () => Promise.resolve({ exitCode: null, stdout: '', stderr: `No se encuentra «${partes[0]}» en tu equipo. Instálalo o corrige el comando de pruebas.`, timedOut: false, infraError: true });
  let ejecutable = partes[0];
  let argumentos = partes.slice(1);
  let literal = false;
  if (process.platform === 'win32') {
    const ruta = localizarEnWindows(partes[0], o.env, o.cwd);
    if (ruta === null) return sinOrden();
    ejecutable = ruta;
    if (/\.(cmd|bat)$/i.test(ruta)) {
      // El intérprete de Windows reinterpreta estos caracteres incluso entre comillas: se rechazan
      if ([ruta, ...argumentos].some((a) => /["%\r\n]/.test(a))) {
        return Promise.resolve({ exitCode: null, stdout: '', stderr: 'El comando de pruebas tiene comillas, % o saltos de línea que no se pueden pasar con seguridad en Windows.', timedOut: false, infraError: true });
      }
      const linea = [ruta, ...argumentos].map((a) => `"${a.replace(/\\+$/, '$&$&')}"`).join(' ');
      ejecutable = process.env.ComSpec ?? 'cmd.exe';
      argumentos = ['/d', '/s', '/c', `"${linea}"`];
      literal = true;
    }
  }
  return new Promise((resolver) => {
    const hijo = spawn(ejecutable, argumentos, { cwd: o.cwd, env: o.env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, windowsVerbatimArguments: literal, detached: process.platform !== 'win32' });
    const salidas = { stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    for (const nombre of /** @type {const} */ (['stdout', 'stderr'])) {
      hijo[nombre].on('data', (d) => {
        const junto = Buffer.concat([salidas[nombre], d]);
        salidas[nombre] = junto.length > o.salidaMaxBytes ? junto.subarray(junto.length - o.salidaMaxBytes) : junto;
      });
    }
    let agotado = false;
    let terminado = false;
    /** @type {NodeJS.Timeout|undefined} */ let gracia;
    const reloj = setTimeout(() => { agotado = true; if (hijo.pid) terminarArbol(hijo.pid); }, o.timeoutMs);
    const fin = (/** @type {number|null} */ codigo, /** @type {string} */ error = '') => {
      if (terminado) return;
      terminado = true;
      clearTimeout(reloj);
      clearTimeout(gracia);
      // Lo que la prueba dejó en marcha no debe seguir vivo (en Windows el árbol ya no se puede recorrer sin el padre)
      if (hijo.pid && process.platform !== 'win32') terminarArbol(hijo.pid);
      hijo.stdout.destroy();
      hijo.stderr.destroy();
      resolver({ exitCode: agotado ? null : codigo, stdout: salidas.stdout.toString('utf8'), stderr: salidas.stderr.toString('utf8') + error, timedOut: agotado, infraError: error !== '' });
    };
    hijo.on('error', (e) => fin(null, `No se pudo ejecutar «${partes[0]}»: ${e.message}`));
    // Un nieto que conserve las tuberías retrasaría `close` sin límite
    hijo.on('exit', (codigo) => { gracia = setTimeout(() => fin(codigo ?? 1), 3000); });
    hijo.on('close', (codigo) => fin(codigo ?? 1));
  });
}

export class RunnerLocal extends SandboxRunner {
  /** @param {ConstructorParameters<typeof SandboxRunner>[0]} opciones */
  constructor(opciones) {
    // No hay Docker: un `cli` vacío evita crear el real y hace fallar cualquier intento de usarlo
    super({ ...opciones, cli: opciones.cli ?? /** @type {any} */ ({}) });
    this.local = true;
  }

  /** @param {string} cwd  proyecto (o una copia suya): las pruebas corren sobre otra copia */
  async test(cwd) {
    const t0 = Date.now();
    const devolver = (/** @type {any} */ r) => ({
      ok: r.exitCode === 0 && !r.timedOut && !r.infraError, exitCode: r.exitCode, stdout: r.stdout ?? '', stderr: r.stderr ?? '',
      timedOut: r.timedOut ?? false, infraError: r.infraError ?? false, oomKilled: false, durationMs: Date.now() - t0,
    });
    const proyecto = path.resolve(this.o.dirMotor, '..', '..', '..');
    const copia = path.resolve(this.o.dirMotor, 'staging', `${process.pid}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}-${++this.n}`);
    try {
      let partes;
      try {
        crearCopia(cwd, copia, { excluir: this.o.excluir, privada: true });
        partes = dividirComando(this.o.testCmd);
        if (partes.length === 0) throw new Error('No hay comando de pruebas');
      } catch (e) {
        return devolver({ exitCode: null, stderr: `No se pudieron preparar las pruebas: ${e instanceof Error ? e.message : e}`, infraError: true });
      }
      return devolver(await ejecutarEnEquipo(partes, {
        cwd: copia,
        env: entornoSinCredenciales(process.env, path.join(proyecto, 'node_modules', '.bin')),
        timeoutMs: this.o.timeoutMs ?? 120_000,
        salidaMaxBytes: this.o.salidaMaxBytes ?? 1_048_576,
      }));
    } finally {
      if (!eliminarCopia(copia)) this.copiasSinBorrar.push(copia);
    }
  }

  /** No hay contenedores que barrer. */
  barrerHuerfanos() {
    return Promise.resolve(0);
  }
}
