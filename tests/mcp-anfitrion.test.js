// Spec 2026-12-03-antigravity-y-mcp, requisito 001: escritores de la configuración MCP del servidor `fragua`.
// Son funciones puras: se prueban con textos realistas, sin tocar el sistema de archivos ni ninguna herramienta.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { NOMBRE_SERVIDOR, PUERTO_POR_DEFECTO, VARIABLE_TOKEN, planMcp } from '../core/instalacion/mcp-anfitrion.js';
import { CLAVES_PERFIL, PERFILES } from '../core/enrutador/perfiles.js';

const SECRETO = 's3cr3to-de-prueba-0123456789abcdef';
const CONFIRMADOS = ['claude', 'codex', 'gemini', 'antigravity', 'kiro', 'copilot', 'cursor', 'windsurf', 'opencode'];
const SIN_DIALECTO = ['zed', 'goose'];

/** Plan que no debe fallar. */
const plan = (/** @type {string} */ c, /** @type {any} */ o) => {
  const p = planMcp(c, o);
  assert.equal(p.error, undefined, `${c}: ${p.error}`);
  return p;
};

describe('dialectos (CA-001-01, CA-001-02)', () => {
  test('constantes: el servidor se llama fragua, el secreto viene de FRAGUA_MCP_TOKEN y el puerto por defecto es 3003', () => {
    assert.equal(NOMBRE_SERVIDOR, 'fragua');
    assert.equal(VARIABLE_TOKEN, 'FRAGUA_MCP_TOKEN');
    assert.equal(PUERTO_POR_DEFECTO, 3003);
  });

  test('Claude Code: .mcp.json con type stdio y perfil verificacion por defecto', () => {
    const p = plan('claude', {});
    assert.equal(p.ruta, '.mcp.json');
    assert.equal(p.formato, 'json');
    assert.equal(p.transporte, 'stdio');
    assert.deepEqual(JSON.parse(p.fusionar(null).texto), { mcpServers: { fragua: { type: 'stdio', command: 'fragua', args: ['mcp', '--perfil', 'verificacion'] } } });
  });

  test('Claude Code HTTP: type http, url y Authorization con expansión de variable', () => {
    const p = plan('claude', { transporte: 'http' });
    assert.equal(p.transporte, 'http');
    assert.deepEqual(JSON.parse(p.fusionar(null).texto).mcpServers.fragua, {
      type: 'http', url: 'http://127.0.0.1:3003/mcp', headers: { Authorization: 'Bearer ${FRAGUA_MCP_TOKEN}' },
    });
  });

  test('Gemini CLI: httpUrl (no url, que sería SSE) y la cabecera con expansión de variable', () => {
    const j = JSON.parse(plan('gemini', { transporte: 'http', puerto: 4100 }).fusionar(null).texto);
    assert.deepEqual(j.mcpServers.fragua, { httpUrl: 'http://127.0.0.1:4100/mcp', headers: { Authorization: 'Bearer ${FRAGUA_MCP_TOKEN}' } });
    assert.equal(plan('gemini', {}).ruta, '.gemini/settings.json');
  });

  test('Gemini CLI stdio: command y args, sin type', () => {
    const j = JSON.parse(plan('gemini', { cwd: '/proyectos/uno' }).fusionar(null).texto);
    assert.deepEqual(j.mcpServers.fragua, { command: 'fragua', args: ['mcp', '--perfil', 'verificacion', '--cwd', '/proyectos/uno'] });
  });

  test('Antigravity stdio: .agents/mcp_config.json, sin type', () => {
    const p = plan('antigravity', {});
    assert.equal(p.ruta, '.agents/mcp_config.json');
    assert.deepEqual(JSON.parse(p.fusionar(null).texto).mcpServers.fragua, { command: 'fragua', args: ['mcp', '--perfil', 'verificacion'] });
  });

  test('Kiro: .kiro/settings/mcp.json, url y cabecera con ${VAR} en HTTP', () => {
    const p = plan('kiro', { transporte: 'http' });
    assert.equal(p.ruta, '.kiro/settings/mcp.json');
    assert.deepEqual(JSON.parse(p.fusionar(null).texto).mcpServers.fragua, { url: 'http://127.0.0.1:3003/mcp', headers: { Authorization: 'Bearer ${FRAGUA_MCP_TOKEN}' } });
  });

  test('Codex: tabla [mcp_servers.fragua] con command y args (stdio)', () => {
    const p = plan('codex', {});
    assert.equal(p.ruta, '.codex/config.toml');
    assert.equal(p.formato, 'toml');
    assert.equal(p.fusionar(null).texto, '[mcp_servers.fragua]\ncommand = "fragua"\nargs = ["mcp", "--perfil", "verificacion"]\n');
  });

  test('Codex HTTP: url y bearer_token_env_var, nunca el secreto', () => {
    const t = plan('codex', { transporte: 'http', url: 'http://127.0.0.1:3010/mcp' }).fusionar(null).texto;
    assert.equal(t, '[mcp_servers.fragua]\nurl = "http://127.0.0.1:3010/mcp"\nbearer_token_env_var = "FRAGUA_MCP_TOKEN"\n');
  });

  test('el perfil elegido y el lanzador se respetan; HTTP solo admite verificacion', () => {
    const j = JSON.parse(plan('claude', { perfil: 'guardian', lanzador: { command: 'node', args: ['C:/fragua/cli/index.js'] } }).fusionar(null).texto);
    assert.deepEqual(j.mcpServers.fragua.args, ['C:/fragua/cli/index.js', 'mcp', '--perfil', 'guardian']);
    assert.equal(j.mcpServers.fragua.command, 'node');
    assert.match(String(planMcp('claude', { transporte: 'http', perfil: 'completo' }).error), /verificacion/);
    assert.match(String(planMcp('claude', { perfil: 'inventado' }).error), /perfil/i);
  });

  test('la ruta y el formato salen del perfil, no del módulo', () => {
    for (const c of CONFIRMADOS) {
      const p = plan(c, {});
      assert.equal(p.ruta, PERFILES[c].mcp?.archivo, c);
      assert.equal(p.formato, PERFILES[c].mcp?.formato, c);
      assert.equal(p.confirmado, true, c);
    }
  });
});

describe('sin secretos (CA-001-03, CA-001-04)', () => {
  test('ninguna salida de ningún perfil contiene un secreto, y el HTTP solo referencia la variable', () => {
    const anterior = process.env.FRAGUA_MCP_TOKEN;
    process.env.FRAGUA_MCP_TOKEN = SECRETO;
    try {
      for (const c of CLAVES_PERFIL) {
        for (const transporte of ['stdio', 'http']) {
          const p = planMcp(c, { transporte });
          const salida = JSON.stringify([p.fragmento, p.avisos, p.aprobacion, p.fusionar(null)]);
          assert.ok(!salida.includes(SECRETO), `${c}/${transporte}`);
          assert.ok(!/Bearer [A-Za-z0-9]{16,}/.test(salida), `${c}/${transporte}: parece un secreto`);
        }
      }
    } finally {
      if (anterior === undefined) delete process.env.FRAGUA_MCP_TOKEN; else process.env.FRAGUA_MCP_TOKEN = anterior;
    }
    for (const c of ['claude', 'gemini', 'kiro', 'codex']) {
      assert.match(plan(c, { transporte: 'http' }).fusionar(null).texto, /FRAGUA_MCP_TOKEN/, c);
    }
  });

  // Cambiado a propósito por la spec 2026-12-02-mcp-desplegable (CA-006-01): el HTTP ya atiende las revisiones con saludo
  test('HTTP avisa de que el servidor se arranca aparte, de la variable y de lo comprobado; no dice que solo atienda sin estado', () => {
    for (const c of ['claude', 'codex', 'gemini', 'kiro']) {
      const p = plan(c, { transporte: 'http' });
      assert.equal(p.variableEntorno, 'FRAGUA_MCP_TOKEN', c);
      assert.ok(p.avisos.some((a) => /fragua mcp --transporte http/.test(a) && /stdio/.test(a) && /sin probar/.test(a)), `${c}: ${p.avisos.join('|')}`);
      assert.ok(!p.avisos.some((a) => /solo atiende|no conectó|responde 400/.test(a)), `${c}: ${p.avisos.join('|')}`);
    }
    assert.equal(plan('claude', {}).variableEntorno, null);
    assert.ok(!plan('claude', {}).avisos.some((a) => /transporte http/.test(a)));
  });

  test('una URL con usuario, contraseña o un parámetro secreto se rechaza', () => {
    for (const url of ['http://yo:clave@127.0.0.1:3003/mcp', 'http://127.0.0.1:3003/mcp?token=abc', 'http://127.0.0.1:3003/mcp?api_key=x', 'no es una url', 'ftp://127.0.0.1/mcp']) {
      assert.ok(planMcp('claude', { transporte: 'http', url }).error, url);
    }
  });

  test('Antigravity no documenta referencia a variable en las cabeceras: pedir HTTP devuelve stdio y lo dice', () => {
    const p = plan('antigravity', { transporte: 'http' });
    assert.equal(p.transporte, 'stdio');
    assert.equal(p.transporteSolicitado, 'http');
    assert.ok(p.avisos.some((a) => /stdio/.test(a) && /variable/i.test(a)), p.avisos.join('|'));
    const entrada = JSON.parse(p.fusionar(null).texto).mcpServers.fragua;
    assert.equal(entrada.serverUrl, undefined);
    assert.equal(entrada.headers, undefined);
  });
});

describe('fusión JSON (CA-001-05, CA-001-06, CA-001-07)', () => {
  const previo = JSON.stringify({
    otraClave: { a: 1 },
    mcpServers: { playwright: { command: 'npx', args: ['@playwright/mcp@latest'] }, remoto: { type: 'http', url: 'https://ejemplo.com/mcp' } },
    theme: 'oscuro',
  }, null, 2) + '\n';

  test('conserva los demás servidores y claves; añade fragua; la segunda pasada no cambia nada', () => {
    for (const c of ['claude', 'gemini', 'antigravity', 'kiro']) {
      const p = plan(c, {});
      const r = p.fusionar(previo);
      assert.equal(r.cambiado, true, c);
      const j = JSON.parse(r.texto);
      assert.deepEqual(j.mcpServers.playwright, JSON.parse(previo).mcpServers.playwright, c);
      assert.deepEqual(j.mcpServers.remoto, JSON.parse(previo).mcpServers.remoto, c);
      assert.deepEqual(j.otraClave, { a: 1 });
      assert.equal(j.theme, 'oscuro');
      assert.ok(j.mcpServers.fragua, c);
      const r2 = p.fusionar(r.texto);
      assert.equal(r2.cambiado, false, `${c}: idempotente`);
      assert.equal(r2.texto, r.texto, c);
    }
  });

  test('archivo inexistente o vacío: lo crea; el resultado termina en salto de línea', () => {
    const p = plan('claude', {});
    assert.equal(p.fusionar(null).cambiado, true);
    assert.equal(p.fusionar('  \n').cambiado, true);
    assert.ok(p.fusionar(null).texto.endsWith('}\n'));
  });

  test('conserva CRLF, sangrado con tabuladores y la marca BOM', () => {
    const crlf = '\uFEFF{\r\n\t"mcpServers": {\r\n\t\t"otro": { "command": "x" }\r\n\t}\r\n}\r\n';
    const r = plan('claude', {}).fusionar(crlf);
    assert.equal(r.error, undefined);
    assert.ok(r.texto.startsWith('\uFEFF'));
    assert.ok(!/(^|[^\r])\n/.test(r.texto.slice(1)), 'todos los finales son CRLF');
    assert.match(r.texto, /\n\t"mcpServers"/);
    assert.deepEqual(JSON.parse(r.texto.slice(1)).mcpServers.otro, { command: 'x' });
  });

  test('una entrada fragua previa conserva sus claves extra y se actualiza el transporte', () => {
    const viejo = JSON.stringify({ mcpServers: { fragua: { type: 'stdio', command: 'fragua', args: ['mcp'], timeout: 600000, env: { A: '1' } } } });
    const r = plan('claude', { transporte: 'http' }).fusionar(viejo);
    const f = JSON.parse(r.texto).mcpServers.fragua;
    assert.equal(f.timeout, 600000);
    assert.deepEqual(f.env, { A: '1' });
    assert.equal(f.type, 'http');
    assert.equal(f.command, undefined, 'las claves del transporte anterior se retiran');
    assert.equal(f.args, undefined);
    assert.equal(f.url, 'http://127.0.0.1:3003/mcp');
    // y al volver a stdio se retiran url y headers de Fragua
    const vuelta = JSON.parse(plan('claude', {}).fusionar(r.texto).texto).mcpServers.fragua;
    assert.equal(vuelta.url, undefined);
    assert.equal(vuelta.command, 'fragua');
  });

  test('otras cabeceras de la persona se conservan al escribir la de Authorization', () => {
    const viejo = JSON.stringify({ mcpServers: { fragua: { type: 'http', url: 'http://127.0.0.1:1/mcp', headers: { 'X-Equipo': 'a' } } } });
    const f = JSON.parse(plan('claude', { transporte: 'http' }).fusionar(viejo).texto).mcpServers.fragua;
    assert.deepEqual(f.headers, { 'X-Equipo': 'a', Authorization: 'Bearer ${FRAGUA_MCP_TOKEN}' });
  });

  test('JSON ilegible, con comentarios o que no es un objeto: error y texto intacto', () => {
    const p = plan('gemini', {});
    for (const malo of ['{ "mcpServers": ', '// comentario\n{ "a": 1 }', '[1,2]', '"texto"', '{ "mcpServers": [] }', '{ "mcpServers": { "fragua": "x" } }']) {
      const r = p.fusionar(malo);
      assert.ok(r.error, malo);
      assert.equal(r.cambiado, false, malo);
      assert.equal(r.texto, malo, malo);
    }
  });

  test('nunca activa trust ni autoApprove; si la persona ya los puso, los conserva y avisa', () => {
    const limpio = plan('gemini', {}).fusionar(null).texto;
    assert.ok(!/trust|autoApprove/.test(limpio));
    const conTrust = JSON.stringify({ mcpServers: { fragua: { command: 'fragua', args: ['mcp'], trust: true } } });
    const r = plan('gemini', {}).fusionar(conTrust);
    assert.equal(JSON.parse(r.texto).mcpServers.fragua.trust, true, 'no es de Fragua: se conserva');
    assert.ok(r.avisos.some((a) => /trust/.test(a)), r.avisos.join('|'));
    const conAuto = JSON.stringify({ mcpServers: { fragua: { command: 'fragua', args: ['mcp'], autoApprove: ['*'] } } });
    assert.ok(plan('kiro', {}).fusionar(conAuto).avisos.some((a) => /autoApprove/.test(a)));
  });
});

describe('escritor TOML mínimo (CA-001-06, CA-001-08, CA-001-09)', () => {
  const REAL = [
    '# Configuración de Codex de este proyecto',
    'model = "gpt-5.5"   # no tocar',
    '',
    '[features]',
    'hooks = true',
    '',
    '# servidor de la empresa',
    '[mcp_servers.interno]',
    'command = "npx"',
    'args = ["-y", "@empresa/mcp"]',
    '',
    '[mcp_servers.interno.env]',
    'REGION = "eu"',
    '',
  ].join('\n');

  test('añade la tabla al final sin tocar un solo byte de lo previo', () => {
    const p = plan('codex', {});
    const r = p.fusionar(REAL);
    assert.equal(r.error, undefined);
    assert.equal(r.cambiado, true);
    assert.ok(r.texto.startsWith(REAL));
    assert.equal(r.texto.slice(REAL.length), '\n[mcp_servers.fragua]\ncommand = "fragua"\nargs = ["mcp", "--perfil", "verificacion"]\n');
  });

  test('es idempotente: la segunda pasada devuelve el mismo texto y cambiado false', () => {
    for (const transporte of ['stdio', 'http']) {
      const p = plan('codex', { transporte });
      const a = p.fusionar(REAL);
      const b = p.fusionar(a.texto);
      assert.equal(b.cambiado, false, transporte);
      assert.equal(b.texto, a.texto, transporte);
    }
  });

  test('un archivo sin salto de línea final recibe el suyo antes de la tabla', () => {
    const r = plan('codex', {}).fusionar('model = "x"');
    assert.equal(r.texto, 'model = "x"\n\n[mcp_servers.fragua]\ncommand = "fragua"\nargs = ["mcp", "--perfil", "verificacion"]\n');
  });

  test('CRLF: lo previo queda intacto y lo añadido usa CRLF', () => {
    const crlf = REAL.replace(/\n/g, '\r\n');
    const r = plan('codex', {}).fusionar(crlf);
    assert.ok(r.texto.startsWith(crlf));
    assert.ok(!/(^|[^\r])\n/.test(r.texto), 'ningún LF suelto');
    assert.equal(plan('codex', {}).fusionar(r.texto).cambiado, false);
  });

  test('una tabla fragua previa se actualiza en sitio: comentarios, subtablas y otras claves se conservan', () => {
    const viejo = [
      '[mcp_servers.interno]', 'command = "x"', '',
      '# Fragua: verificación de pruebas',
      '[mcp_servers.fragua]',
      'command = "node"   # lanzador antiguo',
      'args = [',
      '  "C:/viejo/cli/index.js",',
      '  "mcp",',
      ']',
      'startup_timeout_sec = 30',
      'enabled = false',
      '',
      '[mcp_servers.fragua.env]',
      'FRAGUA_MCP_TIMEOUT_S = "300"',
      '',
      '[otra]',
      'x = 1',
      '',
    ].join('\n');
    const r = plan('codex', {}).fusionar(viejo);
    assert.equal(r.error, undefined);
    assert.match(r.texto, /^# Fragua: verificación de pruebas$/m);
    assert.match(r.texto, /^startup_timeout_sec = 30$/m);
    assert.match(r.texto, /^enabled = false$/m, 'no se reactiva un servidor que la persona desactivó');
    assert.match(r.texto, /^\[mcp_servers\.fragua\.env\]\nFRAGUA_MCP_TIMEOUT_S = "300"$/m);
    assert.match(r.texto, /^command = "fragua"$/m);
    assert.match(r.texto, /^args = \["mcp", "--perfil", "verificacion"\]$/m);
    assert.ok(!/viejo/.test(r.texto), 'el args multilínea antiguo desapareció entero');
    assert.match(r.texto, /^\[otra\]\nx = 1$/m);
    assert.match(r.texto, /^\[mcp_servers\.interno\]\ncommand = "x"$/m);
    assert.equal(plan('codex', {}).fusionar(r.texto).cambiado, false);
  });

  test('una tabla equivalente con otro formato (comillas simples, espacios, comentario) no cambia', () => {
    const equivalente = "[mcp_servers.fragua]\ncommand='fragua'  # ok\nargs = [ 'mcp','--perfil', \"verificacion\" ]\n";
    const r = plan('codex', {}).fusionar(equivalente);
    assert.equal(r.cambiado, false);
    assert.equal(r.texto, equivalente);
  });

  test('cambiar de stdio a HTTP retira command y args, y al volver retira url y bearer_token_env_var', () => {
    const http = plan('codex', { transporte: 'http' }).fusionar(plan('codex', {}).fusionar(REAL).texto).texto;
    assert.match(http, /^url = "http:\/\/127\.0\.0\.1:3003\/mcp"$/m);
    assert.ok(!/^command = "fragua"$/m.test(http) && !/^args = \["mcp"/m.test(http));
    assert.match(http, /^\[mcp_servers\.interno\]\ncommand = "npx"/m, 'el command del otro servidor no se toca');
    const stdio = plan('codex', {}).fusionar(http).texto;
    assert.ok(!/^url =|bearer_token_env_var/m.test(stdio.split('[mcp_servers.fragua]')[1] ?? ''));
  });

  test('un encabezado dentro de una cadena multilínea no se confunde con una tabla', () => {
    const t = ['[agents.revisor]', "developer_instructions = '''", '[mcp_servers.fragua]', 'command = "no soy yo"', "'''", ''].join('\n');
    const r = plan('codex', {}).fusionar(t);
    assert.equal(r.error, undefined);
    assert.ok(r.texto.startsWith(t));
    assert.match(r.texto, /\n\[mcp_servers\.fragua\]\ncommand = "fragua"\n/);
  });

  test('formas que el escritor no maneja se devuelven con error y sin tocar', () => {
    const casos = [
      'mcp_servers = { interno = { command = "x" } }\n',
      'mcp_servers.fragua.command = "x"\n',
      '[mcp_servers]\nfragua.command = "x"\n',
      '[mcp_servers.fragua]\ncommand = "a"\n[mcp_servers.fragua]\ncommand = "b"\n',
      '[[mcp_servers.fragua]]\ncommand = "a"\n',
      '[mcp_servers.fragua\ncommand = "a"\n',
      'x = """sin cerrar\n',
    ];
    for (const malo of casos) {
      const r = plan('codex', {}).fusionar(malo);
      assert.ok(r.error, JSON.stringify(malo));
      assert.equal(r.cambiado, false);
      assert.equal(r.texto, malo);
    }
  });

  test('tablas con nombre entre comillas se reconocen como la misma tabla', () => {
    const t = '[mcp_servers."fragua"]\ncommand = "otro"\n';
    const r = plan('codex', {}).fusionar(t);
    assert.equal(r.error, undefined);
    assert.match(r.texto, /^command = "fragua"$/m);
    assert.equal((r.texto.match(/mcp_servers/g) ?? []).length, 1, 'no añadió una segunda tabla');
  });

  test('nunca escribe aprobación automática; si la persona la puso, la conserva y avisa', () => {
    assert.ok(!/approv/.test(plan('codex', {}).fusionar(REAL).texto));
    const t = '[mcp_servers.fragua]\ncommand = "fragua"\nargs = ["mcp", "--perfil", "verificacion"]\ndefault_tools_approval_mode = "approve"\n';
    const r = plan('codex', {}).fusionar(t);
    assert.match(r.texto, /default_tools_approval_mode = "approve"/);
    assert.ok(r.avisos.some((a) => /approval/.test(a)), r.avisos.join('|'));
  });
});

describe('aprobación humana y herramientas sin dialecto (CA-001-10, CA-001-11, CA-001-12)', () => {
  test('el plan trae el texto de aprobación del perfil', () => {
    for (const c of CONFIRMADOS) assert.equal(plan(c, {}).aprobacion, PERFILES[c].mcp?.aprobacion, c);
    assert.match(String(plan('claude', {}).aprobacion), /aprob/i);
  });

  test('Kiro: la aprobación nombra la variable que hay que aprobar para que se expanda', () => {
    assert.match(String(plan('kiro', { transporte: 'http' }).aprobacion), /FRAGUA_MCP_TOKEN/);
  });

  test('sin dialecto confirmado: fragmento «sin confirmar», sin ruta y fusionar no escribe', () => {
    for (const c of SIN_DIALECTO) {
      assert.equal(PERFILES[c].mcp, null, `${c}: el perfil no inventa un dialecto`);
      const p = plan(c, {});
      assert.equal(p.confirmado, false, c);
      assert.equal(p.ruta, null, c);
      assert.match(p.fragmento, /sin confirmar/i, c);
      // La forma es la de cada una (spec 2026-12-05-herramientas-al-dia, CA-002-02)
      assert.match(p.fragmento, /fragua/, c);
      const r = p.fusionar('{"a":1}');
      assert.equal(r.cambiado, false);
      assert.equal(r.texto, '{"a":1}');
      assert.ok(r.error && /confirm/.test(r.error), c);
    }
  });

  test('la carpeta común, la genérica y una clave desconocida no tienen MCP', () => {
    for (const c of ['agents', 'generica']) assert.equal(plan(c, {}).confirmado, false);
    assert.ok(planMcp('nada', {}).error);
    assert.ok(planMcp('constructor', {}).error);
  });

  test('los perfiles con MCP declaran cómo refieren el secreto (o que no pueden)', () => {
    for (const c of CONFIRMADOS) {
      const m = PERFILES[c].mcp;
      assert.ok(m && 'tokenHttp' in m, c);
    }
    assert.equal(PERFILES.antigravity.mcp?.tokenHttp, null);
    assert.deepEqual(PERFILES.codex.mcp?.tokenHttp, { modo: 'variable', clave: 'bearer_token_env_var' });
    for (const c of ['claude', 'gemini', 'kiro']) assert.equal(PERFILES[c].mcp?.tokenHttp?.modo, 'cabecera', c);
  });
});
