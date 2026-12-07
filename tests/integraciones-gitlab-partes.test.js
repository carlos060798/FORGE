// @ts-check
/**
 * Spec 2026-12-05-integraciones-gitlab-jira-historias: CA-001-02. El adaptador de GitLab se revisa por partes:
 * ninguna de sus funciones supera el tope de líneas. Se mide sobre el árbol sintáctico (acorn, ya dependencia).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'acorn';

import { ROOT } from './helpers.js';

const TOPE = 60;

/** @param {string} texto @returns {{ nombre: string, linea: number, lineas: number }[]} */
function funciones(texto) {
  /** @type {any[]} */
  const pila = [parse(texto, { ecmaVersion: 'latest', sourceType: 'module', locations: true })];
  const salida = [];
  while (pila.length > 0) {
    const n = pila.pop();
    if (/Function/.test(n.type)) salida.push({ nombre: n.id?.name ?? '(anónima)', linea: n.loc.start.line, lineas: n.loc.end.line - n.loc.start.line + 1 });
    for (const v of Object.values(n)) for (const h of Array.isArray(v) ? v : [v]) if (h && typeof (/** @type {any} */ (h).type) === 'string') pila.push(h);
  }
  return salida;
}

test('CA-001-02: ninguna función del adaptador de GitLab supera 60 líneas', () => {
  const todas = funciones(readFileSync(join(ROOT, 'core', 'integraciones', 'proveedores', 'gitlab.js'), 'utf8'));
  assert.ok(todas.some((f) => f.nombre === 'crearProveedorGitLab'), 'el recorrido no ve la fábrica');
  assert.deepEqual(todas.filter((f) => f.lineas > TOPE), []);
});
