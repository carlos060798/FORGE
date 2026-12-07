// @ts-check
/**
 * Sin proveedor configurado ni credenciales el motor SE DETIENE, no cae en Anthropic (spec 2026-12-01-independencia-del-anfitrion,
 * R005, CA-005-01 y CA-005-02; decisión D4 del dueño, 2026-12-01; Principio III de la constitución: ningún módulo fija un proveedor).
 * Enmienda la CA-001-01 de la spec 2026-11-27-stub-explicito («anthropic por defecto, sin clave»).
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { crearProvider, ErrorProveedorNoConfigurado, ErrorClaveAusente } from '../core/llm-providers/index.js';
import { SALIDA, exigirProveedorUsable } from '../core/engine-cli.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MOTOR = join(RAIZ, 'core', 'engine-cli.js');
const CLI = join(RAIZ, 'cli', 'index.js');
const VARIABLES = ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OLLAMA_BASE_URL', 'FORGE_LLM_PROVIDER', 'FRAGUA_LLM_PROVIDER'];

/** @type {Record<string, string|undefined>} */ let guardado = {};
/** @type {string} */ let cwd;
beforeEach(() => {
  guardado = Object.fromEntries(VARIABLES.map((v) => [v, process.env[v]]));
  for (const v of VARIABLES) delete process.env[v];
  cwd = realpathSync(mkdtempSync(join(tmpdir(), 'prov-no-conf-')));
});
afterEach(() => { for (const v of VARIABLES) { if (guardado[v] === undefined) delete process.env[v]; else process.env[v] = guardado[v]; } });

function proyecto() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'prov-cli-')));
  mkdirSync(join(dir, '.sdd'), { recursive: true });
  writeFileSync(join(dir, 'pom.xml'), '<project/>');
  const tareas = join(dir, 'tareas.json');
  writeFileSync(tareas, JSON.stringify([{ id: 't1', titulo: 'x', agente: 'desarrollador-backend', estado: 'pendiente', dependencias: [] }]));
  return { dir, tareas };
}
const envLimpio = (/** @type {Record<string,string>} */ extra = {}) => {
  const env = { ...process.env, ...extra };
  for (const v of VARIABLES) if (extra[v] === undefined) delete env[v];
  return env;
};

describe('CA-005-01: sin proveedor configurado ni credenciales, se detiene', () => {
  test('crearProvider lanza ErrorProveedorNoConfigurado, con las formas de configurarlo, en español y corto', () => {
    assert.throws(() => crearProvider({ cwd }), (e) => {
      assert.ok(e instanceof ErrorProveedorNoConfigurado, String(e));
      assert.equal(/** @type {any} */ (e).code, 'proveedor_no_configurado');
      assert.match(e.message, /FRAGUA_LLM_PROVIDER/);
      assert.match(e.message, /llm\.provider/);
      assert.match(e.message, /ANTHROPIC_API_KEY|OPENAI_API_KEY|GEMINI_API_KEY|OLLAMA_BASE_URL/);
      assert.match(e.message, /Qué hacer: /);
      assert.doesNotMatch(e.message, /No model provider/i);
      assert.doesNotMatch(e.message, /por defecto|default/i);
      return true;
    });
  });
  test('exigirProveedorUsable lanza el mismo error (no ErrorClaveAusente de Anthropic)', () => {
    assert.throws(() => exigirProveedorUsable(cwd), (e) => e instanceof ErrorProveedorNoConfigurado);
  });
  test('SALIDA tiene un código propio, distinto de todos los demás, y la tabla del comando lo recoge', () => {
    assert.equal(typeof SALIDA.PROVEEDOR_NO_CONFIGURADO, 'number');
    assert.equal(new Set(Object.values(SALIDA)).size, Object.values(SALIDA).length);
    const implementar = readFileSync(join(RAIZ, 'commands', 'sdd.implementar.md'), 'utf8');
    assert.match(implementar, new RegExp(`^\\| \`${SALIDA.PROVEEDOR_NO_CONFIGURADO}\` \\|`, 'm'), 'commands/sdd.implementar.md tiene una fila por código de SALIDA');
  });
  for (const orden of ['run', 'resume']) {
    test(`${orden} sin proveedor sale con SALIDA.PROVEEDOR_NO_CONFIGURADO, antes de Docker y sin tocar el estado`, () => {
      const { dir, tareas } = proyecto();
      const antes = readdirSync(join(dir, '.sdd')).sort();
      const r = spawnSync(process.execPath, [MOTOR, orden, '--tasks', tareas, '--cwd', dir], { encoding: 'utf8', timeout: 60_000, env: envLimpio() });
      assert.equal(r.status, SALIDA.PROVEEDOR_NO_CONFIGURADO, r.stdout + r.stderr);
      assert.match(r.stderr, /proveedor/i);
      assert.doesNotMatch(r.stderr, /ANTHROPIC_API_KEY no está definida/);
      assert.doesNotMatch(r.stdout + r.stderr, /Docker|Motor: ciclo/);
      assert.deepEqual(readdirSync(join(dir, '.sdd')).sort(), antes, 'el estado del proyecto no cambia');
    });
  }
  test('doctor no dice «anthropic (default)»: dice que no hay proveedor configurado y cómo elegirlo', () => {
    const { dir } = proyecto();
    const r = spawnSync(process.execPath, [CLI, 'doctor'], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: envLimpio() });
    const salida = r.stdout + r.stderr;
    assert.doesNotMatch(salida, /anthropic \(default\)/);
    assert.match(salida, /ning[uú]n proveedor configurado/i);
    assert.match(salida, /FORGE_LLM_PROVIDER|FRAGUA_LLM_PROVIDER/);
  });
});

describe('CA-005-02: con una señal clara se elige ese proveedor, como hasta ahora', () => {
  test('proveedor explícito sin clave: ErrorClaveAusente de ESE proveedor (salida 6 en la CLI)', () => {
    process.env.FORGE_LLM_PROVIDER = 'anthropic';
    assert.throws(() => exigirProveedorUsable(cwd), (e) => e instanceof ErrorClaveAusente && /** @type {any} */ (e).variable === 'ANTHROPIC_API_KEY');
    const { dir, tareas } = proyecto();
    const r = spawnSync(process.execPath, [MOTOR, 'run', '--tasks', tareas, '--cwd', dir], { encoding: 'utf8', timeout: 60_000, env: envLimpio({ FORGE_LLM_PROVIDER: 'anthropic' }) });
    assert.equal(r.status, SALIDA.CLAVE_AUSENTE, r.stdout + r.stderr);
  });
  test('solo la clave de OpenAI: el proveedor es OpenAI y no se nombra Anthropic', () => {
    process.env.OPENAI_API_KEY = 'sk-x';
    assert.equal(crearProvider({ cwd }).nombre, 'openai');
    assert.doesNotThrow(() => exigirProveedorUsable(cwd));
  });
  test('solo OLLAMA_BASE_URL: Ollama, sin clave', () => {
    process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:9';
    assert.equal(crearProvider({ cwd }).nombre, 'ollama');
  });
  test('llm.provider en el archivo del proyecto manda', () => {
    mkdirSync(join(cwd, '.sdd'), { recursive: true });
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), 'llm:\n  provider: gemini\n');
    assert.equal(crearProvider({ cwd }).nombre, 'gemini');
  });
});
