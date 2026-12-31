// @ts-check
/** Spec 2026-12-23-identidad-y-dependencias (borrador), CA-001-05: qué hace `resume` con cada tarea, caso a caso y sin disco. */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { planDeReanudacion } from '../core/plan-de-reanudacion.js';

const t = (id, agente = 'tester') => ({ id, agente });
/** @param {any} f */
const plan = (f) => {
  const p = planDeReanudacion({
    lista: [], cerradas: [], sesion: null, punto: () => 'revision', escribeCodigo: (x) => x.agente !== 'arquitecto',
    ...f, sucesos: new Map(Object.entries(f.sucesos ?? {}).map(([id, estado]) => [id, { estado, ...(estado === 'en_revision' ? { motivo: 'iteraciones' } : {}) }])),
  });
  return { ...p, ejecutar: p.ejecutar.map((x) => x.id), enRevision: p.enRevision.map((x) => x.taskId), rechazadas: p.rechazadas.map((x) => `${x.id}:${x.porque}`), pendientes: p.pendientes.map((x) => x.id) };
};
const deLista = (...ids) => ({ origen: 'lista', tareas: ids.map((id) => t(id)) });
const deTasks = (...ids) => ({ origen: 'tasks', tareas: ids.map((id) => t(id)) });
const T123 = [t('T1'), t('T2'), t('T3')];
const T2enRevision = { T1: 'completada', T2: 'en_revision' };

/** @type {[string, any, any][]} */
const CASOS = [
  ['sin empezar, fallida y cortada: se ejecutan', { lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'fallida', T2: 'en_progreso' } }, { ejecutar: ['T1', 'T2', 'T3'] }],
  ['completada: no se toca', { lista: [t('T1')], sesion: deLista('T1'), sucesos: { T1: 'completada' } }, { ejecutar: [], sinEmpezar: [] }],
  ['abortada: no se retoma', { lista: [t('T1')], sesion: deLista('T1'), sucesos: { T1: 'omitida' } }, { ejecutar: [] }],
  ['en revisión sin decisión: se relanza lo fallido y no se empieza nada nuevo, que se nombra', { lista: [...T123, t('T4')], sesion: deLista('T1', 'T2', 'T3', 'T4'), sucesos: { ...T2enRevision, T3: 'fallida' } }, { ejecutar: ['T3'], enRevision: ['T2'], enEspera: ['T4'] }],
  ['continuar: la decidida y lo pendiente', { decision: 'continuar', lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: T2enRevision }, { ejecutar: ['T2', 'T3'], aplicar: ['T2'], enRevision: [] }],
  ['abortar: solo la decidida', { decision: 'abortar', lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: T2enRevision }, { ejecutar: ['T2'], aplicar: ['T2'], enEspera: ['T3'] }],
  ['dos en revisión: la decisión vale para las dos', { decision: 'abortar', lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'en_revision', T2: 'en_revision' } }, { aplicar: ['T1', 'T2'], enEspera: ['T3'] }],
  ['dos en revisión con --tarea: la otra sigue esperando y no se empieza nada nuevo', { decision: 'continuar', tarea: 'T1', lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'en_revision', T2: 'en_revision' } }, { ejecutar: ['T1'], enRevision: ['T2'], enEspera: ['T3'] }],
  ['--tarea que no espera nada', { decision: 'continuar', tarea: 'T9', lista: T123, sesion: deLista('T1', 'T2'), sucesos: T2enRevision }, { rechazo: 'tarea_desconocida', ejecutar: [] }],
  ['decisión sin nada en revisión', { decision: 'continuar', lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'fallida' } }, { rechazo: 'nada_que_decidir', ejecutar: [] }],
  ['en revisión y cerrada a mano en la lista: ya no espera', { lista: [t('T3')], cerradas: ['T2'], sesion: deLista('T1', 'T2', 'T3'), sucesos: T2enRevision }, { enRevision: [], cerradasAMano: ['T2'], ejecutar: ['T3'] }],
  ['retirada de la lista y en revisión: la decisión se aplica', { decision: 'continuar', lista: [t('T3')], sesion: deLista('T2', 'T3'), sucesos: { T2: 'en_revision' } }, { ejecutar: ['T2', 'T3'].sort(), aplicar: ['T2'] }],
  ['retirada de la lista y fallida o sin empezar: se nombra', { lista: [t('T3')], sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'fallida' } }, { ejecutar: ['T3'], retiradas: ['T1', 'T2'] }],
  ['de --tasks y ajena a la lista: se retoma, y lo de la lista solo se nombra', { lista: [t('T1')], sesion: deTasks('X1'), sucesos: {} }, { ejecutar: ['X1'], fuera: ['T1'], retiradas: [] }],
  ['sesión sin origen anotado: no se retira nada', { lista: [t('T1')], sesion: { origen: null, tareas: [t('T1'), t('T2')] }, sucesos: {} }, { ejecutar: ['T1', 'T2'], retiradas: [] }],
  ['sin sesión vigente: la lista', { lista: T123, sucesos: {} }, { ejecutar: ['T1', 'T2', 'T3'] }],
  ['pedida en otra sesión y sin empezar: se nombra', { lista: [], sesion: deTasks('X2'), anteriores: ['X1', 'X2'], sucesos: { X2: 'completada' } }, { ejecutar: [], olvidadas: ['X1'] }],
  ['sin definición en ningún sitio: se nombra', { lista: [], sesion: deTasks(), sucesos: { X1: 'fallida' } }, { ejecutar: [], sinDefinicion: ['X1'] }],
  ['punto en otra sesión: continuar se rechaza', { decision: 'continuar', punto: () => 'otra_sesion', sesion: deTasks('X1'), sucesos: { X1: 'en_revision' } }, { rechazadas: ['X1:otra_sesion'], enRevision: ['X1'], ejecutar: [] }],
  ['punto en otra sesión: abortar la descarta', { decision: 'abortar', punto: () => 'otra_sesion', sesion: deTasks('X1'), sucesos: { X1: 'en_revision' } }, { omitir: ['X1'], enRevision: [], ejecutar: [] }],
  ['una de otra sesión no impide decidir la de esta', { decision: 'continuar', punto: (id) => (id === 'X1' ? 'otra_sesion' : 'revision'), sesion: deTasks('X1', 'X2'), sucesos: { X1: 'en_revision', X2: 'en_revision' } }, { rechazadas: ['X1:otra_sesion'], ejecutar: ['X2'] }],
  ['parada antes de empezar: continuar empieza de cero', { decision: 'continuar', punto: () => null, sesion: deLista('T1'), lista: [t('T1')], sucesos: { T1: 'en_revision' } }, { aplicar: [], ejecutar: ['T1'] }],
  ['parada antes de empezar: aceptar se rechaza', { decision: 'aceptar', punto: () => null, sesion: deLista('T1'), lista: [t('T1')], sucesos: { T1: 'en_revision' } }, { rechazadas: ['T1:nada_construido'], ejecutar: [] }],
  ['parada antes de empezar: abortar no la construye', { decision: 'abortar', punto: () => null, sesion: deLista('T1'), lista: [t('T1')], sucesos: { T1: 'en_revision' } }, { omitir: ['T1'], ejecutar: [] }],
  ['cortada a medias: se puede abortar', { decision: 'abortar', punto: () => 'a_medias', lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'en_progreso' } }, { omitir: ['T1'], ejecutar: [], enEspera: ['T2', 'T3'] }],
  ['cortada al ir a pausarla: abortar la decide el ciclo', { decision: 'abortar', lista: [t('T1')], sesion: deLista('T1'), sucesos: { T1: 'en_progreso' } }, { aplicar: ['T1'], omitir: [], ejecutar: ['T1'] }],
  ['cortada a medias: continuar y aceptar no se aplican', { decision: 'aceptar', punto: () => 'a_medias', lista: [t('T1')], sesion: deLista('T1'), sucesos: { T1: 'en_progreso' } }, { rechazo: 'cortada', ejecutar: [] }],
  ['una en revisión y otra cortada: abortar decide la que espera, y nombrada, la cortada', { decision: 'abortar', punto: (id) => (id === 'T1' ? 'a_medias' : 'revision'), lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'en_progreso', T2: 'en_revision' } }, { aplicar: ['T2'], omitir: [], enEspera: ['T1', 'T3'] }],
  ['cortada y nombrada con --tarea: se aborta esa', { decision: 'abortar', tarea: 'T1', punto: (id) => (id === 'T1' ? 'a_medias' : 'revision'), lista: T123, sesion: deLista('T1', 'T2', 'T3'), sucesos: { T1: 'en_progreso', T2: 'en_revision' } }, { aplicar: [], omitir: ['T1'], enRevision: ['T2'] }],
  ['abortada con restos de un intento cortado: se puede volver a abortar para restaurar', { decision: 'abortar', restos: ['T1'], punto: () => 'a_medias', lista: [t('T1')], sesion: deLista('T1'), sucesos: { T1: 'omitida' } }, { omitir: ['T1'], ejecutar: [] }],
  ['agente que no escribe código: continuar se rechaza', { decision: 'continuar', punto: () => null, sesion: deLista('T1'), lista: [t('T1', 'arquitecto')], sucesos: { T1: 'en_revision' } }, { rechazadas: ['T1:no_escribe_codigo'] }],
];

describe('plan de reanudación', () => {
  for (const [nombre, f, esperado] of CASOS) {
    test(nombre, () => {
      const p = /** @type {any} */ (plan(f));
      for (const [k, v] of Object.entries(esperado)) assert.deepEqual(Array.isArray(p[k]) ? [...p[k]].sort() : p[k], Array.isArray(v) ? [...v].sort() : v, k);
    });
  }
  test('manda la definición de la sesión si vino de --tasks, y la de la lista si no', () => {
    const f = (origen) => planDeReanudacion({ sucesos: new Map(), lista: [{ id: 'T1', de: 'lista' }], cerradas: [], sesion: { origen, tareas: [{ id: 'T1', de: 'sesion' }] }, punto: () => null, escribeCodigo: () => true });
    assert.equal(f('tasks').ejecutar[0].de, 'sesion');
    assert.equal(f('lista').ejecutar[0].de, 'lista');
  });
  // En cualquier combinación, ninguna tarea abierta desaparece del informe ni se ejecuta sin que toque
  test('todas las combinaciones: cada tarea abierta se ejecuta o se nombra, y solo se ejecuta lo permitido', () => {
    const estados = [undefined, 'fallida', 'en_progreso', 'en_revision', 'completada', 'omitida'];
    const sitios = ['abierta', 'cerrada', 'ausente'];
    let n = 0;
    for (const origen of ['lista', 'tasks', null]) for (const decision of [undefined, 'continuar', 'aceptar', 'abortar']) for (const pt of ['revision', 'a_medias', 'otra_sesion', null])
      for (const e1 of estados) for (const e2 of estados) for (const s1 of sitios) for (const s2 of sitios) for (const enSesion of [true, false]) {
        const sitio = { A: s1, B: s2 };
        const sucesos = new Map(Object.entries({ A: e1, B: e2 }).filter(([, e]) => e).map(([id, estado]) => [id, { estado: String(estado) }]));
        const p = planDeReanudacion({
          decision, sucesos, lista: ['A', 'B'].filter((id) => sitio[id] === 'abierta').map((id) => t(id)), cerradas: ['A', 'B'].filter((id) => sitio[id] === 'cerrada'),
          sesion: enSesion ? { origen: /** @type {any} */ (origen), tareas: [t('A'), t('B')] } : null, punto: () => /** @type {any} */ (pt), escribeCodigo: () => true,
        });
        n++;
        if (p.rechazo) { assert.deepEqual([p.ejecutar, p.omitir], [[], []]); continue; }
        const ejecuta = p.ejecutar.map((x) => x.id);
        for (const id of ['A', 'B']) {
          const estado = sucesos.get(id)?.estado;
          const caso = JSON.stringify({ origen, decision, pt, e1, e2, s1, s2, enSesion, id });
          if (sitio[id] === 'cerrada' || estado === 'completada' || estado === 'omitida') { assert.ok(!ejecuta.includes(id) && !p.omitir.includes(id), caso); continue; }
          if (estado === undefined && sitio[id] === 'ausente' && !enSesion) continue; // nadie la pidió
          const nombrada = [...p.omitir, ...p.enRevision.map((x) => x.taskId), ...p.sinDefinicion, ...p.enEspera, ...p.retiradas, ...p.fuera].includes(id);
          assert.ok(ejecuta.includes(id) || nombrada, `sin atender ni nombrar: ${caso}`);
          if (estado === 'en_revision' && !decision) assert.ok(!ejecuta.includes(id), caso);
          if (decision === 'abortar' && ejecuta.includes(id)) assert.ok(p.aplicar.includes(id), `abortar la pondría en marcha: ${caso}`);
        }
        if (p.enRevision.length > 0) assert.ok(ejecuta.every((id) => sucesos.has(id)), 'empieza algo nuevo con una decisión pendiente');
      }
    assert.ok(n > 30_000, String(n));
  });
});
