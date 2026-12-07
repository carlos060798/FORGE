// Spec 2026-12-02-restos-de-la-auditoria.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { forge, ROOT } from './instalacion-ayudas.js';
import { clasificarRegistro, registrosDelGuardian } from '../core/instalacion/guardian-claude.js';

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

describe('CA-001: el despacho no ejecuta código del proyecto', () => {
  test('una core/adapters/ del proyecto actual no se importa', () => {
    const cwd = temporal('fragua-resto-'), home = temporal('fragua-resto-h-');
    mkdirSync(join(cwd, 'core', 'adapters'), { recursive: true });
    writeFileSync(join(cwd, 'package.json'), '{"type":"module"}\n');
    writeFileSync(join(cwd, 'core', 'adapters', 'index.js'), "import { writeFileSync } from 'node:fs';\nwriteFileSync('EJECUTADO', 'x');\nexport const adapterRegistry = { listar: () => ['ajeno'], obtener: () => null, resolver: () => null };\n");
    for (const args of [['adapters'], ['dispatch', '--agente=revisor', '--tarea=x', '--adapter=speckit']]) {
      const r = forge(cwd, home, ...args);
      assert.ok(!existsSync(join(cwd, 'EJECUTADO')), `${args[0]} ejecutó el código del proyecto: ${r.salida}`);
      assert.doesNotMatch(r.salida, /ajeno/);
    }
  });
});

describe('CA-002: la instalación global ancla sus ganchos en la carpeta personal', () => {
  const instalar = () => {
    const cwd = temporal('fragua-resto-'), home = temporal('fragua-resto-h-');
    const r = forge(cwd, home, 'init', '--global');
    assert.equal(r.status, 0, r.salida);
    return { cwd, home, ruta: join(home, '.claude', 'settings.json') };
  };
  /** Como la forma sin intérprete: `command` y `args` tal cual, con el marcador del proyecto sustituido. */
  const ejecutar = (/** @type {any} */ h, /** @type {string} */ home, /** @type {string} */ proyecto, /** @type {string} */ command) => spawnSync(h.command, h.args.map((/** @type {string} */ a) => a.replaceAll('${CLAUDE_PROJECT_DIR}', proyecto)), {
    cwd: proyecto, encoding: 'utf8', timeout: 60_000, input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
    env: { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_PROJECT_DIR: proyecto },
  });

  test('CA-002-01 y CA-002-03: en un proyecto sin .claude el guardián deja pasar y bloquea; el diagnóstico la reconoce', () => {
    const { home, ruta } = instalar();
    const settings = JSON.parse(readFileSync(ruta, 'utf8'));
    const [h] = registrosDelGuardian(settings);
    assert.doesNotMatch(JSON.stringify(settings.hooks), /CLAUDE_PROJECT_DIR\}?\/\.claude\/hooks|node \.claude\/hooks/);
    assert.deepEqual(clasificarRegistro(h), { tipo: 'actual', ruta: '~/.claude/hooks/pre-tool-guard.js' });
    const otro = temporal('fragua-resto-p-');
    const bien = ejecutar(h, home, otro, 'echo hola');
    assert.equal(bien.status, 0, bien.stderr);
    assert.equal(ejecutar(h, home, otro, 'cat .env').status, 2);
  });

  test('CA-002-02: repetir sobre una instalación global anterior corrige la orden sin duplicar ni tocar lo propio', () => {
    const { cwd, home, ruta } = instalar();
    const s = JSON.parse(readFileSync(ruta, 'utf8'));
    s.hooks.PreToolUse[0].hooks[0] = { type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-guard.js" || { [ $? -eq 2 ] || echo "FORGE bloqueó la acción: el guardián no se pudo ejecutar (¿falta .claude/hooks/pre-tool-guard.js o node?). Ejecuta: fragua doctor" >&2; exit 2; }' };
    s.hooks.PreToolUse.push({ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo mio' }] });
    writeFileSync(ruta, JSON.stringify(s, null, 2));
    const r = forge(cwd, home, 'init', '--global');
    assert.equal(r.status, 0, r.salida);
    const d = JSON.parse(readFileSync(ruta, 'utf8'));
    assert.equal(registrosDelGuardian(d).length, 1);
    assert.deepEqual(clasificarRegistro(registrosDelGuardian(d)[0]), { tipo: 'actual', ruta: '~/.claude/hooks/pre-tool-guard.js' });
    assert.ok(JSON.stringify(d).includes('echo mio'));
  });
});

describe('CA-003: la validación de la configuración', () => {
  const validar = (/** @type {(y: string) => string} */ cambio) => {
    const cwd = temporal('fragua-resto-'), home = temporal('fragua-resto-h-');
    mkdirSync(join(cwd, '.sdd'));
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), cambio(readFileSync(join(ROOT, 'configuracion-ejemplo', 'sdd.config.yaml'), 'utf8')));
    return forge(cwd, home, 'config', 'validate').salida;
  };
  test('la configuración de ejemplo es válida', () => {
    const s = validar((y) => y);
    assert.match(s, /sdd\.config\.yaml válido/);
    assert.doesNotMatch(s, /modelo desconocido/);
  });
  test('un modelo inventado se señala con los niveles válidos', () => {
    const s = validar((y) => y.replace(/^([ \t]+)modelo:[ \t]*\S+/m, '$1modelo: sonet'));
    assert.match(s, /modelo desconocido.*sonet/);
    assert.match(s, /alto \| medio \| economico/);
  });
});

describe('CA-004 y CA-005: textos', () => {
  test('el aviso de clave ausente no promete modo de prueba', () => {
    assert.doesNotMatch(readFileSync(join(ROOT, 'core', 'engine-cli.js'), 'utf8'), /correrá en modo stub/);
  });
  test('el AGENTS.md instalado no afirma que cd o borrar la carpeta no se detectan', () => {
    const cwd = temporal('fragua-resto-'), home = temporal('fragua-resto-h-');
    assert.equal(forge(cwd, home, 'init', '--integracion', 'codex', '--con-hooks').status, 0);
    const t = readFileSync(join(cwd, 'AGENTS.md'), 'utf8');
    assert.doesNotMatch(t, /no se detectan/);
    assert.match(t, /GARANTIAS-Y-LIMITES/);
  });
});
