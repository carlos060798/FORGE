// @ts-check
/** Un candado vivo se renueva: sin eso, a las 6 h otro proceso lo daba por huérfano aunque su dueño siguiera trabajando. */
import './helpers-sin-residuos.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as dormir } from 'node:timers/promises';

import { adquirir, ErrorBloqueado } from '../core/ciclo/candado.js';

const ruta = () => join(mkdtempSync(join(tmpdir(), 'fragua-candado-')), 'c.lock');
const ts = (/** @type {string} */ f) => JSON.parse(readFileSync(f, 'utf8')).ts;

test('mientras se tiene, la marca de tiempo avanza; al soltarlo deja de escribirse', async () => {
  const f = ruta();
  const soltar = adquirir(f, 'x', { renovarCadaMs: 20 });
  const antes = ts(f);
  await dormir(200);
  assert.ok(ts(f) > antes, 'no se renovó');
  soltar();
  await dormir(100);
  assert.equal(existsSync(f), false, 'tras soltarlo no reaparece');
  assert.deepEqual(readdirSync(join(f, '..')), [], 'no quedan temporales');
});

test('la renovación no pisa un candado que ya es de otro', async () => {
  const f = ruta();
  const soltar = adquirir(f, 'x', { renovarCadaMs: 20 });
  const ajeno = JSON.stringify({ pid: process.pid + 1, ts: 1 });
  writeFileSync(f, ajeno);
  await dormir(100);
  assert.equal(readFileSync(f, 'utf8'), ajeno);
  soltar();
  assert.equal(existsSync(f), true);
});

test('un candado breve recién puesto no pregunta al sistema por su dueño: con varios a la vez agotaría la espera', () => {
  const f = ruta();
  // El número es de este proceso, pero el arranque anotado es de otro: solo se nota si se pregunta
  const puesto = (/** @type {number} */ hace) => writeFileSync(f, JSON.stringify({ pid: process.pid, ts: Date.now() - hace, inicio: 1 }));
  puesto(0);
  assert.throws(() => adquirir(f, 'x', { breve: true }), ErrorBloqueado);
  puesto(60_000);
  adquirir(f, 'x', { breve: true })();
  puesto(0);
  adquirir(f, 'x')();
  assert.equal(existsSync(f), false);
});
