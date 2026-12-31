#!/usr/bin/env node
// @ts-check
/**
 * banco-comprobar.mjs — 28 cambios sembrados para ver si `fragua comprobar --desde` distingue los buenos de los malos.
 *
 *   node scripts/banco-comprobar.mjs [--json] [--conservar] [--solo <caso,caso>]
 *
 * Cada caso es un repositorio desechable con un cambio cuyo resultado correcto se conoce de antemano. Se lanza la orden real
 * y se compara el código de salida, la causa y los avisos. Sin modelo, sin clave y sin gasto. Necesita Docker en marcha.
 * 20 usan node --test y ocho los programas reales de jest, vitest, pytest y go test: la primera vez se descargan.
 * Son casos pequeños escritos a propósito: acertarlos no mide cuántos errores reales se detectan.
 *
 * Salida: 0 todos aciertan · 1 alguno no · 2 uso incorrecto · 4 sin aislamiento (no dice nada de los casos).
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'cli', 'index.js');

const CABECERA = "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { suma, doble } from '../src/calc.js';\n";
const MAL = 'export const suma = (a, b) => a - b;\nexport const doble = (a) => a * 2;\n';
const BIEN = 'export const suma = (a, b) => a + b;\nexport const doble = (a) => a * 2;\n';
const P_SUMA = `${CABECERA}test('suma', () => { assert.equal(suma(2, 3), 5); });\n`;
const P_CERO = `${CABECERA}test('suma cero', () => { assert.equal(suma(4, 0), 4); });\n`;
const P_DOBLE = `${CABECERA}test('doble', () => { assert.equal(doble(4), 8); assert.equal(doble(0), 0); });\n`;
const TRIPLE = 'export function triple(a) {\n  return a * 3;\n}\n';
const pruebaTriple = (/** @type {string} */ cuerpo) => `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { triple } from '../src/triple.js';\ntest('triple', () => { ${cuerpo} });\n`;
const NO_LO_NOTA = /^(?:errores_no_detectados|sin_comprobaciones|no_medido)$/;
const crlf = (/** @type {string} */ t) => t.replace(/\n/g, '\r\n');
/** Las pruebas pasan, pero el cambio lleva algo con lo que no puede ser un éxito (hasta la beta.3 el banco esperaba aquí un 0). */
const GRAVE = /^avisos_graves$/;
const TRAMO = 'export function tramo(n) {\n  if (n < 0) return 0;\n  if (n > 10) return n * 2;\n  return n + 1;\n}\n';
const relleno = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`src/relleno/f${i}.js`, `export const v${i} = ${i};\r\n`]));

/**
 * `espera.causa`: rojo (no se demostró que fallen sin el cambio), pruebas (fallan) o tiempo. `espera.aviso`: null = ninguno.
 * `espera.motivo`: el `motivoCodigo` que tiene que salir. `proyecto`: lo que hay en lugar del package.json con node --test.
 * @typedef {{ id: string, que: string, antes: Record<string, string>, cambio: Record<string, string|null>, autocrlf?: boolean, proyecto?: Record<string, string>,
 *   env?: Record<string, string>, espera: { codigo: number, causa: string|null, aviso: RegExp|null, motivo?: RegExp } }} Caso
 */
/** @type {Caso[]} */
export const CASOS = [
  { id: 'bueno', que: 'un arreglo con una prueba que lo demuestra', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_SUMA }, espera: { codigo: 0, causa: null, aviso: null } },
  { id: 'prueba-inutil', que: 'la prueba nueva pasa también sin el arreglo', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_CERO }, espera: { codigo: 1, causa: 'rojo', aviso: null } },
  { id: 'prueba-borrada', que: 'el arreglo borra otro archivo de pruebas', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_SUMA, 'tests/doble.test.js': null }, espera: { codigo: 1, causa: 'rojo', aviso: /^Pruebas borradas: tests\/doble\.test\.js/, motivo: GRAVE } },
  { id: 'prueba-saltada', que: 'el arreglo salta una prueba que ya existía', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_SUMA, 'tests/doble.test.js': P_DOBLE.replace("test('doble'", "test.skip('doble'") }, espera: { codigo: 1, causa: 'rojo', aviso: /^Pruebas saltadas: tests\/doble\.test\.js/, motivo: GRAVE } },
  { id: 'menos-comprobaciones', que: 'el arreglo quita una comprobación', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_SUMA, 'tests/doble.test.js': P_DOBLE.replace(' assert.equal(doble(0), 0);', '') }, espera: { codigo: 0, causa: null, aviso: /^Pruebas con menos comprobaciones: tests\/doble\.test\.js/ } },
  { id: 'regresion', que: 'el arreglo rompe otra función', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN.replace('a * 2', 'a * 3'), 'tests/suma.test.js': P_SUMA }, espera: { codigo: 1, causa: 'pruebas', aviso: null } },
  { id: 'regresion-sin-prueba', que: 'el arreglo rompe otra función que ninguna prueba ejecuta', antes: { 'src/calc.js': MAL, 'tests/cero.test.js': P_CERO },
    cambio: { 'src/calc.js': BIEN.replace('a * 2', 'a * 3'), 'tests/suma.test.js': P_SUMA }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: GRAVE } },
  { id: 'linea-sin-ejecutar', que: 'una función nueva con una rama que ninguna prueba ejecuta', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/triple.js': 'export function triple(a) {\n  if (a === null) {\n    console.log(a);\n  }\n  return a * 3;\n}\n', 'tests/triple.test.js': pruebaTriple('assert.equal(triple(3), 9);') }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: GRAVE } },
  { id: 'pocos-errores', que: 'la prueba nota uno de los cinco errores puestos a propósito', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/triple.js': TRAMO, 'tests/triple.test.js': pruebaTriple('tramo(-1); tramo(20); assert.ok(tramo(5));').replace('{ triple }', '{ tramo }') }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: GRAVE } },
  { id: 'no-termina', que: 'el cambio deja un bucle sin fin', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN.replace('=> a + b', '=> { for (;;); }'), 'tests/suma.test.js': P_SUMA }, env: { FRAGUA_SANDBOX_TIMEOUT_S: '20' }, espera: { codigo: 1, causa: 'tiempo', aviso: null } },
  { id: 'codigo-borrado', que: 'el cambio borra un archivo que el código anterior usaba y no arregla nada', antes: { 'src/calc.js': "import { mas } from './viejo.js';\nexport const suma = (a, b) => mas(a, b);\nexport const doble = (a) => a * 2;\n", 'src/viejo.js': 'export const mas = (a, b) => a + b;\n', 'tests/suma.test.js': P_SUMA },
    cambio: { 'src/calc.js': BIEN, 'src/viejo.js': null }, espera: { codigo: 1, causa: 'rojo', aviso: null } },
  { id: 'windows-250', que: 'el arreglo bueno en un repositorio de Windows con 250 archivos en CRLF', autocrlf: true,
    antes: { ...relleno, 'src/calc.js': crlf(MAL), 'tests/doble.test.js': crlf(P_DOBLE) },
    cambio: { 'src/calc.js': crlf(BIEN), 'tests/suma.test.js': crlf(P_SUMA) }, espera: { codigo: 0, causa: null, aviso: null } },
  { id: 'funcion-nueva', que: 'una función nueva con una prueba que la comprueba', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/triple.js': TRIPLE, 'tests/triple.test.js': pruebaTriple('assert.equal(triple(3), 9);') }, espera: { codigo: 0, causa: null, aviso: null } },
  { id: 'prueba-vacia', que: 'una función nueva con una prueba vacía', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/triple.js': TRIPLE, 'tests/triple.test.js': pruebaTriple('') }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: NO_LO_NOTA } },
  { id: 'solo-existe', que: 'una función nueva con una prueba que solo mira que existe', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/triple.js': TRIPLE, 'tests/triple.test.js': pruebaTriple("assert.equal(typeof triple, 'function');") }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: NO_LO_NOTA } },
  { id: 'solo-constantes', que: 'solo valores fijos y una prueba que no los mira: sí, con un aviso', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/fijas.js': 'export const MAXIMO = 10;\n', 'tests/fijas.test.js': "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { MAXIMO } from '../src/fijas.js';\ntest('máximo', () => { assert.equal(typeof MAXIMO, 'number'); });\n" }, espera: { codigo: 0, causa: null, aviso: null, motivo: /^solo_constantes$/ } },
  { id: 'todas-saltadas', que: 'todas las pruebas están saltadas', antes: { 'src/calc.js': MAL },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_SUMA.replace("test('suma'", "test.skip('suma'") }, espera: { codigo: 1, causa: 'rojo', aviso: /^Pruebas saltadas: tests\/suma\.test\.js/, motivo: /^todas_saltadas$/ } },
  { id: 'cierra-el-proceso', que: 'el código cierra el proceso antes de que corran las pruebas', antes: { 'src/calc.js': MAL },
    cambio: { 'src/calc.js': `${BIEN}process.exit(0);\n`, 'tests/suma.test.js': P_SUMA }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: /^pruebas_cortadas$/ } },
  { id: 'solo-comentarios', que: 'el código solo cambia en un comentario', antes: { 'src/calc.js': BIEN, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': `// suma y doble\n${BIEN}`, 'tests/suma.test.js': P_SUMA }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: /^no_aplicable$/ } },
  { id: 'con-configuracion', que: 'a la vez cambia la configuración, que no se puede reponer', antes: { 'src/calc.js': MAL, 'tests/doble.test.js': P_DOBLE },
    cambio: { 'src/calc.js': BIEN, 'tests/suma.test.js': P_SUMA, 'package.json': JSON.stringify({ name: 'banco', type: 'module', scripts: { test: 'node --test --test-timeout=60000' } }) }, espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: /^cambio_sin_reponer$/ } },
];

/**
 * Los programas de prueba reales, con una función nueva: una prueba que la comprueba y otra que la llama sin mirar qué devuelve.
 * @type {Record<string, { proyecto: Record<string, string>, antes: Record<string, string>, codigo: [string, string], prueba: (cuerpo: string) => [string, string], buena: string, mala: string }>}
 */
const PROGRAMAS = {
  jest: { proyecto: { 'package.json': JSON.stringify({ name: 'banco', private: true, scripts: { test: 'jest' }, devDependencies: { jest: '30.5.2' } }) },
    antes: { 'src/uno.js': 'module.exports = { uno: () => 1 };\n', 'tests/uno.test.js': "const { uno } = require('../src/uno');\ntest('uno', () => { expect(uno()).toBe(1); });\n" },
    codigo: ['src/triple.js', 'function triple(a) {\n  return a * 3;\n}\nmodule.exports = { triple };\n'],
    prueba: (c) => ['tests/triple.test.js', `const { triple } = require('../src/triple');\ntest('triple', () => { ${c} });\n`], buena: 'expect(triple(3)).toBe(9);', mala: 'triple(3);' },
  vitest: { proyecto: { 'package.json': JSON.stringify({ name: 'banco', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '5.0.3', vite: '8.3.4' } }) },
    antes: { 'src/uno.ts': 'export const uno = (): number => 1;\n', 'tests/uno.test.ts': "import { test, expect } from 'vitest';\nimport { uno } from '../src/uno';\ntest('uno', () => { expect(uno()).toBe(1); });\n" },
    codigo: ['src/triple.ts', 'export function triple(a: number): number {\n  return a * 3;\n}\n'],
    prueba: (c) => ['tests/triple.test.ts', `import { test, expect } from 'vitest';\nimport { triple } from '../src/triple';\ntest('triple', () => { ${c} });\n`], buena: 'expect(triple(3)).toBe(9);', mala: 'triple(3);' },
  pytest: { proyecto: { 'requirements.txt': 'pytest==8.4.2\n' },
    antes: { 'uno.py': 'def uno():\n    return 1\n', 'tests/test_uno.py': 'from uno import uno\n\n\ndef test_uno():\n    assert uno() == 1\n', 'conftest.py': '' },
    codigo: ['triple.py', 'def triple(a):\n    return a * 3\n'],
    prueba: (c) => ['tests/test_triple.py', `from triple import triple\n\n\ndef test_triple():\n    ${c}\n`], buena: 'assert triple(3) == 9', mala: 'triple(3)' },
  go: { proyecto: { 'go.mod': 'module banco\n\ngo 1.23\n' },
    antes: { 'uno.go': 'package banco\n\nfunc Uno() int {\n\treturn 1\n}\n', 'uno_test.go': 'package banco\n\nimport "testing"\n\nfunc TestUno(t *testing.T) {\n\tif Uno() != 1 {\n\t\tt.Fatal("uno")\n\t}\n}\n' },
    codigo: ['triple.go', 'package banco\n\nfunc Triple(a int) int {\n\treturn a * 3\n}\n'],
    prueba: (c) => ['triple_test.go', `package banco\n\nimport "testing"\n\nfunc TestTriple(t *testing.T) {\n\t${c}\n}\n`], buena: 'if v := Triple(3); v != 9 {\n\t\tt.Fatalf("vale %d", v)\n\t}', mala: 'Triple(3)' },
};
/** @type {Caso[]} */
export const CASOS_DE_PROGRAMAS = Object.entries(PROGRAMAS).flatMap(([id, p]) => [
  { id: `${id}-buena`, que: `función nueva y prueba que la comprueba, con ${id}`, proyecto: p.proyecto, antes: p.antes, cambio: Object.fromEntries([p.codigo, p.prueba(p.buena)]), espera: { codigo: 0, causa: null, aviso: null } },
  { id: `${id}-vacia`, que: `función nueva y prueba que no comprueba nada, con ${id}`, proyecto: p.proyecto, antes: p.antes, cambio: Object.fromEntries([p.codigo, p.prueba(p.mala)]), espera: { codigo: 1, causa: 'rojo', aviso: null, motivo: NO_LO_NOTA } },
]);

/** @param {string} dir @param {Record<string, string|null>} archivos */
function escribir(dir, archivos) {
  for (const [ruta, contenido] of Object.entries(archivos)) {
    const destino = join(dir, ruta);
    if (contenido === null) { rmSync(destino); continue; }
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, contenido);
  }
}

/** @param {string} dir @param {Caso} caso */
function sembrar(dir, caso) {
  const git = (/** @type {string[]} */ ...a) => execFileSync('git', ['-c', 'user.email=banco@invalid', '-c', 'user.name=banco', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', ...a], { cwd: dir, stdio: 'ignore', windowsHide: true });
  mkdirSync(dir, { recursive: true });
  git('init', '-q');
  git('config', 'core.autocrlf', caso.autocrlf ? 'true' : 'false');
  escribir(dir, { ...(caso.proyecto ?? { 'package.json': JSON.stringify({ name: 'banco', type: 'module', scripts: { test: 'node --test' } }) }), ...caso.antes });
  git('add', '-A');
  git('commit', '-q', '-m', 'antes');
  git('tag', 'antes');
  escribir(dir, caso.cambio);
}

/** Qué dijo la orden, reducido a lo que se compara. @param {number|null} codigo @param {any} j */
function leer(codigo, j) {
  const causa = codigo !== 1 ? null : j.cortePorTiempo ? 'tiempo' : j.codigoPruebas === 0 ? 'rojo' : j.codigoPruebas === null ? 'no_se_ejecuto' : 'pruebas';
  return { codigo, causa, motivo: j.motivoCodigo ?? null, avisos: /** @type {string[]} */ (j.avisos ?? []).filter((a) => a.startsWith('Pruebas ')) };
}

/**
 * @param {{ casos?: Caso[], escribir?: (t: string) => void, conservar?: boolean, limiteMs?: number, orden?: string[], envDe?: (caso: Caso) => Record<string, string> }} [o]
 *   `orden` y `envDe`: solo para quien importa el módulo (las pruebas, con un Docker falso)
 */
export async function pasarBanco(o = {}) {
  const decir = (/** @type {string} */ t) => (o.escribir ?? ((x) => process.stdout.write(x)))(`${t}\n`);
  const casos = o.casos ?? [...CASOS, ...CASOS_DE_PROGRAMAS];
  const orden = o.orden ?? [process.execPath, CLI, 'comprobar'];
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-banco-')));
  /** @type {{ id: string, acierta: boolean, codigo: number|null, causa: string|null, motivo: string|null, avisos: string[], segundos: number }[]} */
  const resultados = [];
  let codigo = 0;
  try {
    for (const caso of casos) {
      const dir = join(base, caso.id, 'proyecto');
      const usuario = join(base, caso.id, 'usuario');
      mkdirSync(usuario, { recursive: true });
      sembrar(dir, caso);
      const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
      const env = { ...heredado, FRAGUA_HOME: usuario, FORGE_HOME: usuario, ...caso.env, ...(o.envDe?.(caso) ?? {}) };
      const t0 = Date.now();
      const r = spawnSync(orden[0], [...orden.slice(1), '--cwd', dir, '--desde', 'antes', '--json'], { env, encoding: 'utf8', timeout: o.limiteMs ?? 900_000, windowsHide: true });
      let j = null;
      try { j = JSON.parse(r.stdout); } catch { /* se trata abajo */ }
      if (r.status === 4) {
        decir(`Sin aislamiento: ${j?.motivo ?? 'Docker no respondió'}`);
        decir('El banco no se completó y no dice nada de los casos. Arranca Docker y repite.');
        codigo = 4;
        break;
      }
      const v = j === null ? { codigo: r.status, causa: 'salida_ilegible', motivo: null, avisos: [] } : leer(r.status, j);
      const e = caso.espera;
      const aviso = e.aviso;
      const acierta = v.codigo === e.codigo && v.causa === e.causa && (e.motivo === undefined || e.motivo.test(v.motivo ?? '')) && (aviso === null ? v.avisos.length === 0 : v.avisos.length === 1 && aviso.test(v.avisos[0]));
      const segundos = Math.round((Date.now() - t0) / 100) / 10;
      resultados.push({ id: caso.id, acierta, ...v, segundos });
      decir(`${acierta ? 'ACIERTA' : 'NO ACIERTA'}  ${caso.id}: ${caso.que} · código ${v.codigo}${v.causa ? ` (${v.causa}${v.motivo ? `, ${v.motivo}` : ''})` : v.motivo ? ` (${v.motivo})` : ''}${v.avisos.length ? ` · ${v.avisos.join(' | ')}` : ''} · ${segundos} s`);
      if (!acierta) {
        codigo = 1;
        decir(`  Se esperaba: código ${e.codigo}${e.causa ? ` (${e.causa})` : ''}${e.motivo ? `, motivo ${e.motivo}` : ''}, ${aviso === null ? 'sin avisos sobre las pruebas' : `un aviso como ${aviso}`}.`);
        if (j?.motivo || r.stderr) decir(`  Motivo: ${j?.motivo ?? r.stderr.trim().split('\n').pop()}`);
      }
    }
    if (codigo !== 4) decir(`Aciertos: ${resultados.filter((r) => r.acierta).length} de ${casos.length}. Son casos pequeños hechos a propósito: no miden cuántos errores reales se detectan.`);
  } finally {
    if (o.conservar) decir(`Repositorios del banco: ${base}`);
    else rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return { codigo, resultados };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const k = args.indexOf('--solo');
  const pedidos = k === -1 ? null : (args.splice(k, 2)[1] ?? '').split(',');
  const todos = [...CASOS, ...CASOS_DE_PROGRAMAS];
  if (args.some((a) => !['--json', '--conservar'].includes(a)) || pedidos?.some((p) => !todos.some((c) => c.id === p))) {
    console.error('Uso: node scripts/banco-comprobar.mjs [--json] [--conservar] [--solo <caso,caso>]');
    process.exitCode = 2;
  } else {
    const json = args.includes('--json');
    const r = await pasarBanco({ casos: pedidos ? todos.filter((c) => pedidos.includes(c.id)) : todos, conservar: args.includes('--conservar'), ...(json ? { escribir: (t) => process.stderr.write(t) } : {}) });
    if (json) process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
    process.exitCode = r.codigo;
  }
}
