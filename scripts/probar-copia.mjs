#!/usr/bin/env node
// @ts-check
/**
 * Prueba la copia pública tal como la recibirá quien la descargue (spec 2026-12-05-copia-publica-probada-y-avisos-completos,
 * requisito 001): la genera con `scripts/copia-publica.mjs`, la extrae con git en una carpeta temporal propia (con los permisos
 * de ejecución de lo versionado), ejecuta dentro una orden y borra la carpeta. No envía nada ni mueve ramas.
 *
 *   node scripts/probar-copia.mjs [--padre <commit>] [--origen <commit>] [--instalar] [--conservar] [-- <orden> <argumentos…>]
 *
 * Sin orden ejecuta la suite completa. `node` es el que ejecuta este guion. Las dependencias son las de este repositorio,
 * enlazadas; con `--instalar` se instalan en la copia con `npm ci --ignore-scripts` (usa la red o la caché de npm).
 * Se prueba lo CONFIRMADO. Salida: la de la orden · 1 no se pudo generar o extraer la copia · 2 uso incorrecto.
 */

import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { prepararCopia } from './copia-publica.mjs';

const SUITE = ['node', 'scripts/pruebas.mjs', 'todo'];

/** Sin variables de git ni del ejecutor de pruebas heredadas: la copia es otro repositorio y otra ejecución. */
function entornoLimpio() {
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'NODE_TEST_CONTEXT'));
}

/** @param {string} cwd @param {...string} args */
function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: entornoLimpio(), maxBuffer: 64 * 1048576 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falló: ${String(r.stderr || r.error?.message).trim()}`);
  return r.stdout.trim();
}

/**
 * Un repositorio nuevo que toma prestados los objetos del de origen: ve el commit de la copia (que no tiene rama) sin crear
 * nada allí, y vale también si el origen es una descarga superficial.
 * @param {string} raiz @param {string} commit @param {string} destino
 */
function extraer(raiz, commit, destino) {
  const comun = resolve(raiz, git(raiz, 'rev-parse', '--git-common-dir'));
  git(raiz, 'init', '-q', destino);
  mkdirSync(join(destino, '.git', 'objects', 'info'), { recursive: true });
  writeFileSync(join(destino, '.git', 'objects', 'info', 'alternates'), `${join(comun, 'objects').replace(/\\/g, '/')}\n`);
  if (existsSync(join(comun, 'shallow'))) copyFileSync(join(comun, 'shallow'), join(destino, '.git', 'shallow'));
  git(destino, 'update-ref', 'refs/heads/main', commit);
  git(destino, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  git(destino, 'reset', '--hard', '-q');
}

/**
 * @param {{ raiz: string, padre: string, origen?: string, instalar?: boolean, conservar?: boolean, orden: string[] }} o
 * @returns {number} código de salida de la orden
 */
export function probarCopia({ raiz, padre, origen, instalar = false, conservar = false, orden }) {
  const commit = prepararCopia({ raiz, padre, origen });
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'fragua-copia-probada-')));
  const destino = join(base, 'copia');
  const dependencias = join(destino, 'node_modules');
  let enlazadas = false;
  try {
    extraer(raiz, commit, destino);
    console.error(`Copia ${commit} extraída en ${destino}`);
    if (instalar) {
      const npm = process.platform === 'win32' ? 'npm.cmd ci --ignore-scripts' : 'npm ci --ignore-scripts';
      const r = spawnSync(npm, { cwd: destino, env: entornoLimpio(), stdio: 'inherit', shell: true });
      if (r.status !== 0) throw new Error('no se pudieron instalar las dependencias en la copia');
    } else if (existsSync(join(raiz, 'node_modules'))) {
      // En Linux un enlace no casa con «node_modules/» y la copia parecería tener cambios
      mkdirSync(join(destino, '.git', 'info'), { recursive: true });
      appendFileSync(join(destino, '.git', 'info', 'exclude'), '\nnode_modules\n');
      symlinkSync(join(raiz, 'node_modules'), dependencias, 'junction');
      enlazadas = true;
    }
    const [programa, ...argumentos] = orden;
    const r = spawnSync(programa === 'node' ? process.execPath : programa, argumentos, { cwd: destino, env: entornoLimpio(), stdio: 'inherit' });
    if (r.error) throw new Error(`no se pudo ejecutar «${orden.join(' ')}» en la copia: ${r.error.message}`);
    return r.status ?? 1;
  } finally {
    if (conservar) console.error(`La copia se conserva en ${destino}`);
    else {
      // El enlace se quita antes: borrar la carpeta nunca debe alcanzar las dependencias del origen
      if (enlazadas) unlinkSync(dependencias);
      rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }
}

/** @param {string[]} args */
function opciones(args) {
  const corte = args.indexOf('--');
  const propias = corte === -1 ? args : args.slice(0, corte);
  const orden = corte === -1 ? SUITE : args.slice(corte + 1);
  /** @type {{ padre: string, origen?: string, instalar: boolean, conservar: boolean, orden: string[] }} */
  const o = { padre: 'HEAD', instalar: false, conservar: false, orden };
  for (let i = 0; i < propias.length; i++) {
    if (propias[i] === '--instalar') o.instalar = true;
    else if (propias[i] === '--conservar') o.conservar = true;
    else if ((propias[i] === '--padre' || propias[i] === '--origen') && propias[i + 1] !== undefined) {
      if (propias[i] === '--padre') o.padre = propias[++i];
      else o.origen = propias[++i];
    } else return null;
  }
  return orden.length > 0 ? o : null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = opciones(process.argv.slice(2));
  if (!o) {
    console.error('Uso: node scripts/probar-copia.mjs [--padre <commit>] [--origen <commit>] [--instalar] [--conservar] [-- <orden> <argumentos…>]');
    process.exit(2);
  }
  try {
    const raiz = git(process.cwd(), 'rev-parse', '--show-toplevel');
    const codigo = probarCopia({ raiz, ...o });
    console.error(codigo === 0 ? 'La copia pública pasa lo ejecutado dentro de ella. No se ha enviado nada.' : `La copia pública FALLA (código ${codigo}).`);
    process.exitCode = codigo;
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 1;
  }
}
