#!/usr/bin/env node
/**
 * Regla I8: nada se integra con trabajo sin guardar. Mira `git status` en la carpeta dada y en todos sus árboles de trabajo.
 * Solo lee. Sale con 0 si todos están limpios, 1 si alguno no lo está y 2 si no se pudo mirar (nunca se da por limpio).
 *
 *   node scripts/arbol-limpio.mjs [carpeta]
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) =>
  spawnSync('git', ['--no-optional-locks', '-C', cwd, ...args], { encoding: 'utf8', timeout: 60_000 });

const raiz = resolve(process.argv[2] ?? '.');
const lista = git(raiz, 'worktree', 'list', '--porcelain');
if (lista.status !== 0) {
  console.error(`No se pudo mirar ${raiz}: ${(lista.stderr || String(lista.error ?? '')).trim()}`);
  process.exit(2);
}

let codigo = 0;
for (const linea of lista.stdout.split(/\r?\n/)) {
  if (!linea.startsWith('worktree ')) continue;
  const arbol = linea.slice('worktree '.length);
  const r = git(arbol, 'status', '--porcelain');
  if (r.status !== 0) { console.log(`sin comprobar  ${arbol}`); codigo = 2; continue; }
  const cambios = r.stdout.split('\n').filter(Boolean).length;
  console.log(`${cambios === 0 ? 'limpio       ' : `${String(cambios).padStart(3)} sin guardar`}  ${arbol}`);
  if (cambios > 0 && codigo === 0) codigo = 1;
}
process.exit(codigo);
