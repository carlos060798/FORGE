// @ts-check
/** Spec 2026-12-06-agnosticismo-y-contexto-medible, CA-007: lo comprobado con aislado-so queda anotado como tal, no como contenedor. */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { nivelDeEjecutor } from '../core/evidencia/constancias.js';
import { describirEvidencia } from '../core/evidencia/etapas.js';

describe('CA-007: el nivel anotado dice con qué se aisló', () => {
  test('cada ejecutor anota su propio nivel', () => {
    assert.equal(nivelDeEjecutor({ local: true }), 'local');
    assert.equal(nivelDeEjecutor({ local: false, nivelAislamiento: 'aislado-so' }), 'aislado-so');
    assert.equal(nivelDeEjecutor({}), 'aislado');
  });

  test('la línea de evidencia distingue aislado-so del contenedor y del equipo', () => {
    const base = { tipo: 'verde', origen: 'verificar', cuando: '2026-12-05T00:00:00.000Z' };
    const so = describirEvidencia({ ...base, nivel: 'aislado-so' });
    assert.match(so, /aislado-so \(sin contenedor ni límites de recursos\)/);
    assert.doesNotMatch(so, /sin aislamiento/);
    assert.doesNotMatch(describirEvidencia({ ...base, nivel: 'aislado' }), /aislado-so/);
    assert.match(describirEvidencia({ ...base, nivel: 'local' }), /sin aislamiento/);
  });
});
