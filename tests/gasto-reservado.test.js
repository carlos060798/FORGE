// @ts-check
/**
 * P11 (spec 2026-12-29-gasto-antes-y-con-tope): ninguna llamada empieza si no cabe en el tope, tampoco con dos procesos a la vez.
 * Sin modelos: dobles y procesos propios.
 */
import './helpers-sin-residuos.js';
import "./helpers-como-persona.js";
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { LlmAgentAdapter } from '../core/agent-registry.js';
import { POR_DEFECTO } from '../core/ciclo/config.js';
import { LibroDeGasto } from '../core/ciclo/diario.js';
import { CicloVerificado, dirMotorBase, nuevaSesion } from '../core/ciclo/index.js';
import { costeMaximo, MAX_TOKENS_DE_SALIDA, Reservas } from '../core/gasto/reservas.js';
import { libroSobreGasto, topesDeSuscripcion } from '../core/libro-costos.js';
import { apartarLlamada, anotarTokens, consumoDeHoy } from '../core/llm-providers/consumo-suscripcion.js';
import { ErrorTopeDeSuscripcion } from '../core/llm-providers/errores.js';
import { SuscripcionClaudeProvider } from '../core/llm-providers/index.js';
import { guardar, leerGuardado, permitirSuscripcion } from '../core/llm-providers/permiso-suscripcion.js';
import { ejecutar, escenario, estadoDeTarea, lineas, matarPendientes } from './fixtures/ciclo-guionizado.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const carpeta = (/** @type {string} */ p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const url = (/** @type {string} */ r) => JSON.stringify(new URL(`../${r}`, import.meta.url).href);

/** Lanza un guion de Node y devuelve su salida. @param {string} guion @param {Record<string, string>} [env] @returns {Promise<string>} */
const proceso = (guion, env = {}) => new Promise((resolve, reject) => {
  const h = spawn(process.execPath, ['--input-type=module', '-e', guion], { env: { ...process.env, ...env } });
  let salida = '', errores = '';
  h.stdout.on('data', (d) => { salida += d; });
  h.stderr.on('data', (d) => { errores += d; });
  h.on('close', (c) => (c === 0 ? resolve(salida) : reject(new Error(errores))));
});

const PRECIOS = { m: { input: 0, output: 0.4 / MAX_TOKENS_DE_SALIDA } }; // cada llamada cuesta 0,40 como mucho

describe('dinero: la reserva', () => {
  test('el máximo de una llamada cuenta la entrada y la respuesta más larga', () => {
    assert.equal(costeMaximo({ proveedor: 'anthropic', modelo: 'm' }, 1000, { precios: PRECIOS }), 0.4);
    assert.equal(costeMaximo({ proveedor: 'stub', modelo: 'x' }, 1000), 0);
    assert.equal(costeMaximo({ proveedor: 'suscripcion-claude', modelo: 'x' }, 1000), 0);
    assert.ok(costeMaximo({ proveedor: 'desconocido', modelo: 'x' }, 1000) > 0, 'sin precio conocido, el más caro');
  });

  test('cuatro procesos a la vez sobre el mismo libro no pasan del tope', async () => {
    const dir = path.join(carpeta('fragua-reserva-'), '.sdd', 'motor', 'r1');
    const guion = `const { Reservas } = await import(${url('core/gasto/reservas.js')});
const { LibroDeGasto } = await import(${url('core/ciclo/diario.js')});
const libro = new LibroDeGasto(${JSON.stringify(dir)}); const reservas = new Reservas(${JSON.stringify(dir)});
let n = 0;
for (let i = 0; i < 6; i++) {
  const r = reservas.apartar({ usd: 0.4, tope: 2, gastado: () => libro.total().usd });
  if (!r.ok) continue;
  await new Promise((s) => setTimeout(s, 30));
  libro.anotar({ taskId: 'T', usd: 0.4, inputTokens: 1, outputTokens: 1 }); r.soltar(); n++;
}
process.stdout.write(String(n));`;
    const hechas = (await Promise.all([1, 2, 3, 4].map(() => proceso(guion)))).map(Number);
    assert.equal(hechas.reduce((a, b) => a + b, 0), 5, String(hechas));
    assert.ok(new LibroDeGasto(dir).total().usd <= 2 + 1e-9);
    assert.deepEqual(fs.readdirSync(dir), ['gasto.jsonl'], 'sin reservas ni candados olvidados');
  });

  test('lo que apartó un proceso que ya no existe no bloquea para siempre; un archivo ilegible no deja llamar', () => {
    const dir = carpeta('fragua-reserva-');
    const muerto = spawnSync(process.execPath, ['-e', '0']).pid;
    fs.writeFileSync(path.join(dir, 'reservas.json'), JSON.stringify([{ id: 'x', pid: muerto, ts: Date.now(), usd: 2 }]));
    const r = new Reservas(dir).apartar({ usd: 1, tope: 2, gastado: () => 0 });
    assert.equal(r.ok, true);
    fs.writeFileSync(path.join(dir, 'reservas.json'), '{ roto');
    assert.throws(() => new Reservas(dir).apartar({ usd: 1, tope: 2, gastado: () => 0 }), /no se llama a ningún modelo/);
  });
});

/** Un ciclo con un doble que cuesta 0,40 por llamada. @param {string} cwd @param {number} tope @param {any} llamar @param {any} [extra] */
const ciclo = (cwd, tope, llamar, extra = {}) => new CicloVerificado(/** @type {any} */ ({
  cwd, runId: 'r1', testCmd: 'npm test', log: { append: () => {} }, aliasDe: () => 'sonnet',
  config: { ...POR_DEFECTO, precios: PRECIOS, presupuesto: { ...POR_DEFECTO.presupuesto, tope_usd: tope, umbral_degradacion_usd: tope }, motor: { ...POR_DEFECTO.motor, grafo: 'propio', mutacion: 'no' } },
  destino: () => ({ proveedor: 'anthropic', modelo: 'm' }), llamar, runner: { test: async () => ({}) }, ...extra,
}));
const proyecto = () => {
  const cwd = carpeta('fragua-p11-');
  fs.writeFileSync(path.join(cwd, 'package.json'), '{"name":"p","type":"module","scripts":{"test":"node --test"}}');
  return cwd;
};
const TAREA = { id: 'T1', agente: 'desarrollador-backend', prompt: 'x', archivos: ['src/'] };

describe('dinero: el ciclo', () => {
  test('la llamada que no cabe entera no se hace: el gasto no pasa del tope y la tarea queda en pausa por presupuesto', async () => {
    const cwd = proyecto();
    let n = 0;
    const llamar = async () => { n++; return { ok: true, output: 'nada útil', inputTokens: 1, outputTokens: MAX_TOKENS_DE_SALIDA, modelo: 'm', proveedor: 'anthropic' }; };
    const r = await ciclo(cwd, 1, llamar).ejecutar(TAREA);
    assert.equal(n, 2, 'la tercera (reintento de formato) pasaría de 0,80 a 1,20');
    assert.equal(r.status, 'en_revision');
    assert.equal(r.estado.revision?.motivo, 'presupuesto');
    assert.match(String(r.estado.revision?.detalle), /puede costar hasta 0\.40 USD y quedan 0\.20 de tu tope de 1\.00.*--presupuesto-extra/s);
    assert.ok(new LibroDeGasto(path.join(dirMotorBase(cwd), 'r1')).total().usd <= 1);
  });

  test('ampliado el tope, sigue donde estaba sin repetir lo pagado', async () => {
    const cwd = proyecto();
    /** @type {string[]} */ const pedidas = [];
    const llamar = async (/** @type {any} */ p) => { pedidas.push(p.agente); return { ok: true, output: '{"pasos":["a"]}', inputTokens: 1, outputTokens: MAX_TOKENS_DE_SALIDA, modelo: 'm', proveedor: 'anthropic' }; };
    await ciclo(cwd, 0.5, llamar).ejecutar(TAREA);
    assert.deepEqual(pedidas, ['arquitecto']);
    await ciclo(cwd, 0.5, llamar).ejecutar(TAREA, { decision: 'continuar', presupuestoExtra: 0.4 });
    assert.deepEqual(pedidas, ['arquitecto', 'tester'], 'la ampliación vale desde la primera llamada y el plan no se repite');
  });

  test('un intento cortado por tiempo no se repite si repetirlo ya no cabe', async () => {
    let n = 0;
    const proveedor = { nombre: 'anthropic', resolveModelId: () => 'm', complete: ({ signal }) => { n++; return new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('cortada')))); } };
    const pedir = (/** @type {any} */ antesDeReintentar) => new LlmAgentAdapter({ name: 'a', systemPrompt: 's', timeout_ms: 20 }, undefined, 20, os.tmpdir(), proveedor).execute({ userPrompt: 'x', antesDeReintentar });
    await pedir(() => false);
    assert.equal(n, 1);
    await pedir(() => true);
    assert.equal(n, 3);
  });
});

/** @param {Record<string, string>} [extra] */
function conSuscripcion(extra = {}) {
  const env = { FRAGUA_HOME: carpeta('fragua-casa-'), ...extra };
  const cwd = carpeta('fragua-proy-');
  permitirSuscripcion(cwd, 'suscripcion-claude', env);
  return { cwd, env };
}
/** Un programa falso que contesta sin decir cuánto gastó. @param {string} cuerpo */
function programa(cuerpo) {
  const ruta = path.join(carpeta('fragua-falso-'), 'claude.mjs');
  fs.writeFileSync(ruta, cuerpo);
  return ruta;
}

describe('suscripción: el cupo del día', () => {
  test('cuatro procesos a la vez no pasan del tope de tokens', async () => {
    const { cwd, env } = conSuscripcion({ FRAGUA_BUDGET_TOKENS: '1000' });
    const guion = `const { apartarLlamada, anotarTokens } = await import(${url('core/llm-providers/consumo-suscripcion.js')});
let n = 0;
for (let i = 0; i < 5; i++) {
  let id; try { id = apartarLlamada(${JSON.stringify(cwd)}, 'suscripcion-claude', process.env, 200); } catch (e) { if (e.name !== 'ErrorTopeDeSuscripcion') throw e; continue; }
  await new Promise((s) => setTimeout(s, 30)); anotarTokens(${JSON.stringify(cwd)}, process.env, 200, id); n++;
}
process.stdout.write(String(n));`;
    const hechas = (await Promise.all([1, 2, 3, 4].map(() => proceso(guion, env)))).map(Number);
    assert.equal(hechas.reduce((a, b) => a + b, 0), 5, String(hechas));
    assert.equal(consumoDeHoy(cwd, env).tokens, 1000);
    assert.equal('apartados' in consumoDeHoy(cwd, env), false);
  });

  test('lo que apartó una ejecución que murió se da por gastado', () => {
    const { cwd, env } = conSuscripcion();
    apartarLlamada(cwd, 'suscripcion-claude', env, 700);
    const v = /** @type {any} */ (leerGuardado(cwd, env));
    v.consumo.apartados[0].pid = spawnSync(process.execPath, ['-e', '0']).pid;
    guardar(cwd, env, v);
    anotarTokens(cwd, env, 5);
    assert.equal(consumoDeHoy(cwd, env).tokens, 705);
  });

  test('sin consumo informado, o si el programa falla, se cuenta una estimación y no cero', async () => {
    const { cwd, env } = conSuscripcion();
    const con = (/** @type {string} */ ruta) => new SuscripcionClaudeProvider({ cwd, env: { ...process.env, ...env, FRAGUA_CLAUDE_BIN: ruta } });
    await con(programa("process.stdin.resume().on('end', () => console.log(JSON.stringify({ result: 'x'.repeat(300) })));")).complete({ model: 'medio', systemPrompt: '', userPrompt: 'a'.repeat(600) });
    assert.equal(consumoDeHoy(cwd, env).tokens, 300);
    await assert.rejects(con(programa('process.exit(3);')).complete({ model: 'medio', systemPrompt: '', userPrompt: 'a'.repeat(600) }));
    assert.equal(consumoDeHoy(cwd, env).tokens, 500);
  });

  test('si la siguiente no cabe no se lanza el programa, y se dice cómo seguir', async () => {
    const { cwd, env } = conSuscripcion({ FRAGUA_BUDGET_TOKENS: '9000' });
    const testigo = path.join(cwd, 'lanzado');
    const p = new SuscripcionClaudeProvider({ cwd, env: { ...process.env, ...env, FRAGUA_CLAUDE_BIN: programa(`import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(testigo)}, '');`) } });
    await assert.rejects(p.complete({ model: 'medio', systemPrompt: '', userPrompt: 'a'.repeat(6000) }), (/** @type {any} */ e) => e instanceof ErrorTopeDeSuscripcion && /siguiente llamada puede gastar unos.*Sigue mañana con fragua resume --decision continuar/s.test(e.message));
    assert.equal(fs.existsSync(testigo), false);
    assert.equal(consumoDeHoy(cwd, env).llamadas, 0);
  });

  test('el tope del día agotado a mitad pausa por presupuesto, no como fallo del proveedor', async () => {
    const adaptador = new LlmAgentAdapter({ name: 'a', systemPrompt: 's' }, undefined, 1000, os.tmpdir(), { nombre: 'suscripcion-claude', esSuscripcion: true, resolveModelId: () => 'm', complete: async () => { throw new ErrorTopeDeSuscripcion('hoy van 60 de 60 llamadas'); } });
    const r = /** @type {any} */ (await adaptador.execute({ userPrompt: 'x' }));
    assert.equal(r.topeAlcanzado, true);
    const hecho = await ciclo(proyecto(), 1, async () => ({ ok: false, topeAlcanzado: r.topeAlcanzado, error: r.error }), { destino: () => ({ proveedor: 'suscripcion-claude', modelo: 'm' }) }).ejecutar(TAREA);
    assert.equal(hecho.estado.revision?.motivo, 'presupuesto');
    assert.match(String(hecho.estado.revision?.detalle), /Sigue mañana/);
  });

  test('una sesión que agotó el cupo ayer se puede retomar hoy', () => {
    const dir = path.join(carpeta('fragua-ayer-'), '.sdd', 'motor', 'r1');
    const libro = new LibroDeGasto(dir);
    const linea = { taskId: 'T1', usd: 0, inputTokens: 1, outputTokens: 1, proveedor: 'suscripcion-claude', modelo: 'm' };
    libro.anotar(linea);
    const una = JSON.parse(fs.readFileSync(libro.archivo, 'utf8'));
    const lineasDe = (/** @type {string} */ ts) => Array.from({ length: topesDeSuscripcion().llamadas }, () => JSON.stringify({ ...una, ts })).join('\n') + '\n';
    fs.writeFileSync(libro.archivo, lineasDe('2020-01-01T12:00:00Z'));
    assert.equal(libroSobreGasto(libro, { tope_usd: 2 }).puedeLlamar(), true);
    fs.writeFileSync(libro.archivo, lineasDe(new Date().toISOString()));
    assert.equal(libroSobreGasto(libro, { tope_usd: 2 }).puedeLlamar(), false);
  });
});

describe('ampliar el tope lo decide una persona', () => {
  afterEach(() => matarPendientes());
  test('sin terminal no se amplía ni se llama; con la persona y su código, sí', async () => {
    const e = escenario({ mutacion: 'no' });
    const tope = { FORGE_BUDGET_USD: '0', FRAGUA_BUDGET_USD: '0' };
    assert.equal((await ejecutar(e, ['run', '--tasks', 'tareas.json'], { env: tope })).codigo, 3);
    let r = await ejecutar(e, ['resume', '--decision', 'continuar', '--presupuesto-extra', '1'], { env: tope });
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /Ampliar el tope.*no se ha cambiado nada/is);
    assert.equal(lineas(e.llamadas).length, 0);
    r = await ejecutar(e, ['resume', '--decision', 'continuar', '--presupuesto-extra', '1'], { env: { ...tope, FALSO_PERSONA: '1' } });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(estadoDeTarea(e), 'completada');
  });
});

describe('doctor', () => {
  test('con el tope de la sesión agotado no hace la llamada de prueba', () => {
    const cwd = proyecto();
    fs.mkdirSync(path.join(cwd, '.sdd'));
    const casa = carpeta('fragua-casa-');
    const antes = process.env.FRAGUA_HOME;
    process.env.FRAGUA_HOME = casa;
    const sesion = nuevaSesion(cwd);
    if (antes === undefined) delete process.env.FRAGUA_HOME; else process.env.FRAGUA_HOME = antes;
    new LibroDeGasto(path.join(dirMotorBase(cwd), sesion.runId)).anotar({ taskId: 'T1', usd: 50, inputTokens: 1, outputTokens: 1 });
    // Un puerto cerrado: si llamara, el aviso sería otro
    const r = spawnSync(process.execPath, [path.join(RAIZ, 'cli', 'index.js'), 'doctor', '--detalle'], { cwd, encoding: 'utf8', env: { ...process.env, FRAGUA_HOME: casa, FRAGUA_LLM_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://127.0.0.1:9' } });
    assert.match(r.stdout + r.stderr, /No se hace la llamada de prueba: .*tope de gasto/);
  });
});
