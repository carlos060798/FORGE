// @ts-check
/**
 * Implementador por turnos con cualquier proveedor que converse con herramientas
 * (spec 2026-11-29-turnos-multiproveedor, CA-T01 a CA-T06).
 *
 * El ciclo completo contra servidores falsos locales de OpenAI, Ollama y Gemini (tests/fixtures/proveedores/):
 * ninguna prueba llama a la red real ni necesita una clave. Prueba lo que el servidor falso reproduce, no el
 * servicio real: ningún proveedor distinto de Anthropic está probado aquí con un modelo real.
 */

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

import { AgentRegistry } from '../core/agent-registry.js';
import { POR_DEFECTO } from '../core/ciclo/config.js';
import { CicloVerificado, crearLlamador } from '../core/ciclo/index.js';
import { sesionSellada } from '../core/ciclo/sello.js';
import { GeminiProvider, OllamaProvider, OpenAIProvider, StubProvider } from '../core/llm-providers/index.js';
import * as errores from '../core/llm-providers/errores.js';
import { SALIDA, SALIDA_SIN_HERRAMIENTAS, exigirProveedorUsable } from '../core/engine-cli.js';
import { servidorFalso } from './fixtures/proveedores/servidor-falso.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MOTOR = join(RAIZ, 'core', 'engine-cli.js');
const CLAVE = 'sk-turnos-multiproveedor-0000';
const PASA = { exitCode: 0, stdout: '# tests 1\n# pass 1\n' };
const FALLA = { exitCode: 1, stdout: '# tests 1\n# fail 1\n' };
const PLAN = '{"pasos":["cambiar la constante"],"archivosObjetivo":["src/a.js"]}';
const PRUEBAS = '```json\n{"archivos":[{"ruta":"tests/a.test.js","contenido":"import \'../src/a.js\';\\n"}]}\n```';
const BLOQUE = '```json\n{"archivos":[{"ruta":"src/a.js","contenido":"export const a = 3;\\n"}]}\n```';
const TAREA = { id: 'T1', agente: 'desarrollador-backend', prompt: 'Cambia a a 2', archivos: ['src/a.js'] };
const EDICION = { ruta: 'src/a.js', contenido: 'export const a = 2;\n' };

/** Los tres proveedores con servidor falso: cómo se crean, qué traen los resultados de herramienta y cuánto cuesta. */
const PROVEEDORES = /** @type {{ nombre: 'openai'|'ollama'|'gemini', crear: (url: string) => any, resultados: (cuerpo: any) => { id: string|null, contenido: string }[], gratis: boolean }[]} */ ([
  {
    nombre: 'openai', gratis: false,
    crear: (url) => new OpenAIProvider({ api_key: CLAVE, base_url: url }),
    resultados: (c) => c.messages.filter((m) => m.role === 'tool').map((m) => ({ id: m.tool_call_id, contenido: String(m.content) })),
  },
  {
    nombre: 'ollama', gratis: true,
    crear: (url) => new OllamaProvider({ base_url: url }),
    resultados: (c) => c.messages.filter((m) => m.role === 'tool').map((m) => ({ id: null, contenido: String(m.content) })),
  },
  {
    nombre: 'gemini', gratis: false,
    crear: (url) => new GeminiProvider({ api_key: CLAVE, base_url: url }),
    resultados: (c) => c.contents.flatMap((x) => x.parts ?? []).filter((p) => p.functionResponse)
      .map((p) => ({ id: p.functionResponse.id ?? null, contenido: String(p.functionResponse.response?.output ?? p.functionResponse.response?.error) })),
  },
]);

/** Un proyecto y un ciclo por turnos cuyo proveedor es `proveedor` (servidor falso o el que se pase). */
function montarCon(proveedor, { ejecuciones = [], presupuesto = {}, implementador = 'turnos' } = /** @type {any} */ ({})) {
  const cwd = mkdtempSync(join(tmpdir(), 'forge-turnos-mp-'));
  mkdirSync(join(cwd, 'src'), { recursive: true });
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'p', type: 'module', scripts: { test: 'node --test' } }));
  writeFileSync(join(cwd, 'src', 'a.js'), 'export const a = 1;\n');
  mkdirSync(join(cwd, '.sdd', 'motor'), { recursive: true });
  writeFileSync(join(cwd, '.sdd', 'motor', 'sesion.json'), JSON.stringify(sesionSellada({ runId: 'r1', modo: 'ciclo', creada: '2026-11-29T00:00:00Z' })));
  const registro = new AgentRegistry();
  for (const name of ['arquitecto', 'tester', 'desarrollador-backend']) registro.register({ name, model: 'sonnet', systemPrompt: `Eres ${name}.`, goal: 'Objetivo' });
  const ll = crearLlamador(registro, undefined, cwd, { proveedor });
  /** @type {any[]} */
  const eventos = [];
  const cola = [...ejecuciones];
  const ciclo = new CicloVerificado(/** @type {any} */ ({
    cwd, runId: 'r1', testCmd: 'npm test',
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, grafo: 'propio', mutacion: 'no', implementador }, presupuesto: { ...POR_DEFECTO.presupuesto, ...presupuesto } },
    log: { append: (/** @type {string} */ type, /** @type {any} */ payload, /** @type {any} */ meta) => eventos.push({ type, payload, meta }) },
    aliasDe: ll.aliasDe, llamar: ll.llamar, conversar: ll.conversar, admiteHerramientas: ll.admiteHerramientas, destino: ll.destino,
    runner: { test: async () => ({ stdout: '', stderr: '', timedOut: false, infraError: false, durationMs: 1, ...cola.shift() }) },
  }));
  return { cwd, ciclo, eventos };
}

/** @param {'openai'|'ollama'|'gemini'} formato @param {any[]} escenarios @param {any} [opciones] */
async function montar(formato, escenarios, opciones) {
  const srv = await servidorFalso(formato, escenarios);
  const def = /** @type {any} */ (PROVEEDORES.find((p) => p.nombre === formato));
  const proveedor = def.crear(srv.url);
  return { srv, proveedor, ...montarCon(proveedor, opciones) };
}

const buscar = { id: 'c1', nombre: 'buscar', entrada: { texto: 'a' } };

for (const def of PROVEEDORES) {
  describe(`implementador por turnos con ${def.nombre} (servidor falso)`, () => {
    test('CA-T01/CA-T02: edita, prueba y termina; los resultados vuelven a la conversación', async () => {
      const m = await montar(def.nombre, [
        { texto: PLAN }, { texto: PRUEBAS },
        { usos: [buscar], tokens: { prompt: 100, completion: 10 } },
        { usos: [{ id: 'c2', nombre: 'editar', entrada: EDICION }, { id: 'c3', nombre: 'ejecutar_pruebas', entrada: {} }], tokens: { prompt: 120, completion: 20 } },
        { texto: 'He terminado.', tokens: { prompt: 140, completion: 8 } },
      ], { ejecuciones: [FALLA, PASA, PASA] });
      try {
        const r = await m.ciclo.ejecutar(TAREA);
        assert.equal(r.estado.resultado, 'exito', JSON.stringify(m.eventos.filter((e) => /revision|sin_herramientas/.test(e.type)).map((e) => e.payload)));
        assert.equal(/** @type {any} */ (r.estado).implementador, 'turnos');
        assert.equal(readFileSync(join(m.cwd, 'src', 'a.js'), 'utf8'), EDICION.contenido);
        const cuerpos = m.srv.peticiones.map((p) => p.cuerpo);
        assert.equal(cuerpos.length, 5, 'plan, pruebas y tres turnos: ninguna llamada de bloque para el implementador');
        assert.equal(m.eventos.filter((e) => e.type === 'ciclo:turno').length, 3);
        assert.deepEqual(m.eventos.filter((e) => e.type === 'ciclo:herramienta').map((e) => e.payload.herramienta), ['buscar', 'editar', 'ejecutar_pruebas']);
        // Lo que vuelve al modelo en el último turno: tres resultados, en orden y (si el proveedor tiene ids) con el de su llamada
        const vueltos = def.resultados(cuerpos[4]);
        assert.equal(vueltos.length, 3);
        if (def.nombre !== 'ollama') assert.deepEqual(vueltos.map((v) => v.id), ['c1', 'c2', 'c3']);
        assert.ok(vueltos.every((v) => v.contenido !== 'undefined' && v.contenido !== ''));
        assert.equal(r.estado.presupuesto.llamadas, 5);
      } finally { await m.srv.cerrar(); }
    });

    test('CA-T03: el tope de gasto detiene los turnos con cualquier proveedor', async () => {
      const m = await montar(def.nombre, [
        { texto: PLAN }, { texto: PRUEBAS },
        // Un turno muy caro (en un proveedor de pago supera el tope); sin escribir nada
        { usos: [buscar], tokens: { prompt: 20_000_000, completion: 10_000 } },
        { texto: 'No debe llegar.' },
      ], { ejecuciones: [FALLA, PASA], presupuesto: { tope_usd: 0.5 } });
      try {
        const r = await m.ciclo.ejecutar(TAREA);
        const cuerpos = m.srv.peticiones.map((p) => p.cuerpo);
        if (def.gratis) {
          // Un modelo de la propia máquina no cuesta: el tope no se agota, y el gasto es 0
          assert.equal(r.estado.presupuesto.gastado_usd, 0);
          return;
        }
        assert.equal(r.estado.resultado, 'revision_pendiente');
        assert.equal(r.estado.revision?.motivo, 'presupuesto');
        assert.equal(cuerpos.length, 3, 'tras agotar el tope no se hace ninguna llamada más');
        assert.ok(r.estado.presupuesto.gastado_usd >= 0.5, `${r.estado.presupuesto.gastado_usd}`);
      } finally { await m.srv.cerrar(); }
    });

    test('CA-T05: si el servidor rechaza las herramientas, la tarea no cae al modo de bloque: pide revisión', async () => {
      const m = await montar(def.nombre, [
        { texto: PLAN }, { texto: PRUEBAS },
        { http: 400, mensaje: 'This model does not support tools' },
        { texto: BLOQUE },
      ], { ejecuciones: [FALLA, PASA] });
      try {
        const r = await m.ciclo.ejecutar(TAREA);
        assert.equal(r.estado.resultado, 'revision_pendiente');
        assert.equal(r.estado.revision?.motivo, 'infraestructura');
        assert.match(String(r.estado.revision?.detalle), new RegExp(def.nombre, 'i'));
        assert.match(String(r.estado.revision?.detalle), /implementador: bloque/);
        assert.notEqual(/** @type {any} */ (r.estado).implementador, 'bloque');
        assert.equal(m.srv.peticiones.length, 3, 'ninguna llamada de bloque para el implementador');
        assert.equal(readFileSync(join(m.cwd, 'src', 'a.js'), 'utf8'), 'export const a = 1;\n', 'no se escribió nada');
        assert.ok(m.eventos.some((e) => e.type === 'ciclo:implementador_sin_herramientas'));
      } finally { await m.srv.cerrar(); }
    });
  });
}

describe('CA-T04: firma de pensamiento de Gemini', () => {
  test('un bloque opaco devuelto en un turno vuelve intacto en el siguiente (y OpenAI y Ollama no lo envían)', async () => {
    for (const nombre of /** @type {const} */ (['gemini', 'openai', 'ollama'])) {
      const m = await montar(nombre, [
        { texto: PLAN }, { texto: PRUEBAS },
        { opacos: [{ signature: 'FIRMA_DEL_MODELO' }], usos: [buscar] },
        { usos: [{ id: 'c2', nombre: 'editar', entrada: EDICION }, { id: 'c3', nombre: 'ejecutar_pruebas', entrada: {} }] },
        { texto: 'Hecho.' },
      ], { ejecuciones: [FALLA, PASA, PASA] });
      try {
        const r = await m.ciclo.ejecutar(TAREA);
        assert.equal(r.estado.resultado, 'exito', nombre);
        const turno2 = JSON.stringify(m.srv.peticiones[3].cuerpo);
        if (nombre === 'gemini') assert.ok(turno2.includes('FIRMA_DEL_MODELO'), 'la firma vuelve en el turno siguiente');
        else assert.ok(!turno2.includes('FIRMA_DEL_MODELO'), `${nombre} no usa firma: no se envía`);
      } finally { await m.srv.cerrar(); }
    }
  });
});

describe('CA-T05: sin herramientas, fallar cerrado (no a bloque, no a otro proveedor)', () => {
  /** Un proveedor que completa texto pero no declara herramientas: lleva la cuenta de lo que se le pide. */
  class SinHerramientas extends StubProvider {
    constructor() { super({ completar: [{ si: '.', salida: '' }] }); this.salidas = [PLAN, PRUEBAS, BLOQUE]; this.completadas = 0; }
    get nombre() { return 'stub'; }
    async complete() { this.completadas++; return { output: this.salidas.shift() ?? '', inputTokens: 10, outputTokens: 5 }; }
  }

  test('con turnos pedido y un proveedor sin herramientas, la tarea queda en revisión con un mensaje claro', async () => {
    const p = new SinHerramientas();
    assert.equal(p.admiteHerramientas, false);
    const m = montarCon(p, { ejecuciones: [FALLA, PASA] });
    const r = await m.ciclo.ejecutar(TAREA);
    assert.equal(r.estado.resultado, 'revision_pendiente');
    assert.equal(r.estado.revision?.motivo, 'infraestructura');
    assert.match(String(r.estado.revision?.detalle), /stub/);
    assert.match(String(r.estado.revision?.detalle), /no admite conversaciones con herramientas/);
    assert.match(String(r.estado.revision?.detalle), /implementador: bloque/);
    assert.equal(p.completadas, 2, 'solo el plan y las pruebas: el implementador no se llamó en modo de bloque');
    assert.ok(m.eventos.some((e) => e.type === 'ciclo:implementador_sin_herramientas'));
    assert.notEqual(/** @type {any} */ (r.estado).implementador, 'bloque');
  });

  test('con bloque (el modo por defecto) el mismo proveedor trabaja como siempre', async () => {
    const p = new SinHerramientas();
    const m = montarCon(p, { ejecuciones: [FALLA, PASA], implementador: 'bloque' });
    const r = await m.ciclo.ejecutar(TAREA);
    assert.equal(r.estado.resultado, 'exito');
    assert.equal(p.completadas, 3);
  });
});

describe('CA-T06: la puerta de run y resume falla cerrada antes de cualquier efecto', () => {
  const VARIABLES = ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OLLAMA_BASE_URL',
    'FORGE_LLM_PROVIDER', 'FRAGUA_LLM_PROVIDER', 'FORGE_IMPLEMENTADOR', 'FRAGUA_IMPLEMENTADOR'];
  /** @type {Record<string, string|undefined>} */ let guardado = {};
  /** @type {string} */ let cwd;
  beforeEach(() => {
    guardado = Object.fromEntries(VARIABLES.map((v) => [v, process.env[v]]));
    for (const v of VARIABLES) delete process.env[v];
    cwd = realpathSync(mkdtempSync(join(tmpdir(), 'turnos-puerta-')));
  });
  afterEach(() => { for (const v of VARIABLES) { if (guardado[v] === undefined) delete process.env[v]; else process.env[v] = guardado[v]; } });

  test('SALIDA_SIN_HERRAMIENTAS es 11 y no choca con ningún código de SALIDA', () => {
    assert.equal(SALIDA_SIN_HERRAMIENTAS, 11);
    assert.ok(!Object.values(SALIDA).includes(SALIDA_SIN_HERRAMIENTAS));
  });

  test('turnos con un proveedor que no declara herramientas: ErrorSinHerramientas, por clase', () => {
    process.env.FORGE_LLM_PROVIDER = 'stub';
    process.env.FORGE_IMPLEMENTADOR = 'turnos';
    const Clase = /** @type {any} */ (errores).ErrorSinHerramientas;
    assert.equal(typeof Clase, 'function', 'core/llm-providers/errores.js exporta ErrorSinHerramientas');
    assert.throws(() => exigirProveedorUsable(cwd), (e) => {
      assert.ok(e instanceof Clase);
      assert.equal(e.code, 'sin_herramientas');
      assert.equal(e.proveedor, 'stub');
      assert.match(e.message, /herramientas/i);
      assert.match(e.message, /implementador: bloque/);
      assert.match(e.message, /tools/i, 'también en inglés');
      return true;
    });
  });

  test('turnos pedido en sdd.config.yaml: lo mismo', () => {
    process.env.FORGE_LLM_PROVIDER = 'stub';
    mkdirSync(join(cwd, '.sdd'), { recursive: true });
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), 'motor:\n  implementador: turnos\n');
    assert.throws(() => exigirProveedorUsable(cwd), (e) => e.code === 'sin_herramientas');
  });

  test('con bloque, o con un proveedor que sí declara herramientas, no lanza', () => {
    process.env.FORGE_LLM_PROVIDER = 'stub';
    assert.deepEqual(exigirProveedorUsable(cwd), { stub: true });
    process.env.FORGE_LLM_PROVIDER = 'ollama';
    process.env.FORGE_IMPLEMENTADOR = 'turnos';
    assert.doesNotThrow(() => exigirProveedorUsable(cwd));
  });

  test('forge run termina con el código 11 y un mensaje claro, sin elegir otro proveedor', () => {
    mkdirSync(join(cwd, '.sdd'), { recursive: true });
    writeFileSync(join(cwd, 'pom.xml'), '<project/>');
    const tareas = join(cwd, 'tareas.json');
    writeFileSync(tareas, JSON.stringify([{ id: 't1', titulo: 'x', agente: 'desarrollador-backend', estado: 'pendiente', dependencias: [] }]));
    const env = { ...process.env, FORGE_IMPLEMENTADOR: 'turnos' };
    for (const v of VARIABLES) if (v !== 'FORGE_IMPLEMENTADOR') delete env[v];
    const r = spawnSync(process.execPath, [MOTOR, 'run', '--tasks', tareas, '--proveedor', 'stub', '--cwd', cwd], { encoding: 'utf8', timeout: 60_000, env });
    assert.equal(r.status, 11, `${r.stdout}\n${r.stderr}`);
    assert.match(r.stderr, /herramientas/i);
    assert.match(r.stderr, /implementador: bloque/);
  });
});
