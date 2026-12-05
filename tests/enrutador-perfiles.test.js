// Spec 2026-12-03-enrutador-de-anfitriones, requisitos 001 y 002: la tabla de perfiles y su coherencia con las tablas heredadas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLAVES_HERRAMIENTA, CLAVES_PERFIL, PERFILES, perfilDe, perfilesQue, tieneArchivoPropio, tieneComandosPropios } from '../core/enrutador/perfiles.js';
import { INTEGRACIONES } from '../core/instalacion/herramientas-destino.js';
import { PREFIJO_INVOCACION } from '../core/instalacion/adaptar-anfitrion.js';
import { FORMATOS_NATIVOS } from '../core/instalacion/agentes-nativos.js';
import { PLANTILLAS_HOOKS } from '../core/instalacion/hooks-anfitrion.js';

const FORMATOS_COMANDOS = ['md', 'toml', 'skills', 'ninguno'];
const BLOQUEOS = ['codigo-2', 'json-deny', 'excepcion', 'codigo-2-o-json', 'codigo-distinto-de-0'];

test('CA-001-01: hay un perfil por cada herramienta soportada, más la carpeta común y la genérica', () => {
  for (const c of ['claude', 'codex', 'gemini', 'antigravity', 'copilot', 'cursor', 'windsurf', 'opencode', 'kiro', 'zed', 'goose', 'agents', 'generica']) {
    assert.ok(perfilDe(c), `falta el perfil ${c}`);
  }
  assert.equal(perfilDe('nada'), null);
  assert.equal(perfilDe('constructor'), null, 'una clave heredada de Object no es un perfil');
  assert.ok(!CLAVES_HERRAMIENTA.includes('agents') && !CLAVES_HERRAMIENTA.includes('generica'));
});

test('CA-001-02: cada perfil declara todas las capacidades con valores válidos', () => {
  for (const clave of CLAVES_PERFIL) {
    const p = PERFILES[clave];
    assert.equal(p.clave, clave);
    assert.ok(p.nombre && p.fuente.startsWith('https://') && /^\d{4}-\d{2}-\d{2}$/.test(p.consultado), `${clave}: identidad`);
    assert.ok(FORMATOS_COMANDOS.includes(p.comandos.formato), `${clave}: formato de comandos`);
    if (tieneComandosPropios(p)) assert.ok(p.comandos.carpeta && p.comandos.extension, `${clave}: carpeta y extensión de comandos`);
    assert.ok(Array.isArray(p.skills.campos) && p.skills.campos.includes('name') && p.skills.campos.includes('description'), `${clave}: campos de skills`);
    assert.ok(p.instrucciones.archivo, `${clave}: archivo de instrucciones`);
    if (!p.instrucciones.leeAgentsMd) assert.ok(p.instrucciones.puente, `${clave}: no lee AGENTS.md y no declara puente`);
    if (p.instrucciones.puente?.tipo === 'importar') assert.ok(p.instrucciones.puente.linea && p.instrucciones.puente.archivo);
    if (p.instrucciones.puente?.tipo === 'configuracion-json') assert.ok(p.instrucciones.puente.ruta && p.instrucciones.puente.valor?.length);
    if (p.hooks) {
      assert.ok(BLOQUEOS.includes(p.hooks.bloqueo), `${clave}: bloqueo`);
      assert.equal(typeof p.hooks.aprobacionHumana, 'boolean');
      assert.ok(p.hooks.archivo && p.hooks.eventoAntes);
    }
    if (p.mcp) {
      assert.ok(['json', 'toml'].includes(p.mcp.formato) && p.mcp.archivo && p.mcp.raiz && p.mcp.aprobacion, `${clave}: mcp`);
    }
    assert.equal(typeof p.global.admitido, 'boolean');
    if (!p.global.admitido) assert.ok(p.global.motivo, `${clave}: global no admitido sin motivo`);
    assert.ok(Array.isArray(p.sinConfirmar), `${clave}: sinConfirmar`);
    assert.ok(p.contexto.nota);
  }
});

test('CA-001-03: Antigravity trae sus rutas oficiales y bloquea imprimiendo JSON', () => {
  const a = PERFILES.antigravity;
  assert.equal(a.skills.proyecto, '.agents/skills');
  assert.equal(a.agentes.carpeta, '.agents/agents');
  assert.equal(a.hooks?.archivo, '.agents/hooks.json');
  assert.equal(a.hooks?.bloqueo, 'json-deny');
  assert.equal(a.hooks?.fallaAbierto, true);
  assert.equal(a.hooks?.eventoAntes, 'PreToolUse');
  assert.equal(a.hooks?.eventoDespues, 'PostToolUse');
  assert.equal(a.mcp?.archivo, '.agents/mcp_config.json');
  assert.equal(a.mcp?.urlHttp, 'serverUrl');
  assert.equal(a.comandos.formato, 'skills', 'los workflows están obsoletos: la vía es la skill');
});

test('CA-001-04: Claude y Gemini declaran el puente a AGENTS.md; Codex y Antigravity no lo necesitan', () => {
  assert.deepEqual(PERFILES.claude.instrucciones.puente, { tipo: 'importar', archivo: 'CLAUDE.md', linea: '@AGENTS.md' });
  assert.equal(PERFILES.gemini.instrucciones.puente?.tipo, 'configuracion-json');
  assert.equal(PERFILES.gemini.instrucciones.puente?.ruta, 'context.fileName');
  assert.ok(PERFILES.gemini.instrucciones.puente?.valor?.includes('AGENTS.md'));
  for (const c of ['codex', 'antigravity']) {
    assert.equal(PERFILES[c].instrucciones.leeAgentsMd, true);
    assert.equal(PERFILES[c].instrucciones.puente, null);
  }
  assert.deepEqual(perfilesQue(tieneArchivoPropio).sort(), ['claude', 'gemini']);
});

test('dialectos de MCP: cuatro formas distintas, ninguna inventada para las demás', () => {
  assert.deepEqual(['claude', 'codex', 'gemini', 'antigravity'].map((c) => [PERFILES[c].mcp?.formato, PERFILES[c].mcp?.urlHttp]),
    [['json', 'url'], ['toml', 'url'], ['json', 'httpUrl'], ['json', 'serverUrl']]);
  assert.equal(PERFILES.claude.mcp?.tipoHttp, 'http');
});

test('el comando propio es de Claude (md) y de Gemini (toml); los demás usan skills', () => {
  assert.deepEqual(perfilesQue(tieneComandosPropios).sort(), ['claude', 'gemini']);
  assert.equal(PERFILES.gemini.comandos.extension, '.toml');
});

test('CA-002-01: toda integración heredada tiene su perfil con el mismo nombre y carpeta de skills', () => {
  for (const [clave, i] of Object.entries(INTEGRACIONES)) {
    const p = perfilDe(clave);
    assert.ok(p, `falta el perfil de ${clave}`);
    assert.equal(p.nombre, i.nombre, `${clave}: nombre`);
    assert.equal(p.skills.proyecto, i.carpetaSkills, `${clave}: carpeta de skills`);
  }
});

test('CA-002-02: prefijo, carpeta de agentes y ruta del hook coinciden con las tablas heredadas', () => {
  for (const [clave, prefijo] of Object.entries(PREFIJO_INVOCACION)) assert.equal(perfilDe(clave)?.prefijo, prefijo, `${clave}: prefijo`);
  for (const [clave, f] of Object.entries(FORMATOS_NATIVOS)) assert.equal(perfilDe(clave)?.agentes.carpeta, f.carpeta, `${clave}: carpeta de agentes`);
  for (const [clave, h] of Object.entries(PLANTILLAS_HOOKS)) assert.equal(perfilDe(clave)?.hooks?.archivo, h.ruta, `${clave}: archivo del hook`);
});
