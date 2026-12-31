// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — los lectores existentes aplican max(mínimo del modo, proyecto).
 * CA-001-04 (caracterización: instantánea tomada ANTES de tocar los lectores), RF-003, CA-008-02,
 * fila «ejecución aislada obligatoria» y fila «seguridad» de §6.3 en mvp.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { leerConfigCiclo } from '../core/ciclo/config.js';
import { leerPuertas, leerPuertasDeYaml } from '../core/puertas/config.js';
import { ErrorModo } from '../core/modos/lector.js';
import { CODIGOS_SALIDA_MODO } from '../core/modos/tabla.js';

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
/** @param {string|null} yaml */
function proyecto(yaml) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'modos-lect-')));
  temporales.push(d);
  if (yaml !== null) { mkdirSync(join(d, '.sdd')); writeFileSync(join(d, '.sdd', 'sdd.config.yaml'), yaml); }
  return d;
}

// Instantáneas tomadas con el código ANTERIOR a esta spec (commit base de tmp/modos), sin variables FRAGUA_/FORGE_
const BASE_MOTOR = { modo: 'ciclo', grafo: 'auto', recuperador: 'archivos', embeddings: 'hash', embeddings_modelo: 'nomic-embed-text', nivel_maximo: 'opus', max_iteraciones: 5, sin_progreso: 3, contexto_max_bytes: 65536, implementador: 'bloque', turnos_max: 30, turnos_pruebas_max: 5, mutacion: 'informar', mutacion_minima: 0.6, mutacion_max: 10, mutacion_max_archivos: 5, mutacion_min_concluyentes: 3, mutacion_timeout_s: 300,
  // Añadidas después por la spec 2026-12-06-agnosticismo-y-contexto-medible (compactación del historial y memoria en el prompt): claves
  // nuevas con valor de serie; escritas a mano para que cambiar el valor rompa la caracterización.
  trabajar_en: 'carpeta',   // ADR-100: construir en una copia es opcional
  compactacion: 'si', compactacion_umbral_bytes: 196608, compactacion_conservar_turnos: 4, memoria_en_prompt: 'si', memoria_max_bytes: 4096 };
const BASE_SANDBOX = { cpus: 1, memoria: '512m', pids: 256, timeout_s: 120, salida_max_bytes: 1048576, runtime: '' };
// Añadida después por la spec 2026-12-05-revision-y-seguridad-en-el-ciclo (ADR-74): sección nueva, apagada sin `revision:`
// (CA-001-01: el ciclo no cambia). Va escrita a mano para que un cambio del valor de serie rompa la caracterización.
const BASE_REVISION = { modo: 'no', pasos: ['calidad', 'seguridad'], nivel: '', tope_usd: 0.5, max_bytes: 49152, max_hallazgos: 20 };
const ANTES_SIN_CONFIG = { motor: BASE_MOTOR, sandbox: BASE_SANDBOX, presupuesto: { tope_usd: 2, umbral_degradacion_usd: 1.5, degradar_a: 'escalon', sin_precio: 'avisar' }, revision: BASE_REVISION, modelos: {}, precios: {} };
const YAML_TIPICO = 'motor:\n  mutacion: no\n  mutacion_minima: 0.3\npresupuesto:\n  tope_usd: 1\npuertas:\n  tipos: tsc --noEmit\n';
const ANTES_TIPICO = { motor: { ...BASE_MOTOR, mutacion: 'no', mutacion_minima: 0.3 }, sandbox: BASE_SANDBOX, presupuesto: { tope_usd: 1, umbral_degradacion_usd: 1, degradar_a: 'escalon', sin_precio: 'avisar' }, revision: BASE_REVISION, modelos: {}, precios: {} };
const PUERTAS_SIN = { ok: true, declarada: false, puertas: [], topes: { timeout_s: 120, timeout_total_s: 300, salida_max_bytes: 262144 }, avisos: [] };
const PUERTAS_TIPICO = { ...PUERTAS_SIN, declarada: true, puertas: [{ nombre: 'tipos', comando: 'tsc --noEmit' }] };

/** Sin variables del usuario que cambien los valores. */
function sinEntorno(/** @type {() => void} */ f) {
  const guardadas = Object.entries(process.env).filter(([k]) => /^(FRAGUA|FORGE)_(BUDGET_USD|NIVEL_MAXIMO|MOTOR_GRAFO|IMPLEMENTADOR)$/.test(k));
  for (const [k] of guardadas) delete process.env[k];
  try { f(); } finally { for (const [k, v] of guardadas) process.env[k] = v; }
}

describe('caracterización: sin modo: todo es igual que antes (CA-001-04)', () => {
  test('sin archivo de configuración', () => sinEntorno(() => {
    const d = proyecto(null);
    assert.deepEqual(leerConfigCiclo(d), ANTES_SIN_CONFIG);
    assert.deepEqual(leerPuertas(d, { env: {} }), PUERTAS_SIN);
  }));
  test('configuración típica (mutacion: no, tope bajado, una puerta)', () => sinEntorno(() => {
    const d = proyecto(YAML_TIPICO);
    assert.deepEqual(leerConfigCiclo(d), ANTES_TIPICO);
    assert.deepEqual(leerPuertas(d, { env: {} }), PUERTAS_TIPICO);
  }));
  test('modo.riesgo: personal explícito da lo mismo que sin modo:', () => sinEntorno(() => {
    const d = proyecto(`modo:\n  riesgo: personal\n${YAML_TIPICO}`);
    assert.deepEqual(leerConfigCiclo(d), ANTES_TIPICO);
    assert.deepEqual(leerPuertas(d, { env: {} }), PUERTAS_TIPICO);
  }));
});

describe('mvp sube lo que el proyecto pide bajar (RF-003, escenario 3)', () => {
  const MVP = 'modo:\n  riesgo: mvp\n';
  test('motor.mutacion: no ⇒ exigir; mutacion_minima 0.3 ⇒ el mínimo del modo', () => sinEntorno(() => {
    const d = proyecto(`${MVP}motor:\n  mutacion: no\n  mutacion_minima: 0.3\npuertas:\n  seguridad: gitleaks detect\n`);
    const c = leerConfigCiclo(d);
    assert.equal(c.motor.mutacion, 'exigir');
    assert.ok(c.motor.mutacion_minima >= 0.5, String(c.motor.mutacion_minima));
  }));
  test('un valor del proyecto por encima del mínimo se respeta', () => sinEntorno(() => {
    const d = proyecto(`${MVP}motor:\n  mutacion_minima: 0.9\npuertas:\n  seguridad: gitleaks detect\n`);
    assert.equal(leerConfigCiclo(d).motor.mutacion_minima, 0.9);
  }));
  test('motor.modo: clasico (sin aislamiento) en mvp es error de configuración del modo', () => sinEntorno(() => {
    const d = proyecto(`${MVP}puertas:\n  seguridad: gitleaks detect\n`);
    assert.throws(() => leerConfigCiclo(d, { motor: 'clasico' }), (e) => e instanceof ErrorModo && e.salida === CODIGOS_SALIDA_MODO.CONFIGURACION && /aislad/.test(e.message));
    assert.equal(leerConfigCiclo(proyecto('motor:\n  modo: clasico\n'), {}).motor.modo, 'clasico');
  }));
  test('en mvp la puerta seguridad es obligatoria: sin declararla, leerPuertas falla y lo dice', () => {
    const r = leerPuertasDeYaml(`${MVP}puertas:\n  tipos: tsc --noEmit\n`, { env: {} });
    assert.equal(r.ok, false);
    assert.ok(!r.ok && r.errores.some((e) => /seguridad/.test(e) && /mvp/.test(e)), JSON.stringify(r));
    const ok = leerPuertasDeYaml(`${MVP}puertas:\n  seguridad: gitleaks detect\n`, { env: {} });
    assert.equal(ok.ok, true);
  });
  test('un modo: mal escrito hace fallar a los dos lectores', () => {
    const d = proyecto('modo:\n  riesgo: enterprise\n');
    assert.throws(() => leerConfigCiclo(d), ErrorModo);
    const r = leerPuertas(d, { env: {} });
    assert.equal(r.ok, false);
  });
});

describe('piso de nivel de modelo por rol (CA-008-02)', () => {
  test('mvp con motor.nivel_maximo por debajo del piso de qa es error con código propio', () => sinEntorno(() => {
    const d = proyecto('modo:\n  riesgo: mvp\nmotor:\n  nivel_maximo: haiku\npuertas:\n  seguridad: gitleaks detect\n');
    assert.throws(() => leerConfigCiclo(d), (e) => e instanceof ErrorModo && e.codigo === 'piso_modelo' && e.salida === CODIGOS_SALIDA_MODO.PISO_MODELO);
  }));
  test('mvp con nivel_maximo en el piso o encima pasa; personal con haiku pasa como hoy', () => sinEntorno(() => {
    assert.equal(leerConfigCiclo(proyecto('modo:\n  riesgo: mvp\nmotor:\n  nivel_maximo: sonnet\npuertas:\n  seguridad: gitleaks detect\n')).motor.nivel_maximo, 'sonnet');
    assert.equal(leerConfigCiclo(proyecto('motor:\n  nivel_maximo: haiku\n')).motor.nivel_maximo, 'haiku');
  }));
});
