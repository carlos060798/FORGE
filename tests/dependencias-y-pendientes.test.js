// @ts-check
/** Spec 2026-12-23-identidad-y-dependencias (borrador), CA-001-03 a CA-001-05. Sin modelo, sin Docker y sin red. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Orchestrator } from '../core/orchestrator.js';
import { sesionSellada } from '../core/ciclo/sello.js';
import { ejecutar, escenario, escribirGuion, lineas, reglas } from './fixtures/ciclo-guionizado.mjs';
import { aprobarSpecDePrueba } from './helpers-spec-aprobada.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = realpathSync(mkdtempSync(join(tmpdir(), 'dep-pend-')));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));

/** @param {Record<string,string>} resultados  estado que devuelve cada tarea @param {object} [opciones] */
function orquestador(resultados, opciones = {}) {
  /** @type {string[]} */ const corridas = [];
  const log = { replayTaskStates: () => new Map(), readAll: () => [], append: () => {}, appendEnvelope: () => {} };
  const o = new Orchestrator(/** @type {any} */ ({}), /** @type {any} */ ({}), /** @type {any} */ (log), /** @type {any} */ ({ read: () => ({}) }),
    /** @type {any} */ ({ cwd: base, stopOnFailure: false, ciclo: {}, ...opciones }));
  o._executeTask = async (t) => { corridas.push(t.id); return { taskId: t.id, agente: 'tester', status: resultados[t.id] ?? 'completada' }; };
  return { o, corridas };
}
const t = (id, dependencias = []) => ({ id, agente: 'tester', dependencias });

describe('dependencias (CA-001-03 y CA-001-04)', () => {
  for (const [nombre, tareas] of /** @type {const} */ ([['mutuo', [t('A', ['B']), t('B', ['A'])]], ['consigo misma', [t('A', ['A'])]]])) {
    test(`círculo ${nombre}: no empieza nada y lo dice`, async () => {
      const { o, corridas } = orquestador({});
      await assert.rejects(o.run([...tareas]), /círculo.*A/);
      assert.deepEqual(corridas, []);
    });
  }
  test('una dependencia que no existe detiene la ejecución', async () => {
    const { o, corridas } = orquestador({});
    await assert.rejects(o.run([t('A', ['Z'])]), /A.*depende de Z, que no existe/);
    assert.deepEqual(corridas, []);
  });
  test('una dependiente no corre si su previa falló, y la ejecución no es buena', async () => {
    const { o, corridas } = orquestador({ A: 'fallida' });
    const r = await o.run([t('A'), t('B', ['A']), t('C', ['B']), t('D')]);
    assert.deepEqual(corridas, ['A', 'D']);
    assert.equal(r.ok, false);
    assert.deepEqual(r.skippedTasks.map((x) => x.taskId), ['B', 'C']);
    assert.match(r.skippedTasks[0].error, /depende de A/);
  });
  test('una tarea omitida por el cortacircuitos no deja la ejecución por buena', async () => {
    const { o } = orquestador({ A: 'omitida' });
    assert.equal((await o.run([t('A')])).ok, false);
  });
  test('una previa cerrada en el archivo de tareas cuenta como cumplida; una conocida sin cerrar, no', async () => {
    const hecha = orquestador({}, { cerradas: ['Z'] });
    await hecha.o.run([t('A', ['Z'])]);
    assert.deepEqual(hecha.corridas, ['A']);
    const pendiente = orquestador({}, { conocidas: ['Z'] });
    assert.equal((await pendiente.o.run([t('A', ['Z'])])).ok, false);
    assert.deepEqual(pendiente.corridas, []);
  });
});

describe('hallazgos de la auditoría del 2026-12-24', () => {
  test('abortar una tarea no tapa un fallo ni una omitida, y dice cuáles quedaron sin iniciar', async () => {
    const { o } = orquestador({ A: 'fallida', D: 'abortada' });
    const r = await o.run([t('A'), t('B', ['A']), t('C'), t('D', ['C']), t('E', ['D'])]);
    assert.equal(r.ok, false);
    assert.deepEqual(r.sinIniciar, ['E']);
    assert.equal((await orquestador({ D: 'abortada' }).o.run([t('D')])).ok, true);
  });
  test('una dependencia escrita como texto vale por una lista de uno; otra forma se dice', async () => {
    const { o, corridas } = orquestador({});
    await o.run([{ id: 'B', agente: 'tester', dependencias: 'A' }, t('A')]);
    assert.deepEqual(corridas, ['A', 'B']);
    await assert.rejects(orquestador({}).o.run([{ id: 'B', agente: 'tester', dependencias: { A: 1 } }]), /dependencias de la tarea B deben ser una lista/);
  });
});

describe('decisiones en el orquestador', () => {
  test('la decisión se aplica a todas las tareas decididas, aunque la primera se aborte o vuelva a pausarse', async () => {
    for (const estado of ['abortada', 'en_revision']) {
      const { o, corridas } = orquestador({ A: estado, B: estado }, { decision: { decision: 'x', taskIds: ['A', 'B'] } });
      const r = await o.run([t('A'), t('B'), t('C')]);
      assert.deepEqual(corridas, ['A', 'B']);
      assert.deepEqual(r.sinIniciar, ['C']);
    }
  });
});

describe('resume cuenta las tareas sin empezar (CA-001-05)', () => {
  test('con T1 completada y T2 sin empezar no dice que todo está hecho', () => {
    const dir = join(base, 'p1');
    mkdirSync(join(dir, '.sdd'), { recursive: true });
    writeFileSync(join(dir, 'package.json'), '{"name":"demo"}');
    writeFileSync(join(dir, '.sdd', 'estado-tareas.json'), JSON.stringify({ tareas: { T1: { agente: 'tester' }, T2: { agente: 'tester', depende_de: ['T1'] } } }));
    const lineas = ['task_started', 'task_completed'].map((type, i) => JSON.stringify({ id: `${i}`, type, ts: new Date().toISOString(), taskId: 'T1', payload: {} }));
    writeFileSync(join(dir, '.sdd', 'events.jsonl'), `${lineas.join('\n')}\n`);
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FORGE_|FRAGUA_|ANTHROPIC_|CLAUDE_API|OPENAI_|GEMINI_|GOOGLE_API|OLLAMA_|NODE_TEST_CONTEXT)/.test(k)));
    const r = spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'resume', '--cwd', dir], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...env, FRAGUA_LLM_PROVIDER: 'stub', FORGE_HOME: join(base, 'home') } });
    assert.match(r.stdout, /T2 — sin empezar/, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /Todas las tareas/);
  });

  /** Proyecto con una sesión anterior de tres tareas y, después, otra lista. */
  function resume(nombre, { cicloDesde, lista, creada, origen = 'lista' }) {
    const dir = join(base, nombre);
    const spec = join(dir, '.sdd', 'especificaciones', 'B');
    mkdirSync(spec, { recursive: true });
    mkdirSync(join(dir, '.sdd', 'motor', 'r1'), { recursive: true });
    writeFileSync(join(dir, 'package.json'), '{"name":"demo"}');
    writeFileSync(join(dir, '.sdd', 'estado.json'), JSON.stringify({ pipeline_step: 'code', spec_activa: 'B', spec_del_ciclo: 'B', ...(cicloDesde ? { ciclo_desde: cicloDesde } : {}) }));
    writeFileSync(join(spec, '.estado-tareas.json'), JSON.stringify({ tareas: lista }));
    writeFileSync(join(dir, '.sdd', 'motor', 'r1', 'tareas.json'), JSON.stringify([t('T1'), t('T2'), t('T3')]));
    writeFileSync(join(dir, '.sdd', 'motor', 'r1', 'tareas-origen.json'), JSON.stringify({ origen }));
    writeFileSync(join(dir, '.sdd', 'events.jsonl'), JSON.stringify({ id: '0', type: 'custom', ts: creada, payload: {} }) + '\n');
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FORGE_|FRAGUA_|ANTHROPIC_|CLAUDE_API|OPENAI_|GEMINI_|GOOGLE_API|OLLAMA_|NODE_TEST_CONTEXT)/.test(k)));
    writeFileSync(join(dir, '.sdd', 'motor', 'sesion.json'), JSON.stringify(sesionSellada({ runId: 'r1', modo: 'ciclo', creada })));
    const r = spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'resume', '--force', '--cwd', dir], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...env, FRAGUA_LLM_PROVIDER: 'stub' } });
    return r.stdout + r.stderr;
  }
  test('no retoma las tareas de la sesión de una especificación anterior', () => {
    const salida = resume('p2', { cicloDesde: '2026-12-02T00:00:00.000Z', creada: '2026-12-01T00:00:00.000Z', lista: { T1: { agente: 'tester' } } });
    assert.match(salida, /T1 — sin empezar/);
    assert.doesNotMatch(salida, /T[23]/);
  });
  test('sí retoma las de la sesión vigente, y no la que se retiró de la lista', () => {
    const salida = resume('p3', { cicloDesde: '2026-12-01T00:00:00.000Z', creada: '2026-12-02T00:00:00.000Z', lista: { T1: { agente: 'tester' }, T2: { agente: 'tester' }, T4: { agente: 'tester' } } });
    assert.match(salida, /T1 — sin empezar/);
    assert.match(salida, /T2 — sin empezar/);
    assert.doesNotMatch(salida, /T3 — sin empezar/);
    assert.match(salida, /no se retoman: T3/);
    assert.match(salida, /fuera de la última ejecución.*T4/);
  });
  test('con --tasks, una tarea ajena a la lista del proyecto se retoma', () => {
    const salida = resume('p4', { origen: 'tasks', cicloDesde: '2026-12-01T00:00:00.000Z', creada: '2026-12-02T00:00:00.000Z', lista: { T1: { agente: 'tester' } } });
    assert.match(salida, /T3 — sin empezar/);
    assert.doesNotMatch(salida, /no se retoman/);
  });
});

describe('resume con el ciclo entero y dobles (segunda auditoría del 2026-12-24)', () => {
  const agente = 'desarrollador-backend';
  const poner = (e, archivo, datos) => writeFileSync(join(e.dir, ...archivo.split('/')), JSON.stringify(datos));
  const aprobar = (e) => aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  test('la T1 de una especificación nueva se construye: no se da por hecha con lo que dejó la T1 de la anterior', async () => {
    const e = escenario({ mutacion: 'no' });
    assert.equal((await ejecutar(e, ['run', '--tasks', 'tareas.json'])).codigo, 0);
    const estado = JSON.parse(readFileSync(join(e.dir, '.sdd', 'estado.json'), 'utf8'));
    poner(e, '.sdd/estado.json', { ...estado, ciclo_desde: new Date(Date.now() + 1).toISOString() });
    await new Promise((s) => setTimeout(s, 20));
    poner(e, '.sdd/estado-tareas.json', { tareas: { T1: { agente } } });
    aprobar(e);
    const sesion = () => JSON.parse(readFileSync(join(e.dir, '.sdd', 'motor', 'sesion.json'), 'utf8')).runId;
    const [antes, previa] = [lineas(e.llamadas).length, sesion()];
    const r = await ejecutar(e, ['resume']);
    assert.ok(lineas(e.llamadas).length > antes, `sin llamadas al modelo:\n${r.salida}`);
    assert.notEqual(sesion(), previa);
  });
  test('abortar no inicia antes una tarea sin empezar', async () => {
    const e = escenario({ mutacion: 'no' });
    poner(e, '.sdd/estado-tareas.json', { tareas: { T1: { agente }, T2: { agente } } });
    aprobar(e);
    poner(e, 'tareas.json', [{ id: 'T2', agente, prompt: 'x suma' }, { id: 'T1', agente, prompt: 'x suma' }]);
    writeFileSync(e.guion, JSON.stringify({ completar: reglas({ pruebas: { salida: 'nada' } }), registro: e.llamadas }));
    assert.equal((await ejecutar(e, ['run', '--tasks', 'tareas.json'])).codigo, 3);
    escribirGuion(e);
    const antes = lineas(e.llamadas).length;
    const r = await ejecutar(e, ['resume', '--decision', 'abortar']);
    assert.equal(lineas(e.llamadas).length, antes, r.salida);
    assert.match(r.salida, /siguen pendientes: T1/);
  });
});
