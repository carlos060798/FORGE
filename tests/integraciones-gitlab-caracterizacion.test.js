// @ts-check
/**
 * Spec 2026-12-05-adaptador-gitlab-en-partes: CA-001-01. Caracterización del adaptador de GitLab: lo que
 * devuelve, los errores (con su orden de comprobación) y cada petición que hace, contra una anotación tomada
 * antes de repartir la fábrica en funciones. Si un cambio de comportamiento es deliberado, se vuelve a anotar
 * con FRAGUA_ANOTAR_CARACTERIZACION=1 y la diferencia se revisa en el propio cambio.
 */

import { test } from 'node:test';
import './fixtures/integraciones/entorno-usuario.mjs';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { transcribirGitLab } from './fixtures/integraciones/gitlab-guion.mjs';
import { ROOT } from './helpers.js';

const ANOTACION = join(ROOT, 'tests', 'fixtures', 'integraciones', 'gitlab-caracterizacion.json');

test('CA-001-01: el adaptador de GitLab se comporta como en la anotación de referencia', async () => {
  const actual = await transcribirGitLab();
  if (process.env.FRAGUA_ANOTAR_CARACTERIZACION === '1') writeFileSync(ANOTACION, `${JSON.stringify(actual, null, 1)}\n`, 'utf8');
  const esperado = JSON.parse(readFileSync(ANOTACION, 'utf8'));
  assert.deepEqual(actual.map((x) => x.escenario), esperado.map((/** @type {any} */ x) => x.escenario));
  for (let i = 0; i < esperado.length; i++) assert.deepEqual(actual[i], esperado[i], esperado[i].escenario);
});
