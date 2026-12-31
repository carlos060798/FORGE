// @ts-check
/**
 * E1-02 (plan Fragua 2.0, puerta P2): ninguna llamada a un modelo queda fuera del libro de costes y del tope.
 * Con el ciclo verificado, las tareas que no son de código las ejecuta el orquestador; antes iban sin libro
 * (`libro: motor ? undefined : …` en core/engine-cli.js) y su gasto no contaba ni las paraba el tope.
 */
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { POR_DEFECTO } from '../core/ciclo/config.js';
import { CicloVerificado, dirMotorBase, nuevaSesion } from '../core/ciclo/index.js';
import { EventLog } from '../core/event-log.js';
import { ejecutar, escenario, lineas, matarPendientes } from './fixtures/ciclo-guionizado.mjs';
import { sesionSellada } from '../core/ciclo/sello.js';

import { LibroDeGasto } from '../core/ciclo/diario.js';
import { ErrorConsumo, ErrorSinTope, libroSobreGasto } from '../core/libro-costos.js';
import { tablaPorToken } from '../core/precios.js';

const MODELO = Object.keys(tablaPorToken().anthropic)[0];

function gasto() {
  return new LibroDeGasto(join(mkdtempSync(join(tmpdir(), 'fragua-libro-')), '.sdd', 'motor', 'r1'));
}

describe('libroSobreGasto: el libro del ciclo visto como libro de sesión', () => {
  test('cada llamada se anota en el libro del ciclo y el tope la para', () => {
    const g = gasto();
    const libro = libroSobreGasto(g, { tope_usd: 0.01 });
    assert.equal(libro.puedeLlamar(), true);
    libro.registrar({ proveedor: 'anthropic', modelo: MODELO, inputTokens: 100_000, outputTokens: 100_000 });
    assert.equal(g.total().llamadas, 1, 'quedó en gasto.jsonl');
    assert.ok(g.total().usd > 0.01);
    assert.equal(libro.puedeLlamar(), false, 'con el tope alcanzado no se inicia otra');
    assert.equal(libro.presupuesto.estado, 'agotado');
  });

  test('lo gastado por el ciclo cuenta para el mismo tope', () => {
    const g = gasto();
    g.anotar({ taskId: 'T1', usd: 5, inputTokens: 1, outputTokens: 1 });
    assert.equal(libroSobreGasto(g, { tope_usd: 2 }).puedeLlamar(), false);
  });

  test('un consumo no informado lanza ErrorConsumo y no anota nada', () => {
    const g = gasto();
    const libro = libroSobreGasto(g, { tope_usd: 2 });
    assert.throws(() => libro.registrar({ proveedor: 'anthropic', modelo: MODELO, inputTokens: NaN, outputTokens: 1 }), ErrorConsumo);
    assert.equal(g.total().llamadas, 0);
  });

  test('una llamada cancelada por tiempo anota su estimación', () => {
    const g = gasto();
    libroSobreGasto(g, { tope_usd: 2 }).registrarAbortada({ abortada: true, tokensEstimados: 1000, proveedor: 'anthropic', modelo: MODELO });
    assert.equal(g.total().llamadas, 1);
  });

  test('sin tope válido no se construye', () => {
    assert.throws(() => libroSobreGasto(gasto(), { tope_usd: NaN }), ErrorSinTope);
  });
});

test('engine-cli: con el ciclo verificado el orquestador también recibe un libro', () => {
  const fuente = readFileSync(new URL('../core/engine-cli.js', import.meta.url), 'utf8');
  assert.doesNotMatch(fuente, /libro\s*[:=]\s*motor\s*\?\s*undefined/, 'ninguna rama deja al orquestador sin libro');
  assert.match(fuente, /libroSobreGasto\(/);
});

// ── P2 como la define el plan: contar llamadas contra anotaciones, en todas las rutas ───────────────────────

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const bloqueJson = (o) => '```json\n' + JSON.stringify(o) + '\n```';

/** Ciclo completo guionizado: plan, pruebas, turnos con compactación y revisión. @param {{ cortes?: number }} [o] */
async function cicloContado({ cortes = 0 } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'fragua-p2-'));
  mkdirSync(join(cwd, 'src'), { recursive: true });
  mkdirSync(join(cwd, '.sdd', 'motor'), { recursive: true });
  writeFileSync(join(cwd, '.sdd', 'motor', 'sesion.json'), JSON.stringify(sesionSellada({ runId: 'r1', modo: 'ciclo', creada: '2026-10-09T00:00:00Z' })));
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'p', type: 'module', scripts: { test: 'node --test' } }));
  writeFileSync(join(cwd, 'src', 'grande.js'), 'export const x = 1;\n'.repeat(600));

  const hechas = { llamar: 0, conversar: 0, resumenes: 0, revisiones: 0 };
  const consumo = { inputTokens: 100, outputTokens: 10, modelo: MODELO, proveedor: 'anthropic' };
  let n = 0;
  const uso = (nombre, entrada) => ({ contenido: [{ tipo: 'uso_herramienta', id: `u${++n}`, nombre, entrada }] });
  const leer = () => uso('leer_archivo', { ruta: 'src/grande.js' });
  const turnos = [leer(), leer(), leer(), uso('editar', { ruta: 'src/nuevo.js', contenido: 'export const n = 1;\n' }), { contenido: [{ tipo: 'texto', texto: 'He terminado.' }] }];
  const ejecuciones = [{ exitCode: 1, stdout: '# fail 1\n' }, { exitCode: 0, stdout: '# pass 1\n' }];
  let quedanCortes = cortes;

  const ciclo = new CicloVerificado(/** @type {any} */ ({
    cwd, runId: 'r1', testCmd: 'npm test',
    config: {
      ...POR_DEFECTO,
      motor: { ...POR_DEFECTO.motor, grafo: 'propio', mutacion: 'no', implementador: 'turnos', compactacion_umbral_bytes: 8000, compactacion_conservar_turnos: 1 },
      revision: { ...POR_DEFECTO.revision, modo: 'informar' },
    },
    log: { append: () => {} },
    aliasDe: () => 'sonnet',
    llamar: async (p) => {
      hechas.llamar++;
      if (p.agente === 'arquitecto') return { ok: true, output: '{"pasos":["crear"],"archivosObjetivo":["src/nuevo.js"]}', ...consumo };
      if (p.agente === 'tester') return { ok: true, output: bloqueJson({ archivos: [{ ruta: 'tests/n.test.js', contenido: "import '../src/nuevo.js';\n" }] }), ...consumo };
      hechas.revisiones++;
      return { ok: true, output: bloqueJson({ hallazgos: [] }), ...consumo };
    },
    admiteHerramientas: () => true,
    conversar: async (p) => {
      hechas.conversar++;
      if (p.herramientas.length === 0) { hechas.resumenes++; return { ok: true, stopReason: 'fin', contenido: [{ tipo: 'texto', texto: 'Resumen.' }], ...consumo }; }
      // Un intento cortado por tiempo y repetido: se anota la estimación del cortado además de la respuesta
      const cortado = quedanCortes > 0 ? (quedanCortes--, { tokensEstimadosCancelados: 500, intentosCancelados: 1 }) : {};
      const paso = turnos.shift();
      return { ok: true, stopReason: paso.contenido[0].tipo === 'uso_herramienta' ? 'herramientas' : 'fin', ...paso, ...consumo, ...cortado };
    },
    runner: { test: async () => ({ stdout: '', stderr: '', timedOut: false, infraError: false, durationMs: 1, ...ejecuciones.shift() }) },
  }));
  const r = await ciclo.ejecutar({ id: 'T1', agente: 'desarrollador-backend', prompt: 'Crea n', archivos: ['src/'] });
  const lineas = readFileSync(join(cwd, '.sdd', 'motor', 'r1', 'gasto.jsonl'), 'utf8').split('\n').filter(Boolean);
  return { r, hechas, lineas };
}

describe('P2: tantas anotaciones como llamadas', () => {
  test('plan, pruebas, turnos, resumen de compactación y revisión quedan en gasto.jsonl', async () => {
    const { r, hechas, lineas } = await cicloContado();
    assert.equal(r.estado.resultado, 'exito');
    assert.ok(hechas.resumenes >= 1, 'el guion tiene que pasar por la compactación');
    assert.ok(hechas.revisiones >= 1, 'y por la revisión');
    assert.equal(lineas.length, hechas.llamar + hechas.conversar);
  });

  test('un intento cancelado por tiempo suma su propia anotación estimada', async () => {
    const { hechas, lineas } = await cicloContado({ cortes: 1 });
    assert.equal(lineas.length, hechas.llamar + hechas.conversar + 1);
    assert.equal(lineas.filter((l) => JSON.parse(l).estimado === true).length, 1);
  });

  test('no hay otra ruta a un modelo: cada punto que llama está en esta lista', () => {
    /** Archivo → cuántas llamadas contiene, y quién las anota. Una ruta nueva obliga a añadirla aquí y arriba. */
    const RUTAS = {
      'core/agent-registry.js': 2, // adaptador de los dos de abajo: no anota por sí mismo
      'core/ciclo/index.js': 2, // conversar: _conversador anota en gasto.jsonl
      'core/ciclo/turnos.js': 2, // deps.conversar, que es ese _conversador
      'core/ciclo/nodos.js': 1, // deps.llamar, que es _llamador y anota
      'cli/comandos/doctor.js': 1, // la llamada de prueba: libro.registrar
    };
    /** @type {Record<string, number>} */ const halladas = {};
    for (const raiz of ['core', 'cli', 'ui', 'utils', 'guardian']) {
      for (const f of readdirSync(join(RAIZ, raiz), { recursive: true })) {
        const ruta = `${raiz}/${String(f).replaceAll('\\', '/')}`;
        if (!/\.m?js$/.test(ruta) || ruta.startsWith('core/llm-providers/')) continue;
        const codigo = readFileSync(join(RAIZ, ruta), 'utf8').split(/\r?\n/).filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
        const n = (codigo.match(/(\.complete|\.conversar|deps\.llamar)\(/g) ?? []).length;
        if (n) halladas[ruta] = n;
      }
    }
    assert.deepEqual(halladas, RUTAS);
  });
});

describe('E1-02: `resume` pasa el libro del ciclo al orquestador', () => {
  afterEach(() => matarPendientes());
  test('con el tope de la sesión ya alcanzado no inicia la tarea', async () => {
    const e = escenario({ mutacion: 'no' });
    // La sesión va sellada con la clave del usuario: la misma que verá el proceso
    const antes = process.env.FRAGUA_HOME;
    process.env.FRAGUA_HOME = e.home;
    const sesion = nuevaSesion(e.dir);
    if (antes === undefined) delete process.env.FRAGUA_HOME; else process.env.FRAGUA_HOME = antes;
    const dir = join(dirMotorBase(e.dir), sesion.runId);
    new LibroDeGasto(dir).anotar({ taskId: 'T0', usd: 1000, inputTokens: 1, outputTokens: 1, proveedor: 'anthropic' });
    writeFileSync(join(dir, 'tareas.json'), readFileSync(join(e.dir, 'tareas.json'), 'utf8'));
    new EventLog(join(e.dir, '.sdd')).append('task_failed', { taskId: 'T1', error: 'corte' }, { taskId: 'T1' });
    const r = await ejecutar(e, ['resume']);
    assert.match(r.salida, /tope de gasto[^]*Mientras no decidas, no se gasta nada/);
    assert.equal(lineas(e.llamadas).length, 0, r.salida);
  });
});
