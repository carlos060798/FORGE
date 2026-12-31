// @ts-check
/** Spec 2026-12-23-identidad-y-dependencias (borrador), CA-001-04 y CA-001-05: hallazgos de la tercera auditoría del 2026-12-24. Dobles: sin modelo ni Docker. */
import "./helpers-como-persona.js";
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ejecutar, escenario, escribirGuion, estadoDeTarea, lineas, reglas, sesionActual } from './fixtures/ciclo-guionizado.mjs';
import { aprobarSpecDePrueba } from './helpers-spec-aprobada.js';
import { evidenciaPara } from '../core/evidencia/etapas.js';
import { nuevaSesion } from '../core/ciclo/index.js';

const agente = 'desarrollador-backend';
const tarea = (id, extra = {}) => ({ id, agente, prompt: 'x suma', ...extra });
const poner = (e, archivo, datos) => writeFileSync(join(e.dir, ...archivo.split('/')), JSON.stringify(datos));
const llamadas = (e) => lineas(e.llamadas).length;
const CON_PERSONA = { env: { FALSO_PERSONA: "1" } };
/** Un proyecto con su lista (o sin ella) y una ejecución de `--tasks` (o de la lista) que se queda en revisión en la primera tarea. */
async function enRevision({ lista, tasks }) {
  const e = escenario({ mutacion: 'no' });
  if (lista) poner(e, '.sdd/estado-tareas.json', { tareas: lista });
  aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  if (tasks) poner(e, 'tareas.json', tasks);
  writeFileSync(e.guion, JSON.stringify({ completar: reglas({ pruebas: { salida: 'nada' } }), registro: e.llamadas }));
  const r = await ejecutar(e, tasks ? ['run', '--tasks', 'tareas.json'] : ['run']);
  assert.equal(r.codigo, 3, r.salida);
  escribirGuion(e);
  return e;
}

describe('resume atiende la tarea decidida, con su definición', () => {
  test('retirada de la lista y en revisión, con otra sin empezar: se atiende', async () => {
    const e = await enRevision({ lista: { T2: { agente }, T3: { agente, depende_de: ['T2'] } } });
    poner(e, '.sdd/estado-tareas.json', { tareas: { T3: { agente } } });
    const r = await ejecutar(e, ['resume', '--decision', 'aceptar', '--tarea', 'T2'], CON_PERSONA);
    assert.equal(estadoDeTarea(e, 'T2'), 'completada', r.salida);
  });
  test('de --tasks, con otra del mismo nombre en la lista: se atiende la decidida y manda el enunciado de --tasks', async () => {
    const e = await enRevision({ lista: { T2: { agente } }, tasks: [tarea('X1'), tarea('T2', { prompt: 'ENUNCIADO-DE-TASKS suma', dependencias: ['X1'] })] });
    const r = await ejecutar(e, ['resume', '--decision', 'aceptar'], CON_PERSONA);
    assert.equal(estadoDeTarea(e, 'X1'), 'completada', r.salida);
    const hilos = join(e.dir, '.sdd', 'motor', String(sesionActual(e)), 'checkpoints');
    const deT2 = readdirSync(hilos).flatMap((h) => readdirSync(join(hilos, h)).filter((n) => /^\d{6}\.json$/.test(n)).map((n) => JSON.parse(readFileSync(join(hilos, h, n), 'utf8')).estado)).filter((s) => s.taskId === 'T2');
    assert.ok(deT2.length > 0 && deT2.every((s) => s.tarea.descripcion.includes('ENUNCIADO-DE-TASKS')), r.salida);
  });
  test('sin definición en ningún sitio: se nombra, no se gasta y no es un éxito', async () => {
    const e = await enRevision({ tasks: [tarea('X1')] });
    poner(e, `.sdd/motor/${sesionActual(e)}/tareas.json`, []);
    const antes = llamadas(e);
    const r = await ejecutar(e, ['resume', '--decision', 'continuar']);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /definición de: X1/);
    assert.equal(llamadas(e), antes);
  });
  test('en revisión en una sesión anterior: continuar se rechaza sin cambiar nada; abortar la descarta sin gastar', async () => {
    const e = await enRevision({ tasks: [tarea('X1')] });
    // Como la deja otro `run` posterior con la misma tarea
    nuevaSesion(e.dir, (d) => { mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'tareas.json'), JSON.stringify([tarea('X1')])); });
    const antes = llamadas(e);
    let r = await ejecutar(e, ['resume', '--decision', 'continuar']);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /sesión anterior/);
    assert.equal(estadoDeTarea(e, 'X1'), 'en_revision', r.salida);
    r = await ejecutar(e, ['resume', '--decision', 'abortar']);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /NO se han restaurado/);
    assert.equal(estadoDeTarea(e, 'X1'), 'omitida');
    assert.equal(llamadas(e), antes);
  });
});

describe('run ejecuta lo que se le pide', () => {
  test('--tasks con T1, cerrada en la lista del proyecto: se construye', async () => {
    const e = escenario({ mutacion: 'no' });
    poner(e, '.sdd/estado-tareas.json', { tareas: { T1: { agente, estado: 'completada' } } });
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
    const r = await ejecutar(e, ['run', '--tasks', 'tareas.json']);
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(llamadas(e) > 0, r.salida);
  });
  test('--tasks con una lista vacía se rechaza: no ejecuta la del proyecto', async () => {
    const e = escenario({ mutacion: 'no' });
    const r = await ejecutar(e, ['run', '--tasks', '[]']);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /al menos una tarea/);
    assert.equal(llamadas(e), 0);
  });
  test('las tareas están en disco antes de que la sesión pase a ser la actual', () => {
    const e = escenario({ mutacion: 'no' });
    mkdirSync(join(e.dir, '.sdd', 'motor'), { recursive: true });
    let visto = null;
    nuevaSesion(e.dir, () => { visto = existsSync(join(e.dir, '.sdd', 'motor', 'sesion.json')); });
    assert.equal(visto, false);
  });
});

describe('step done no cierra con tareas de --tasks a medias', () => {
  test('sin lista: ni en revisión ni sin empezar', async () => {
    const e = await enRevision({ tasks: [tarea('X1'), tarea('X2', { dependencias: ['X1'] })] });
    const estado = JSON.parse(readFileSync(join(e.dir, '.sdd', 'estado.json'), 'utf8'));
    const r = evidenciaPara(e.dir, estado, 'done');
    assert.equal(r.ok, false);
    assert.match(/** @type {any} */ (r).motivo, /2 tarea\(s\) abiertas: X1, X2/);
  });
});

describe('las decisiones hacen lo que dicen (evaluación del 2026-12-24)', () => {
  const tope = (usd) => ({ env: { FORGE_BUDGET_USD: usd, FRAGUA_BUDGET_USD: usd } });
  // Ampliar el tope lo confirma una persona (spec 2026-12-29-gasto-antes-y-con-tope)
  const comoPersona = (usd) => ({ env: { ...tope(usd).env, FALSO_PERSONA: '1' } });
  const conPrecio = (e) => {
    appendFileSync(join(e.dir, '.sdd', 'sdd.config.yaml'), 'precios:\n' + ['opus', 'sonnet', 'haiku'].map((m) => `  stub-${m}_entrada: 1000\n  stub-${m}_salida: 1\n`).join(''));
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  };
  test('tope agotado a mitad: sin ampliarlo sigue esperando; ampliándolo como dice el mensaje, termina', async () => {
    const e = escenario({ mutacion: 'no' });
    writeFileSync(e.guion, JSON.stringify({ completar: reglas({ planificador: { inputTokens: 100, outputTokens: 20 }, pruebas: { inputTokens: 100, outputTokens: 20 } }), registro: e.llamadas }));
    conPrecio(e);
    assert.equal((await ejecutar(e, ['run', '--tasks', 'tareas.json'], tope('0.15'))).codigo, 3);
    let r = await ejecutar(e, ['resume', '--decision', 'continuar'], tope('0.15'));
    assert.equal(r.codigo, 3, r.salida);
    assert.equal(estadoDeTarea(e), 'en_revision');
    r = await ejecutar(e, ['resume', '--decision', 'continuar', '--presupuesto-extra', '9'], comoPersona('0.15'));
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(estadoDeTarea(e), 'completada');
  });
  test('detenida por el tope antes de empezar: continuar ampliando la construye; abortar no', async () => {
    for (const [decision, extra, estado] of /** @type {const} */ ([['continuar', ['--presupuesto-extra', '1'], 'completada'], ['abortar', [], 'omitida']])) {
      const e = escenario({ mutacion: 'no' });
      assert.equal((await ejecutar(e, ['run', '--tasks', 'tareas.json'], tope('0'))).codigo, 3);
      assert.equal(estadoDeTarea(e), 'en_revision');
      const r = await ejecutar(e, ['resume', '--decision', decision, ...extra], comoPersona('0'));
      assert.equal(estadoDeTarea(e), estado, r.salida);
      assert.equal(r.codigo, 0, r.salida);
      if (decision === 'abortar') assert.equal(llamadas(e), 0);
    }
  });
  test('en revisión y cerrada a mano en la lista: deja de esperar y se sigue con las demás', async () => {
    const e = await enRevision({ lista: { T1: { agente }, T2: { agente, depende_de: ['T1'] } } });
    poner(e, '.sdd/estado-tareas.json', { tareas: { T1: { agente, estado: 'completada' }, T2: { agente, depende_de: ['T1'] } } });
    const antes = llamadas(e);
    const r = await ejecutar(e, ['resume']);
    assert.match(r.salida, /Cerradas a mano.*T1/);
    assert.ok(llamadas(e) > antes, r.salida);
    assert.notEqual(estadoDeTarea(e, 'T2'), undefined, r.salida);
  });
  test('agente que no escribe código: aceptar se rechaza con la salida; abortar la descarta', async () => {
    const e = escenario({ mutacion: 'no' });
    poner(e, '.sdd/estado-tareas.json', { tareas: { T1: { agente: 'arquitecto' } } });
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
    assert.equal((await ejecutar(e, ['run'])).codigo, 3);
    let r = await ejecutar(e, ['resume', '--decision', 'aceptar'], CON_PERSONA);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /pide a tu asistente que la reasigne/);
    r = await ejecutar(e, ['resume', '--decision', 'abortar']);
    assert.deepEqual([r.codigo, estadoDeTarea(e)], [0, 'omitida'], r.salida);
  });
});
