// @ts-check
/**
 * Tope de tiempo global por archivo de prueba. Lo carga `scripts/pruebas.mjs` con `--import <este archivo>?ms=<tope>`; el
 * ejecutor de pruebas pasa esa opción al proceso de cada archivo. No toca el límite de ninguna prueba.
 *
 * La opción propia del ejecutor (`--test-timeout`) da la prueba por vencida pero NO termina un proceso al que le queda algo
 * abierto (un temporizador, un servidor, un hijo): la pasada seguía colgada. Aquí vigila un hilo aparte, que dispara aunque
 * el hilo principal esté bloqueado, y termina el proceso del archivo y los que haya lanzado. El archivo cuenta como fallo.
 *
 * Límite: un proceso nieto cuyo padre ya terminó no cuelga del árbol y no se alcanza.
 */
import { spawnSync } from 'node:child_process';
import { writeSync } from 'node:fs';
import { isMainThread, Worker, workerData } from 'node:worker_threads';

const MARCA = 'fragua-tope-por-archivo';

/** @param {number} raiz @returns {number[]} procesos que descienden de `raiz` (fuera de Windows) */
function descendientes(raiz) {
  const r = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8', timeout: 10_000 });
  const pares = String(r.stdout ?? '').split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((p) => p.length === 2);
  /** @type {number[]} */
  const salida = [];
  const pendientes = [raiz];
  while (pendientes.length > 0) {
    const padre = pendientes.pop();
    for (const [pid, ppid] of pares) if (ppid === padre && pid !== r.pid && !salida.includes(pid)) { salida.push(pid); pendientes.push(pid); }
  }
  return salida;
}

/** @param {{ ms: number, archivo: string }} d */
function terminar(d) {
  // Escritura directa en el descriptor: la normal de un hilo secundario pasa por el principal, que puede estar bloqueado
  writeSync(2, `[pruebas] TOPE POR ARCHIVO: ${d.archivo} lleva más de ${Math.round(d.ms / 1000)} s; se termina su proceso y los que lanzó.\n`);
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(process.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
  else for (const pid of descendientes(process.pid)) { try { process.kill(pid, 'SIGKILL'); } catch { /* ya terminó */ } }
  process.kill(process.pid, 'SIGKILL');
}

if (!isMainThread) {
  if (workerData?.marca === MARCA) setTimeout(() => terminar(workerData), workerData.ms);
} else if (process.env.NODE_TEST_CONTEXT) {
  // Solo en el proceso de un archivo de prueba, nunca en el ejecutor que los reparte
  const ms = Number(new URL(import.meta.url).searchParams.get('ms'));
  if (Number.isInteger(ms) && ms > 0) {
    new Worker(new URL(import.meta.url), { execArgv: [], workerData: { marca: MARCA, ms: Math.min(ms, 2_147_000_000), archivo: process.argv[1] ?? '(archivo desconocido)' } }).unref();
  }
}
