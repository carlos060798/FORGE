// @ts-check
/** Spec 2026-12-23-identidad-y-dependencias (borrador), CA-001-07 a CA-001-10. Sin modelo y sin red. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LibroDeGasto } from '../core/ciclo/diario.js';
import { detectarSenales } from '../core/mantenimiento.js';
import { resumenDeGasto } from '../cli/comandos/logs.js';
import { entradasQueTocan } from '../guardian/shared/memoria-consulta.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = mkdtempSync(join(tmpdir(), 'mem-sen-'));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));

describe('memoria (CA-001-07 y CA-001-08)', () => {
  const dir = join(base, 'mem');
  mkdirSync(join(dir, '.sdd', 'memoria'), { recursive: true });
  test('lo que anota el hook con ruta absoluta se encuentra por la ruta del proyecto, y no deja otras copias', () => {
    const env = { ...process.env, CLAUDE_PROJECT_DIR: dir, FRAGUA_AGENTE: 'tester', FRAGUA_ANFITRION: 'codex' };
    const r = spawnSync(process.execPath, [join(RAIZ, 'guardian', 'agent-memory.js')], { cwd: dir, env, encoding: 'utf8', input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: join(dir, 'src', 'a.js'), content: 'export const total = 1;' } }) });
    assert.equal(r.status, 0, r.stderr);
    const [e] = entradasQueTocan(dir, { rutas: ['src/a.js'] });
    assert.equal(e?.archivo, 'src/a.js');
    assert.match(readFileSync(join(dir, '.sdd', 'memoria', 'indice.jsonl'), 'utf8'), /"archivo":"src\/a\.js"/);
    assert.deepEqual(readdirSync(join(dir, '.sdd', 'memoria')).filter((n) => /\.db|^agente-/.test(n)), []);
  });
  test('con Claude Code y la identidad solo en el evento, tampoco escribe en la carpeta personal si no se pide', () => {
    const casa = join(base, 'casa');
    for (const backend of ['', 'markdown']) {
      const proyecto = join(base, `claude${backend}`);
      const memoria = join(casa, '.claude', 'projects', proyecto.replace(/[^A-Za-z0-9]/g, '-'), 'memory');
      mkdirSync(memoria, { recursive: true });
      mkdirSync(join(proyecto, '.sdd'), { recursive: true });
      if (backend) writeFileSync(join(proyecto, '.sdd', 'sdd.config.yaml'), `memoria:\n  backend: "${backend}"\n`);
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FRAGUA_|FORGE_|CLAUDE_)/.test(k)));
      const r = spawnSync(process.execPath, [join(RAIZ, 'guardian', 'agent-memory.js')], { cwd: proyecto, env: { ...env, HOME: casa, USERPROFILE: casa, CLAUDE_PROJECT_DIR: proyecto }, encoding: 'utf8', input: JSON.stringify({ agent_type: 'fragua:tester', tool_name: 'Write', tool_input: { file_path: join(proyecto, 'a.js'), content: 'x' } }) });
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(join(proyecto, '.sdd', 'memoria', 'indice.jsonl'), 'utf8'), /tester/);
      assert.deepEqual(readdirSync(memoria), backend ? ['agente-tester.md'] : []);
    }
  });
  test('una entrada anterior con la ruta completa también se encuentra; una de fuera del proyecto, no', () => {
    writeFileSync(join(dir, '.sdd', 'memoria', 'indice.jsonl'), [join(dir, 'src', 'b.js'), join(base, 'otro', 'src', 'b.js')]
      .map((archivo) => JSON.stringify({ ts: Date.now(), agente: 'tester', archivo, resumen: 'x' })).join('\n'));
    assert.deepEqual(entradasQueTocan(dir, { rutas: ['src/b.js'] }).map((e) => e.archivo), ['src/b.js']);
  });
});

describe('señales (CA-001-09)', () => {
  const ev = (type, i, payload) => ({ type, taskId: 'T1', ts: `2026-12-23T10:0${i}:00Z`, payload });
  test('tres pausas de una tarea dan la señal; las de presupuesto y las anteriores a un éxito, no', () => {
    const pausas = (motivo) => [0, 1, 2].map((i) => ev('task_paused', i, { motivo, detalle: 'no pasa la prueba' }));
    const [s] = detectarSenales(pausas('iteraciones'));
    assert.equal(s?.tipo, 'fallos_repetidos');
    assert.match(s.detalle, /no pasa la prueba/);
    assert.deepEqual(detectarSenales(pausas('presupuesto')), []);
    assert.deepEqual(detectarSenales([...pausas('iteraciones'), ev('task_completed', 5, {})]), []);
  });
  test('las comprobaciones de regresión en verde no son regresiones', () => {
    const r = (categoria) => [0, 1, 2].map((i) => ev('ciclo:regresion', i, { categoria }));
    assert.deepEqual(detectarSenales(r('pass')), []);
    assert.equal(detectarSenales(r('fail'))[0]?.tipo, 'regresiones');
  });
});

describe('gasto por agente y modelo (CA-001-10)', () => {
  test('el libro anota quién y con qué modelo, y el resumen cuadra con el total', () => {
    const dir = join(base, 'gasto', '.sdd', 'motor', 'r1');
    const libro = new LibroDeGasto(dir);
    const l = { taskId: 'T1', inputTokens: 10, outputTokens: 5 };
    libro.anotar({ ...l, agente: 'tester', proveedor: 'openai', modelo: 'm-1', usd: 0.25 });
    libro.anotar({ ...l, agente: 'tester', proveedor: 'openai', modelo: 'm-1', usd: 0.5 });
    libro.anotar({ ...l, agente: 'arquitecto', proveedor: 'openai', modelo: 'm-2', usd: 0.125 });
    const lineas = readFileSync(join(dir, 'gasto.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x));
    assert.deepEqual([lineas[0].agente, lineas[0].proveedor, lineas[0].modelo, lineas[0].suscripcion], ['tester', 'openai', 'm-1', undefined]);
    const texto = resumenDeGasto(lineas).join('\n');
    assert.match(texto, /tester · m-1: \$0\.7500 en 2/);
    assert.match(texto, /arquitecto · m-2: \$0\.1250 en 1/);
    assert.match(texto, /Total: \$0\.8750/);
    assert.equal(libro.total().usd, 0.875);
  });
  test('un consumo sin precio calculable se dice', () => {
    assert.match(resumenDeGasto([{ usd: 0, estimado: true, inputTokens: 9, outputTokens: 1, agente: 'tester', modelo: 'm' }]).join('\n'), /1 con precio desconocido/);
  });
  test('una línea que no es un objeto no tumba `fragua logs`', () => {
    const dir = join(base, 'nulo');
    mkdirSync(join(dir, '.sdd', 'motor', 'r1'), { recursive: true });
    writeFileSync(join(dir, '.sdd', 'motor', 'r1', 'gasto.jsonl'), `null\n${JSON.stringify({ ts: '2026-12-24T00:00:00Z', taskId: 'T1', usd: 0.5, agente: 'tester', modelo: 'm' })}\n`);
    const r = spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'logs'], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /tester · m: \$0\.5000/);
  });
  test('una línea antigua sin agente y una por suscripción se dicen, no se inventan', () => {
    const texto = resumenDeGasto([{ usd: 0.1 }, { usd: null, agente: 'tester', modelo: 'm' }]).join('\n');
    assert.match(texto, /sin agente anotado · sin modelo anotado/);
    assert.match(texto, /1 por suscripción sin importe/);
  });
});
