// @ts-check
/** E1-11 (plan Fragua 2.0), lo que quedó sin hacer en el carril: un caso por cada defecto. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PassThrough } from 'node:stream';

import { aislarEstadoDeUsuario } from '../scripts/aislar-estado.mjs';
import { hojaDeRuta, preguntarHerramienta } from '../cli/comandos/preguntar-via.js';
import { crearHerramientasCoder, ESQUEMAS_HERRAMIENTAS } from '../core/ciclo/herramientas-coder.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(RAIZ, 'cli', 'index.js');
const base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-e111-')));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));
let n = 0;
const proyecto = () => { const d = join(base, `p${++n}`); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'package.json'), '{"name":"x"}\n'); return d; };
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), 'utf8');

const entorno = (/** @type {Record<string,string>} */ mas = {}) => {
  const e = aislarEstadoDeUsuario(process.env, join(base, 'usuario'));
  for (const k of Object.keys(e)) if (/^(FRAGUA|FORGE|ANTHROPIC|OPENAI|GEMINI|CLAUDE|OLLAMA)_/i.test(k)) delete e[k];
  delete e.NODE_TEST_CONTEXT;
  return { ...e, ...mas };
};
/** @param {string[]} args @param {string} cwd @param {Record<string,string>} [mas] */
const cli = (args, cwd, mas) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env: entorno(mas), encoding: 'utf8', timeout: 120_000 });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
};

describe('instalación', () => {
  test('--sin-hooks se recuerda: update no vuelve a registrar ganchos', () => {
    const d = proyecto();
    assert.equal(cli(['init', '--integracion', 'codex', '--sin-hooks'], d).codigo, 0);
    assert.ok(!existsSync(join(d, '.codex', 'hooks.json')));
    assert.match(readFileSync(join(d, '.sdd', 'sdd.config.yaml'), 'utf8'), /sin_hooks: true/);
    assert.equal(cli(['update'], d).codigo, 0);
    assert.ok(!existsSync(join(d, '.codex', 'hooks.json')), 'update volvió a registrar el guardián');
    assert.equal(cli(['update', '--con-hooks'], d).codigo, 0);
    assert.ok(existsSync(join(d, '.codex', 'hooks.json')), '--con-hooks lo deshace');
    assert.doesNotMatch(readFileSync(join(d, '.sdd', 'sdd.config.yaml'), 'utf8'), /sin_hooks/);
  });

  test('con --sin-hooks no se dice «Instalado: hooks» y se avisa de que no hay guardián', () => {
    const r = cli(['init', '--sin-hooks'], proyecto());
    const instalado = r.salida.split('\n').find((l) => /Instalado: /.test(l)) ?? '';
    assert.doesNotMatch(instalado, /hooks/);
    assert.match(r.salida, /No instalado: hooks/);
  });

  test('el CLAUDE.md escrito nombra las etapas que existen', () => {
    const d = proyecto();
    cli(['init'], d);
    const md = readFileSync(join(d, 'CLAUDE.md'), 'utf8');
    assert.match(md, /idea → discovery → ir → design → spec → plan → tasks → code → done/);
    assert.doesNotMatch(md, /verificado\)/);
    assert.match(md, /especificacion_activa/);
  });

  test('un --modo no válido no ofrece «prototipo»', () => {
    const r = cli(['init', '--modo', 'nada'], proyecto());
    assert.equal(r.codigo !== 0, true);
    assert.match(r.salida, /Valores: personal/);
    assert.doesNotMatch(r.salida, /prototipo/);
  });
});

describe('las dos preguntas y la hoja de ruta', () => {
  test('en la primera pregunta Enter instala Claude Code, y lo dice', async () => {
    const entrada = Object.assign(new PassThrough(), { isTTY: true });
    let texto = '';
    const salida = Object.assign(new PassThrough(), { isTTY: true });
    salida.on('data', (c) => { texto += c; });
    const antes = process.env.CI;
    delete process.env.CI;
    try {
      const p = preguntarHerramienta({ entrada, salida });
      entrada.end('\n');
      assert.equal(await p, null);
    } finally { if (antes !== undefined) process.env.CI = antes; }
    assert.match(texto, /solo Enter = Claude Code/);
    assert.doesNotMatch(texto, /decidir después/);
  });

  test('un proveedor fijado con un alias no sale «sin elegir»', () => {
    assert.doesNotMatch(hojaDeRuta({ carpeta: '/x', herramienta: 'claude', via: 'claude' }), /sin elegir/);
  });

  test('cada herramienta ve sus órdenes con su sintaxis', () => {
    assert.match(hojaDeRuta({ carpeta: '/x', herramienta: 'gemini', via: null, ruta: 'tecnico' }), /\/sdd:especificar/);
    assert.match(hojaDeRuta({ carpeta: '/x', herramienta: 'cursor', via: null, ruta: 'tecnico' }), /sdd-especificar/);
    assert.doesNotMatch(hojaDeRuta({ carpeta: '/x', herramienta: 'cursor', via: null, ruta: 'tecnico' }), /\/sdd\.especificar/);
    assert.match(hojaDeRuta({ carpeta: '/x', herramienta: 'codex', via: null, ruta: 'tecnico' }), /\$sdd-especificar/);
    assert.match(hojaDeRuta({ carpeta: '/x', herramienta: 'codex', via: null }), /\$forge/, 'la ruta guiada empieza por la misma puerta');
  });
});

describe('guardián', () => {
  test('el aviso de presupuesto no da salidas falsas', () => {
    const d = proyecto();
    mkdirSync(join(d, '.sdd', 'observabilidad'), { recursive: true });
    const evento = JSON.stringify({ tool_name: 'Read', tool_input: {}, tool_response: { usage: { input_tokens: 900_000, output_tokens: 900_000 } } });
    for (const umbral of ['0.0001', '100000']) {
      const r = spawnSync(process.execPath, [join(RAIZ, 'guardian', 'context-manager.js')], { cwd: d, input: evento, env: entorno({ FRAGUA_BUDGET_BLOCK_USD: umbral, FRAGUA_BUDGET_WARNING_USD: '0.0001' }), encoding: 'utf8' });
      assert.match(r.stderr, /context-manager/);
      assert.doesNotMatch(r.stderr, /nueva sesión|FORGE_|cli\/index\.js/);
    }
  });

  test('`guardian probar` no anota sus simulacros donde van los bloqueos reales', () => {
    const d = proyecto();
    assert.equal(cli(['init'], d).codigo, 0);
    const dlq = join(d, '.sdd', 'observabilidad', 'dlq.jsonl');
    const antes = existsSync(dlq) ? readFileSync(dlq, 'utf8') : '';
    const r = cli(['guardian', 'probar', '--anfitrion=claude'], d);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(existsSync(dlq) ? readFileSync(dlq, 'utf8') : '', antes);
  });

  test('`guardian probar --anfitrion=codex` no prueba Claude en su lugar', () => {
    const r = cli(['guardian', 'probar', '--anfitrion=codex'], proyecto());
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /codex/);
  });
});

describe('doctor', () => {
  test('una opción que no conoce sale con 1 y lo dice', () => {
    const r = cli(['doctor', '--estrico'], proyecto());
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /--estrico/);
  });

  test('el tamaño de CLAUDE.md se informa, sin un límite que no se puede sostener', () => {
    const d = proyecto();
    cli(['init'], d);
    writeFileSync(join(d, '.claude', 'CLAUDE.md'), 'x'.repeat(5000));
    const r = cli(['doctor'], d);
    assert.doesNotMatch(r.salida, /límite silencioso|límite: 4,000/);
  });

  test('la llamada de prueba se anuncia, pasa por el libro y se puede saltar', async () => {
    let llamadas = 0;
    const s = createServer((req, res) => {
      req.resume();
      req.on('end', () => {
        if (req.method === 'POST') llamadas++;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ message: { content: '{"ok":true}' }, response: '{"ok":true}', done: true, prompt_eval_count: 7, eval_count: 5 }));
      });
    });
    await new Promise((r) => s.listen(0, '127.0.0.1', () => r(undefined)));
    const url = `http://127.0.0.1:${/** @type {any} */ (s.address()).port}`;
    const d = proyecto();
    mkdirSync(join(d, '.sdd'), { recursive: true });
    const correr = (/** @type {string[]} */ args) => new Promise((r) => {
      const h = spawn(process.execPath, [CLI, ...args], { cwd: d, env: entorno({ OLLAMA_BASE_URL: url, FRAGUA_LLM_PROVIDER: 'ollama' }) });
      let salida = '';
      h.stdout.on('data', (c) => { salida += c; });
      h.stderr.on('data', (c) => { salida += c; });
      h.on('close', () => r(salida));
    });
    try {
      const sin = await correr(['doctor', '--sin-ping']);
      assert.equal(llamadas, 0, sin);
      assert.match(sin, /--sin-ping/);
      const con = await correr(['doctor']);
      assert.equal(llamadas, 1, con);
      assert.match(con, /llamada real/);
      const libro = readFileSync(join(d, '.sdd', 'motor', 'diagnostico', 'gasto.jsonl'), 'utf8').trim().split('\n');
      assert.equal(libro.length, 1);
    } finally { s.close(); }
    assert.match(cli(['doctor', '--help'], d).salida, /llamada real.*--sin-ping/s);
  });
});

describe('motor y metodología', () => {
  test('buscar redacta antes de recortar: un token en el borde no llega a trozos', async () => {
    const d = proyecto();
    const token = `ghp_${'A1b2C3d4'.repeat(5)}`;
    writeFileSync(join(d, 'a.js'), `// ${'marca '}${'x'.repeat(170)} ${token}\n`);
    const h = crearHerramientasCoder({ cwd: d, vetadas: [], pruebas: [], respaldo: /** @type {any} */ ({ registrar: () => {} }), runner: /** @type {any} */ ({}), log: { append: () => {} }, taskId: 'T' });
    const r = await h.ejecutar('buscar', { texto: 'marca' });
    assert.doesNotMatch(r.texto, /ghp_A1/);
    const adivina = await h.ejecutar('buscar', { texto: token.slice(0, 12) });
    assert.match(adivina.texto, /Sin coincidencias/, 'buscar sobre el texto sin redactar deja adivinar el secreto');
  });

  test('la herramienta de pruebas no promete aislamiento', () => {
    const e = ESQUEMAS_HERRAMIENTAS.find((x) => x.nombre === 'ejecutar_pruebas');
    assert.doesNotMatch(String(e?.descripcion), /en el entorno aislado \(/);
  });

  test('el mensaje de tope con suscripción dice la orden que sí lo sube', () => {
    const fuente = leer('core/ciclo/nodos.js');
    assert.doesNotMatch(fuente, /sube FRAGUA_BUDGET_CALLS/);
    assert.match(fuente, /fragua config set suscripcion\.llamadas_dia/);
  });

  test('la metodología no pide órdenes imposibles', () => {
    assert.doesNotMatch(leer('commands/sdd.constitucion.md'), /read PERFIL_CHOICE|GUIADO_KEYWORDS/);
    assert.doesNotMatch(leer('commands/sdd.verificar.md'), /paso 6\.3|paso 4\.5|reutilizan y no se invoca/);
    assert.doesNotMatch(leer('agents/critico.md'), /Sub-invocaciones realizadas/);
    assert.doesNotMatch(leer('agents/revisor.md'), /invocar al agente `seguridad`/);
    assert.doesNotMatch(leer('agents/desarrollador-frontend.md'), /analizar_sistema_diseño/);
    assert.doesNotMatch(leer('skills/modo-guiado/SKILL.md'), /y la revisión del agente `revisor`|revisión independiente\)/);
  });

  test('no queda el código muerto del barrido', () => {
    assert.doesNotMatch(leer('core/agent-registry.js'), /export function createAgent\(/);
    assert.doesNotMatch(leer('guardian/ast-indexer.js'), /deltaEncode/);
    assert.doesNotMatch(leer('core/ciclo/mutacion.js'), /void antiguedadMs/);
    assert.doesNotMatch(leer('core/evidencia/protegidos.js'), /la que habrá que sumar/);
  });

});
