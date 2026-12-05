// @ts-check
/**
 * Spec 2026-12-06-decision-sin-nada-que-decidir (D15): `resume --decision` sin nada que decidir no sale con 0.
 * Orden real en carpetas temporales, con el proveedor de pruebas; sin Docker y sin red.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = realpathSync(mkdtempSync(join(tmpdir(), 'decision-sin-nada-')));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));
let n = 0;

/** @param {{ completada?: boolean }} [o] */
function proyecto(o = {}) {
  const dir = join(base, `p${++n}`);
  mkdirSync(join(dir, '.sdd'), { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{"name":"demo"}');
  if (o.completada) {
    const lineas = ['task_started', 'task_completed'].map((type, i) => JSON.stringify({ id: `${i}`, type, ts: new Date().toISOString(), taskId: 'T1', payload: {} }));
    writeFileSync(join(dir, '.sdd', 'events.jsonl'), `${lineas.join('\n')}\n`);
  }
  return dir;
}

/** @param {string} dir @param {string[]} args */
function resume(dir, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FORGE_|FRAGUA_|ANTHROPIC_|CLAUDE_API|OPENAI_|GEMINI_|GOOGLE_API|OLLAMA_|NODE_TEST_CONTEXT)/.test(k)));
  return spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'resume', '--cwd', dir, ...args], {
    cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...env, FRAGUA_LLM_PROVIDER: 'stub', FORGE_HOME: join(base, 'home') },
  });
}

const CASOS = /** @type {const} */ ([
  ['sin registro de una ejecución anterior', {}, /nada que retomar/],
  ['con todas las tareas terminadas', { completada: true }, /Todas las tareas registradas están completadas/],
]);

for (const [nombre, o, aviso] of CASOS) {
  describe(`resume ${nombre}`, () => {
    for (const args of [['--decision', 'continuar'], ['--decision', 'abortar'], ['--decision']]) {
      test(`con ${args.join(' ')} sale con 1 y dice que no se aplica`, () => {
        const r = resume(proyecto(o), [...args]);
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stderr, /ninguna tarea esperando una decisión; --decision no se aplica/);
      });
    }
    test('sin decisión sigue saliendo con 0', () => {
      const r = resume(proyecto(o), []);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, aviso);
    });
  });
}

test('la referencia dice que una decisión sin nada que decidir sale con 1', () => {
  const t = readFileSync(join(RAIZ, 'docs', 'referencia-cli.md'), 'utf8');
  assert.match(t, /sin nada que decidir[^\n]*`--decision`[^\n]*sale con 1/);
  assert.doesNotMatch(t, /sale con 0, sin mirar `--decision`/);
});
