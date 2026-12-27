// @ts-check
/**
 * `forge doctor` informa de la integración y el perfil instalados (spec instalacion-agnostica, RF-06).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

import { PLANTILLAS_HOOKS, ordenLegada } from '../core/instalacion/hooks-anfitrion.js';

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'cli', 'index.js');

function doctor(yaml, { path, archivos = {}, args = [] } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'forge-docinst-'));
  try {
    mkdirSync(join(cwd, '.sdd'), { recursive: true });
    if (yaml !== null) writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), yaml);
    for (const [ruta, contenido] of Object.entries(archivos)) {
      mkdirSync(dirname(join(cwd, ruta)), { recursive: true });
      writeFileSync(join(cwd, ruta), contenido);
    }
    const e = { ...process.env };
    delete e.ANTHROPIC_API_KEY; delete e.CLAUDE_API_KEY;
    if (path !== undefined) { e.PATH = path; e.Path = path; }
    return spawnSync(process.execPath, [CLI, 'doctor', ...args], { cwd, env: e, encoding: 'utf8', timeout: 100_000 }).stdout;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

/** Un PATH con una carpeta que solo contiene `fragua` (y `fragua.cmd`), para simular que la orden está instalada. */
function pathConFragua() {
  const dir = mkdtempSync(join(tmpdir(), 'forge-path-'));
  writeFileSync(join(dir, 'fragua'), '#!/bin/sh\n');
  writeFileSync(join(dir, 'fragua.cmd'), '@echo off\n');
  return dir;
}

test('sin configuración guardada: dice claude y las piezas del camino principal (ADR-24)', () => {
  assert.match(doctor(null), /Integración: claude · piezas: las del camino principal \(sin configuración guardada\)/);
});

test('con integración y perfil guardados: los informa', () => {
  const s = doctor('instalacion:\n  integracion: "cursor"\n  perfil: "esencial"\n');
  assert.match(s, /Integración: cursor · piezas: las del camino principal/);
});

test('con una clave inválida en el archivo: la avisa sin fiarse de ella', () => {
  const s = doctor('instalacion:\n  integracion: "nada"\n  perfil: "completo"\n');
  assert.match(s, /Integración desconocida/);
});

// Auditoría 2026-11-11: los hooks de otras herramientas ejecutan `fragua` por el PATH; si falta, Cursor bloquea
// todo y Codex, Gemini y Windsurf dejan pasar todo sin avisar. `doctor` lo tiene que decir.
// T11 (guardián autónomo): esto vale para una instalación ANTERIOR, cuyo archivo de hooks lleva la orden antigua
// (`fragua guardian evaluar …`); la instalación nueva solo necesita `node` (tests/doctor-guardian-autonomo.test.js).
const HOOKS_ANTIGUO = (clave) => ({ [PLANTILLAS_HOOKS[clave].ruta]: PLANTILLAS_HOOKS[clave].contenido(ordenLegada(clave)) });

test('con hooks instalados con la orden antigua y sin `fragua` en el PATH: avisa de que el guardián no funcionará', () => {
  const s = doctor('instalacion:\n  integracion: "codex"\n  perfil: "esencial"\n  con_hooks: true\n', { path: tmpdir(), archivos: HOOKS_ANTIGUO('codex') });
  assert.match(s, /fragua.*no está en el PATH/i);
  assert.match(s, /npm install -g/);
});

test('con hooks instalados con la orden antigua y `fragua` en el PATH: lo confirma', () => {
  const dir = pathConFragua();
  try {
    const s = doctor('instalacion:\n  integracion: "cursor"\n  perfil: "esencial"\n  con_hooks: true\n', { path: dir, archivos: HOOKS_ANTIGUO('cursor') });
    assert.match(s, /`fragua` en el PATH/);
    assert.doesNotMatch(s, /no está en el PATH/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sin hooks instalados no se comprueba el PATH', () => {
  const s = doctor('instalacion:\n  integracion: "codex"\n  perfil: "esencial"\n', { path: tmpdir() });
  assert.doesNotMatch(s, /no está en el PATH/i);
});

// ── Fase 2D: instalación limpia de Claude con `fragua init` real ──
test('CA-D05: tras `fragua init`, con clave, doctor no tiene ⚠ de ruido y cuenta solo lo accionable', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'forge-doclimpia-'));
  const home = mkdtempSync(join(tmpdir(), 'forge-doclimpia-home-'));
  try {
    const env = { ...process.env, HOME: home, USERPROFILE: home, FORGE_LLM_PROVIDER: 'stub', ANTHROPIC_API_KEY: 'sk-ant-prueba-0000000000' };
    delete env.CLAUDE_AGENT_NAME;
    // Una instalación limpia incluye tener la orden `fragua`: lo instalado la llama y, sin ella, doctor lo avisa con razón
    // (spec 2026-12-04-la-orden-fragua-disponible). Se pone en el PATH la que trae el paquete.
    const clave = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
    env[clave] = [join(dirname(dirname(CLI)), 'bin'), env[clave]].join(delimiter);
    execFileSync(process.execPath, [CLI, 'init'], { cwd, env, stdio: 'pipe', timeout: 100_000 });
    const s = spawnSync(process.execPath, [CLI, 'doctor'], { cwd, env, encoding: 'utf8', timeout: 100_000 }).stdout;
    const avisos = s.split('\n').filter((l) => l.includes('⚠'));
    // Docker puede no estar en la máquina de pruebas: eso sí es accionable y no es ruido
    // Sin Docker (un contenedor de Linux, por ejemplo) doctor lo marca como problema con ✗, no con ⚠, y la línea final lo cuenta
    // («⚠ 1 problema(s) detectado(s)»): esa cuenta de UNO no es ruido si el único problema es Docker. Más de uno sí lo sería.
    const faltaDocker = s.split('\n').some((l) => /docker/i.test(l) && /[⚠✗]/u.test(l));
    const ruido = avisos.filter((l) => !/docker/i.test(l) && !(faltaDocker && /^\s*⚠\s+1 problema\(s\) detectado/u.test(l)));
    assert.deepEqual(ruido, [], `líneas ⚠ de ruido:\n${ruido.join('\n')}`);
    if (!faltaDocker) {
      assert.match(s, /Diagnóstico OK/);
      assert.doesNotMatch(s, /problema\(s\) detectado/);
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

// Cuándo cuenta: enmienda de la spec 2026-12-05-recorrido-de-usuario-nuevo, CA-007-04
test('CA-D06: sin proveedor configurado ni clave, el diagnóstico estricto lo cuenta como problema (ya no se supone Anthropic)', () => {
  const s = doctor('agentes:\n  a:\n    modelo: sonnet\ncomportamiento:\n  x: 1\n', { args: ['--estricto'] });
  assert.match(s, /Ningún proveedor configurado/);
  assert.doesNotMatch(s, /ANTHROPIC_API_KEY no está definida/, 'no se da por elegido Anthropic');
  assert.match(s, /problema\(s\) detectado/);
});
