// @ts-check
/** Spec 2026-12-23-identidad-y-dependencias (borrador), CA-001-11: ni ciclos de importación nuevos ni módulos que nadie usa. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** Nodos del ciclo verificado que comparten ayudas de nodos.js: funciona porque solo se usan al ejecutar, no al cargar. */
const CICLOS_CONOCIDOS = ['core/ciclo/nodo-revision.js core/ciclo/nodos.js core/ciclo/pruebas-confiables.js'];
/** Sin quien los importe en producción, y por qué siguen. */
const SIN_USO_CONOCIDOS = {
  'core/libro-clasico.js': 'se retira en 6.0.0',
  'core/project-memory.js': 'documentado en docs/api-reference.md y entregado por /sdd.exportar',
  'core/ir.types.js': 'solo tipos',
  'core/instalacion/senal-claude.js': 'pendiente de decidir; solo lo usan pruebas',
};

/** @param {string} dir @returns {string[]} */
const archivos = (dir) => (existsSync(posix.join(RAIZ.replaceAll('\\', '/'), dir)) ? readdirSync(resolve(RAIZ, dir), { withFileTypes: true }) : []).flatMap((e) =>
  e.name === 'node_modules' ? [] : e.isDirectory() ? archivos(posix.join(dir, e.name)) : /\.m?js$/.test(e.name) ? [posix.join(dir, e.name)] : []);
const lista = ['core', 'cli', 'guardian', 'utils', 'claude-hooks', 'ui', 'scripts'].flatMap(archivos);
const fuente = new Map(lista.map((f) => [f, readFileSync(resolve(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')]));

/** @param {Map<string, string[]>} g @returns {string[][]} componentes de más de un módulo (Tarjan) */
function ciclos(g) {
  const orden = new Map(); const bajo = new Map(); const pila = []; const enPila = new Set(); const salida = [];
  const ver = (/** @type {string} */ x) => {
    orden.set(x, orden.size); bajo.set(x, orden.get(x)); pila.push(x); enPila.add(x);
    for (const y of g.get(x) ?? []) {
      if (!orden.has(y)) { ver(y); bajo.set(x, Math.min(bajo.get(x), bajo.get(y))); } else if (enPila.has(y)) bajo.set(x, Math.min(bajo.get(x), orden.get(y)));
    }
    if (bajo.get(x) !== orden.get(x)) return;
    const c = []; let y;
    do { y = pila.pop(); enPila.delete(y); c.push(y); } while (y !== x);
    if (c.length > 1) salida.push(c.sort());
  };
  for (const x of g.keys()) if (!orden.has(x)) ver(x);
  return salida;
}

test('no hay ciclos de importación estática fuera de los conocidos', () => {
  const g = new Map(lista.map((f) => [f, [...(fuente.get(f) ?? '').matchAll(/(?:^|\n)\s*(?:import|export)\s(?:[^;'"]*?\sfrom\s*)?['"](\.[^'"]+)['"]/g)]
    .map((m) => posix.normalize(posix.join(posix.dirname(f), m[1]))).filter((d) => fuente.has(d))]));
  assert.ok([...g.values()].flat().length > 500, 'el lector de importaciones no encuentra las que hay');
  assert.deepEqual(ciclos(new Map([['a', ['b']], ['b', ['a']], ['c', ['a']]])), [['a', 'b']]);
  assert.deepEqual(ciclos(g).map((c) => c.join(' ')), CICLOS_CONOCIDOS);
});

test('ningún módulo de core/ o utils/ se queda sin quien lo use', () => {
  const sinUso = lista.filter((f) => /^(core|utils)\//.test(f)).filter((f) => {
    const nombre = posix.basename(f);
    return ![...fuente].some(([otro, t]) => otro !== f && (t.includes(`/${nombre}'`) || t.includes(`/${nombre}"`) || t.includes(`'${nombre}'`) || t.includes(`"${nombre}"`) || t.includes(`/${nombre}\``)));
  });
  assert.deepEqual(sinUso.sort(), Object.keys(SIN_USO_CONOCIDOS).sort());
});
