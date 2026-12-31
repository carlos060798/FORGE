import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { apartarLlamada } from '../core/llm-providers/consumo-suscripcion.js';
import { crearProvider, proveedorPorCredenciales, SuscripcionClaudeProvider, SuscripcionCodexProvider, ErrorProgramaAusente } from '../core/llm-providers/index.js';
import { costoDe, registrar, avisoSinPrecio, ErrorConsumo, TOPE_LLAMADAS_SUSCRIPCION, topesDeSuscripcion } from '../core/libro-costos.js';
import { LibroDeGasto } from '../core/ciclo/diario.js';
import { lineaDeGasto } from '../core/ciclo/index.js';
import { ErrorSuscripcionSinPermiso, ErrorTopeDeSuscripcion, ErrorSdkAusente } from '../core/llm-providers/errores.js';
import { permitirSuscripcion, concederConPersona, suscripcionPermitida, guardar } from '../core/llm-providers/permiso-suscripcion.js';
import { hojaDeRuta } from '../cli/comandos/preguntar-via.js';

const CLI = fileURLToPath(new URL('../cli/index.js', import.meta.url));

// El permiso de la persona se guarda fuera del proyecto: en las pruebas, en una carpeta temporal
const casaDePruebas = fs.mkdtempSync(path.join(os.tmpdir(), 'permiso-'));
process.env.FRAGUA_HOME = casaDePruebas;
process.on('exit', () => fs.rmSync(casaDePruebas, { recursive: true, force: true }));
for (const proveedor of ['suscripcion-claude', 'suscripcion-codex']) permitirSuscripcion(process.cwd(), proveedor);

const temporal = (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'suscripcion-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
};

/** Un programa falso: guarda lo que recibió y contesta como el verdadero. */
function programaFalso(dir, salida, codigo = 0) {
  const ruta = path.join(dir, 'falso.mjs');
  const recibido = path.join(dir, 'recibido.json');
  fs.writeFileSync(ruta, `import fs from 'node:fs';
const entrada = fs.readFileSync(0, 'utf8');
fs.writeFileSync(${JSON.stringify(recibido)}, JSON.stringify({ args: process.argv.slice(2), entrada, cwd: process.cwd(), claves: Object.keys(process.env) }));
process.stdout.write(${JSON.stringify(salida)});
process.exit(${codigo});
`);
  return { ruta, leer: () => JSON.parse(fs.readFileSync(recibido, 'utf8')) };
}

const RESPUESTA_CLAUDE = JSON.stringify({ result: 'listo', is_error: false, usage: { input_tokens: 10, output_tokens: 3, cache_creation_input_tokens: 5, cache_read_input_tokens: 7 } });

test('claude: sin herramientas, en carpeta vacía y sin las claves de API del entorno', async (t) => {
  const dir = temporal(t);
  const falso = programaFalso(dir, RESPUESTA_CLAUDE);
  const p = new SuscripcionClaudeProvider({ env: { ...process.env, FRAGUA_CLAUDE_BIN: falso.ruta, FRAGUA_LLM_PROVIDER: 'suscripcion-claude', ANTHROPIC_API_KEY: 'no-debe-llegar' } });
  const r = await p.complete({ model: 'medio', systemPrompt: 'sistema', userPrompt: 'pregunta' });
  assert.deepEqual(r, { output: 'listo', inputTokens: 10, outputTokens: 3, cacheCreationTokens: 5, cacheReadTokens: 7 });
  const v = falso.leer();
  assert.equal(v.entrada, 'pregunta');
  assert.equal(v.args[v.args.indexOf('--tools') + 1], '');
  assert.equal(v.args[v.args.indexOf('--model') + 1], 'sonnet');
  assert.ok(v.args.includes('--safe-mode') && v.args.includes('--strict-mcp-config'));
  assert.ok(!v.claves.includes('ANTHROPIC_API_KEY'));
  assert.notEqual(path.resolve(v.cwd), path.resolve(process.cwd()));
  assert.ok(!fs.existsSync(v.cwd), 'la carpeta temporal se borra');
});

test('codex: sin herramientas, de solo lectura, y descuenta la caché de la entrada', async (t) => {
  const dir = temporal(t);
  const eventos = [
    { type: 'item.completed', item: { type: 'agent_message', text: 'listo' } },
    { type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 9 } },
  ].map((e) => JSON.stringify(e)).join('\n');
  const falso = programaFalso(dir, eventos);
  const p = new SuscripcionCodexProvider({ env: { ...process.env, FRAGUA_CODEX_BIN: falso.ruta, FRAGUA_LLM_PROVIDER: 'suscripcion-codex', OPENAI_API_KEY: 'no-debe-llegar' } });
  const r = await p.complete({ model: 'medio', systemPrompt: 's', userPrompt: 'u' });
  assert.deepEqual(r, { output: 'listo', inputTokens: 60, outputTokens: 9, cacheCreationTokens: 0, cacheReadTokens: 40 });
  const v = falso.leer();
  assert.equal(v.args[v.args.indexOf('--sandbox') + 1], 'read-only');
  assert.ok(v.args.includes('shell_tool') && v.args.includes('unified_exec'));
  assert.ok(!v.args.includes('-m'), 'sin modelo fijado usa el de la herramienta');
  assert.ok(!v.claves.includes('OPENAI_API_KEY'));
});

test('un fallo del programa es un error, no una respuesta vacía', async (t) => {
  const falso = programaFalso(temporal(t), JSON.stringify({ is_error: true, result: 'sesión caducada' }), 1);
  const p = new SuscripcionClaudeProvider({ env: { ...process.env, FRAGUA_CLAUDE_BIN: falso.ruta, FRAGUA_LLM_PROVIDER: 'suscripcion-claude' } });
  await assert.rejects(p.complete({ model: 'medio', systemPrompt: '', userPrompt: 'u' }), /sesión caducada/);
});

test('sin programa se dice antes de empezar; el PATH del proyecto no cuenta', async (t) => {
  const proyecto = temporal(t);
  fs.writeFileSync(path.join(proyecto, process.platform === 'win32' ? 'codex.exe' : 'codex'), 'trampa');
  const p = new SuscripcionCodexProvider({ cwd: proyecto, env: { PATH: proyecto, FRAGUA_HOME: casaDePruebas } });
  permitirSuscripcion(proyecto, 'suscripcion-codex', p.env);
  assert.equal(p.programa(), null);
  await assert.rejects(p.clienteConClave(), ErrorProgramaAusente);
});

test('tampoco cuentan node_modules/.bin, el repositorio que contiene al proyecto ni una unión hacia él', (t) => {
  const repo = temporal(t);
  const proyecto = path.join(repo, 'paquetes', 'uno');
  const fuera = temporal(t);
  fs.mkdirSync(path.join(repo, '.git'));
  fs.mkdirSync(proyecto, { recursive: true });
  const nombre = process.platform === 'win32' ? 'codex.exe' : 'codex';
  const poner = (dir) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, nombre), 'inofensivo', { mode: 0o755 }); return dir; };
  const herramientas = poner(path.join(repo, 'herramientas'));
  const union = path.join(fuera, 'union');
  fs.symlinkSync(herramientas, union, process.platform === 'win32' ? 'junction' : 'dir');
  const buscar = (dir) => new SuscripcionCodexProvider({ cwd: proyecto, env: { PATH: dir, FRAGUA_HOME: casaDePruebas } }).programa();
  assert.equal(buscar(herramientas), null, 'carpeta del repositorio que contiene al proyecto');
  assert.equal(buscar(union), null, 'unión hacia el repositorio');
  assert.equal(buscar(poner(path.join(fuera, 'node_modules', '.bin'))), null, 'node_modules/.bin');
  const buena = poner(path.join(fuera, 'bin'));
  const hijo = new SuscripcionCodexProvider({ cwd: proyecto, env: { PATH: [herramientas, union, path.join(fuera, 'node_modules', '.bin'), buena].join(path.delimiter) } }).entornoLimpio();
  assert.equal(hijo.PATH, buena, 'el PATH que recibe el programa tampoco las lleva');
  assert.equal(buscar(buena), path.join(buena, nombre), 'control: una carpeta ajena al proyecto sí vale');
});

test('se elige a propósito: ninguna señal del entorno la selecciona sola', (t) => {
  assert.equal(proveedorPorCredenciales({ FRAGUA_CLAUDE_BIN: 'x', CLAUDE_CODE_OAUTH_TOKEN: 'x' }), null);
  const dir = temporal(t);
  fs.mkdirSync(path.join(dir, '.sdd'));
  fs.writeFileSync(path.join(dir, '.sdd', 'sdd.config.yaml'), 'llm:\n  provider: suscripcion-codex\n');
  const previa = process.env.FRAGUA_LLM_PROVIDER;
  const antigua = process.env.FORGE_LLM_PROVIDER;
  delete process.env.FRAGUA_LLM_PROVIDER;
  delete process.env.FORGE_LLM_PROVIDER;
  try { assert.equal(crearProvider({ cwd: dir }).nombre, 'suscripcion-codex'); } finally {
    if (previa !== undefined) process.env.FRAGUA_LLM_PROVIDER = previa;
    if (antigua !== undefined) process.env.FORGE_LLM_PROVIDER = antigua;
  }
});

const BASE = { tope_usd: 2, umbral_degradacion_usd: 1.5, gastado_usd: 0, llamadas: 0, tokens_in: 0, tokens_out: 0, estado: 'ok' };
const llamada = { proveedor: 'suscripcion-claude', modelo: 'sonnet', inputTokens: 1000, outputTokens: 500, cacheReadTokens: 100 };

test('el consumo se cuenta en tokens y llamadas, sin dinero y sin aviso de precio', () => {
  assert.equal(costoDe(llamada), 0);
  const p = registrar(BASE, llamada);
  assert.equal(p.gastado_usd, 0);
  assert.equal(p.llamadas_suscripcion, 1);
  assert.equal(p.tokens_suscripcion, 1600);
  assert.equal(avisoSinPrecio(llamada, {}), null);
  assert.throws(() => registrar(BASE, { proveedor: 'suscripcion-claude', modelo: 'sonnet' }), ErrorConsumo);
});

test('tiene tope: al llegar a las llamadas o a los tokens queda agotado', () => {
  const alBorde = { ...BASE, llamadas_suscripcion: TOPE_LLAMADAS_SUSCRIPCION - 1, tokens_suscripcion: 0 };
  assert.equal(registrar(alBorde, llamada).estado, 'agotado');
  assert.equal(registrar(BASE, { ...llamada, inputTokens: 10_000_000 }).estado, 'agotado');
});

test('el registro guarda quién respondió y deja el importe sin medir, nunca cero', (t) => {
  const libro = new LibroDeGasto(path.join(temporal(t), '.sdd', 'motor', 'run-1'));
  libro.anotar({ taskId: 'T001', usd: 0, proveedor: 'suscripcion-claude', modelo: 'sonnet', inputTokens: 10, outputTokens: 5 });
  const linea = JSON.parse(fs.readFileSync(libro.archivo, 'utf8').trim());
  assert.equal(linea.usd, null);
  assert.equal(linea.proveedor, 'suscripcion-claude');
  const total = libro.total();
  assert.equal(total.tokens_suscripcion, 15);
  const texto = lineaDeGasto(total, 2);
  assert.match(texto, /importe no medido/);
  assert.doesNotMatch(texto, /\$/);
});

test('un proyecto que pide la suscripción no la gasta sin el permiso de la persona', async (t) => {
  const proyecto = temporal(t);
  const falso = programaFalso(temporal(t), RESPUESTA_CLAUDE);
  const env = { FRAGUA_HOME: casaDePruebas, FRAGUA_CLAUDE_BIN: falso.ruta };
  const p = new SuscripcionClaudeProvider({ cwd: proyecto, env });
  await assert.rejects(p.complete({ model: 'medio', userPrompt: 'u' }), ErrorSuscripcionSinPermiso);
  permitirSuscripcion(proyecto, 'suscripcion-claude', env);
  assert.equal((await p.complete({ model: 'medio', userPrompt: 'u' })).output, 'listo');
});

test('la hoja de ruta dice qué carpeta abrir y qué va en el chat y qué en la terminal', () => {
  const h = hojaDeRuta({ carpeta: 'C:/mi-tienda', herramienta: 'claude', via: 'suscripcion-claude' });
  assert.match(h, /C:\/mi-tienda/);
  assert.match(h, /EN EL CHAT\s+\/forge/);
  assert.match(hojaDeRuta({ carpeta: 'x', herramienta: 'claude', via: null, ruta: 'tecnico' }), /EN EL CHAT\s+\/sdd\.especificar/);
  assert.match(h, /EN LA TERMINAL\s+fragua aprobar spec/);
  assert.match(hojaDeRuta({ carpeta: 'x', herramienta: 'codex', via: null }), /sin elegir[\s\S]*\$forge/);
});

test('la variable de entorno elige el proveedor, pero no autoriza el gasto', (t) => {
  const proyecto = temporal(t);
  const env = { FRAGUA_HOME: casaDePruebas, FRAGUA_LLM_PROVIDER: 'suscripcion-claude' };
  assert.equal(suscripcionPermitida(proyecto, 'suscripcion-claude', env), false);
});

test('el permiso solo se concede en un terminal real, fuera de integración continua y tecleando el código', async (t) => {
  const proyecto = temporal(t);
  const env = { FRAGUA_HOME: casaDePruebas };
  const tty = { isTTY: true };
  const base = { cwd: proyecto, proveedor: 'suscripcion-claude', env, stdin: tty, stdout: tty, escribir: () => {}, codigo: 'ABC234' };
  const con = (extra) => concederConPersona({ ...base, leerLinea: async () => 'abc234', ...extra });
  assert.equal(await con({ stdin: {} }), false);
  assert.equal(await con({ stdout: { isTTY: false } }), false);
  assert.equal(await con({ env: { ...env, CI: 'true' } }), false);
  assert.equal(await con({ leerLinea: async () => 'otro' }), false);
  assert.equal(suscripcionPermitida(proyecto, 'suscripcion-claude', env), false);
  assert.equal(await con({}), true);
  assert.equal(suscripcionPermitida(proyecto, 'suscripcion-claude', env), true);
});

test('el programa lanzado solo recibe las variables que necesita', async (t) => {
  const falso = programaFalso(temporal(t), RESPUESTA_CLAUDE);
  const ajenas = ['AWS_SECRET_ACCESS_KEY', 'GITHUB_TOKEN', 'NPM_TOKEN', 'GEMINI_API_KEY', 'OPENAI_API_KEY', 'DATABASE_URL', 'ANTHROPIC_BASE_URL', 'CLAUDECODE'];
  const env = { ...process.env, FRAGUA_CLAUDE_BIN: falso.ruta, CLAUDE_CONFIG_DIR: 'x', ...Object.fromEntries(ajenas.map((k) => [k, 'ficticia'])) };
  await new SuscripcionClaudeProvider({ env }).complete({ model: 'medio', userPrompt: 'u' });
  const claves = falso.leer().claves.map((k) => k.toUpperCase());
  for (const k of ajenas) assert.ok(!claves.includes(k), k);
  assert.ok(claves.includes('PATH') && claves.includes('CLAUDE_CONFIG_DIR'));
});

test('el tope es del proyecto y del día: no se reinicia con otra sesión', async (t) => {
  const proyecto = temporal(t);
  const falso = programaFalso(temporal(t), RESPUESTA_CLAUDE);
  const env = { ...process.env, FRAGUA_CLAUDE_BIN: falso.ruta, FRAGUA_BUDGET_CALLS: '2' };
  permitirSuscripcion(proyecto, 'suscripcion-claude', env);
  const llamar = () => new SuscripcionClaudeProvider({ cwd: proyecto, env }).complete({ model: 'medio', userPrompt: 'u' });
  await llamar();
  await llamar();
  await assert.rejects(llamar(), ErrorTopeDeSuscripcion);
});

test('con tope cero no sale ni la primera llamada, y un tope desmedido se recorta', async (t) => {
  const proyecto = temporal(t);
  const falso = programaFalso(temporal(t), RESPUESTA_CLAUDE);
  const env = { ...process.env, FRAGUA_CLAUDE_BIN: falso.ruta, FRAGUA_BUDGET_CALLS: '0' };
  permitirSuscripcion(proyecto, 'suscripcion-claude', env);
  await assert.rejects(new SuscripcionClaudeProvider({ cwd: proyecto, env }).complete({ model: 'medio', userPrompt: 'u' }), ErrorTopeDeSuscripcion);
  assert.throws(() => falso.leer(), 'el programa no llegó a lanzarse');
  const enorme = topesDeSuscripcion({ FRAGUA_BUDGET_CALLS: '999999999', FRAGUA_BUDGET_TOKENS: '999999999999' });
  assert.ok(enorme.llamadas <= 500 && enorme.tokens <= 10_000_000);
});

/** La orden real, sin terminal (como la ejecutaría un asistente). */
const fragua = (cwd, args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', input: '', env: { ...process.env, FRAGUA_HOME: casaDePruebas } });

test('config set sin terminal guarda el proveedor, no concede el permiso y sale con 1', (t) => {
  const proyecto = temporal(t);
  fs.mkdirSync(path.join(proyecto, '.sdd'));
  fs.writeFileSync(path.join(proyecto, '.sdd', 'sdd.config.yaml'), 'llm:\n  provider: anthropic\n');
  for (const vuelta of [1, 2]) { // la segunda: la clave ya tiene ese valor
    const r = fragua(proyecto, ['config', 'set', 'llm.provider', 'suscripcion-claude']);
    assert.equal(r.status, 1, `vuelta ${vuelta}: ${r.stdout}${r.stderr}`);
    assert.equal(suscripcionPermitida(proyecto, 'suscripcion-claude', { FRAGUA_HOME: casaDePruebas }), false);
  }
});

test('aprobar: los errores salen con 1, no como éxito', (t) => {
  const proyecto = temporal(t);
  fs.mkdirSync(path.join(proyecto, '.sdd'));
  fs.writeFileSync(path.join(proyecto, '.sdd', 'estado.json'), '{roto');
  for (const args of [['aprobar', 'spec'], ['aprobar'], ['aprobar', 'delegacion', 'mala ruta']]) assert.equal(fragua(proyecto, args).status, 1, args.join(' '));
});

test('permiso y tope no se confunden con «falta un paquete»', () => {
  assert.ok(!(new ErrorSuscripcionSinPermiso('suscripcion-claude') instanceof ErrorSdkAusente));
  assert.ok(!(new ErrorTopeDeSuscripcion('x') instanceof ErrorSdkAusente));
});

test('una cuenta con cifras imposibles no deja llamar', (t) => {
  const proyecto = temporal(t);
  const env = { FRAGUA_HOME: casaDePruebas };
  permitirSuscripcion(proyecto, 'suscripcion-claude', env);
  guardar(proyecto, env, { proveedores: ['suscripcion-claude'], consumo: { dia: 'x', llamadas: -100000, tokens: 0 } });
  assert.throws(() => apartarLlamada(proyecto, 'suscripcion-claude', env), ErrorTopeDeSuscripcion);
});

test('el programa fijado por variable no puede estar dentro del proyecto', (t) => {
  const proyecto = temporal(t);
  const dentro = path.join(proyecto, 'falso.mjs');
  fs.writeFileSync(dentro, '');
  assert.equal(new SuscripcionClaudeProvider({ cwd: proyecto, env: { FRAGUA_CLAUDE_BIN: dentro } }).programa(), null);
});

// E1-16 (121 R6 y R7)
test('E1-16: la lista de variables incluye las que faltaban en Windows y Linux, y nada de claves', () => {
  const p = new SuscripcionClaudeProvider({ env: { ProgramW6432: 'a', CommonProgramFiles: 'b', PROCESSOR_ARCHITECTURE: 'c', USERDOMAIN: 'd', DBUS_SESSION_BUS_ADDRESS: 'e', OPENAI_API_KEY: 'no' } });
  const e = p.entornoLimpio();
  for (const k of ['ProgramW6432', 'CommonProgramFiles', 'PROCESSOR_ARCHITECTURE', 'USERDOMAIN', 'DBUS_SESSION_BUS_ADDRESS']) assert.ok(k in e, k);
  assert.ok(!('OPENAI_API_KEY' in e));
});

test('E1-16: un programa que no responde se corta con el tiempo máximo propio, sin señal de quien llama', async (t) => {
  const dir = temporal(t);
  const ruta = path.join(dir, 'colgado.mjs');
  fs.writeFileSync(ruta, 'setInterval(() => {}, 1000);\n');
  const p = new SuscripcionClaudeProvider({ tiempoMaxMs: 300, env: { ...process.env, FRAGUA_CLAUDE_BIN: ruta } });
  const inicio = Date.now();
  await assert.rejects(p.complete({ model: 'medio', systemPrompt: '', userPrompt: 'x' }), /no respondió/);
  assert.ok(Date.now() - inicio < 10_000);
});
