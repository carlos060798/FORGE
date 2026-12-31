// @ts-check
/**
 * E1-16 (121 R8, lo que faltaba): la cuenta del día con dos ejecuciones a la vez, el cambio de día, la cuenta ilegible y el corte
 * por señal. Programas falsos: no se llama a ningún modelo.
 */
import './helpers-sin-residuos.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

import { apartarLlamada, consumoDeHoy } from '../core/llm-providers/consumo-suscripcion.js';
import { permitirSuscripcion, guardar } from '../core/llm-providers/permiso-suscripcion.js';
import { SuscripcionClaudeProvider } from '../core/llm-providers/index.js';
import { ErrorTopeDeSuscripcion } from '../core/llm-providers/errores.js';
import { rutaDeEstado } from '../core/estado-usuario.js';

const carpeta = (/** @type {string} */ p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
function proyecto() {
  const env = { FRAGUA_HOME: carpeta('fragua-casa-') };
  const cwd = carpeta('fragua-proy-');
  permitirSuscripcion(cwd, 'suscripcion-claude', env);
  return { cwd, env };
}

/** Un proceso aparte que aparta `veces` llamadas y dice cuántas le dejaron. */
function aparte(/** @type {string} */ cwd, /** @type {Record<string,string>} */ env, /** @type {number} */ veces) {
  const modulo = new URL('../core/llm-providers/consumo-suscripcion.js', import.meta.url).href;
  const guion = `const { apartarLlamada, anotarTokens } = await import(${JSON.stringify(modulo)});
let n = 0;
for (let i = 0; i < ${veces}; i++) {
  try { apartarLlamada(${JSON.stringify(cwd)}, 'suscripcion-claude'); n++; anotarTokens(${JSON.stringify(cwd)}, process.env, 10); }
  catch (e) { if (e.name !== 'ErrorTopeDeSuscripcion' || !/hoy van/.test(e.message)) throw e; }
}
process.stdout.write(String(n));`;
  return new Promise((resolve, reject) => {
    const h = spawn(process.execPath, ['--input-type=module', '-e', guion], { env: { ...process.env, ...env } });
    let salida = '', errores = '';
    h.stdout.on('data', (d) => { salida += d; });
    h.stderr.on('data', (d) => { errores += d; });
    h.on('close', (c) => (c === 0 ? resolve(Number(salida)) : reject(new Error(errores))));
  });
}

test('cuatro ejecuciones a la vez no pierden llamadas ni tokens, y entre todas no pasan del tope', async () => {
  const libre = proyecto();
  const hechas = await Promise.all([1, 2, 3, 4].map(() => aparte(libre.cwd, libre.env, 12)));
  assert.deepEqual(hechas, [12, 12, 12, 12]);
  assert.deepEqual([consumoDeHoy(libre.cwd, libre.env).llamadas, consumoDeHoy(libre.cwd, libre.env).tokens], [48, 480]);

  const con = proyecto();
  const topado = await Promise.all([1, 2, 3, 4].map(() => aparte(con.cwd, { ...con.env, FRAGUA_BUDGET_CALLS: '20' }, 12)));
  assert.equal(topado.reduce((a, b) => a + b, 0), 20);
  assert.deepEqual(fs.readdirSync(rutaDeEstado(con.cwd, con.env)), ['suscripcion.json'], 'sin candados ni temporales olvidados');
});

test('lo de otro día no cuenta: la cuenta empieza de cero', () => {
  const { cwd, env } = proyecto();
  guardar(cwd, env, { proveedores: ['suscripcion-claude'], consumo: { dia: '2000-1-1', llamadas: 60, tokens: 600000 } });
  apartarLlamada(cwd, 'suscripcion-claude', env);
  assert.equal(consumoDeHoy(cwd, env).llamadas, 1);
});

test('una cuenta ilegible no deja llamar ni se reescribe', () => {
  const { cwd, env } = proyecto();
  const archivo = path.join(rutaDeEstado(cwd, env), 'suscripcion.json');
  fs.writeFileSync(archivo, '{ roto');
  assert.throws(() => apartarLlamada(cwd, 'suscripcion-claude', env), ErrorTopeDeSuscripcion);
  assert.equal(fs.readFileSync(archivo, 'utf8'), '{ roto');
});

test('cortada por la señal de quien llama, la llamada cuenta', async () => {
  const { cwd, env } = proyecto();
  const ruta = path.join(carpeta('fragua-falso-'), 'colgado.mjs');
  fs.writeFileSync(ruta, 'setInterval(() => {}, 1000);\n');
  const p = new SuscripcionClaudeProvider({ cwd, env: { ...process.env, ...env, FRAGUA_CLAUDE_BIN: ruta } });
  await assert.rejects(p.complete({ model: 'medio', systemPrompt: '', userPrompt: 'x', signal: AbortSignal.timeout(500) }), /abort/i);
  assert.equal(consumoDeHoy(cwd, env).llamadas, 1);
});
