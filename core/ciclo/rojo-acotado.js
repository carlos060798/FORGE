// @ts-check
/**
 * rojo-acotado.js — El «rojo» obligatorio mira solo las pruebas recién escritas (M15). Sin modelo.
 *
 * Con toda la suite, una prueba ajena rota daba por cumplido que las nuevas fallan sin implementación. Solo se acota
 * cuando se sabe que el ejecutor admite los archivos y que la suite completa también los ejecutaría (si no, el verde
 * posterior no los miraría); en cualquier otro caso se devuelve null y se ejecuta todo, como antes. El verde no cambia.
 */

import * as fs from 'fs';
import * as path from 'path';
import { dividirComando } from '../sandbox/sandbox-runner.js';
import { clonar, categoriaDePuerta } from '../puertas/ejecutar.js';
import { comandoConArchivos, comandosDeRegresion, RE_PRUEBA_DECLARADA, RUTA_SEGURA } from './regresion.js';

/** Archivos que ese ejecutor entiende como pruebas. */
const PYTHON = /\.py$/;
const JS = /\.[cm]?[jt]sx?$/;

const glob = (/** @type {string} */ g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/|\*\*|\*/g, (m) => (m === '**/' ? '(?:.*/)?' : m === '**' ? '.*' : '[^/]*'))}$`);

/** ¿Entra el archivo en lo que la orden ya miraba? @param {string} archivo @param {string[]} miradas */
const dentro = (archivo, miradas) => miradas.some((m) => {
  const r = m.replace(/^\.\//, '').replace(/\/+$/, '');
  return r === '.' || r === archivo || archivo.startsWith(`${r}/`) || (r.includes('*') && glob(r).test(archivo));
});

/**
 * Una orden directa de un ejecutor conocido: dónde acaban sus opciones y qué rutas mira.
 * @param {string[]} partes @returns {{ base: string[], miradas: string[], extension: RegExp } | null}
 */
function ejecutor(partes) {
  const [a, b, c] = partes;
  let desde = 0;
  let extension = JS;
  if (a === 'node' && partes.includes('--test')) desde = 1;
  else if (a === 'pytest' || a === 'py.test') { desde = 1; extension = PYTHON; }
  else if (/^python3?$/.test(a) && b === '-m' && c === 'pytest') { desde = 3; extension = PYTHON; }
  else if (a === 'jest') desde = 1;
  else if (a === 'vitest') desde = b === 'run' ? 2 : 1;
  else return null;
  const resto = partes.slice(desde);
  return { base: [...partes.slice(0, desde), ...resto.filter((p) => p.startsWith('-'))], miradas: resto.filter((p) => !p.startsWith('-')), extension };
}

const unir = (/** @type {string[]} */ partes) => partes.map((p) => (/\s/.test(p) ? `"${p}"` : p)).join(' ');

/** Opciones sin valor aparte: con cualquier otra no se sabe si lo que la sigue es una ruta o su valor. */
const SIN_VALOR = new Set(['--test', '--test-only', '--test-force-exit', '--experimental-strip-types', '--experimental-vm-modules', '--no-warnings',
  '--enable-source-maps', '-q', '-v', '-vv', '-x', '-s', '-ra', '--quiet', '--verbose', '--exitfirst', '--strict-markers', '--ci', '--silent',
  '--runInBand', '-i', '--run', '--passWithNoTests', '--coverage', '--no-coverage', '--forceExit', '--detectOpenHandles']);

/** Los nombres que cada ejecutor descubre sin configuración: fuera de ellos, la suite completa no miraría la prueba. */
const DESCUBRE_NODE = /(?:^|\/)test\/|[._-]test\.[cm]?[jt]s$|(?:^|\/)test(?:-[^/]*)?\.[cm]?[jt]s$/;
const DESCUBRE_JS = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const DESCUBRE_PYTEST = /(?:^|\/)test_[^/]*\.py$|_test\.py$/;
const DESCUBRE_UNITTEST = /(?:^|\/)test[^/]*\.py$/;

/** ¿Cambia el proyecto qué descubre su ejecutor? Entonces no se acota. */
const AJUSTA_DESCUBRIMIENTO = /testMatch|testRegex|testPathIgnore|\broots\b|\binclude\b|\bexclude\b|python_files|testpaths|norecursedirs/;
function descubrimientoPropio(/** @type {string} */ cwd) {
  let nombres;
  try { nombres = fs.readdirSync(cwd); } catch { return true; }
  return nombres.filter((n) => /^(?:(?:jest|vitest|vite)\.config\.[cm]?[jt]s(?:on)?|pytest\.ini|pyproject\.toml|setup\.cfg|tox\.ini|package\.json)$/.test(n))
    .some((n) => {
      let t = fs.readFileSync(path.join(cwd, n), 'utf8');
      if (n === 'package.json') t = JSON.stringify(JSON.parse(t).jest ?? '');
      if (n === 'pyproject.toml') t = t.split(/^(?=\[)/m).filter((s) => s.startsWith('[tool.pytest')).join('');
      return AJUSTA_DESCUBRIMIENTO.test(t);
    });
}

/** @param {string} cwd @param {string} nombre  el guion de package.json y sus ganchos */
function guionDe(cwd, nombre) {
  try {
    const s = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8')).scripts ?? {};
    return { texto: typeof s[nombre] === 'string' ? s[nombre] : null, ganchos: Boolean(s[`pre${nombre}`] || s[`post${nombre}`]) };
  } catch { return { texto: null, ganchos: false }; }
}

/**
 * @param {string} cwd @param {string} testCmd @param {string[]} rutas  los archivos que escribió quien hace las pruebas
 * @returns {string[]|null}  las órdenes que ejecutan solo esas pruebas, o null si no se puede acotar con seguridad
 */
export function comandosDelRojo(cwd, testCmd, rutas) {
  try {
    const pruebas = rutas.map((r) => r.replaceAll('\\', '/')).filter((r) => {
      if (!RUTA_SEGURA.test(r) || r.split('/').includes('..')) return false;
      try { return RE_PRUEBA_DECLARADA.test(fs.readFileSync(path.join(cwd, r), 'utf8')); } catch { return false; }
    });
    if (pruebas.length === 0) return null;
    const partes = dividirComando(testCmd);
    if (partes[0] === 'go' && partes[1] === 'test') {
      return pruebas.every((r) => r.endsWith('_test.go')) ? comandosDeRegresion(cwd, testCmd, pruebas) : null;
    }
    const discover = partes.indexOf('discover');
    if (discover > 0 && partes[discover - 1] === 'unittest') {
      return partes.length === discover + 1 && pruebas.every((r) => DESCUBRE_UNITTEST.test(r)) ? [comandoConArchivos(testCmd, pruebas)] : null;
    }
    const gestor = ['npm', 'pnpm', 'yarn'].includes(partes[0]);
    const nombre = gestor ? (partes[1] === 'run' ? partes[2] : partes[1]) : '';
    if (gestor && (!nombre || partes.length !== (partes[1] === 'run' ? 3 : 2))) return null;
    const guion = gestor ? guionDe(cwd, nombre) : null;
    if (guion && guion.texto === null) return null;
    const e = ejecutor(guion ? dividirComando(/** @type {string} */ (guion.texto)) : partes);
    if (!e || !pruebas.every((r) => e.extension.test(r))) return null;
    if (!e.base.every((p, i) => !p.startsWith('-') || SIN_VALOR.has(p) || p.includes('=') || (p === '-m' && e.base[i + 1] === 'pytest'))) return null;
    // La misma prueba tiene que entrar en la suite completa; si no, el verde posterior no la miraría
    const patron = e.extension === PYTHON ? DESCUBRE_PYTEST : e.base.includes('--test') ? DESCUBRE_NODE : DESCUBRE_JS;
    if (!pruebas.every((r) => patron.test(r) || e.miradas.includes(r)) || descubrimientoPropio(cwd)) return null;
    if (e.miradas.length === 0) return [gestor ? comandoConArchivos(testCmd, pruebas) : unir([...e.base, ...pruebas])];
    // Con rutas propias, añadir más no acota: se sustituyen, si no se pierde ningún gancho y ya las miraba
    if (guion?.ganchos || !pruebas.every((r) => dentro(r, e.miradas))) return null;
    return [unir([...e.base, ...pruebas])];
  } catch { return null; }
}

/**
 * Ejecuta el rojo: acotado si se puede, con un clon del ejecutor que solo cambia la orden.
 * @param {any} runner @param {string} cwd @param {string} testCmd @param {string[]} rutas
 * @returns {Promise<{ resultado: any, comando: string, acotado: boolean }>}
 */
export async function ejecutarRojo(runner, cwd, testCmd, rutas) {
  const comandos = comandosDelRojo(cwd, testCmd, rutas);
  const o = runner?.o;
  if (!comandos || !o || typeof o.runId !== 'string') return { resultado: await runner.test(cwd), comando: testCmd, acotado: false };
  /** @type {any} */ let resultado;
  let comando = testCmd;
  for (comando of comandos) {
    const clon = clonar(runner, comando, 'rojo', Number(o.timeoutMs) || 120_000, Number(o.salidaMaxBytes) || 1_048_576, '');
    resultado = await clon.test(cwd);
    if (Array.isArray(clon.copiasSinBorrar) && Array.isArray(runner.copiasSinBorrar)) runner.copiasSinBorrar.push(...clon.copiasSinBorrar);
    // Con varias (Go, una por paquete), la primera que no pasa decide
    if (categoriaDePuerta(resultado) !== 'pass') break;
  }
  return { resultado, comando, acotado: true };
}
