// @ts-check
/**
 * E6-10 (ADR-96): las cuatro cuentas de gasto dan la misma cifra con las mismas llamadas. Las cuatro: el presupuesto guardado del
 * ciclo (`registrar`), `LibroDeSesion`, el libro en disco `gasto.jsonl` (`LibroDeGasto`) y el acumulador `SessionBudget`.
 */
import './helpers-sin-residuos.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { LibroDeGasto } from '../core/ciclo/diario.js';
import { bus } from '../core/event-bus.js';
import { LibroDeSesion, libroSobreGasto, registrar } from '../core/libro-costos.js';
import { SessionBudget } from '../core/session-budget.js';

const PRECIOS = { 'modelo-propio': { input: 1e-6, output: 2e-6 } };
const LLAMADAS = [
  { proveedor: 'anthropic', modelo: 'claude-opus-4-8', inputTokens: 12_000, outputTokens: 800, cacheCreationTokens: 3000, cacheReadTokens: 9000 },
  { proveedor: 'openai', modelo: 'modelo-que-nadie-conoce', inputTokens: 5000, outputTokens: 100 },
  { proveedor: 'stub', modelo: 'stub', inputTokens: 700, outputTokens: 70 },
  { proveedor: 'anthropic', modelo: 'modelo-propio', inputTokens: 1000, outputTokens: 1000 },
  { proveedor: 'suscripcion-claude', modelo: 'sonnet', inputTokens: 400, outputTokens: 40, cacheReadTokens: 60 },
];
const cifras = (/** @type {number} */ usd, /** @type {number} */ llamadas, /** @type {number} */ entrada, /** @type {number} */ salida) => ({ usd: Number(usd.toFixed(9)), llamadas, entrada, salida });

test('las cuatro cuentas dan la misma cifra', async () => {
  let estado = /** @type {any} */ ({ gastado_usd: 0, llamadas: 0, tokens_in: 0, tokens_out: 0, tope_usd: 100, umbral_degradacion_usd: 100, estado: 'ok' });
  const sesion = new LibroDeSesion({ tope_usd: 100, precios: PRECIOS });
  const disco = new LibroDeGasto(join(mkdtempSync(join(tmpdir(), 'fragua-cuentas-')), '.sdd', 'motor', 'r1'));
  const sobreDisco = libroSobreGasto(disco, { tope_usd: 100, precios: PRECIOS });
  const acumulador = new SessionBudget(100, { tope_usd: 100, precios: PRECIOS });

  for (const l of LLAMADAS) {
    estado = registrar(estado, l, { precios: PRECIOS });
    sesion.registrar(l);
    sobreDisco.registrar(l);
    await bus.emit('agent:result', {
      proveedor: l.proveedor, modelo: l.modelo, tokens_input: l.inputTokens, tokens_output: l.outputTokens,
      tokens_cache_escritura: l.cacheCreationTokens, tokens_cache_lectura: l.cacheReadTokens,
    });
  }

  const d = disco.total();
  const a = acumulador.snapshot();
  const referencia = cifras(estado.gastado_usd, estado.llamadas, estado.tokens_in, estado.tokens_out);
  // A mano, para que un error común de las cuatro también caiga. USD por millón de tokens: opus 4.8 = 5 / 25 / 6,25 (escritura
  // de caché) / 0,5 (lectura); el modelo desconocido va al más caro, 10 / 50; el propio, 1 / 2; el stub y la suscripción, 0
  const opus = 12_000 * 5 + 800 * 25 + 3000 * 6.25 + 9000 * 0.5; // 103 250
  const desconocido = 5000 * 10 + 100 * 50; // 55 000
  const propio = 1000 * 1 + 1000 * 2; // 3 000
  assert.equal(opus + desconocido + propio, 161_250);
  assert.deepEqual(referencia, cifras(0.16125, 5, 19_100, 2010));
  assert.deepEqual(cifras(sesion.presupuesto.gastado_usd, sesion.presupuesto.llamadas, sesion.presupuesto.tokens_in, sesion.presupuesto.tokens_out), referencia);
  assert.deepEqual(cifras(d.usd, d.llamadas, d.tokens_in, d.tokens_out), referencia);
  assert.deepEqual(cifras(acumulador.costo_usd, a.llamadas, a.tokens_input, a.tokens_output), referencia);
});

test('el acumulador no tiene una aritmética propia para un proveedor conocido: usa costoDe', () => {
  const fuente = readFileSync(new URL('../core/session-budget.js', import.meta.url), 'utf8');
  assert.match(fuente, /costoDe\(/);
  assert.doesNotMatch(fuente, /p\.cacheWrite/);
});
