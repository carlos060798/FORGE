// @ts-check
/**
 * Spec 2026-12-29-gasto-antes-y-con-tope (borrador), RF-003: cuánto puede gastar, dicho antes de firmar y de empezar.
 * Sin modelos reales: proveedor de pruebas y cifras escritas a mano.
 */
import './helpers-sin-residuos.js';
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { calcular, estimar, lineasDeEstimacion, REGISTRADAS, tareasMedidas, textoAntesDeGastar, veredicto } from '../core/gasto/estimacion.js';
import { guardar, leerGuardado, permitirSuscripcion } from '../core/llm-providers/permiso-suscripcion.js';
import { diaLocal } from '../core/gasto/dia.js';
import { CLI, ejecutar, escenario, lineas, matarPendientes, sesionActual } from './fixtures/ciclo-guionizado.mjs';

const carpeta = (/** @type {string} */ p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const lista = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => ({ id: `T${i + 1}`, agente: 'desarrollador-backend', prompt: 'x' }));
const medida = (/** @type {number} */ llamadas, /** @type {number} */ tokens, /** @type {number|null} */ usd) => ({ llamadas, tokens, usd, medido: true });

/** Un proyecto con suscripción y lo ya gastado hoy. @param {{ llamadas?: number, tokens?: number }} [hoy] */
function conSuscripcion(hoy) {
  const env = { FRAGUA_HOME: carpeta('fragua-casa-'), FRAGUA_LLM_PROVIDER: 'suscripcion-claude' };
  const cwd = carpeta('fragua-est-');
  fs.mkdirSync(path.join(cwd, '.sdd'));
  permitirSuscripcion(cwd, 'suscripcion-claude', env);
  if (hoy) guardar(cwd, env, { ...leerGuardado(cwd, env), consumo: { dia: diaLocal(), llamadas: 0, tokens: 0, ...hoy } });
  return { cwd, env };
}

describe('el cálculo', () => {
  test('sin tareas terminadas en el proyecto, el intervalo sale de las dos construcciones registradas', () => {
    const e = calcular({ tareas: 4, medidas: [] });
    assert.deepEqual(e.llamadas, { min: 12, max: 15 }, 'las 12 llamadas reales de 4 tareas caen dentro');
    assert.equal(e.usd, null, 'el dinero depende del modelo: no se inventa');
    const tutorial = calcular({ tareas: 8, medidas: [] });
    assert.ok(tutorial.llamadas && tutorial.llamadas.min <= 29 && tutorial.llamadas.max >= 29);
    assert.ok(tutorial.tokens && tutorial.tokens.max >= 874_436);
  });

  test('con tres tareas propias terminadas, solo cuentan las propias; con menos, también las registradas', () => {
    const propias = [medida(5, 1000, 0.1), medida(7, 3000, 0.2), medida(6, 2000, 0.3)];
    const e = calcular({ tareas: 2, medidas: propias });
    assert.deepEqual([e.llamadas, e.tokens, e.conRegistradas], [{ min: 10, max: 14 }, { min: 2000, max: 6000 }, false]);
    assert.deepEqual(e.usd, { min: 0.2, max: 0.6 });
    assert.deepEqual(calcular({ tareas: 1, medidas: propias.slice(0, 1) }).llamadas, { min: 3, max: 5 });
  });

  test('con el implementador por turnos y sin datos propios no hay cifra', () => {
    const e = calcular({ tareas: 4, medidas: [], porTurnos: true });
    assert.deepEqual([e.llamadas, e.tokens, e.usd], [null, null, null]);
    assert.equal(veredicto({ tareas: 4, tope: 2, cupo: null, ...e }), 'sin_datos');
  });

  test('cada paso de revisión configurado suma una llamada por tarea a las registradas', () => {
    assert.deepEqual(calcular({ tareas: 4, medidas: [], pasosRevision: 2 }).llamadas, { min: 20, max: 23 });
  });

  test('las cifras registradas son las de los documentos que las cuentan', () => {
    const tutorial = fs.readFileSync(new URL('../docs/TUTORIAL-SISTEMA-DE-NOTAS.md', import.meta.url), 'utf8');
    assert.match(tutorial, /874[.\s]?436/);
    assert.equal(REGISTRADAS[1].llamadas, 29);
  });
});

describe('suscripción: si cabe en el cupo de hoy', () => {
  test('el sistema de notas no cabe en un día, y se dice antes con cómo repartirlo y sin cambiar el tope', () => {
    const { cwd, env } = conSuscripcion();
    const antes = JSON.stringify(leerGuardado(cwd, env));
    const e = estimar(cwd, { tareas: lista(8), env });
    assert.equal(e.veredicto, 'no');
    const [primera, segunda, ...resto] = lineasDeEstimacion(e);
    assert.equal(resto.length, 0, 'dos líneas');
    assert.match(primera, /^Estimación, no es un precio: 8 tareas, entre 24 y 29 llamadas al modelo; tope de hoy, 60 llamadas y 600\.000 tokens/);
    assert.match(segunda, /^NO cabe en el cupo de hoy.*Hoy caben unas 5 tareas.*sigues mañana con «fragua resume --decision continuar»/);
    assert.equal(JSON.stringify(leerGuardado(cwd, env)), antes);
  });

  test('cuenta lo ya gastado hoy; lo de otro día no', () => {
    const uno = conSuscripcion({ llamadas: 59, tokens: 10 });
    const e = estimar(uno.cwd, { tareas: lista(1), env: uno.env });
    assert.equal(e.cupo?.llamadas, 1);
    assert.equal(e.veredicto, 'no');
    assert.match(lineasDeEstimacion(e)[1], /quedan 1 llamada y .*no caber ni una tarea entera/);
    const dos = conSuscripcion();
    guardar(dos.cwd, dos.env, { ...leerGuardado(dos.cwd, dos.env), consumo: { dia: '2020-01-01', llamadas: 60, tokens: 600_000 } });
    assert.equal(estimar(dos.cwd, { tareas: lista(1), env: dos.env }).veredicto, 'si');
  });

  test('si solo cabe el mínimo, se dice que puede que no quepa', () => {
    const { cwd, env } = conSuscripcion({ llamadas: 0, tokens: 0 });
    const e = estimar(cwd, { tareas: lista(6), env });
    assert.equal(e.veredicto, 'no', JSON.stringify(e.tokens));
    const uno = conSuscripcion({ llamadas: 57, tokens: 0 });
    assert.equal(estimar(uno.cwd, { tareas: lista(1), env: uno.env }).veredicto, 'quiza');
  });
});

describe('dinero', () => {
  test('sin datos propios no da importe: dice que no hay datos y cuál es el máximo', () => {
    const cwd = carpeta('fragua-est-');
    fs.mkdirSync(path.join(cwd, '.sdd'));
    const e = estimar(cwd, { tareas: lista(4), env: { FRAGUA_LLM_PROVIDER: 'anthropic', FRAGUA_HOME: carpeta('fragua-casa-') } });
    const texto = lineasDeEstimacion(e, { detalle: true }).join('\n');
    assert.match(texto, /4 tareas, entre 12 y 15 llamadas al modelo; tope, 2\.00 USD/);
    assert.match(texto, /No hay datos para calcular cuánto dinero será/);
    assert.match(texto, /No se da una cifra; el máximo es el tope/);
    assert.match(texto, /reservas en Python \(4 tareas, 12 llamadas\).*notas \(8 tareas, 29 llamadas, 874\.436 tokens\)/);
  });

  test('con importes propios compara con el tope', () => {
    const base = { tareas: 2, tope: 1, cupo: null, llamadas: null, tokens: null };
    assert.equal(veredicto({ ...base, usd: { min: 0.2, max: 0.6 } }), 'si');
    assert.equal(veredicto({ ...base, usd: { min: 0.2, max: 1.6 } }), 'quiza');
    assert.equal(veredicto({ ...base, usd: { min: 1.2, max: 1.6 } }), 'no');
  });

  test('no poder estimar se dice y no detiene nada; sin tareas se dice que faltan', () => {
    const cwd = carpeta('fragua-est-');
    fs.mkdirSync(path.join(cwd, '.sdd'));
    fs.writeFileSync(path.join(cwd, '.sdd', 'estado.json'), '[]');
    assert.match(textoAntesDeGastar(cwd).join(), /^No se pudo estimar el gasto: /);
    fs.rmSync(path.join(cwd, '.sdd', 'estado.json'));
    assert.match(textoAntesDeGastar(cwd).join('|'), /^Todavía no se puede estimar el gasto: faltan las tareas\. Solo se sabe el máximo \(tope, 2\.00 USD\)\.$/);
  });
});

describe('las órdenes', () => {
  const { FRAGUA_HOME, FORGE_HOME } = process.env;
  afterEach(() => {
    matarPendientes();
    for (const [k, v] of Object.entries({ FRAGUA_HOME, FORGE_HOME })) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  });

  test('run la enseña antes de llamar; lo del proveedor de pruebas no es un dato y lo gastado de verdad sí', async () => {
    const e = escenario({ mutacion: 'no' });
    const r = await ejecutar(e, ['run', '--tasks', 'tareas.json', '--detalle']);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /Estimación, no es un precio: 1 tarea, entre 3 y 4 llamadas al modelo/);
    assert.ok(r.salida.indexOf('Estimación') < r.salida.indexOf('Ejecutando 1 tareas'), r.salida);
    assert.match(r.salida, /De dónde sale: este proyecto todavía no tiene tareas terminadas/);
    // Los puntos de guardado van sellados con la clave del escenario
    process.env.FRAGUA_HOME = e.home;
    process.env.FORGE_HOME = e.home;
    assert.deepEqual(tareasMedidas(e.dir), []);

    // La misma ejecución, como si la hubiera hecho un proveedor real
    const libro = path.join(e.dir, '.sdd', 'motor', String(sesionActual(e)), 'gasto.jsonl');
    const total = lineas(libro);
    fs.writeFileSync(libro, total.map((l) => JSON.stringify({ ...l, proveedor: 'anthropic', usd: 0.01 })).join('\n') + '\n');
    const [t] = tareasMedidas(e.dir);
    assert.deepEqual([t.llamadas, t.tokens, Number(t.usd?.toFixed(2))], [3, 360, 0.03]);
    // La tarea ya terminada no se vuelve a contar
    assert.equal(estimar(e.dir, { tareas: lista(1), env: { FRAGUA_HOME: e.home } }).tareas, 0);
    assert.equal(estimar(e.dir, { tareas: lista(3), env: { FRAGUA_HOME: e.home } }).propias, 1);
  });

  test('una tarea que no escribe código no llama a ningún modelo y no cuenta', () => {
    const cwd = carpeta('fragua-est-');
    fs.mkdirSync(path.join(cwd, '.sdd'));
    assert.equal(estimar(cwd, { tareas: [...lista(1), { id: 'D1', agente: 'documentador' }], env: { FRAGUA_HOME: cwd } }).tareas, 1);
  });

  test('aprobar la enseña antes de pedir la firma, también con --detalle', () => {
    const e = escenario({ mutacion: 'no' });
    // Sin terminal la firma se rechaza, pero lo que la persona lee antes ya está escrito
    const estado = path.join(e.dir, '.sdd', 'estado.json');
    fs.writeFileSync(estado, JSON.stringify({ ...JSON.parse(fs.readFileSync(estado, 'utf8')), spec_aprobado: false }));
    const aprobar = (/** @type {string[]} */ ...a) => {
      const r = spawnSync(process.execPath, [CLI, 'aprobar', 'spec', '--tasks', 'tareas.json', ...a], { cwd: e.dir, encoding: 'utf8', env: { ...process.env, FRAGUA_HOME: e.home, FORGE_HOME: e.home, FRAGUA_LLM_PROVIDER: 'stub', FORGE_LLM_PROVIDER: 'stub' } });
      return { codigo: r.status, salida: r.stdout + r.stderr };
    };
    const corta = aprobar();
    assert.notEqual(corta.codigo, 0);
    assert.match(corta.salida, /Estimación, no es un precio: 1 tarea, .*Desglose: fragua aprobar spec --detalle/);
    assert.doesNotMatch(corta.salida, /De dónde sale/);
    assert.match(aprobar('--detalle').salida, /De dónde sale/);
  });
});
