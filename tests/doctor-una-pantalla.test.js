// @ts-check
/**
 * E2-11 (plan Fragua 2.0): `doctor` de una pantalla, por modalidad, sin dar por bueno lo no probado, y aviso al ejecutarlo en una
 * subcarpeta del repositorio. En un terminal sale el resumen; redirigido o con `--detalle`, todo lo comprobado.
 */
import './helpers-sin-residuos.js';
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { avisoDeSubcarpeta, MAX_LINEAS_DEL_RESUMEN, pantallaDeDoctor, quiereResumen } from '../core/instalacion/guia.js';
import { CLI } from './instalacion-ayudas.js';

const SIN_PROVEEDOR = ['FRAGUA_LLM_PROVIDER', 'FORGE_LLM_PROVIDER', 'ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OLLAMA_BASE_URL', 'FORGE_HOME'];
function entorno() {
  const home = mkdtempSync(join(tmpdir(), 'fragua-pantalla-h-'));
  /** @type {NodeJS.ProcessEnv} */ const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, DOCKER_HOST: 'tcp://127.0.0.1:1' };
  for (const v of SIN_PROVEEDOR) delete env[v];
  return env;
}
const ejecutar = (/** @type {string} */ cwd, /** @type {string[]} */ args, env = entorno()) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: 'utf8', input: '', timeout: 200_000 });
  return { status: r.status, salida: (r.stdout ?? '') + (r.stderr ?? '') };
};
const proyecto = () => realpathSync(mkdtempSync(join(tmpdir(), 'fragua-pantalla-')));
const lineas = (/** @type {string} */ s) => s.replace(/\n+$/, '').split('\n').length;

describe('piezas del resumen', () => {
  test('el resumen es para un terminal; redirigido sale todo', () => {
    assert.equal(quiereResumen([], true), true);
    assert.equal(quiereResumen([], false), false);
    assert.equal(quiereResumen(['--resumen'], false), true);
    for (const a of ['--detalle', '--siguiente-modo', '--integraciones-red']) assert.equal(quiereResumen([a], true), false, a);
  });

  test('por muchos avisos que haya, cabe en el número fijo de líneas y dice cuántos faltan', () => {
    const salida = Array.from({ length: 30 }, (_, i) => `⚠  aviso ${i} ${'x'.repeat(400)}\n   Qué hacer: arreglar ${i}`);
    const p = pantallaDeDoctor({ version: '1', carpeta: '/p', salida, problemas: 30, modelo: 'sin-proveedor', docker: false, herramientas: 'Claude Code', orden: '/forge' });
    assert.ok(p.length <= MAX_LINEAS_DEL_RESUMEN, String(p.length));
    const t = p.join('\n');
    assert.match(t, /y 27 avisos más: fragua doctor --detalle/);
    assert.match(t, /Qué hacer: arreglar 0/);
    assert.ok(p.every((l) => l.length <= 200), 'sin líneas interminables');
  });

  test('sin proveedor o sin probar el modelo no lleva marca de éxito ni «sin problemas» a secas', () => {
    for (const modelo of /** @type {const} */ (['sin-proveedor', 'sin-probar', 'sin-clave', 'fallo'])) {
      const t = pantallaDeDoctor({ version: '1', carpeta: '/p', salida: [], problemas: 0, modelo, docker: true, herramientas: 'Codex CLI', orden: '$forge' }).join('\n');
      assert.doesNotMatch(t, /✓|todo bien|Diagnóstico OK/i, modelo);
      assert.match(t, /Construir con el motor \(fragua run\): /);
    }
  });

  test('en una subcarpeta del repositorio dice cuál abrir; en la raíz, nada', () => {
    const raiz = proyecto();
    mkdirSync(join(raiz, '.git'));
    mkdirSync(join(raiz, 'a', 'b'), { recursive: true });
    assert.equal(avisoDeSubcarpeta(raiz), null);
    const aviso = avisoDeSubcarpeta(join(raiz, 'a', 'b'));
    assert.ok(aviso);
    assert.ok(aviso.hacer.includes(raiz), aviso.hacer);
    assert.equal(avisoDeSubcarpeta(proyecto()), null, 'fuera de un repositorio no hay nada que decir');
  });
});

describe('fragua doctor recién instalado y sin proveedor', () => {
  let resumen = '';
  let detalle = '';
  let cwd = '';
  before(() => {
    cwd = proyecto();
    const env = entorno();
    ejecutar(cwd, ['init'], env);
    resumen = ejecutar(cwd, ['doctor', '--resumen'], env).salida;
    detalle = ejecutar(cwd, ['doctor'], env).salida;
  });

  test('el resumen cabe en una pantalla, separa las dos modalidades y no dice que todo esté bien', () => {
    assert.ok(lineas(resumen) <= MAX_LINEAS_DEL_RESUMEN, `${lineas(resumen)} líneas:\n${resumen}`);
    assert.match(resumen, /Comprobar lo que escribe tu asistente \(fragua comprobar\): no necesita proveedor/);
    assert.match(resumen, /Construir con el motor \(fragua run\): falta elegir proveedor/);
    assert.match(resumen, /En el CHAT[^\n]*\/forge/);
    assert.match(resumen, /En la TERMINAL[^\n]*fragua doctor --detalle/);
    assert.doesNotMatch(resumen, /✓|Diagnóstico OK/);
  });

  test('redirigido, sin opciones, sale el diagnóstico completo de siempre', () => {
    assert.match(detalle, /Instalación en el proyecto actual/);
    assert.match(detalle, /Siguiente paso/);
    assert.ok(lineas(detalle) > MAX_LINEAS_DEL_RESUMEN);
  });

  test('en una subcarpeta del repositorio, el aviso sale en las dos vistas', () => {
    mkdirSync(join(cwd, '.git'), { recursive: true });
    mkdirSync(join(cwd, 'src'), { recursive: true });
    for (const vista of [['doctor', '--resumen'], ['doctor']]) assert.match(ejecutar(join(cwd, 'src'), vista).salida, /subcarpeta del repositorio/, vista.join(' '));
  });
});
