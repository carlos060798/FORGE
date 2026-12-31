// @ts-check
/**
 * D2-08 (parte sin motor): qué rutas quedan fuera de los `archivos` declarados por una tarea. Sin modelos, sin red.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { fueraDeAlcance } from '../core/ciclo/alcance.js';

describe('D2-08: control de alcance', () => {
  test('sin `archivos` no hay control', () => {
    for (const t of [{}, null, { archivos: [] }]) assert.deepEqual(fueraDeAlcance(t, ['secreto.txt']), []);
  });

  test('ruta exacta, glob y carpeta; el resto queda fuera', () => {
    const t = { archivos: ['src/suma.js', 'tests/**/*.test.js', 'docs/'] };
    assert.deepEqual(fueraDeAlcance(t, ['src/suma.js', '.\\src\\suma.js', 'tests/a/b.test.js', 'docs/x/y.md']), []);
    assert.deepEqual(fueraDeAlcance(t, ['secreto.txt', 'otra/src/suma.js', 'src/suma.js.bak', '../src/suma.js']),
      ['secreto.txt', 'otra/src/suma.js', 'src/suma.js.bak', '../src/suma.js']);
  });

  test('un nombre sin carpeta es de la raíz, no de cualquier carpeta', () => {
    assert.deepEqual(fueraDeAlcance({ archivos: ['index.js'] }, ['index.js', 'otra/index.js']), ['otra/index.js']);
  });

  test('si nada de lo declarado es válido, todo queda fuera (falla cerrado)', () => {
    assert.deepEqual(fueraDeAlcance({ archivos: ['../x'] }, ['src/a.js']), ['src/a.js']);
  });
});
