// @ts-check
/**
 * Spec 2026-11-27-stub-explicito: sin clave de modelo es un error; el proveedor de pruebas solo con opción
 * explícita; la evidencia hecha con stub lleva una marca inconfundible. Sin red ni claves de modelo.
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { AnthropicProvider, ErrorClaveAusente, ErrorStubNoPedido } from '../core/llm-providers/index.js';
import { SALIDA, exigirProveedorUsable } from '../core/engine-cli.js';
import { construirInforme } from '../core/evidencia/cadena.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MOTOR = join(RAIZ, 'core', 'engine-cli.js');
const VARIABLES = ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'OLLAMA_BASE_URL',
  'FORGE_LLM_PROVIDER', 'FRAGUA_LLM_PROVIDER', 'GOOGLE_API_KEY'];

/** @type {Record<string, string|undefined>} */ let guardado = {};
/** @type {string} */ let cwd;
beforeEach(() => {
  guardado = Object.fromEntries(VARIABLES.map((v) => [v, process.env[v]]));
  for (const v of VARIABLES) delete process.env[v];
  cwd = realpathSync(mkdtempSync(join(tmpdir(), 'stub-expl-')));
});
afterEach(() => { for (const v of VARIABLES) { if (guardado[v] === undefined) delete process.env[v]; else process.env[v] = guardado[v]; } });

/** Proyecto Java (para parar en el runner con `--motor clasico` sin tocar Docker) con tareas listas. */
function proyecto(config) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'stub-cli-')));
  mkdirSync(join(dir, '.sdd'), { recursive: true });
  writeFileSync(join(dir, 'pom.xml'), '<project/>');
  if (config) writeFileSync(join(dir, '.sdd', 'sdd.config.yaml'), config);
  const tareas = join(dir, 'tareas.json');
  writeFileSync(tareas, JSON.stringify([{ id: 't1', titulo: 'x', agente: 'desarrollador-backend', estado: 'pendiente', dependencias: [] }]));
  return { dir, tareas };
}
const correr = (args, dir, extra = {}) => {
  const env = { ...process.env, ...extra };
  for (const v of VARIABLES) if (extra[v] === undefined) delete env[v];
  return spawnSync(process.execPath, [MOTOR, ...args, '--cwd', dir], { encoding: 'utf8', timeout: 60_000, env });
};

describe('SALIDA (CA-001-04)', () => {
  test('CLAVE_AUSENTE es 6, distinto de 0, 1, 3, 4 y 5', () => {
    assert.equal(SALIDA.CLAVE_AUSENTE, 6);
    assert.equal(new Set(Object.values(SALIDA)).size, Object.values(SALIDA).length);
  });
});

describe('AnthropicProvider.complete sin clave (CA-001-02)', () => {
  test('lanza ErrorClaveAusente en vez de devolver [stub-anthropic]', async () => {
    await assert.rejects(
      new AnthropicProvider({}).complete({ model: 'sonnet', systemPrompt: 's', userPrompt: 'hola' }),
      (e) => e instanceof ErrorClaveAusente && e.proveedor === 'anthropic',
    );
  });
});

describe('exigirProveedorUsable (CA-001-01, CA-001-03, CA-002-03)', () => {
  // Enmienda del 2026-12-02 (spec independencia-del-anfitrion, D4): sin proveedor configurado el motor ya no cae en Anthropic
  // (tests/proveedor-no-configurado.test.js). Con Anthropic elegido y sin clave, el error sigue siendo ErrorClaveAusente.
  test('anthropic elegido, sin clave: ErrorClaveAusente con la variable', () => {
    process.env.FORGE_LLM_PROVIDER = 'anthropic';
    assert.throws(() => exigirProveedorUsable(cwd), (e) => e instanceof ErrorClaveAusente && e.variable === 'ANTHROPIC_API_KEY');
  });
  for (const [prov, variable] of [['anthropic', 'ANTHROPIC_API_KEY'], ['openai', 'OPENAI_API_KEY'], ['gemini', 'GEMINI_API_KEY']]) {
    test(`${prov} explícito sin clave: error por clase, mensaje en español e inglés`, () => {
      process.env.FORGE_LLM_PROVIDER = prov;
      assert.throws(() => exigirProveedorUsable(cwd), (e) => {
        assert.ok(e instanceof ErrorClaveAusente);
        assert.equal(e.variable, variable);
        assert.match(e.message, /falta la clave/i);
        assert.match(e.message, /missing/i);
        return true;
      });
    });
  }
  test('con la clave definida no lanza', () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-x';
    assert.doesNotThrow(() => exigirProveedorUsable(cwd));
  });
  test('Ollama sin clave no cambia (CA-001-03)', () => {
    process.env.FORGE_LLM_PROVIDER = 'ollama';
    assert.doesNotThrow(() => exigirProveedorUsable(cwd));
  });
  test('stub por el entorno del usuario se acepta (CA-002-02) y se declara como stub', () => {
    process.env.FORGE_LLM_PROVIDER = 'stub';
    assert.deepEqual(exigirProveedorUsable(cwd), { stub: true });
    delete process.env.FORGE_LLM_PROVIDER;
    process.env.FRAGUA_LLM_PROVIDER = 'stub';
    assert.deepEqual(exigirProveedorUsable(cwd), { stub: true });
  });
  test('llm.provider: stub solo en el archivo del proyecto: ErrorStubNoPedido (CA-002-03)', () => {
    mkdirSync(join(cwd, '.sdd'), { recursive: true });
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), 'llm:\n  provider: stub\n');
    assert.throws(() => exigirProveedorUsable(cwd), (e) => e instanceof ErrorStubNoPedido && /--proveedor stub/.test(e.message));
    process.env.FRAGUA_LLM_PROVIDER = 'stub';
    assert.deepEqual(exigirProveedorUsable(cwd), { stub: true });
  });
});

describe('run y resume por la línea de órdenes', () => {
  for (const orden of ['run', 'resume']) {
    test(`${orden} con Anthropic elegido y sin clave sale con 6, antes de Docker y sin tocar el estado (CA-001-01)`, () => {
      const { dir, tareas } = proyecto();
      const antes = readdirSync(join(dir, '.sdd')).sort();
      const r = correr([orden, '--tasks', tareas], dir, { FORGE_LLM_PROVIDER: 'anthropic' });
      assert.equal(r.status, SALIDA.CLAVE_AUSENTE, r.stdout + r.stderr);
      assert.match(r.stderr, /falta la clave/i);
      assert.match(r.stderr, /ANTHROPIC_API_KEY/);
      assert.doesNotMatch(r.stdout + r.stderr, /Docker|Motor: ciclo/);
      assert.deepEqual(readdirSync(join(dir, '.sdd')).sort(), antes, 'el estado del proyecto no cambia');
    });
  }
  test('llm.provider: stub del proyecto sin opción: se detiene y explica (CA-002-03)', () => {
    const { dir, tareas } = proyecto('llm:\n  provider: stub\n');
    const r = correr(['run', '--motor', 'clasico', '--tasks', tareas], dir);
    assert.notEqual(r.status, 0);
    assert.notEqual(r.status, SALIDA.RUNNER_NO_DISPONIBLE, 'no debe llegar al runner');
    assert.match(r.stderr, /--proveedor stub/);
  });
  test('--proveedor stub: pasa la puerta, imprime el banner al inicio y al terminar (CA-002-01, CA-002-04)', () => {
    const { dir, tareas } = proyecto('llm:\n  provider: stub\n');
    const r = correr(['run', '--motor', 'clasico', '--proveedor', 'stub', '--tasks', tareas], dir);
    assert.equal(r.status, SALIDA.RUNNER_NO_DISPONIBLE, r.stdout + r.stderr); // llegó hasta el runner: la puerta del proveedor pasó
    const veces = (r.stdout + r.stderr).split('SIN MODELO REAL / NO REAL MODEL').length - 1;
    assert.ok(veces >= 2, `el banner debe salir al inicio y al terminar (salió ${veces})`);
  });
  test('FORGE_LLM_PROVIDER=stub en el entorno: sigue funcionando como hoy (CA-002-02)', () => {
    const { dir, tareas } = proyecto();
    const r = correr(['run', '--motor', 'clasico', '--tasks', tareas], dir, { FORGE_LLM_PROVIDER: 'stub' });
    assert.equal(r.status, SALIDA.RUNNER_NO_DISPONIBLE, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /SIN MODELO REAL/);
  });
});

describe('evidencia con stub (CA-003-01, CA-003-02, CA-003-03)', () => {
  const informe = (modelos) => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'stub-evid-')));
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'stub-home-')));
    return construirInforme(dir, 'v1', { veredicto: 'pasa' }, { env: { FORGE_HOME: home }, modelos }).informe.evidencia;
  };
  test('proveedor stub: lleva sin_modelo_real: true, el proveedor y la declaración de no apta', () => {
    const ev = informe([{ rol: 'implementador', agente: 'x', proveedor: 'stub', modelo: 'stub', llamadas: 1 }]);
    assert.equal(ev.sin_modelo_real, true);
    assert.equal(ev.modelos[0].proveedor, 'stub');
    assert.match(ev.omitidos.garantia, /no apta como evidencia/);
  });
  test('propiedad: con stub en cualquier posición o con alias, la marca siempre está', () => {
    const otro = { proveedor: 'anthropic', modelo: 'm', llamadas: 1 };
    for (const lista of [[{ proveedor: 'stub' }], [otro, { proveedor: 'stub' }], [{ proveedor: 'STUB' }, otro], [{ proveedor: 'test' }]]) {
      assert.equal(informe(lista).sin_modelo_real, true, JSON.stringify(lista));
    }
  });
  test('sin stub no se añade la marca (no cambia la evidencia de siempre)', () => {
    const ev = informe([{ proveedor: 'anthropic', modelo: 'm', llamadas: 1 }]);
    assert.equal('sin_modelo_real' in ev, false);
    assert.equal('garantia' in ev.omitidos, false);
  });
});
