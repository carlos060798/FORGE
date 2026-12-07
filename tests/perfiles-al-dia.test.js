// Spec 2026-12-05-herramientas-al-dia, REQ-002 a REQ-004: los perfiles de las herramientas dicen lo que su documentación oficial
// decía el 2026-12-05, el servidor de herramientas se escribe en la forma de cada una y nadie recibe las skills dos veces sin que
// se diga. Funciones puras con textos realistas; la instalación se comprueba con la CLI real en carpetas temporales. Sin modelos.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { PERFILES } from '../core/enrutador/perfiles.js';
import { planMcp } from '../core/instalacion/mcp-anfitrion.js';
import { mcpDeclarado, servidoresDeclarados } from '../core/instalacion/diagnostico-anfitrion.js';
import * as instalacion from '../core/instalacion/plan-instalacion.js';
import { mcpQueLlaman } from '../core/instalacion/orden-fragua.js';
import { agenteANativo } from '../core/instalacion/agentes-nativos.js';
import { esRutaCriticaDelGuardian } from '../core/evidencia/guardian-reglas.js';
import { ROOT } from './helpers.js';

const CONSULTADO = '2026-12-05';
const REVISADAS = ['copilot', 'cursor', 'windsurf', 'opencode', 'kiro', 'zed', 'goose'];
const STDIO = ['mcp', '--perfil', 'verificacion'];

const plan = (/** @type {string} */ c, /** @type {any} */ o = {}) => {
  const p = planMcp(c, o);
  assert.equal(p.error, undefined, `${c}: ${p.error}`);
  return p;
};
const json = (/** @type {string} */ t) => JSON.parse(t);

describe('CA-002-01: el servidor de herramientas en la forma de cada herramienta', () => {
  test('opencode: opencode.json, mcp.servers.fragua local con la orden en una lista', () => {
    const p = plan('opencode');
    assert.equal(p.confirmado, true);
    assert.equal(p.ruta, 'opencode.json');
    assert.deepEqual(json(p.fusionar(null).texto), { mcp: { servers: { fragua: { type: 'local', command: ['fragua', ...STDIO] } } } });
    assert.deepEqual(json(p.fragmento), json(p.fusionar(null).texto));
  });

  test('opencode: conserva lo que había (servidores en las dos formas y otras claves) y repetir no cambia nada', () => {
    const previo = JSON.stringify({ $schema: 'https://opencode.ai/config.json', model: 'x/y', mcp: { antiguo: { type: 'local', command: ['a'] }, timeout: 9, servers: { otro: { type: 'remote', url: 'https://example.com/mcp' } } } }, null, 2) + '\n';
    const r = plan('opencode').fusionar(previo);
    assert.equal(r.error, undefined);
    const o = json(r.texto);
    assert.equal(o.model, 'x/y');
    assert.equal(o.mcp.timeout, 9);
    assert.deepEqual(o.mcp.antiguo, { type: 'local', command: ['a'] });
    assert.deepEqual(Object.keys(o.mcp.servers), ['otro', 'fragua']);
    assert.equal(plan('opencode').fusionar(r.texto).cambiado, false);
  });

  test('opencode: HTTP remoto sin escribir el secreto y sin OAuth; volver a local retira lo del remoto y conserva lo de la persona', () => {
    const remoto = plan('opencode', { transporte: 'http' }).fusionar(null).texto;
    assert.deepEqual(json(remoto).mcp.servers.fragua, { type: 'remote', url: 'http://127.0.0.1:3003/mcp', headers: { Authorization: 'Bearer {env:FRAGUA_MCP_TOKEN}' }, oauth: false });
    const editado = json(remoto);
    editado.mcp.servers.fragua.disabled = true;
    const local = plan('opencode').fusionar(JSON.stringify(editado));
    assert.deepEqual(json(local.texto).mcp.servers.fragua, { type: 'local', command: ['fragua', ...STDIO], disabled: true });
  });

  test('opencode: una entrada «mcp.fragua» de la forma anterior, un valor que no es objeto o comentarios no se tocan', () => {
    for (const [previo, motivo] of [
      ['{"mcp":{"fragua":{"type":"local","command":["fragua"]}}}', /mcp\.servers/],
      ['{"mcp":{"servers":[]}}', /mcp\.servers/],
      ['{"mcp":3}', /mcp/],
      ['{\n  // comentario\n  "mcp": {}\n}', /JSON/],
    ]) {
      const r = plan('opencode').fusionar(/** @type {string} */ (previo));
      assert.equal(r.cambiado, false, String(previo));
      assert.equal(r.texto, previo);
      assert.match(String(r.error), /** @type {RegExp} */ (motivo));
    }
  });

  test('Cursor: .cursor/mcp.json; en HTTP la variable se refiere como ${env:…}', () => {
    assert.equal(plan('cursor').ruta, '.cursor/mcp.json');
    assert.deepEqual(json(plan('cursor').fusionar(null).texto), { mcpServers: { fragua: { command: 'fragua', args: STDIO } } });
    assert.deepEqual(json(plan('cursor', { transporte: 'http' }).fusionar(null).texto).mcpServers.fragua, { url: 'http://127.0.0.1:3003/mcp', headers: { Authorization: 'Bearer ${env:FRAGUA_MCP_TOKEN}' } });
  });

  test('GitHub Copilot: el mismo .mcp.json que lee Claude Code; instalar para las dos no lo cambia dos veces', () => {
    const p = plan('copilot');
    assert.equal(p.ruta, '.mcp.json');
    assert.deepEqual(json(p.fusionar(null).texto), { mcpServers: { fragua: { type: 'stdio', command: 'fragua', args: STDIO } } });
    assert.equal(p.fusionar(plan('claude').fusionar(null).texto).cambiado, false);
    assert.equal(plan('copilot', { transporte: 'http' }).fusionar(null).texto, plan('claude', { transporte: 'http' }).fusionar(null).texto);
  });

  test('Devin (antes Windsurf): .devin/mcp_config.json; sin referencia confirmada a variables en cabeceras, solo stdio', () => {
    const p = plan('windsurf', { transporte: 'http' });
    assert.equal(p.ruta, '.devin/mcp_config.json');
    assert.equal(p.transporte, 'stdio');
    assert.ok(p.avisos.some((a) => /sin escribir el secreto/.test(a)), p.avisos.join('|'));
    assert.deepEqual(json(p.fusionar(null).texto), { mcpServers: { fragua: { command: 'fragua', args: STDIO } } });
  });

  test('los archivos de servidores nuevos son rutas protegidas del guardián', () => {
    for (const r of ['.cursor/mcp.json', '.devin/mcp_config.json', '.devin/mcp_config.local.json']) assert.equal(esRutaCriticaDelGuardian(r), true, r);
  });

  test('el diagnóstico y el aviso de la orden leen la entrada anidada de opencode', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fragua-mcp-oc-'));
    try {
      writeFileSync(join(dir, 'opencode.json'), plan('opencode').fusionar(null).texto);
      assert.equal(mcpDeclarado('opencode', dir), true);
      assert.deepEqual(servidoresDeclarados(readFileSync(join(dir, 'opencode.json'), 'utf8'), /** @type {any} */ (PERFILES.opencode.mcp)), ['fragua']);
      assert.deepEqual(mcpQueLlaman(dir, [PERFILES.opencode]), ['opencode.json']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('CA-002-02: donde no hay archivo de proyecto confirmado no se escribe y se muestra la forma documentada', () => {
  test('Goose: extensión en el config.yaml de la persona', () => {
    const p = plan('goose');
    assert.equal(p.confirmado, false);
    assert.equal(p.ruta, null);
    assert.match(p.fragmento, /config\.yaml/);
    assert.match(p.fragmento, /^extensions:\n {2}fragua:\n/m);
    assert.match(p.fragmento, /type: stdio/);
    assert.match(p.fragmento, /cmd: "fragua"/);
    assert.match(p.fragmento, /args: \["mcp", "--perfil", "verificacion"\]/);
    assert.ok(p.fusionar('x: 1\n').error);
  });

  test('Zed: context_servers en el archivo de ajustes', () => {
    const p = plan('zed');
    assert.equal(p.confirmado, false);
    assert.match(p.fragmento, /sin confirmar/i);
    assert.deepEqual(json(p.fragmento.slice(p.fragmento.indexOf('{'))), { context_servers: { fragua: { command: 'fragua', args: STDIO, env: {} } } });
  });
});

describe('CA-003: fuente y fecha de cada perfil revisado', () => {
  const compat = () => readFileSync(join(ROOT, 'docs', 'COMPATIBILIDAD.md'), 'utf8');
  for (const clave of REVISADAS) {
    test(`${clave}: fecha de consulta y dirección oficial anotadas en docs/COMPATIBILIDAD.md`, () => {
      const p = PERFILES[clave];
      assert.equal(p.consultado, CONSULTADO);
      assert.ok(compat().includes(p.fuente), `falta ${p.fuente}`);
    });
  }

  test('lo que la fuente contradice está corregido', () => {
    assert.equal(PERFILES.windsurf.prefijo, '/');
    assert.equal(PERFILES.windsurf.ejemplo, '/forge');
    assert.equal(PERFILES.opencode.hooks?.eventoAntes, 'execute.before');
    assert.match(PERFILES.cursor.fuente, /^https:\/\/docs\.grok\.com\//);
    assert.ok(!PERFILES.zed.sinConfirmar.includes('archivo de instrucciones'));
    assert.ok(!PERFILES.kiro.sinConfirmar.some((s) => /código de salida/.test(s)));
    for (const c of ['copilot', 'cursor', 'windsurf', 'opencode']) {
      assert.ok(!PERFILES[c].sinConfirmar.some((s) => /ubicación y formato del servidor MCP/.test(s)), c);
    }
    // Su documentación admite una carpeta personal: lo que falta es que Fragua instale ahí
    for (const c of REVISADAS) assert.match(String(PERFILES[c].global.motivo), /~\//, c);
  });

  test('lo no confirmado sigue marcado', () => {
    assert.ok(PERFILES.windsurf.sinConfirmar.some((s) => /tool_input/.test(s)));
    assert.ok(PERFILES.copilot.sinConfirmar.some((s) => /toolArgs/.test(s)));
    for (const c of REVISADAS) assert.ok(PERFILES[c].sinConfirmar.length > 0, c);
  });

  test('opencode: los agentes de solo lectura quedan restringidos en las dos versiones mayores', () => {
    const r = /** @type {{ contenido: string }} */ (agenteANativo('opencode', 'lector', '---\nname: lector\ndescription: "Solo lee"\nherramientas: ["leer"]\n---\n\nLee.\n', { prefijo: '', comandos: [] }));
    assert.match(r.contenido, /^permissions:\n {2}- action: edit\n {4}resource: "\*"\n {4}effect: deny\n/m);
    assert.match(r.contenido, /^permission:\n {2}edit: deny\n {2}bash: deny\n/m);
  });
});

describe('CA-004: skills que una herramienta leería dos veces', () => {
  const carpetas = (/** @type {string[]} */ claves) => instalacion.carpetasDeSkills(claves).map((g) => [g.carpeta, g.claves]);

  test('quien lee .agents/skills la comparte cuando ya se instala para otra', () => {
    for (const c of ['copilot', 'cursor', 'windsurf', 'opencode']) assert.deepEqual(carpetas(['codex', c]), [['.agents/skills', ['codex', c]]], c);
  });

  test('la carpeta de Claude Code no se comparte (lleva comandos, no sus skills): se avisa de la repetición', () => {
    assert.deepEqual(carpetas(['claude', 'copilot']).map((x) => x[0]), ['.claude/skills', '.github/skills']);
    for (const c of ['copilot', 'cursor', 'windsurf', 'goose']) {
      const a = instalacion.avisosDeSkillsRepetidas(['claude', c]);
      assert.equal(a.length, 1, c);
      assert.ok(a[0].includes(PERFILES[c].nombre) && a[0].includes('.claude/skills/') && a[0].includes(`${PERFILES[c].skills.proyecto}/`), a[0]);
    }
  });

  test('sin aviso donde no hay dos carpetas o la herramienta documenta cuál gana', () => {
    assert.deepEqual(instalacion.avisosDeSkillsRepetidas(['claude']), []);
    assert.deepEqual(instalacion.avisosDeSkillsRepetidas(['codex', 'copilot']), []);
    assert.deepEqual(instalacion.avisosDeSkillsRepetidas(['claude', 'opencode']), []);
    assert.deepEqual(instalacion.avisosDeSkillsRepetidas(['codex', 'kiro']), []);
    assert.deepEqual(instalacion.avisosDeSkillsRepetidas(['claude', 'zed']), []);
  });

  test('Zed: se avisa de lo que no se activa, de la carpeta que comparte y del archivo de instrucciones que leerá', () => {
    const nada = instalacion.avisosPropios('zed', ['zed'], () => false);
    assert.ok(nada.some((a) => /guardián/.test(a) && /MCP/.test(a)), nada.join('|'));
    assert.ok(!nada.some((a) => /no leerá AGENTS\.md/.test(a)), nada.join('|'));
    const con = instalacion.avisosPropios('zed', ['zed', 'codex'], (r) => r === '.rules');
    assert.ok(con.some((a) => /no leerá AGENTS\.md/.test(a) && a.includes('.rules')), con.join('|'));
    assert.ok(con.some((a) => a.includes('.agents/skills/') && a.includes('Codex CLI')), con.join('|'));
    assert.deepEqual(instalacion.avisosPropios('codex', ['codex'], () => true), []);
  });

  test('Devin: se avisa de que además carga los hooks de Claude Code', () => {
    assert.ok(instalacion.avisosPropios('windsurf', ['claude', 'windsurf'], () => false).some((a) => a.includes('.claude/settings.json')));
    assert.deepEqual(instalacion.avisosPropios('windsurf', ['windsurf'], () => false), []);
  });
});

describe('CA-004: con la CLI real', () => {
  /** @type {string} */ let base;
  before(() => { base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-avisos-'))); });
  after(() => { rmSync(base, { recursive: true, force: true }); });

  function iniciar(/** @type {string} */ nombre, /** @type {string[]} */ args, /** @type {Record<string, string>} */ previos = {}) {
    const cwd = join(base, nombre);
    const home = join(base, `${nombre}-home`);
    mkdirSync(cwd, { recursive: true });
    mkdirSync(home, { recursive: true });
    for (const [r, t] of Object.entries(previos)) writeFileSync(join(cwd, r), t);
    const env = { ...process.env, HOME: home, USERPROFILE: home, FRAGUA_LLM_PROVIDER: 'stub', ANTHROPIC_API_KEY: '' };
    const r = spawnSync(process.execPath, [join(ROOT, 'cli', 'index.js'), 'init', ...args], { cwd, env, encoding: 'utf8', timeout: 240_000 });
    assert.equal(r.status, 0, (r.stdout ?? '') + (r.stderr ?? ''));
    return { cwd, salida: `${r.stdout}${r.stderr}` };
  }

  test('init para Claude Code y Copilot avisa de la repetición y declara el servidor una sola vez', () => {
    const { cwd, salida } = iniciar('claude-copilot', ['--integracion', 'claude,copilot', '--con-mcp', '--sin-hooks']);
    assert.match(salida, /GitHub Copilot[^\n]*\.claude\/skills\/[^\n]*\.github\/skills\//);
    assert.ok(existsSync(join(cwd, '.mcp.json')));
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(cwd, '.mcp.json'), 'utf8')).mcpServers), ['fragua']);
  });

  test('init para Zed con un .rules previo avisa de que Zed no leerá AGENTS.md', () => {
    const { salida } = iniciar('zed', ['--integracion', 'zed'], { '.rules': 'reglas de la persona\n' });
    assert.match(salida, /Zed[^\n]*no leerá AGENTS\.md[^\n]*\.rules/);
  });

  test('init para opencode con --con-mcp escribe opencode.json', () => {
    const { cwd } = iniciar('opencode', ['--integracion', 'opencode', '--con-mcp']);
    const o = JSON.parse(readFileSync(join(cwd, 'opencode.json'), 'utf8'));
    assert.equal(o.mcp.servers.fragua.type, 'local');
    assert.ok(Array.isArray(o.mcp.servers.fragua.command));
  });
});
