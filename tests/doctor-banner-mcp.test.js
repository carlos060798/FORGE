// @ts-check
/** Banner de `fragua doctor` y de la ayuda con el nombre nuevo, y la línea del perfil MCP. */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = resolve(fileURLToPath(new URL('../cli/index.js', import.meta.url)));

function ejecutar(args, env = {}) {
  const proy = mkdtempSync(join(tmpdir(), 'fragua-doctor-'));
  try {
    const r = spawnSync(process.execPath, [CLI, ...args, ...(args[0] === 'doctor' ? ['--cwd', proy] : [])], {
      cwd: proy, encoding: 'utf8', timeout: 90_000,
      env: { ...process.env, FRAGUA_MCP_PERFIL: undefined, FORGE_MCP_PERFIL: undefined, FRAGUA_MCP_CICLO: undefined, FORGE_MCP_CICLO: undefined, ...env },
    });
    return r.stdout + r.stderr;
  } finally { rmSync(proy, { recursive: true, force: true }); }
}

describe('fragua doctor y ayuda con el nombre nuevo', () => {
  test('el banner y el título dicen Fragua, no FORGE ni SDD-ES', () => {
    const s = ejecutar(['doctor']);
    assert.match(s, /Fragua — Desarrollo guiado por especificaciones/);
    assert.doesNotMatch(s, /Tu equipo técnico en Claude Code/);
    assert.match(s, /Diagnóstico de Fragua/);
    assert.doesNotMatch(s, /FORGE — Tu equipo|Diagnóstico de SDD-ES/);
  });

  test('la ayuda empieza por Fragua y conserva los nombres de los comandos', () => {
    const s = ejecutar(['help', '--todo']);
    assert.match(s, /Fragua — CLI \(v/);
    assert.match(s, /\bfragua init/);
    assert.doesNotMatch(s, /npx forge init|npx sdd-es init/, 'la ayuda no recomienda paquetes ajenos de npm');
  });

  test('doctor muestra el perfil MCP efectivo y los límites', () => {
    const s = ejecutar(['doctor'], { FRAGUA_MCP_PERFIL: 'verificacion', FRAGUA_MCP_CICLO: 'apagado', FRAGUA_MCP_POR_HORA: '7' });
    const linea = s.split('\n').find((l) => l.includes('MCP')) ?? '';
    assert.match(linea, /perfil verificacion/);
    assert.match(linea, /apagado/);
    assert.match(linea, /7\/hora/);
    assert.match(linea, /300 s/);
  });

  test('doctor con un perfil MCP desconocido lo dice sin romper', () => {
    const s = ejecutar(['doctor'], { FRAGUA_MCP_PERFIL: 'inventado' });
    assert.match(s, /MCP.*no válido/);
  });
});

// ── Fase 2D: lo opcional no es un aviso ──
describe('fragua doctor: ruido de una instalación limpia', () => {
  test('CA-D01: los MCP opcionales ausentes son información, sin ⚠ ni símbolo duplicado', () => {
    const s = ejecutar(['doctor']);
    const lineas = s.split('\n').filter((x) => /MCP.*(Vercel|GitHub|Figma)/.test(x));
    assert.ok(lineas.length >= 1, 'hay línea de MCP opcionales');
    for (const l of lineas) assert.doesNotMatch(l, /⚠/, l);
  });

  test('CA-D02: CLAUDE_AGENT_NAME ausente es información («normal fuera de un hook»)', () => {
    const s = ejecutar(['doctor'], { CLAUDE_AGENT_NAME: undefined });
    const l = s.split('\n').find((x) => x.includes('CLAUDE_AGENT_NAME no encontrada')) ?? '';
    assert.ok(l, 'la línea existe');
    assert.doesNotMatch(l, /⚠/);
    assert.match(s, /normal fuera de un hook/);
  });

  test('CA-D03: el contrato de hooks nunca da un ⚠ ni un símbolo duplicado', () => {
    const s = ejecutar(['doctor']);
    assert.doesNotMatch(s.split('\n').filter((l) => l.includes('⚠')).join('\n'), /Contrato de hooks/);
    assert.doesNotMatch(s, /⚠️/);
  });

  test('CA-D03: sin tests/hooks-contract.test.js (paquete publicado) se informa como omitido', async () => {
    const { lineaContratoHooks } = await import('../cli/comandos/doctor.js');
    const ausente = lineaContratoHooks(false);
    assert.equal(ausente.nivel, 'info');
    assert.match(ausente.texto, /omitid/i);
    assert.doesNotMatch(ausente.texto, /⚠/);
    assert.equal(lineaContratoHooks(true).nivel, 'info');
  });
});
