#!/usr/bin/env node
// @ts-check
/**
 * cobertura.mjs — las pruebas con cobertura y umbral (spec 2026-12-04-higiene-ejecutable; ADR-60, propuesta).
 * El umbral es PROVISIONAL y es el de docs/COBERTURA.md (una prueba impide que se separen). La CI no ejecuta esta orden.
 *
 *   node scripts/cobertura.mjs [--umbral lineas,ramas,funciones] [-- <archivos de prueba>]
 *
 * Sin archivos, la suite entera (`scripts/pruebas.mjs todo`). Salida: la de las pruebas (distinta de 0 si algo falla o no se
 * llega al umbral) · 2 uso incorrecto o esta versión de Node no admite umbrales: no se mide sin umbral en su lugar.
 */

import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const UMBRAL = Object.freeze({ lineas: 80, ramas: 75, funciones: 75 });

/** @param {{ lineas: number, ramas: number, funciones: number }} u */
export function argumentosDeCobertura(u) {
  return ['--experimental-test-coverage', `--test-coverage-lines=${u.lineas}`, `--test-coverage-branches=${u.ramas}`, `--test-coverage-functions=${u.funciones}`];
}

function main() {
  const argv = process.argv.slice(2);
  let umbral = { ...UMBRAL };
  /** @type {string[]} */
  let archivos = [];
  const uso = () => { console.error('Uso: node scripts/cobertura.mjs [--umbral lineas,ramas,funciones] [-- <archivos de prueba>]'); process.exit(2); };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--') { archivos = argv.slice(i + 1); break; }
    if (argv[i] !== '--umbral') uso();
    const v = String(argv[++i] ?? '').split(',').map(Number);
    if (v.length !== 3 || v.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) uso();
    umbral = { lineas: v[0], ramas: v[1], funciones: v[2] };
  }
  const admite = spawnSync(process.execPath, ['--test-coverage-lines=1', '-e', ''], { encoding: 'utf8' });
  if (admite.status !== 0) {
    console.error(`Node ${process.versions.node} no admite umbrales de cobertura. Usa una versión que los admita (comprobado con 24.20.0).`);
    process.exit(2);
  }
  const argumentos = archivos.length > 0
    ? ['--test', ...argumentosDeCobertura(umbral), ...archivos]
    : [join(dirname(fileURLToPath(import.meta.url)), 'pruebas.mjs'), 'todo', ...argumentosDeCobertura(umbral)];
  console.log(`Umbral provisional: líneas ${umbral.lineas} %, ramas ${umbral.ramas} %, funciones ${umbral.funciones} %.`);
  const r = spawnSync(process.execPath, argumentos, { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
