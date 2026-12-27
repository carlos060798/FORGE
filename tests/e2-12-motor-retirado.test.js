// @ts-check
/**
 * E2-12: el motor clásico y la ejecución en paralelo se retiraron. Pedirlos da un error que lo explica, con salida distinta
 * de 0, sin llamar a ningún modelo ni ejecutar nada.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDA } from '../core/engine-cli.js';
import { Orchestrator } from '../core/orchestrator.js';
import { EventLog } from '../core/event-log.js';

const MOTOR = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'core', 'engine-cli.js');
const TAREAS = [{ id: 't1', titulo: 'x', agente: 'desarrollador-backend', estado: 'pendiente', dependencias: [] }];

function proyecto(config) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'e2-12-')));
  mkdirSync(join(dir, '.sdd'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', scripts: { test: 'node -e "process.exit(1)"' } }));
  if (config) writeFileSync(join(dir, '.sdd', 'sdd.config.yaml'), config);
  writeFileSync(join(dir, 'tareas.json'), JSON.stringify(TAREAS));
  return dir;
}
const correr = (dir, ...args) => {
  const env = { ...process.env, FRAGUA_LLM_PROVIDER: 'stub' };
  delete env.FORGE_LLM_PROVIDER;
  return spawnSync(process.execPath, [MOTOR, ...args, '--tasks', 'tareas.json', '--cwd', dir], { cwd: dir, encoding: 'utf8', timeout: 60_000, env });
};

describe('E2-12: pedir el motor clásico o el paralelo es un error que lo explica', () => {
  const casos = [
    ['--motor clasico', undefined, ['--motor', 'clasico']],
    ['--motor clasico --force', undefined, ['--motor', 'clasico', '--force']],
    ['motor.modo: clasico en el proyecto', 'motor:\n  modo: clasico\n', []],
    ['con sandbox.requerido: true', 'sandbox:\n  requerido: true\n', ['--motor', 'clasico']],
  ];
  for (const [nombre, config, args] of casos) {
    test(nombre, () => {
      const dir = proyecto(config);
      const r = correr(dir, 'run', ...args);
      assert.equal(r.status, SALIDA.MODO_CONFIGURACION, r.stdout + r.stderr);
      assert.match(r.stderr, /motor clásico .*se retiró/i);
      assert.match(r.stderr, /No se ejecutó nada/);
      assert.doesNotMatch(r.stdout, /Motor: ciclo|Ejecutando/);
      assert.equal(existsSync(join(dir, '.sdd', 'gasto-clasico.json')), false);
    });
  }

  test('--parallel-threshold se rechaza y dice que las tareas van en secuencia', () => {
    const r = correr(proyecto(), 'run', '--parallel-threshold', '2');
    assert.equal(r.status, SALIDA.MODO_CONFIGURACION, r.stdout + r.stderr);
    assert.match(r.stderr, /paralelo .*se retiró/i);
    assert.match(r.stderr, /en secuencia/);
  });

  test('Orchestrator sin ciclo no ejecuta nada: lanza el error', async () => {
    const dir = proyecto();
    const log = new EventLog(join(dir, '.sdd'));
    const registry = { get: () => assert.fail('no debe buscar agentes') };
    const orch = new Orchestrator(/** @type {any} */ (registry), /** @type {any} */ (null), log, /** @type {any} */ (null), { cwd: dir });
    await assert.rejects(orch.run(TAREAS, ''), /motor clásico .*se retiró/i);
  });
});
