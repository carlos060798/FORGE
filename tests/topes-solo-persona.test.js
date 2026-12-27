// @ts-check
/**
 * E1-12 (ADR-81): el tope de la suscripción lo sube solo la persona, en un terminal real y tecleando un código.
 * Una variable de entorno solo puede bajarlo.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { topesDeSuscripcion, usarTopesConcedidos, TOPE_LLAMADAS_SUSCRIPCION, TOPE_TOKENS_SUSCRIPCION } from '../core/libro-costos.js';
import { subirTopesConPersona, topesConcedidos } from '../core/llm-providers/permiso-suscripcion.js';

const TTY = { isTTY: true };
const entorno = () => ({ FRAGUA_HOME: mkdtempSync(join(tmpdir(), 'fragua-home-topes-')) });

describe('la variable solo baja', () => {
  test('FRAGUA_BUDGET_CALLS por encima del tope no lo sube', () => {
    usarTopesConcedidos(null);
    assert.equal(topesDeSuscripcion({ FRAGUA_BUDGET_CALLS: '500' }).llamadas, TOPE_LLAMADAS_SUSCRIPCION);
    assert.equal(topesDeSuscripcion({ FRAGUA_BUDGET_TOKENS: '9000000' }).tokens, TOPE_TOKENS_SUSCRIPCION);
  });
  test('por debajo sí lo baja', () => {
    assert.equal(topesDeSuscripcion({ FRAGUA_BUDGET_CALLS: '5' }).llamadas, 5);
  });
  test('con un tope concedido por la persona, la variable baja desde ese', () => {
    usarTopesConcedidos({ llamadas: 120, tokens: 900_000 });
    try {
      assert.equal(topesDeSuscripcion({}).llamadas, 120);
      assert.equal(topesDeSuscripcion({ FRAGUA_BUDGET_CALLS: '999' }).llamadas, 120);
      assert.equal(topesDeSuscripcion({ FRAGUA_BUDGET_CALLS: '10' }).llamadas, 10);
    } finally { usarTopesConcedidos(null); }
  });
});

describe('subir el tope exige terminal y código', () => {
  test('sin terminal no se sube y se dice', async () => {
    const env = entorno(); const cwd = mkdtempSync(join(tmpdir(), 'fragua-p-'));
    const r = await subirTopesConPersona({ cwd, env, topes: { llamadas: 100 }, stdin: {}, stdout: TTY, escribir: () => {}, leerLinea: async () => 'BIEN22', codigo: 'BIEN22' });
    assert.equal(r, false);
    assert.equal(topesConcedidos(cwd, env), null);
  });
  test('con un código equivocado no se sube', async () => {
    const env = entorno(); const cwd = mkdtempSync(join(tmpdir(), 'fragua-p-'));
    const r = await subirTopesConPersona({ cwd, env, topes: { llamadas: 100 }, stdin: TTY, stdout: TTY, escribir: () => {}, leerLinea: async () => 'MAL', codigo: 'BIEN22' });
    assert.equal(r, false);
  });
  test('con terminal y el código, queda guardado fuera del proyecto y recortado al máximo', async () => {
    const env = entorno(); const cwd = mkdtempSync(join(tmpdir(), 'fragua-p-'));
    const r = await subirTopesConPersona({ cwd, env, topes: { llamadas: 100000, tokens: 2_000_000 }, stdin: TTY, stdout: TTY, escribir: () => {}, leerLinea: async () => 'BIEN22', codigo: 'BIEN22' });
    assert.equal(r, true);
    assert.deepEqual(topesConcedidos(cwd, env), { llamadas: 500, tokens: 2_000_000 });
  });
});
