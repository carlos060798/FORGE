// @ts-check
/** Spec 2026-12-28-beta4-tanda-2 (borrador), CA-001-06 y CA-001-07. */
import './helpers-sin-residuos.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'cli', 'index.js');

function proyecto() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'forge-t2-init-')));
  const cwd = join(base, 'proy');
  mkdirSync(cwd);
  const { FRAGUA_MCP_PERFIL: _a, FORGE_MCP_PERFIL: _b, ...entorno } = process.env;
  const env = { ...entorno, FORGE_HOME: join(base, 'home'), FRAGUA_HOME: join(base, 'home') };
  const fragua = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: 'utf8', timeout: 180_000, input: '' });
    return { codigo: r.status, salida: `${r.stdout}\n${r.stderr}` };
  };
  return { cwd, fragua };
}

for (const modo of ['mvp', 'producto']) {
  test(`CA-001-06: init --modo ${modo} y status, sin avisos sobre su propia configuración`, () => {
    const { cwd, fragua } = proyecto();
    assert.equal(fragua('init', '--modo', modo).codigo, 0);
    const r = fragua('status');
    assert.equal(r.codigo, 0, r.salida);
    assert.doesNotMatch(r.salida, /por debajo del mínimo/);
    assert.match(readFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), 'utf8'), /^ {2}mutacion: exigir\b/m);
  });
}

test('CA-001-07: doctor dice el perfil declarado en el proyecto', () => {
  const { cwd, fragua } = proyecto();
  assert.equal(fragua('init').codigo, 0);
  writeFileSync(join(cwd, '.mcp.json'), JSON.stringify({ mcpServers: { fragua: { command: 'fragua', args: ['mcp', '--perfil', 'verificacion'] } } }));
  const r = fragua('doctor');
  assert.match(r.salida, /MCP: perfil verificacion \(verificar\)[^\n]*\.mcp\.json/);
  assert.doesNotMatch(r.salida, /MCP: perfil completo/);
});
