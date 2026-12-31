// @ts-check
/**
 * Spec 2026-12-28-beta4-tanda-2 (borrador), CA-001-01 a CA-001-04: cerrar tras volver a firmar, avance desde lo anotado y
 * abortar sin firma ni proveedor. Con el proveedor de pruebas y el Docker falso.
 */
import './helpers-sin-residuos.js';
import "./helpers-como-persona.js";
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ejecutar, escenario, estadoDeTarea, lineas, reglas } from './fixtures/ciclo-guionizado.mjs';
import { aprobarConIdentidad, hashDeArchivo } from '../core/aprobaciones-identidad.js';
import { evidenciaPara } from '../core/evidencia/etapas.js';
import { estadoCambio } from '../core/estado-local.js';

const QUIEN = { email: 'dueno@ejemplo.test', nombre: 'Dueño', usuarioSO: 'dueno' };
const agente = 'desarrollador-backend';
const LISTA = [{ id: 'T1', agente, prompt: 'Implementa suma(a, b) y esPar(n) en src/suma.js' }];
const poner = (e, archivo, texto) => writeFileSync(join(e.dir, ...archivo.split('/')), texto);
const lista = (e, tareas) => poner(e, '.sdd/estado-tareas.json', JSON.stringify({ tareas }));
const llamadas = (e) => lineas(e.llamadas).length;
const estadoDe = (e) => JSON.parse(readFileSync(join(e.dir, '.sdd', 'estado.json'), 'utf8'));
const usarHome = (e) => { process.env.FORGE_HOME = e.home; process.env.FRAGUA_HOME = e.home; };

/** La persona firma en su terminal; `valen` es lo que contesta sobre las tareas terminadas. */
async function firmar(e, valen) {
  usarHome(e);
  const pantalla = [];
  const artefacto = '.sdd/especificaciones/s1/spec.md';
  await aprobarConIdentidad({
    cwd: e.dir, env: { ...process.env, FRAGUA_LLM_PROVIDER: 'stub', FORGE_LLM_PROVIDER: 'stub' }, tipo: 'spec', id: 's1', artefacto,
    sha256: String(hashDeArchivo(e.dir, join(e.dir, ...artefacto.split('/')))), stdin: { isTTY: true }, stdout: { isTTY: true }, identidad: () => QUIEN,
    escribir: (t) => pantalla.push(t),
    leerLinea: async (p) => (/siguen valiendo/.test(p) ? String(valen) : /código: ([A-Z0-9]{6})/.exec(pantalla.join(''))?.[1] ?? ''),
  });
  return pantalla.join('');
}

/** Un proyecto con su lista, firmado, y la tarea T1 ya terminada por el ciclo. */
async function conT1Terminada() {
  const e = escenario({ mutacion: 'no' });
  lista(e, LISTA);
  await firmar(e, '');
  const r = await ejecutar(e, ['run']);
  assert.equal(r.codigo, 0, r.salida);
  return e;
}

describe('CA-001-01: volver a firmar y cerrar', () => {
  test('cambiar otra cosa, firmar y confirmar T1: step done pasa sin --force', async () => {
    const e = await conT1Terminada();
    const config = join(e.dir, '.sdd', 'sdd.config.yaml');
    writeFileSync(config, readFileSync(config, 'utf8').replace('motor:\n', 'motor:\n  max_iteraciones: 6\n'));
    const antes = llamadas(e);
    const pantalla = await firmar(e, 'T1');
    assert.match(pantalla, /T1/);
    const r = await ejecutar(e, ['step', 'done'], { real: true });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(llamadas(e), antes);
    const listaEnDisco = readFileSync(join(e.dir, '.sdd', 'estado-tareas.json'), 'utf8');
    assert.doesNotMatch(listaEnDisco, /completada/);
  });

  test('sin una respuesta explícita no se firma', async () => {
    const e = await conT1Terminada();
    const registro = () => readFileSync(join(e.dir, '.sdd', 'aprobaciones.jsonl'), 'utf8');
    const antes = registro();
    await assert.rejects(firmar(e, ''), /todas|ninguna/);
    await assert.rejects(firmar(e, 'T9'), /T9/);
    assert.equal(registro(), antes);
  });
});

describe('CA-001-02: lo que cambió o ya no vale', () => {
  test('T1 cambiada: no se ofrece, no cierra, dice cómo rehacerla y run la repite', async () => {
    const e = await conT1Terminada();
    lista(e, [{ ...LISTA[0], prompt: 'Implementa además restar(a, b) en src/suma.js' }]);
    const pantalla = await firmar(e, 'todas');
    assert.match(pantalla, /cambiaron[\s\S]*T1/);
    const r = evidenciaPara(e.dir, estadoDe(e), 'done');
    assert.equal(r.ok, false);
    assert.match(/** @type {any} */ (r).motivo, /T1[^.]*cambió[\s\S]*fragua run/);
    const antes = llamadas(e);
    const run = await ejecutar(e, ['run']);
    assert.ok(llamadas(e) > antes, run.salida);
    assert.doesNotMatch(run.salida, /no se han repetido: T1/);
  });

  test('«ninguna»: la tarea se repite', async () => {
    const e = await conT1Terminada();
    await firmar(e, 'ninguna');
    const r = evidenciaPara(e.dir, estadoDe(e), 'done');
    assert.equal(r.ok, false);
    assert.match(/** @type {any} */ (r).motivo, /T1[\s\S]*fragua run/);
    const antes = llamadas(e);
    const run = await ejecutar(e, ['run']);
    assert.ok(llamadas(e) > antes, run.salida);
  });
});

describe('CA-001-03: el estado muestra lo terminado y por qué no se cierra', () => {
  test('se ve terminada sin escribirlo en la lista; con la definición cambiada, no', async () => {
    const e = await conT1Terminada();
    let r = await ejecutar(e, ['status'], { real: true });
    assert.match(r.salida, /Tareas:\s+1 de 1 terminadas/);
    lista(e, [{ ...LISTA[0], prompt: 'otra cosa distinta' }]);
    await firmar(e, '');
    r = await ejecutar(e, ['status'], { real: true });
    assert.match(r.salida, /Tareas:\s+0 de 1 terminadas/);
    assert.match(r.salida, /Para cerrar falta:[\s\S]*T1[^\n]*cambió/);
  });
});

describe('CA-001-04: abortar sin firma ni proveedor vigentes', () => {
  test('restaura los archivos sin ninguna llamada', async () => {
    const e = escenario({ mutacion: 'no' });
    const json = (o) => '```json\n' + JSON.stringify(o) + '\n```';
    writeFileSync(e.guion, JSON.stringify({ completar: reglas({ implementador: { salida: json({ archivos: [{ ruta: 'src/suma.js', contenido: 'export const suma = () => 0;\nexport const esPar = () => false;\n' }] }) } }), registro: e.llamadas }));
    let r = await ejecutar(e, ['run', '--tasks', 'tareas.json']);
    assert.equal(r.codigo, 3, r.salida);
    assert.ok(existsSync(join(e.dir, 'src', 'suma.js')));
    poner(e, '.sdd/especificaciones/s1/spec.md', '# cambiada después de firmar\n');
    const antes = llamadas(e);
    r = await ejecutar(e, ['resume', '--decision', 'abortar'], { env: { FORGE_LLM_PROVIDER: '', FRAGUA_LLM_PROVIDER: '' } });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(llamadas(e), antes);
    assert.equal(existsSync(join(e.dir, 'src', 'suma.js')), false, r.salida);
    assert.equal(estadoDeTarea(e), 'omitida');
    usarHome(e);
    assert.notEqual((await estadoCambio(e.dir)).siguiente.accion, 'decidir_revision');
  });
});
