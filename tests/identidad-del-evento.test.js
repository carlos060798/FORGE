// @ts-check
/** Spec 2026-12-23-identidad-y-dependencias (borrador), CA-001-01 y CA-001-02: la identidad que trae el evento cuenta. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENTES_SOLO_LECTURA, motivoSoloLectura } from '../core/evidencia/guardian-reglas.js';
import { traducirEventoV2 } from '../core/instalacion/hooks-anfitrion.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VARIABLES = ['FRAGUA_AGENTE', 'FORGE_AGENTE', 'CLAUDE_AGENT_NAME', 'FRAGUA_AGENTE_ARGUMENTO', 'FORGE_EDITAR_GUARDIAN', 'FRAGUA_EDITAR_GUARDIAN'];
const proyecto = mkdtempSync(join(tmpdir(), 'fragua-ev-'));
mkdirSync(join(proyecto, 'src'), { recursive: true });
mkdirSync(join(proyecto, '.sdd', 'memoria'), { recursive: true });
writeFileSync(join(proyecto, 'package.json'), '{}');
after(() => rmSync(proyecto, { recursive: true, force: true, maxRetries: 5 }));

/** @param {string} hook @param {any} evento @param {Record<string,string>} [identidad] */
function correr(hook, evento, identidad = {}) {
  const env = /** @type {Record<string,string|undefined>} */ ({ ...process.env, CLAUDE_PROJECT_DIR: proyecto });
  for (const v of VARIABLES) delete env[v];
  Object.assign(env, identidad);
  return spawnSync(process.execPath, [join(RAIZ, 'guardian', hook)], { cwd: proyecto, input: JSON.stringify(evento), encoding: 'utf8', timeout: 60_000, env: /** @type {any} */ (env) });
}
const escribir = { tool_name: 'Write', tool_input: { file_path: join('src', 'a.js'), content: 'const valor = "uno";' } };
const instalar = { tool_name: 'Bash', tool_input: { command: 'npm install left-pad' } };

describe('guardián: agente nombrado en el evento (CA-001-01)', () => {
  for (const tipo of ['critico', 'fragua:revisor']) {
    test(`${tipo} sin variables no escribe ni instala`, () => {
      assert.equal(correr('pre-tool-guard.js', { ...escribir, agent_type: tipo }).status, 2);
      assert.equal(correr('pre-tool-guard.js', { ...instalar, agent_type: tipo }).status, 2);
    });
  }
  test('una variable de agente que escribe no tapa al evento de solo lectura', () => {
    assert.equal(correr('pre-tool-guard.js', { ...escribir, agent_type: 'critico' }, { FRAGUA_AGENTE: 'tester' }).status, 2);
  });
  test('el evento de un agente que escribe no levanta el límite que pone la variable', () => {
    assert.equal(correr('pre-tool-guard.js', { ...escribir, agent_type: 'tester' }, { FRAGUA_AGENTE: 'revisor' }).status, 2);
  });
  test('control: un agente que escribe, o un valor que no es texto, pasan', () => {
    assert.equal(correr('pre-tool-guard.js', { ...escribir, agent_type: 'desarrollador-backend' }).status, 0);
    assert.equal(correr('pre-tool-guard.js', { ...escribir, agent_type: { nombre: 'critico' } }).status, 0);
  });
});

describe('memoria: identidad del evento (CA-001-02)', () => {
  test('el índice anota el agente del evento, sin el prefijo del plugin', () => {
    const r = correr('agent-memory.js', { ...escribir, agent_type: 'fragua:desarrollador-backend' });
    assert.equal(r.status, 0, r.stderr);
    const q = correr('query-memory.js', {});
    assert.ok(existsSync(join(proyecto, '.sdd', 'memoria')), q.stderr);
    const consumo = spawnSync(process.execPath, ['-e', 'process.stdout.write(require("fs").readFileSync(".sdd/memoria/indice.jsonl","utf8"))'], { cwd: proyecto, encoding: 'utf8' });
    assert.match(consumo.stdout, /"agente":"desarrollador-backend"/);
  });
});

describe('lo que piden los agentes y las demás herramientas (auditoría del 2026-12-24)', () => {
  test('ninguna orden que piden los agentes de solo lectura la bloquea su propio límite', () => {
    for (const a of AGENTES_SOLO_LECTURA) {
      const ruta = join(RAIZ, 'agents', `${a}.md`);
      if (!existsSync(ruta)) continue;
      for (const [, orden] of readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n').matchAll(/```bash\n([\s\S]*?)```/g)) {
        assert.equal(motivoSoloLectura(orden), null, `${a}:\n${orden}`);
      }
    }
  });
  test('el agente del evento sobrevive a la traducción, y si no viene no se inventa', () => {
    const ev = { tool_name: 'Write', tool_input: { file_path: 'a.js', content: 'x' } };
    assert.equal(traducirEventoV2('claude', { ...ev, agent_type: ' critico ' })[0].agent_type, 'critico');
    assert.equal('agent_type' in traducirEventoV2('claude', ev)[0], false);
    for (const e of traducirEventoV2('gemini', { tool_name: 'write_file', tool_input: { file_path: 'a.js', content: 'x' }, agent_type: 'critico' })) assert.equal(e.agent_type, 'critico');
  });
});
