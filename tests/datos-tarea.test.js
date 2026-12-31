// @ts-check
/**
 * E3-01: cada tarea guarda como datos sus archivos, la sección del plan que cita, qué provee y qué consume.
 * Sin modelos, sin red.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { leerDatosDeTarea } from '../core/datos-tarea.js';
import { normalizarTareas } from '../core/tareas.js';
import { diferenciasDeEjecucion, leerEjecucion } from '../core/aprobacion-ejecucion.js';

const MD = '## T001 — Suma\r\n**Archivos:** `src/suma.js` (CREAR)\r\nImplementa suma.\r\n';
const SIN_DATOS = { tareas: { T001: { estado: 'pendiente', agente: 'tester', modelo: 'sonnet', depende_de: [], cubre_cas: ['CA-001-01'] } } };

describe('E3-01: lectura de los datos', () => {
  test('los cuatro campos se leen y se normalizan', () => {
    const r = leerDatosDeTarea({
      archivos: ['./src/suma.js', 'src\\util\\**', 'src/suma.js'],
      seccion_plan: '## 8. Contratos de API',
      provee: [' sumar() ', 'sumar()'],
      consume: ['tipo Numero'],
    });
    assert.deepEqual(r, { datos: { archivos: ['src/suma.js', 'src/util/**'], seccion_plan: '8. Contratos de API', provee: ['sumar()'], consume: ['tipo Numero'] }, errores: [] });
  });

  test('ausentes, nulos o vacíos: nada y sin errores', () => {
    for (const t of [{}, null, undefined, { archivos: [], seccion_plan: '', provee: null, consume: [] }]) {
      assert.deepEqual(leerDatosDeTarea(t), { datos: {}, errores: [] });
    }
  });

  test('un valor mal formado no entra y se dice cuál', () => {
    const r = leerDatosDeTarea({ archivos: ['../fuera.js', '/etc/x', 'C:\\x', 'src/ok.js'], seccion_plan: 8, provee: 'sumar', consume: [3] });
    assert.deepEqual(r.datos, { archivos: ['src/ok.js'] });
    assert.equal(r.errores.length, 6, r.errores.join('\n'));
    for (const campo of ['archivos', 'seccion_plan', 'provee', 'consume']) assert.ok(r.errores.some((e) => e.startsWith(`${campo}:`)), campo);
  });
});

describe('E3-01: los datos viajan con la tarea', () => {
  test('una lista sin esos campos da la tarea de hoy, byte a byte (aunque tareas.md tenga **Archivos:**)', () => {
    const esperado = '[{"id":"T001","agente":"tester","modelo":"sonnet","prompt":"## T001 — Suma\\r\\n**Archivos:** `src/suma.js` (CREAR)\\r\\nImplementa suma.","dependencias":[],"cubre_cas":["CA-001-01"]}]';
    assert.equal(JSON.stringify(normalizarTareas(SIN_DATOS, MD)), esperado);
  });

  test('una lista con los campos los entrega en la tarea', () => {
    const raw = { tareas: { T001: { ...SIN_DATOS.tareas.T001, archivos: ['src/suma.js'], seccion_plan: '8. Contratos', provee: ['sumar'], consume: ['Numero'] } } };
    const [t] = normalizarTareas(raw, MD);
    assert.deepEqual([t.archivos, t.seccion_plan, t.provee, t.consume], [['src/suma.js'], '8. Contratos', ['sumar'], ['Numero']]);
  });

  test('la huella de la aprobación cubre los datos: cambiarlos la invalida', () => {
    const dir = mkdtempSync(join(tmpdir(), 'datos-tarea-'));
    try {
      const spec = join(dir, '.sdd', 'especificaciones', 's1');
      mkdirSync(spec, { recursive: true });
      writeFileSync(join(dir, '.sdd', 'estado.json'), JSON.stringify({ spec_activa: 's1' }));
      const escribir = (/** @type {object} */ extra) => writeFileSync(join(spec, '.estado-tareas.json'), JSON.stringify({ tareas: { T001: { ...SIN_DATOS.tareas.T001, ...extra } } }));
      escribir({ archivos: ['src/suma.js'] });
      const antes = leerEjecucion(dir).huella;
      escribir({ archivos: ['src/suma.js', 'secreto.txt'] });
      assert.deepEqual(diferenciasDeEjecucion(antes, leerEjecucion(dir).huella), ['la tarea T001 (cambiada)']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('E3-01: plantillas', () => {
  test('la plantilla de tareas pide los cuatro datos y la del plan dice cómo se cita una sección', () => {
    const tareas = readFileSync(new URL('../plantillas/tareas.md', import.meta.url), 'utf8');
    for (const marca of ['**Archivos:**', '**Sección del plan:**', '**Provee:**', '**Consume:**', '`archivos`', '`seccion_plan`', '`provee`', '`consume`']) assert.ok(tareas.includes(marca), marca);
    const plan = readFileSync(new URL('../plantillas/plan.md', import.meta.url), 'utf8');
    assert.match(plan, /seccion_plan/);
  });
});
