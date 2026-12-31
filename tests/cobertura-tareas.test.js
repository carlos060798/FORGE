// @ts-check
/**
 * E3-03: comprobación sin modelo. Cada criterio tiene tarea, y todo lo que se consume lo provee una tarea anterior.
 * Sin modelos, sin red ni Docker: la parada llega antes.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

import { coberturaDelProyecto, comprobarCobertura } from '../core/ciclo/cobertura.js';
import { aprobarSpecDePrueba, usarHomeDePrueba } from './helpers-spec-aprobada.js';

usarHomeDePrueba();
const MOTOR = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'core', 'engine-cli.js');
const SPEC = '# Suma\n\n- CA-001-01: suma dos números\n- CA-001-02: rechaza texto\n';
const tarea = (/** @type {string} */ id, /** @type {Record<string, unknown>} */ extra = {}) => ({ id, ...extra });
const codigos = (/** @type {{ problemas: { codigo: string }[] }} */ r) => r.problemas.map((p) => p.codigo);

describe('E3-03: cada criterio tiene tarea', () => {
  test('un criterio sin tarea es un problema que lo nombra', () => {
    const r = comprobarCobertura({ specMd: SPEC, tareas: [tarea('T1', { cubre_cas: ['CA-001-01'] })] });
    assert.deepEqual(codigos(r), ['COBERTURA-CA-SIN-TAREA']);
    assert.match(r.problemas[0].texto, /CA-001-02/);
  });

  test('todos cubiertos: sin problemas', () => {
    const r = comprobarCobertura({ specMd: SPEC, tareas: [tarea('T1', { cubre_cas: ['CA-001-01'] }), tarea('T2', { cubre_cas: ['CA-001-02'] })] });
    assert.deepEqual(r, { problemas: [], avisos: [] });
  });

  test('una lista que no declara ningún criterio (proyecto anterior) avisa y no detiene', () => {
    const r = comprobarCobertura({ specMd: SPEC, tareas: [tarea('T1'), tarea('T2', { cubre_cas: [] })] });
    assert.deepEqual(r.problemas, []);
    assert.equal(r.avisos.length, 1);
  });
});

describe('E3-03: todo lo que se consume lo provee una tarea anterior', () => {
  const sin = (/** @type {any[]} */ tareas) => comprobarCobertura({ specMd: '# sin criterios', tareas });

  test('provisto antes en la lista, o por una dependencia escrita después', () => {
    assert.deepEqual(sin([tarea('T1', { provee: ['sumar'] }), tarea('T2', { consume: ['sumar'] })]).problemas, []);
    assert.deepEqual(sin([tarea('T1', { consume: ['sumar'], depende_de: ['T2'] }), tarea('T2', { provee: ['sumar'] })]).problemas, []);
  });

  test('nadie lo provee, lo provee una posterior o ella misma', () => {
    for (const tareas of [
      [tarea('T1', { consume: ['sumar'] })],
      [tarea('T1', { consume: ['sumar'] }), tarea('T2', { provee: ['sumar'] })],
      [tarea('T1', { consume: ['sumar'], provee: ['sumar'] })],
      [tarea('T1', { provee: ['sumar'], dependencias: ['T2'] }), tarea('T2', { consume: ['sumar'] })],
    ]) {
      const r = sin(tareas);
      assert.deepEqual(codigos(r), ['COBERTURA-CONSUMO-SIN-PROVEEDOR']);
      assert.match(r.problemas[0].texto, /sumar/);
    }
  });

  test('una tarea omitida no provee; una ya cerrada no se vuelve a comprobar', () => {
    assert.deepEqual(codigos(sin([tarea('T1', { provee: ['x'], estado: 'omitida' }), tarea('T2', { consume: ['x'] })])), ['COBERTURA-CONSUMO-SIN-PROVEEDOR']);
    assert.deepEqual(sin([tarea('T1', { consume: ['x'], estado: 'completada' })]).problemas, []);
  });

  test('un dato mal escrito detiene, con la tarea y el campo', () => {
    const r = sin([tarea('T1', { archivos: ['../fuera'] })]);
    assert.deepEqual(codigos(r), ['COBERTURA-DATO-INVALIDO']);
    assert.match(r.problemas[0].texto, /T1.*archivos/);
  });

  test('dependencias en círculo: no se cuelga', () => {
    sin([tarea('T1', { depende_de: ['T2'], consume: ['x'] }), tarea('T2', { depende_de: ['T1'], provee: ['x'] })]);
  });
});

/** @param {Record<string, any>} tareas @param {Record<string, unknown>} [estado] */
function proyecto(tareas, estado = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'cobertura-')));
  const spec = join(dir, '.sdd', 'especificaciones', 's1');
  mkdirSync(spec, { recursive: true });
  writeFileSync(join(spec, 'spec.md'), SPEC);
  writeFileSync(join(spec, '.estado-tareas.json'), JSON.stringify({ tareas }));
  writeFileSync(join(dir, '.sdd', 'estado.json'), JSON.stringify({ spec_activa: 's1', spec_aprobado: true, pipeline_step: 'code', ...estado }));
  return dir;
}

describe('E3-03: sobre el proyecto', () => {
  const T = { estado: 'pendiente', agente: 'desarrollador-backend', depende_de: [] };

  test('cuenta también las tareas cerradas y las de --tasks; sin lista de la especificación no se aplica', () => {
    const dir = proyecto({ T001: { ...T, estado: 'completada', cubre_cas: ['CA-001-01'] } });
    const estado = { spec_activa: 's1' };
    assert.deepEqual(codigos(/** @type {any} */ (coberturaDelProyecto(dir, estado))), ['COBERTURA-CA-SIN-TAREA']);
    assert.deepEqual(coberturaDelProyecto(dir, estado, [{ id: 'X', cubre_cas: ['CA-001-02'] }])?.problemas, []);
    assert.equal(coberturaDelProyecto(dir, {}), null);
    assert.equal(coberturaDelProyecto(dir, { spec_activa: 'otra' }), null);
    assert.equal(coberturaDelProyecto(dir, { spec_activa: '../s1' }), null);
  });

  const correr = (/** @type {string} */ dir, /** @type {string[]} */ ...mas) => spawnSync(process.execPath, [MOTOR, 'run', ...mas, '--cwd', dir], {
    encoding: 'utf8', timeout: 60_000, env: { ...process.env, FORGE_LLM_PROVIDER: 'stub', FRAGUA_LLM_PROVIDER: 'stub', NO_COLOR: '1' },
  });
  const eventos = (/** @type {string} */ dir) => (existsSync(join(dir, '.sdd', 'events.jsonl')) ? readFileSync(join(dir, '.sdd', 'events.jsonl'), 'utf8') : '');

  test('un criterio sin tarea detiene el arranque sin iniciar ninguna tarea', () => {
    const dir = proyecto({ T001: { ...T, cubre_cas: ['CA-001-01'] } });
    aprobarSpecDePrueba(dir);
    const r = correr(dir, '--detalle');
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /COBERTURA-CA-SIN-TAREA/);
    assert.match(r.stderr, /CA-001-02/);
    assert.doesNotMatch(eventos(dir), /task_started/);
    assert.doesNotMatch(r.stdout, /Ejecutando \d+ tareas/);
  });

  test('--force sigue adelante y queda registrado', () => {
    const dir = proyecto({ T001: { ...T, cubre_cas: ['CA-001-01'] } });
    aprobarSpecDePrueba(dir);
    const r = correr(dir, '--force', '--motor', 'clasico');
    assert.match(r.stdout + r.stderr, /COBERTURA-CA-SIN-TAREA/);
    assert.match(eventos(dir), /pipeline_step_forzado.*cobertura/);
  });
});
