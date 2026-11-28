// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — disparadores de riesgo (HU-004).
 * CA-004-02 (código propio antes de llamar a un modelo), CA-004-04 (deterministas, sin modelo), CA-004-06 («No sé» = Sí).
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync, existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectarDisparadores } from '../core/modos/detectores.js';
import { disparadoresDeRespuestas } from '../core/modos/selector.js';
import { comprobarModo } from '../core/modos/puerta.js';
import { CODIGOS_SALIDA_MODO } from '../core/modos/tabla.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `modos-disp-${p}-`))); temporales.push(d); return d; };

/** @param {Record<string, string>} archivos */
function arbol(archivos) {
  const d = temp('p');
  for (const [r, t] of Object.entries(archivos)) { mkdirSync(dirname(join(d, r)), { recursive: true }); writeFileSync(join(d, r), t); }
  return d;
}
const datos = (/** @type {string} */ d) => detectarDisparadores(d).map((x) => x.dato).sort();

describe('detectores deterministas (CA-004-04)', () => {
  test('pagos y auth en package.json', () => {
    const d = arbol({ 'package.json': JSON.stringify({ dependencies: { stripe: '^14', express: '4' }, devDependencies: { 'next-auth': '4' } }) });
    assert.deepEqual(datos(d), ['auth', 'pagos']);
  });
  test('ámbitos @stripe/* y python (requirements.txt)', () => {
    assert.deepEqual(datos(arbol({ 'package.json': JSON.stringify({ dependencies: { '@stripe/stripe-js': '1' } }) })), ['pagos']);
    assert.deepEqual(datos(arbol({ 'requirements.txt': 'flask==3\nstripe>=5\n# pyjwt\n' })), ['pagos']);
  });
  test('variables en .env.example, despliegue público y migraciones con DROP', () => {
    const d = arbol({ '.env.example': 'STRIPE_SECRET_KEY=\nPORT=3000\n', 'vercel.json': '{}', 'migrations/002.sql': 'DROP TABLE users;' });
    assert.deepEqual(datos(d), ['borrado', 'pagos', 'publico']);
  });
  test('no lee .env (podría tener secretos): solo las plantillas de ejemplo', () => {
    assert.deepEqual(datos(arbol({ '.env': 'STRIPE_SECRET_KEY=sk_live_x\n' })), []);
  });
  test('un proyecto sin señales no dispara nada; package.json roto no lanza', () => {
    assert.deepEqual(datos(arbol({ 'package.json': JSON.stringify({ dependencies: { lodash: '4' } }), 'src/a.js': 'stripe' })), []);
    assert.deepEqual(datos(arbol({ 'package.json': '{ roto' })), []);
  });
  test('mismo árbol ⇒ mismo resultado; el detector no importa ningún proveedor de modelos', () => {
    const d = arbol({ 'package.json': JSON.stringify({ dependencies: { stripe: '1', passport: '1' } }), 'fly.toml': '' });
    assert.deepEqual(detectarDisparadores(d), detectarDisparadores(d));
    const src = readFileSync(join(RAIZ, 'core', 'modos', 'detectores.js'), 'utf8');
    assert.doesNotMatch(src, /llm-providers|crearProvider|anthropic|openai/i);
  });
});

describe('riesgo no declarado (CA-004-02)', () => {
  test('personal + stripe ⇒ código propio y mensaje con el disparador y qué hacer', () => {
    const d = arbol({ '.sdd/sdd.config.yaml': 'modo:\n  riesgo: personal\n', 'package.json': JSON.stringify({ dependencies: { stripe: '1' } }) });
    const r = comprobarModo(d, { env: { FORGE_HOME: temp('h') } });
    assert.equal(r.ok, false);
    assert.equal(r.salida, CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO);
    assert.ok(![0, 1, 3, 4].includes(r.salida));
    assert.match(r.mensaje, /pagos/);
    assert.match(r.mensaje, /modo\.riesgo: mvp/);
  });
  test('declarar modo.datos: [pagos] sin subir el riesgo también para; con riesgo mvp pasa', () => {
    const env = { FORGE_HOME: temp('h') };
    assert.equal(comprobarModo(arbol({ '.sdd/sdd.config.yaml': 'modo:\n  datos: [pagos]\n' }), { env }).salida, CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO);
    const ok = comprobarModo(arbol({ '.sdd/sdd.config.yaml': 'modo:\n  riesgo: mvp\n  datos: [pagos]\n', 'package.json': JSON.stringify({ dependencies: { stripe: '1' } }) }), { env });
    assert.equal(ok.ok, true, JSON.stringify(ok));
  });
  test('«borrado» y «mensajeria» no exigen mvp por sí solos (solo personales, pagos, auth y publico)', () => {
    const r = comprobarModo(arbol({ '.sdd/sdd.config.yaml': 'modo:\n  datos: [borrado, mensajeria]\n' }), { env: { FORGE_HOME: temp('h') } });
    assert.equal(r.ok, true);
  });
  test('fragua run sale con ese código antes de crear estado o llamar a un modelo', () => {
    const d = arbol({ 'package.json': JSON.stringify({ dependencies: { stripe: '1' } }) });
    const p = spawnSync(process.execPath, [join(RAIZ, 'core', 'engine-cli.js'), 'run', '--cwd', d], {
      encoding: 'utf8', timeout: 60000, env: { ...process.env, FORGE_LLM_PROVIDER: 'stub', FORGE_HOME: temp('h'), ANTHROPIC_API_KEY: '' },
    });
    assert.equal(p.status, CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO, p.stderr + p.stdout);
    assert.match(p.stderr, /pagos/);
    assert.equal(existsSync(join(d, '.sdd', 'events.jsonl')), false);
    assert.equal(existsSync(join(d, '.sdd', 'estado.json')), false);
  });
});

describe('selector: «No sé» cuenta como Sí (CA-004-06)', () => {
  test('respuesta no_se a «¿guarda datos de personas?» ⇒ disparador personales', () => {
    assert.deepEqual(disparadoresDeRespuestas({ personales: 'no_se' }).map((x) => x.dato), ['personales']);
    assert.deepEqual(disparadoresDeRespuestas({ personales: 'si', pagos: 'no' }).map((x) => x.dato), ['personales']);
    assert.deepEqual(disparadoresDeRespuestas({ pagos: 'no' }), []);
  });
  test('una respuesta desconocida no se descarta: cuenta como Sí (falla cerrado)', () => {
    assert.deepEqual(disparadoresDeRespuestas({ auth: /** @type {any} */ ('quizá') }).map((x) => x.dato), ['auth']);
    assert.throws(() => disparadoresDeRespuestas({ /** @type {any} */ inventada: 'si' }));
  });
});
