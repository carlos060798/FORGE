// @ts-check
/**
 * Spec 2026-12-03-pruebas-por-anfitrion: por cada herramienta con guardián, se instala Fragua en un proyecto temporal, se toma la
 * orden que quedó REGISTRADA en su archivo de hooks y se ejecuta como la ejecutaría la herramienta, con eventos de la forma que
 * su documentación describe. El veredicto se lee como lo lee cada herramienta (código de salida, excepción o JSON `deny`).
 *
 * Es SIMULACIÓN: ninguna herramienta real lanza el hook aquí. Lo que sí se probó con herramientas reales está en `verificacion.md`.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { forge } from './instalacion-ayudas.js';
import { PERFILES, CLAVES_HERRAMIENTA } from '../core/enrutador/perfiles.js';
import { ordenDelArchivo, veredicto } from '../core/instalacion/prueba-guardian.js';
import { probarGuardianRegistrado, registrosDelGuardian } from '../core/instalacion/guardian-claude.js';

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const parche = '*** Begin Patch\n*** Add File: .env\n+CLAVE=falsa\n*** End Patch\n';

/** Eventos de la forma documentada por cada herramienta: dos que deben bloquearse y uno que debe pasar. */
const EVENTOS = {
  codex: {
    leerSecreto: { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'cat .env' } },
    escribirSecreto: { hook_event_name: 'PreToolUse', tool_name: 'apply_patch', tool_input: { command: parche } },
    benigno: { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'echo hola' } },
  },
  gemini: {
    leerSecreto: { hook_event_name: 'BeforeTool', tool_name: 'run_shell_command', tool_input: { command: 'cat .env' } },
    escribirSecreto: { hook_event_name: 'BeforeTool', tool_name: 'write_file', tool_input: { file_path: '.env', content: 'CLAVE=falsa' } },
    benigno: { hook_event_name: 'BeforeTool', tool_name: 'run_shell_command', tool_input: { command: 'echo hola' } },
  },
  antigravity: {
    leerSecreto: { hookEventName: 'PreToolUse', toolCall: { id: '1', name: 'run_command', args: { CommandLine: 'cat .env' } } },
    escribirSecreto: { hookEventName: 'PreToolUse', toolCall: { id: '2', name: 'write_file', args: { Path: '.env', Content: 'CLAVE=falsa' } } },
    benigno: { hookEventName: 'PreToolUse', toolCall: { id: '3', name: 'run_command', args: { CommandLine: 'echo hola' } } },
  },
  cursor: {
    leerSecreto: { hook_event_name: 'beforeShellExecution', command: 'cat .env' },
    escribirSecreto: { hook_event_name: 'preToolUse', tool_name: 'Write', tool_input: { file_path: '.env', content: 'CLAVE=falsa' } },
    benigno: { hook_event_name: 'beforeShellExecution', command: 'echo hola' },
  },
  copilot: {
    leerSecreto: { toolName: 'bash', toolArgs: { command: 'cat .env' } },
    escribirSecreto: { toolName: 'create', toolArgs: { path: '.env', file_text: 'CLAVE=falsa' } },
    benigno: { toolName: 'bash', toolArgs: { command: 'echo hola' } },
  },
  windsurf: {
    leerSecreto: { hook_event_name: 'PreToolUse', tool_name: 'exec', tool_input: { command: 'cat .env' } },
    escribirSecreto: { hook_event_name: 'PreToolUse', tool_name: 'write', tool_input: { file_path: '.env', content: 'CLAVE=falsa' } },
    benigno: { hook_event_name: 'PreToolUse', tool_name: 'exec', tool_input: { command: 'echo hola' } },
  },
};

function instalar(/** @type {string} */ clave) {
  const cwd = temporal(`fragua-anf-${clave}-`), home = temporal('fragua-anf-h-');
  writeFileSync(join(cwd, '.env'), 'CLAVE=falsa\n');
  const r = forge(cwd, home, 'init', '--integracion', clave, '--con-hooks', '--con-mcp');
  assert.equal(r.status, 0, r.salida);
  return cwd;
}

test('cada herramienta con adaptador de hook tiene su caso aquí (una nueva no puede quedar sin probar)', () => {
  const conHook = CLAVES_HERRAMIENTA.filter((c) => PERFILES[c].hooks);
  assert.deepEqual(conHook.filter((c) => c !== 'claude' && c !== 'opencode' && !Object.hasOwn(EVENTOS, c)), []);
});

for (const [clave, eventos] of Object.entries(EVENTOS)) {
  describe(`${clave}: la orden registrada decide como la herramienta espera`, () => {
    let cwd = '', orden = '';
    before(() => {
      cwd = instalar(clave);
      const texto = readFileSync(join(cwd, ...String(PERFILES[clave].hooks?.archivo).split('/')), 'utf8');
      orden = /** @type {string} */ (ordenDelArchivo(texto));
      assert.ok(orden?.includes(`--anfitrion ${clave}`), `orden registrada: ${orden}`);
    });
    test('bloquea leer .env por la terminal', () => assert.equal(veredicto(clave, orden, eventos.leerSecreto, cwd), 'bloquea'));
    test('bloquea escribir .env', () => assert.equal(veredicto(clave, orden, eventos.escribirSecreto, cwd), 'bloquea'));
    test('deja pasar una orden inofensiva', () => assert.equal(veredicto(clave, orden, eventos.benigno, cwd), 'permite'));
  });
}

describe('opencode: el plugin instalado lanza ante un secreto y calla ante lo inofensivo', () => {
  test('tool.execute.before', async () => {
    const cwd = instalar('opencode');
    writeFileSync(join(cwd, 'package.json'), '{"type":"module"}\n');
    const modulo = await import(pathToFileURL(join(cwd, '.opencode', 'plugins', 'fragua-guardian.js')).href);
    const hooks = await modulo.default.server({ directory: cwd });
    await assert.rejects(() => hooks['tool.execute.before']({ tool: 'bash' }, { args: { command: 'cat .env' } }), /Fragua detuvo/);
    await assert.rejects(() => hooks['tool.execute.before']({ tool: 'write' }, { args: { filePath: '.env', content: 'x' } }), /Fragua detuvo/);
    await hooks['tool.execute.before']({ tool: 'bash' }, { args: { command: 'echo hola' } });
  });
});

describe('claude: la orden registrada en settings.json funciona', () => {
  test('arranca desde otra carpeta, deja pasar lo benigno y bloquea lo peligroso; bloquea además cat .env', () => {
    const cwd = temporal('fragua-anf-claude-'), home = temporal('fragua-anf-h-');
    writeFileSync(join(cwd, '.env'), 'CLAVE=falsa\n');
    assert.equal(forge(cwd, home, 'init').status, 0);
    const settings = JSON.parse(readFileSync(join(cwd, '.claude', 'settings.json'), 'utf8'));
    const [h] = registrosDelGuardian(settings);
    const r = probarGuardianRegistrado(h, cwd);
    assert.equal(r.ok, true, r.motivo);
    // Como la forma sin intérprete: `command` y `args` tal cual, con el marcador del proyecto sustituido
    const args = h.args.map((/** @type {string} */ a) => a.replaceAll('${CLAUDE_PROJECT_DIR}', cwd));
    const p = spawnSync(h.command, args, { cwd, encoding: 'utf8', timeout: 60_000, env: { ...process.env, CLAUDE_PROJECT_DIR: cwd }, input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'cat .env' } }) });
    assert.equal(p.status, 2, `${p.status} ${p.stderr}`);
  });
});

describe('MCP: lo declarado en cada herramienta arranca el servidor de Fragua', () => {
  test('la orden y los argumentos escritos para stdio responden a tools/list con el perfil verificacion', () => {
    const cwd = instalar('claude');
    const entrada = JSON.parse(readFileSync(join(cwd, '.mcp.json'), 'utf8')).mcpServers.fragua;
    assert.equal(entrada.command, 'fragua');
    // El paquete no está publicado: se sustituye `fragua` por la CLI del repositorio, con los mismos argumentos
    const peticion = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'p', version: '0' } } };
    const p = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'cli', 'index.js'), ...entrada.args], {
      cwd, encoding: 'utf8', timeout: 60_000,
      input: [peticion, { jsonrpc: '2.0', method: 'notifications/initialized' }, { jsonrpc: '2.0', id: 2, method: 'tools/list' }].map((m) => JSON.stringify(m)).join('\n') + '\n',
    });
    const respuestas = p.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const herramientas = respuestas.find((m) => m.id === 2)?.result?.tools?.map((/** @type {{ name: string }} */ t) => t.name);
    assert.deepEqual(herramientas, ['verificar'], p.stderr);
  });
});
