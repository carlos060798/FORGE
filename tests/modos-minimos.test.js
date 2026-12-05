// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — matriz modo × mínimo, SOLO en las celdas que el código de esta
 * entrega hace cumplir (CA-003-01 parcial): M6 (tope del proyecto), M7 (garantía en la evidencia), M9 (datos
 * reales ⇒ el modo sube), M11 (etiqueta de prototipo), más las filas «seguridad» y «ejecución aislada» de §6.3.
 * Por celda: un caso que falla (o se neutraliza) y otro que pasa. M1-M5, M8 y M10 no dependen del modo en este
 * código: se listan como no hechos en verificacion.md.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RIESGOS, CODIGOS_SALIDA_MODO } from '../core/modos/tabla.js';
import { comprobarModo } from '../core/modos/puerta.js';
import { leerConfigCiclo } from '../core/ciclo/config.js';
import { leerPuertasDeYaml } from '../core/puertas/config.js';
import { decidirTrasPuertas } from '../core/puertas/ciclo.js';
import { registrarVerificacion } from '../core/verificar/registro.js';
import { crearResultado } from '../core/verificar/resultado.js';
import { comprobarEvidencia, hashDeInforme } from '../core/evidencia/cadena.js';

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `modos-min-${p}-`))); temporales.push(d); return d; };
const ALTO = (/** @type {string} */ r) => RIESGOS.indexOf(r) >= RIESGOS.indexOf('mvp');
const SEG = 'puertas:\n  seguridad: gitleaks detect\n';
/** @param {string} yaml @param {Record<string, string>} [extra] */
function proyecto(yaml, extra = {}) {
  const d = temp('p');
  mkdirSync(join(d, '.sdd'));
  writeFileSync(join(d, '.sdd', 'sdd.config.yaml'), yaml);
  for (const [k, v] of Object.entries(extra)) writeFileSync(join(d, k), v);
  return d;
}
function sinTopeDelUsuario(/** @type {() => void} */ f) {
  const g = [process.env.FRAGUA_BUDGET_USD, process.env.FORGE_BUDGET_USD];
  delete process.env.FRAGUA_BUDGET_USD; delete process.env.FORGE_BUDGET_USD;
  try { f(); } finally { if (g[0] !== undefined) process.env.FRAGUA_BUDGET_USD = g[0]; if (g[1] !== undefined) process.env.FORGE_BUDGET_USD = g[1]; }
}

for (const riesgo of RIESGOS) {
  describe(`modo ${riesgo}`, () => {
    const base = `modo:\n  riesgo: ${riesgo}\n${SEG}`;

    test('M6 falla: el proyecto pide subir el tope de gasto ⇒ se queda en el techo', () => sinTopeDelUsuario(() => {
      assert.equal(leerConfigCiclo(proyecto(`${base}presupuesto:\n  tope_usd: 50\n`)).presupuesto.tope_usd, 2);
    }));
    test('M6 pasa: el proyecto baja el tope ⇒ se respeta', () => sinTopeDelUsuario(() => {
      assert.equal(leerConfigCiclo(proyecto(`${base}presupuesto:\n  tope_usd: 0.5\n`)).presupuesto.tope_usd, 0.5);
    }));

    test('M7 pasa: la evidencia lleva garantia; M7 falla: sin el campo la cadena no pasa', () => {
      const d = proyecto(base);
      const env = { FORGE_HOME: temp('h') };
      const r = /** @type {any} */ (registrarVerificacion(d, crearResultado({ veredicto: 'pasa', comando: 'npm test', codigoPruebas: 0, imagen: 'node:20' }), { env }));
      const ruta = join(d, '.sdd', 'verificaciones', `${r.id}.json`);
      const inf = JSON.parse(readFileSync(ruta, 'utf8'));
      assert.match(inf.evidencia.garantia, /^G[0-3]$/);
      assert.equal(comprobarEvidencia(d, { env }).ok, true);
      delete inf.evidencia.garantia; inf.evidencia.firma = null; inf.evidencia.sha256 = hashDeInforme(inf);
      writeFileSync(ruta, JSON.stringify(inf));
      assert.equal(comprobarEvidencia(d, { env }).ok, false);
    });

    test(`M9: pagos detectados ⇒ ${ALTO(riesgo) ? 'pasa (el modo ya cubre)' : 'para con código propio'}`, () => {
      const d = proyecto(base, { 'package.json': JSON.stringify({ dependencies: { stripe: '1' } }) });
      const r = comprobarModo(d, { env: { FORGE_HOME: temp('h') } });
      if (ALTO(riesgo)) assert.equal(r.ok, true, JSON.stringify(r));
      else assert.equal(r.salida, CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO);
    });
    test('M9 pasa: sin disparadores el modo declarado se acepta', () => {
      assert.equal(comprobarModo(proyecto(base), { env: { FORGE_HOME: temp('h') } }).ok, true);
    });

    test(`M11: etiqueta PROTOTIPO ${riesgo === 'prototipo' ? 'presente' : 'ausente'}`, () => {
      const r = comprobarModo(proyecto(base), { env: { FORGE_HOME: temp('h') } });
      assert.equal(r.marcas.some((m) => /PROTOTIPO — no usar con datos reales/.test(m)), riesgo === 'prototipo');
    });

    test(`seguridad sin declarar ⇒ ${ALTO(riesgo) ? 'error' : 'se acepta'}; declarada ⇒ se acepta`, () => {
      const sin = leerPuertasDeYaml(`modo:\n  riesgo: ${riesgo}\n`, { env: {} });
      assert.equal(sin.ok, !ALTO(riesgo));
      assert.equal(leerPuertasDeYaml(base, { env: {} }).ok, true);
    });

    test(`motor clásico (sin aislamiento) ⇒ ${ALTO(riesgo) ? 'error' : 'se acepta como hoy'}`, () => sinTopeDelUsuario(() => {
      const d = proyecto(base);
      if (ALTO(riesgo)) assert.throws(() => leerConfigCiclo(d, { motor: 'clasico' }));
      else assert.equal(leerConfigCiclo(d, { motor: 'clasico' }).motor.modo, 'clasico');
      assert.equal(leerConfigCiclo(d).motor.modo, 'ciclo');
    }));

    test('producto/plataforma: «modo no soportado: puertas parciales» (CA-006-03, solo evidencia y comprobación)', () => {
      const r = comprobarModo(proyecto(base), { env: { FORGE_HOME: temp('h') } });
      assert.equal(r.marcas.some((m) => /modo no soportado: puertas parciales/.test(m)), ['producto', 'plataforma'].includes(riesgo));
    });
  });
}

describe('not_evaluable nunca aprueba (CA-003-02, CA-003-03)', () => {
  test('una puerta no ejecutable no da la tarea por buena, en cualquier modo', () => {
    const d = decidirTrasPuertas({ resultados: [{ nombre: 'seguridad', categoria: 'no_ejecutable' }] });
    assert.equal(d.pasa, false);
  });
});
