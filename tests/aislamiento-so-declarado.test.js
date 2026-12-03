// @ts-check
/** Spec 2026-12-04-aislamiento-so-declarado (brecha C-05). Sin Docker real: DockerCli con un ejecutor falso. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calcularGarantia } from '../core/modos/garantia.js';
import { LIMITES_AISLADO_SO, MECANISMOS_SO } from '../core/sandbox/aislamiento-so.js';
import { comprobarEntorno } from '../core/sandbox/crear-sandbox.js';
import { DockerCli } from '../core/sandbox/docker-cli.js';

const dir = mkdtempSync(join(tmpdir(), 'aislado-so-'));
after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"name":"x","scripts":{"test":"node --test"}}');

/** @param {boolean} hayDocker */
function cliFalso(hayDocker) {
  /** @type {string[][]} */ const llamadas = [];
  const cli = new DockerCli({ ejecutar: async (/** @type {string[]} */ args) => {
    llamadas.push(args);
    if (args[0] === 'version') return hayDocker ? { code: 0, stdout: '27.0.0\n', stderr: '', timedOut: false } : { code: 1, stdout: '', stderr: 'no docker', timedOut: false };
    return { code: 0, stdout: '', stderr: '', timedOut: false };
  } });
  return { cli, llamadas };
}

describe('CA-001: techo de aislado-so', () => {
  test('nunca G2 ni G3 con aislado-so; G2 sigue posible con aislado', () => {
    const base = { ejecutor: /** @type {const} */ ('motor'), pruebasEjecutadas: true, rojoVerde: true, topeDuro: true, noEvaluables: [], bypasses: [], firmaAsimetrica: true, ciReproducible: true };
    for (const aislado of [true, false]) for (const rojoVerde of [true, false]) {
      const g = calcularGarantia({ ...base, aislado, rojoVerde, aislamiento: 'aislado-so' });
      assert.ok(g === 'G1' || g === 'G0', g);
    }
    assert.equal(calcularGarantia({ ...base, aislado: true, aislamiento: 'aislado' }), 'G2');
    assert.equal(calcularGarantia({ ...base, aislado: true, aislamiento: 'local' }), 'G1');
  });
});

describe('CA-002: lo que no garantiza', () => {
  test('texto bilingüe con sus tres límites', () => {
    assert.match(LIMITES_AISLADO_SO.es, /fuera de la copia/);
    assert.match(LIMITES_AISLADO_SO.es, /kernel/);
    assert.match(LIMITES_AISLADO_SO.es, /límites de recursos/);
    assert.match(LIMITES_AISLADO_SO.en, /kernel/);
  });
});

describe('CA-003/CA-004: pedirlo hoy detiene la orden', () => {
  for (const hayDocker of [true, false]) {
    test(`autorizado, ${hayDocker ? 'con' : 'sin'} Docker: salida 4, no implementado, nada ejecutado`, async () => {
      const prev = process.env.FRAGUA_RUNTIMES_PERMITIDOS;
      process.env.FRAGUA_RUNTIMES_PERMITIDOS = MECANISMOS_SO[0];
      try {
        const { cli, llamadas } = cliFalso(hayDocker);
        const r = await comprobarEntorno({ cwd: dir, lenguaje: 'javascript', testCmd: 'npm test', runtime: MECANISMOS_SO[0], cli });
        assert.equal(r.ok, false);
        const f = /** @type {any} */ (r);
        assert.equal(f.salida, 4);
        assert.equal(f.causa, 'aislamiento_so_no_disponible');
        assert.match(f.error, /no se ejecutó nada/);
        assert.match(f.error, /sistema operativo/);
        assert.match(f.error, /sandbox\.runtime/);
        assert.ok(!llamadas.some((a) => a[0] === 'run'), 'no se ejecuta ningún contenedor');
      } finally { if (prev === undefined) delete process.env.FRAGUA_RUNTIMES_PERMITIDOS; else process.env.FRAGUA_RUNTIMES_PERMITIDOS = prev; }
    });
  }
  test('sin autorizar: el rechazo de siempre', async () => {
    const prev = process.env.FRAGUA_RUNTIMES_PERMITIDOS;
    delete process.env.FRAGUA_RUNTIMES_PERMITIDOS; delete process.env.FORGE_RUNTIMES_PERMITIDOS;
    try {
      const r = await comprobarEntorno({ cwd: dir, lenguaje: 'javascript', testCmd: 'npm test', runtime: MECANISMOS_SO[0], cli: cliFalso(true).cli });
      assert.equal(/** @type {any} */ (r).causa, 'runtime_no_permitido');
    } finally { if (prev !== undefined) process.env.FRAGUA_RUNTIMES_PERMITIDOS = prev; }
  });
});
