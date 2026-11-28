// @ts-check
/**
 * Spec 2026-11-27-runner-falla-cerrado: un lenguaje sin runner detiene el motor clásico con un error
 * de clase propia y un código de salida propio; nunca se ejecuta `npm test` sobre un proyecto que no es de Node.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, chmodSync } from 'node:fs';
import { join, resolve, dirname, delimiter } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { runnerForStack, ErrorRunnerNoDisponible, NodeRunner, PythonRunner, GoRunner, RustRunner } from '../core/runners/index.js';
import { SALIDA } from '../core/engine-cli.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MOTOR = join(RAIZ, 'core', 'engine-cli.js');

describe('runnerForStack: caracterización de los lenguajes con runner (CA-001-03)', () => {
  const casos = [
    ['typescript', NodeRunner], ['javascript', NodeRunner], ['python', PythonRunner], ['go', GoRunner], ['rust', RustRunner],
  ];
  for (const [lenguaje, Clase] of casos) {
    test(`${lenguaje} devuelve ${Clase.name}`, () => {
      assert.ok(runnerForStack(/** @type {any} */ ({ lenguaje }), tmpdir()) instanceof Clase);
    });
  }
});

describe('runnerForStack: falla cerrado (CA-001-01, CA-001-04)', () => {
  for (const lenguaje of ['java', 'ruby', 'php', 'csharp', 'dart', 'unknown']) {
    test(`${lenguaje} lanza ErrorRunnerNoDisponible con el lenguaje y no devuelve un NodeRunner`, () => {
      let error;
      try { runnerForStack(/** @type {any} */ ({ lenguaje }), tmpdir()); } catch (e) { error = e; }
      assert.ok(error instanceof ErrorRunnerNoDisponible, 'debe lanzar la clase propia');
      assert.equal(error.lenguaje, lenguaje);
      assert.equal(error.code, 'runner_no_disponible');
      // CA-002-01: lenguaje detectado, lenguajes con runner, y que no se ejecutó nada; en español e inglés
      for (const l of ['typescript', 'javascript', 'python', 'go', 'rust']) assert.ok(error.message.includes(l), `lista ${l}`);
      assert.ok(error.message.includes(lenguaje));
      assert.match(error.message, /no se ejecut/i);
      assert.match(error.message, /nothing was run/i);
    });
  }
});

describe('SALIDA: código propio (CA-002-02)', () => {
  test('RUNNER_NO_DISPONIBLE es 5, distinto de 0, 1, 3 y 4', () => {
    assert.equal(SALIDA.RUNNER_NO_DISPONIBLE, 5);
    assert.equal(new Set(Object.values(SALIDA)).size, Object.values(SALIDA).length, 'ningún código repetido');
  });
});

/** Proyecto Java mínimo y un `npm` falso en el PATH que anota si se invoca. */
function proyectoJava() {
  const dir = mkdtempSync(join(tmpdir(), 'runner-java-'));
  mkdirSync(join(dir, '.sdd'), { recursive: true });
  writeFileSync(join(dir, 'pom.xml'), '<project/>');
  const tareas = join(dir, 'tareas.json');
  writeFileSync(tareas, JSON.stringify([{ id: 't1', titulo: 'x', agente: 'desarrollador-backend', estado: 'pendiente', dependencias: [] }]));
  const falsos = mkdtempSync(join(tmpdir(), 'npm-falso-'));
  const marca = join(falsos, 'npm-invocado.txt');
  writeFileSync(join(falsos, 'npm'), `#!/bin/sh\necho invocado > "${marca.split('\\').join('/')}"\nexit 0\n`);
  chmodSync(join(falsos, 'npm'), 0o755);
  writeFileSync(join(falsos, 'npm.cmd'), `@echo off\r\necho invocado> "${marca}"\r\nexit /b 0\r\n`);
  return { dir, tareas, falsos, marca };
}
const entorno = (falsos) => {
  const env = { ...process.env, PATH: falsos + delimiter + (process.env.PATH ?? ''), ANTHROPIC_API_KEY: 'clave-falsa' };
  delete env.FORGE_LLM_PROVIDER; delete env.FRAGUA_LLM_PROVIDER;
  return env;
};
const motor = (args, dir, falsos) => spawnSync(process.execPath, [MOTOR, ...args, '--cwd', dir], { encoding: 'utf8', timeout: 60_000, env: entorno(falsos) });

describe('motor clásico con un proyecto Java', () => {
  test('run --motor clasico sale con 5, explica y no invoca npm (CA-001-02, CA-002-01)', () => {
    const { dir, tareas, falsos, marca } = proyectoJava();
    const r = motor(['run', '--motor', 'clasico', '--tasks', tareas], dir, falsos);
    assert.equal(r.status, SALIDA.RUNNER_NO_DISPONIBLE, r.stdout + r.stderr);
    assert.match(r.stderr, /java/);
    assert.match(r.stderr, /nothing was run/i);
    assert.equal(existsSync(marca), false, 'npm no debe invocarse');
  });
  test('status sale con 0 (CA-003-01)', () => {
    const { dir, falsos } = proyectoJava();
    const r = motor(['status'], dir, falsos);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stderr + r.stdout, /runner_no_disponible|no hay runner/i);
  });
  test('run --motor ciclo sigue rechazándose en comprobarProyecto, sin el error de runner (CA-003-02)', () => {
    const { dir, tareas, falsos } = proyectoJava();
    const r = motor(['run', '--motor', 'ciclo', '--tasks', tareas, '--force'], dir, falsos);
    assert.notEqual(r.status, SALIDA.RUNNER_NO_DISPONIBLE);
    assert.match(r.stderr + r.stdout, /no cubre todavía proyectos en "java"/);
  });
});
