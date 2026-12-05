// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — propiedades del resolver, con un generador determinista
 * (semilla fija, sin dependencias). CA-002-01 (suelo), CA-002-02 (monotonía), CA-004-03 (disparadores solo suben).
 * Número de casos: 2000 [NV: la spec pide ≥1000 sin fijar el número].
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RIESGOS, PERSONAS, DATOS, SUELO_NUCLEO, CAMPOS, MINIMOS } from '../core/modos/tabla.js';
import { resolverModo, exigenciasPara, compararCampo } from '../core/modos/resolver.js';

const CASOS = 2000;

/** PRNG mulberry32: determinista. @param {number} semilla */
function prng(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {() => number} r @param {readonly any[]} l */
const uno = (r, l) => l[Math.floor(r() * l.length)];
/** @param {() => number} r @param {readonly any[]} l */
const algunos = (r, l) => l.filter(() => r() < 0.3);

/** Valor del proyecto para un campo: válido, fuera de rango o basura (el resolver no debe bajar nunca). @param {() => number} r @param {string} campo */
function valorDe(r, campo) {
  const c = /** @type {any} */ (CAMPOS)[campo];
  const basura = [undefined, null, -1, 'x', NaN, Infinity, {}, []];
  if (r() < 0.15) return uno(r, basura);
  if (c.tipo === 'orden') return uno(r, c.orden);
  if (c.tipo === 'mayor') return Math.round(r() * 120) / 100;
  if (c.tipo === 'menor') return Math.round(r() * 1000) / 100;
  if (c.tipo === 'booleano') return r() < 0.5;
  if (c.tipo === 'conjunto') return algunos(r, ['tipos', 'linter', 'seguridad', 'cobertura', 'otra']);
  return undefined;
}

/** @param {() => number} r */
function caso(r) {
  /** @type {Record<string, any>} */ const proyecto = {};
  for (const campo of Object.keys(CAMPOS)) if (r() < 0.6) proyecto[campo] = valorDe(r, campo);
  const disparadores = algunos(r, DATOS).map((dato) => ({ dato, fuente: 'generado', detalle: '' }));
  return { riesgo: uno(r, RIESGOS), datos: algunos(r, DATOS), proyecto, persona: uno(r, PERSONAS), disparadores };
}

/** @param {Record<string, any>} a @param {Record<string, any>} b */
function contraejemplo(a, b) {
  for (const campo of Object.keys(CAMPOS)) if (compararCampo(campo, a[campo], b[campo]) < 0) return campo;
  return null;
}

test(`propiedad del suelo: ${CASOS} combinaciones nunca quedan por debajo de SUELO_NUCLEO (CA-002-01)`, () => {
  const r = prng(20261127);
  for (let i = 0; i < CASOS; i++) {
    const c = caso(r);
    const e = exigenciasPara(c);
    const campo = contraejemplo(e, SUELO_NUCLEO);
    assert.equal(campo, null, `contraejemplo n.º ${i}: ${JSON.stringify(c)} → ${campo}=${JSON.stringify(e[/** @type {string} */ (campo)])}`);
    // y nunca por debajo del mínimo de su propio modo
    assert.equal(contraejemplo(e, MINIMOS[c.riesgo]), null, `caso ${i} bajo el mínimo de ${c.riesgo}`);
  }
});

test('monotonía: un modo mayor nunca exige menos con los mismos valores del proyecto (CA-002-02)', () => {
  const r = prng(7);
  for (let i = 0; i < CASOS / 4; i++) {
    const c = caso(r);
    for (let a = 0; a < RIESGOS.length; a++) {
      for (let b = 0; b < a; b++) {
        const alta = exigenciasPara({ ...c, riesgo: RIESGOS[a] });
        const baja = exigenciasPara({ ...c, riesgo: RIESGOS[b] });
        assert.equal(contraejemplo(alta, baja), null, `${RIESGOS[a]} exige menos que ${RIESGOS[b]} en el caso ${i}`);
      }
    }
  }
});

test('la tabla misma es monótona campo a campo', () => {
  for (let a = 1; a < RIESGOS.length; a++) {
    assert.equal(contraejemplo(MINIMOS[RIESGOS[a]], MINIMOS[RIESGOS[a - 1]]), null, `${RIESGOS[a]} < ${RIESGOS[a - 1]}`);
  }
  for (const riesgo of RIESGOS) assert.equal(contraejemplo(MINIMOS[riesgo], SUELO_NUCLEO), null, riesgo);
});

test('añadir o quitar disparadores nunca baja ningún campo (CA-004-03)', () => {
  const r = prng(42);
  for (let i = 0; i < CASOS / 2; i++) {
    const c = caso(r);
    const sin = resolverModo({ riesgo: c.riesgo, datos: c.datos, proyecto: c.proyecto }, []).exigencias;
    const con = resolverModo({ riesgo: c.riesgo, datos: c.datos, proyecto: c.proyecto }, c.disparadores).exigencias;
    assert.equal(contraejemplo(con, sin), null, `caso ${i}: un disparador bajó una exigencia`);
  }
});

test('el detector de contraejemplos funciona (control: una bajada real se detecta)', () => {
  assert.equal(contraejemplo({ ...SUELO_NUCLEO, mutacion: 'no' }, MINIMOS.mvp), 'mutacion');
  assert.equal(contraejemplo({ ...MINIMOS.mvp, tope_proyecto_usd: 50 }, MINIMOS.mvp), 'tope_proyecto_usd');
});
