// @ts-check
/**
 * runner-aislado-so.js — Ejecuta las pruebas del ciclo con aislamiento de sistema operativo (nivel `aislado-so`).
 *
 * Misma interfaz que SandboxRunner. Mecanismo, argumentos y límites: core/sandbox/aislamiento-so.js. La copia de trabajo
 * se prepara con staging.js (sin secretos, sin .git, sin estado de Fragua), como para el contenedor.
 * Antes de la primera tanda corren las sondas dentro del mismo aislamiento; si alguna falla no se ejecuta nada.
 * No registra imagen (`ultimaImagen` queda en null): su veredicto nunca cuenta como contenedor para la garantía.
 */

import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { homedir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { SandboxRunner, dividirComando } from './sandbox-runner.js';
import { crearCopia, eliminarCopia } from './staging.js';
import { SONDA, argvBwrap, argvSandboxExec, entornoAislado, perfilSandboxExec } from './aislamiento-so.js';
import { raizDeEstado } from '../estado-usuario.js';

/**
 * @typedef {(argv: string[], o: { cwd: string, env: Record<string, string>, timeoutMs: number, salidaMaxBytes: number }) =>
 *   Promise<{ code: number|null, stdout: string, stderr: string, timedOut: boolean, error?: string }>} Ejecutor
 */

/** @type {Ejecutor} */
function ejecutarReal(argv, o) {
  return new Promise((resolver) => {
    const hijo = spawn(argv[0], argv.slice(1), { cwd: o.cwd, env: o.env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const salidas = { stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    for (const nombre of /** @type {const} */ (['stdout', 'stderr'])) {
      hijo[nombre].on('data', (d) => {
        const junto = Buffer.concat([salidas[nombre], d]);
        salidas[nombre] = junto.length > o.salidaMaxBytes ? junto.subarray(junto.length - o.salidaMaxBytes) : junto;
      });
    }
    let agotado = false;
    let hecho = false;
    const matar = () => { try { if (hijo.pid) process.kill(-hijo.pid, 'SIGKILL'); } catch { /* ya no está */ } };
    const reloj = setTimeout(() => { agotado = true; matar(); }, o.timeoutMs);
    const fin = (/** @type {number|null} */ code, error = '') => {
      if (hecho) return;
      hecho = true;
      clearTimeout(reloj);
      matar();
      resolver({ code: agotado ? null : code, stdout: salidas.stdout.toString('utf8'), stderr: salidas.stderr.toString('utf8'), timedOut: agotado, ...(error ? { error } : {}) });
    };
    hijo.on('error', (e) => fin(null, e.message));
    hijo.on('close', (code) => fin(code));
  });
}

export class RunnerAisladoSo extends SandboxRunner {
  /**
   * @param {ConstructorParameters<typeof SandboxRunner>[0] & { mecanismo: 'bwrap'|'sandbox-exec', binario: string,
   *   plataforma?: string, ejecutar?: Ejecutor, home?: string }} opciones
   */
  constructor(opciones) {
    // No hay Docker: un `cli` vacío hace fallar cualquier intento de usarlo
    super({ ...opciones, cli: /** @type {any} */ ({}) });
    this.local = false;
    this.nivelAislamiento = 'aislado-so';
    this.so = opciones;
    this.sondaHecha = false;
  }

  /**
   * Orden completa, cwd y entorno para ejecutar `partes` dentro del aislamiento sobre `copia`.
   * @param {string} copia @param {string} proyecto @param {string[]} partes
   */
  orden(copia, proyecto, partes) {
    const home = this.so.home ?? homedir();
    const nodePrefijo = path.dirname(path.dirname(process.execPath));
    const nm = path.join(proyecto, 'node_modules');
    const nodeModules = fs.existsSync(nm) ? nm : null;
    if (this.so.mecanismo === 'bwrap') {
      const env = entornoAislado({ home: '/tmp', tmp: '/tmp', binarios: [path.dirname(process.execPath), '/node_modules/.bin'] });
      return { argv: argvBwrap({ copia, partes, nodePrefijo, nodeModules, env, binario: this.so.binario }), cwd: copia, env: { PATH: '/usr/bin:/bin' } };
    }
    const tmp = path.join(copia, '.fragua-tmp');
    fs.mkdirSync(tmp, { recursive: true });
    let estadoUsuario = null;
    try { estadoUsuario = raizDeEstado(); } catch { /* sin estado declarado: la carpeta personal ya está denegada */ }
    const perfil = perfilSandboxExec({ copia, home, estadoUsuario, lecturas: [nodePrefijo, ...(nodeModules ? [nodeModules] : [])] });
    const env = entornoAislado({ home: tmp, tmp, binarios: [path.dirname(process.execPath), ...(nodeModules ? [path.join(nodeModules, '.bin')] : [])] });
    return { argv: argvSandboxExec({ perfil, partes, binario: this.so.binario }), cwd: copia, env };
  }

  /** @param {string} cwd  proyecto (o una copia suya): las pruebas corren sobre otra copia */
  async test(cwd) {
    const t0 = Date.now();
    const devolver = (/** @type {any} */ r) => ({
      ok: r.exitCode === 0 && !r.timedOut && !r.infraError, exitCode: r.exitCode, stdout: r.stdout ?? '', stderr: r.stderr ?? '',
      timedOut: r.timedOut ?? false, infraError: r.infraError ?? false, oomKilled: false, durationMs: Date.now() - t0,
    });
    const ejecutar = this.so.ejecutar ?? ejecutarReal;
    const lim = { timeoutMs: this.o.timeoutMs ?? 120_000, salidaMaxBytes: this.o.salidaMaxBytes ?? 1_048_576 };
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
      const proyecto = path.resolve(cwd);
      if (!this.sondaHecha) {
        const dentro = this.so.mecanismo === 'bwrap' ? '/trabajo/.fragua-sonda' : path.join(copia, '.fragua-sonda');
        const home = this.so.home ?? homedir();
        const o = this.orden(copia, proyecto, [process.execPath, '-e', SONDA, path.join(home, '.fragua-sonda'), home, dentro]);
        const s = await ejecutar(o.argv, { cwd: o.cwd, env: o.env, timeoutMs: 30_000, salidaMaxBytes: 4096 });
        if (s.code !== 0 || s.timedOut) {
          const que = s.code === 3 ? `las sondas encontraron un hueco: ${s.stdout.slice(0, 300)}` : `las sondas no se pudieron ejecutar: ${(s.error ?? s.stderr ?? '').slice(0, 300) || `código ${s.code}`}`;
          return devolver({ exitCode: null, stderr: `El aislamiento ${this.so.mecanismo} no se pudo comprobar (${que}). No se ejecutó ninguna prueba.`, infraError: true });
        }
        this.sondaHecha = true;
      }
      const o = this.orden(copia, proyecto, partes);
      const r = await ejecutar(o.argv, { cwd: o.cwd, env: o.env, ...lim });
      if (r.error) return devolver({ exitCode: null, stderr: `No se pudo ejecutar ${this.so.mecanismo}: ${r.error}`, infraError: true });
      return devolver({ exitCode: r.code, stdout: r.stdout, stderr: r.stderr, timedOut: r.timedOut });
    } finally {
      if (!eliminarCopia(copia)) this.copiasSinBorrar.push(copia);
    }
  }

  /** No hay contenedores que barrer. */
  barrerHuerfanos() {
    return Promise.resolve(0);
  }
}
