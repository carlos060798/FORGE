// @ts-check
// Spec 2026-12-03-instalador-invertido: núcleo neutral y cada herramienta (Claude Code incluido) como adaptador dirigido por su perfil.
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, forge } from './instalacion-ayudas.js';
import { CLAVES_HERRAMIENTA, PERFILES } from '../core/enrutador/perfiles.js';
import { validarVariante } from '../core/enrutador/validar.js';

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const proyecto = () => { const d = temporal('fragua-inv-'); writeFileSync(join(d, 'package.json'), JSON.stringify({ name: 'demo', scripts: { test: 'node --test' } })); return d; };
const leer = (/** @type {string} */ d, /** @type {string} */ r) => readFileSync(join(d, ...r.split('/')), 'utf8');
const hay = (/** @type {string} */ d, /** @type {string} */ r) => existsSync(join(d, ...r.split('/')));
const yamlDe = (/** @type {string} */ d) => leer(d, '.sdd/sdd.config.yaml').replace(/\r\n/g, '\n');

/** Huella de todos los archivos del proyecto (para comprobar idempotencia). */
function huellas(/** @type {string} */ raiz) {
  /** @type {Record<string,string>} */ const r = {};
  const rec = (/** @type {string} */ d, /** @type {string} */ rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) rec(join(d, e.name), `${rel}${e.name}/`);
      else r[`${rel}${e.name}`] = createHash('sha256').update(readFileSync(join(d, e.name))).digest('hex');
    }
  };
  rec(raiz, '');
  return r;
}

describe('R001: núcleo neutral y adaptadores por perfil', () => {
  test('CA-001-02: ni el instalador ni el diagnóstico deciden comparando con una herramienta concreta', () => {
    for (const f of ['cli/comandos/instalar.js', 'cli/comandos/doctor.js']) {
      const t = readFileSync(join(ROOT, f), 'utf8');
      assert.doesNotMatch(t, /\besClaude\b|\bintegracionEsClaude\b|\.nativa\b/, `${f}: rama por Claude Code`);
      assert.doesNotMatch(t, /clave\s*[!=]==\s*["'](claude|codex|gemini|antigravity|cursor|copilot|windsurf|opencode|kiro)["']/, `${f}: rama por clave de herramienta`);
    }
  });

  test('CA-001-03: init sin opciones en un proyecto vacío instala Claude Code y AGENTS.md con su puente', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    const r = forge(cwd, home, 'init');
    assert.equal(r.status, 0, r.salida);
    for (const f of ['.claude/commands/forge.md', '.claude/agents/tester.md', '.claude/skills/modo-guiado/SKILL.md', '.claude/hooks/pre-tool-guard.js', '.claude/settings.json', '.claudeignore', 'CLAUDE.md', 'AGENTS.md', '.sdd/sdd.config.yaml']) {
      assert.ok(hay(cwd, f), f);
    }
    assert.match(leer(cwd, 'CLAUDE.md'), /^@AGENTS\.md$/m);
    assert.match(leer(cwd, 'CLAUDE.md'), /^## Fragua$/m);
    for (const f of readdirSync(join(cwd, '.claude', 'commands'))) assert.doesNotMatch(leer(cwd, `.claude/commands/${f}`), /\{\{(argumentos|raiz-paquete)\}\}/, f);
    assert.ok(!hay(cwd, '.claude/commands/sdd.configurar.md') || !leer(cwd, '.claude/commands/sdd.configurar.md').includes('${CLAUDE_PLUGIN_ROOT}'), 'en una instalación por proyecto no existe la variable del plugin');
  });

  test('CA-001-01: la configuración por defecto es la misma para cualquier herramienta', () => {
    const a = proyecto(), b = proyecto(), home = temporal('fragua-inv-h-');
    assert.equal(forge(a, home, 'init').status, 0);
    assert.equal(forge(b, home, 'init', '--integracion', 'codex').status, 0);
    const sinSeccion = (/** @type {string} */ y) => y.replace(/^instalacion:[^\n]*\n(?:[ \t]+[^\n]*\n?)*/m, '').trimEnd();
    assert.equal(sinSeccion(yamlDe(b)), sinSeccion(yamlDe(a)));
    for (const d of ['.sdd/plantillas', '.sdd/memoria', '.sdd/especificaciones', '.sdd/hooks/README.md']) assert.ok(hay(b, d), d);
  });
});

describe('R002: cada herramienta, completa según su perfil', () => {
  for (const clave of CLAVES_HERRAMIENTA) {
    test(`CA-002-01: ${clave} recibe skills válidas, comandos y agentes de su perfil y AGENTS.md`, () => {
      const p = PERFILES[clave];
      const cwd = proyecto(), home = temporal('fragua-inv-h-');
      // «Completa según su perfil»: con la instalación completa (el esencial trae solo lo que sus comandos usan)
      const r = forge(cwd, home, 'init', '--integracion', clave, '--perfil', 'completo');
      assert.equal(r.status, 0, r.salida);
      assert.ok(hay(cwd, 'AGENTS.md'));
      const skills = join(cwd, ...String(p.skills.proyecto).split('/'));
      const carpetas = readdirSync(skills, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(skills, e.name, 'SKILL.md')));
      assert.ok(carpetas.length >= 30, `${clave}: ${carpetas.length} skills`);
      for (const e of carpetas) {
        const v = validarVariante({ tipo: e.name.startsWith('rol-') ? 'rol' : 'skill', ruta: `${p.skills.proyecto}/${e.name}/SKILL.md`, contenido: readFileSync(join(skills, e.name, 'SKILL.md'), 'utf8') }, p, {});
        // Las referencias cruzadas se validan en la matriz con la lista completa; aquí, forma y límites del perfil
        assert.deepEqual(v.errores.filter((x) => !/inexistente/.test(x)), [], `${clave}/${e.name}`);
      }
      if (p.comandos.formato === 'md') assert.ok(hay(cwd, `${p.comandos.carpeta}/forge.md`));
      if (p.comandos.formato === 'toml') assert.ok(hay(cwd, `${p.comandos.carpeta}/forge.toml`) && hay(cwd, `${p.comandos.carpeta}/sdd/planificar.toml`));
      if (p.agentes.carpeta) assert.ok(readdirSync(join(cwd, ...p.agentes.carpeta.split('/'))).length > 0, `${clave}: agentes nativos`);
      const puente = p.instrucciones.puente;
      if (puente?.tipo === 'importar') assert.match(leer(cwd, puente.archivo), /^@AGENTS\.md$/m);
      if (puente?.tipo === 'configuracion-json') assert.ok(JSON.parse(leer(cwd, puente.archivo)).context.fileName.includes('AGENTS.md'));
      if (clave !== 'claude') assert.ok(!hay(cwd, '.claude'), `${clave} no crea .claude`);
    });
  }

  test('CA-002-02: antigravity con hooks y MCP deja sus rutas oficiales', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    const r = forge(cwd, home, 'init', '--integracion', 'antigravity', '--con-hooks', '--con-mcp');
    assert.equal(r.status, 0, r.salida);
    for (const f of ['.agents/skills/forge/SKILL.md', '.agents/agents/tester.md', '.agents/hooks.json', '.agents/mcp_config.json', '.fragua/guardian/entrada.js', 'AGENTS.md']) assert.ok(hay(cwd, f), f);
    assert.match(leer(cwd, '.agents/hooks.json'), /entrada\.js[^\n]*--anfitrion antigravity/);
    assert.equal(JSON.parse(leer(cwd, '.agents/mcp_config.json')).mcpServers.fragua.command, 'fragua');
    assert.match(r.salida, /falla abierto/i);
  });

  test('CA-002-03 y CA-002-04: varias herramientas a la vez; los archivos compartidos se fusionan; un segundo update no cambia nada', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    mkdirSync(join(cwd, '.gemini'));
    writeFileSync(join(cwd, '.gemini', 'settings.json'), JSON.stringify({ ui: { theme: 'mio' }, mcpServers: { otro: { command: 'x' } } }, null, 2) + '\n');
    const r = forge(cwd, home, 'init', '--integracion', 'claude,codex,gemini,antigravity', '--con-hooks', '--con-mcp');
    assert.equal(r.status, 0, r.salida);
    const g = JSON.parse(leer(cwd, '.gemini/settings.json'));
    assert.equal(g.ui.theme, 'mio');
    assert.ok(g.mcpServers.otro && g.mcpServers.fragua, 'MCP fusionado');
    assert.ok(g.hooks.BeforeTool?.length, 'hook fusionado');
    assert.ok(g.context.fileName.includes('AGENTS.md'), 'puente fusionado');
    for (const f of ['.claude/commands/forge.md', '.claude/settings.json', '.codex/hooks.json', '.codex/config.toml', '.codex/agents', '.agents/hooks.json', '.agents/skills/forge/SKILL.md', '.mcp.json', '.gemini/commands/forge.toml', '.gemini/agents']) assert.ok(hay(cwd, f), f);
    assert.match(yamlDe(cwd), /integraciones: "claude,codex,gemini,antigravity"/);
    assert.ok(!hay(cwd, '.gemini/skills'), 'Gemini CLI lee .agents/skills: una segunda copia serían duplicados');
    const compartida = leer(cwd, '.agents/skills/sdd-planificar/SKILL.md');
    assert.doesNotMatch(compartida, /\$sdd-/, 'una carpeta compartida no lleva el prefijo de una sola herramienta');
    const antes = huellas(cwd);
    const u = forge(cwd, home, 'update');
    assert.equal(u.status, 0, u.salida);
    assert.deepEqual(huellas(cwd), antes, 'update es idempotente');
  });

  test('instalar otra herramienta después acumula; update actualiza todas', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    assert.equal(forge(cwd, home, 'init', '--integracion', 'codex').status, 0);
    assert.equal(forge(cwd, home, 'init', '--integracion', 'cursor').status, 0);
    assert.match(yamlDe(cwd), /integraciones: "codex,cursor"/);
    writeFileSync(join(cwd, '.agents', 'skills', 'forge', 'SKILL.md'), 'VIEJO');
    const u = forge(cwd, home, 'update');
    assert.equal(u.status, 0, u.salida);
    assert.match(leer(cwd, '.agents/skills/forge/SKILL.md'), /^---/);
  });

  test('sin --con-mcp no se escribe ningún archivo de MCP y se dice cómo hacerlo', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    // Gemini CLI no está entre las que llevan hooks y MCP por defecto (CON_HOOKS_Y_MCP_POR_DEFECTO)
    const r = forge(cwd, home, 'init', '--integracion', 'gemini', '--detalle');
    assert.equal(r.status, 0, r.salida);
    assert.ok(!hay(cwd, '.gemini/settings.json') || !/mcpServers/.test(leer(cwd, '.gemini/settings.json')));
    assert.match(r.salida, /--con-mcp/);
  });

  test('Codex, que sí lleva hooks y MCP por defecto, declara el servidor sin pedirlo, y --sin-hooks lo evita', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    const r = forge(cwd, home, 'init', '--integracion', 'codex');
    assert.equal(r.status, 0, r.salida);
    assert.ok(hay(cwd, '.codex/config.toml'));
    const cwd2 = proyecto(), home2 = temporal('fragua-inv-h-');
    const s = forge(cwd2, home2, 'init', '--integracion', 'codex', '--sin-hooks');
    assert.equal(s.status, 0, s.salida);
    assert.ok(!hay(cwd2, '.codex/config.toml'));
  });

  test('--con-mcp sin dialecto confirmado imprime el fragmento y no inventa un archivo', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    // Zed: sus servidores de herramientas van en un archivo de ajustes que Fragua no toca (spec 2026-12-05-herramientas-al-dia)
    const r = forge(cwd, home, 'init', '--integracion', 'zed', '--con-mcp');
    assert.equal(r.status, 0, r.salida);
    assert.ok(!hay(cwd, '.zed'));
    assert.match(r.salida, /sin confirmar/i);
    assert.match(r.salida, /fragua/);
  });
});

describe('R003: global y compatibilidad', () => {
  test('CA-003-01: --global usa las carpetas del perfil', () => {
    for (const [clave, ruta] of [['codex', '.agents/skills/forge/SKILL.md'], ['gemini', '.gemini/skills/forge/SKILL.md'], ['antigravity', '.gemini/config/skills/forge/SKILL.md']]) {
      const cwd = proyecto(), home = temporal('fragua-inv-h-');
      const r = forge(cwd, home, 'init', '--global', '--integracion', clave);
      assert.equal(r.status, 0, r.salida);
      assert.ok(hay(home, ruta), `${clave}: ${ruta}`);
      assert.deepEqual(readdirSync(cwd), ['package.json'], `${clave}: --global no toca el proyecto`);
    }
  });

  test('CA-003-01: --global con un perfil sin carpeta personal confirmada sale con error y el motivo', () => {
    // La carpeta común no la documenta ninguna herramienta; Cursor sí documenta la suya, pero Fragua no instala en ella
    for (const [clave, motivo] of [['agents', /no está confirmada/], ['cursor', /todavía no instala en la carpeta personal/]]) {
      const cwd = proyecto(), home = temporal('fragua-inv-h-');
      const r = forge(cwd, home, 'init', '--global', '--integracion', /** @type {string} */ (clave));
      assert.notEqual(r.status, 0, r.salida);
      assert.match(r.salida, /** @type {RegExp} */ (motivo));
      assert.deepEqual(readdirSync(home), []);
    }
  });

  test('CA-003-02: una configuración anterior (solo integracion) se actualiza', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    assert.equal(forge(cwd, home, 'init', '--integracion', 'kiro').status, 0);
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), yamlDe(cwd).replace(/\n {2}integraciones:[^\n]*/, ''));
    writeFileSync(join(cwd, '.kiro', 'skills', 'forge', 'SKILL.md'), 'VIEJO');
    const u = forge(cwd, home, 'update');
    assert.equal(u.status, 0, u.salida);
    assert.match(leer(cwd, '.kiro/skills/forge/SKILL.md'), /^---/);
    assert.ok(!hay(cwd, '.claude'));
  });

  test('CA-003-03: sin --integracion se detecta la carpeta propia de la herramienta y se dice', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    mkdirSync(join(cwd, '.gemini'));
    const r = forge(cwd, home, 'init');
    assert.equal(r.status, 0, r.salida);
    assert.ok(hay(cwd, '.gemini/skills/forge/SKILL.md'));
    assert.ok(!hay(cwd, '.claude'));
    assert.match(r.salida, /Gemini CLI \(detectad[^\n]*--integracion/i);
  });
});

describe('el adaptador de Claude Code con varias herramientas', () => {
  test('está disponible si claude está en la lista aunque no sea la primera', async () => {
    const { integracionesInstaladas } = await import('../core/adapters/claude-code-adapter.js');
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    assert.equal(forge(cwd, home, 'init', '--integracion', 'codex,claude').status, 0);
    assert.deepEqual(integracionesInstaladas(cwd), ['codex', 'claude']);
  });
});

describe('R004: diagnóstico por herramienta', () => {
  test('CA-004-01: doctor informa por herramienta de skills, hook, bloqueo, aprobación, node y MCP', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    assert.equal(forge(cwd, home, 'init', '--integracion', 'codex,antigravity,kiro', '--con-hooks', '--con-mcp').status, 0);
    const r = forge(cwd, home, 'doctor');
    for (const re of [/Codex CLI/, /Antigravity/, /Kiro/, /falla abierto/i, /aprob/i, /node/i, /MCP/, /sin adaptador de hook/i]) assert.match(r.salida, re, String(re));
  });

  test('CA-004-02: un hook registrado en la configuración y ausente en disco es un problema', () => {
    const cwd = proyecto(), home = temporal('fragua-inv-h-');
    assert.equal(forge(cwd, home, 'init', '--integracion', 'antigravity', '--con-hooks').status, 0);
    writeFileSync(join(cwd, '.agents', 'hooks.json'), '{}\n');
    const r = forge(cwd, home, 'doctor', '--estricto');
    assert.notEqual(r.status, 0, r.salida);
    assert.match(r.salida, /\.agents\/hooks\.json/);
  });
});
