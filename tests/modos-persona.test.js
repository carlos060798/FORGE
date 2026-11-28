// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — eje B, persona, en el estado del usuario (CA-001-01, RF-002).
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, realpathSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { leerPersona, guardarPersona } from '../core/modos/estado.js';
import { PERSONA_POR_DEFECTO, PERSONAS } from '../core/modos/tabla.js';

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `modos-pers-${p}-`))); temporales.push(d); return d; };

test('sin estado, la persona es individual', () => {
  assert.equal(leerPersona({ FORGE_HOME: join(temp('h'), 'no-existe') }), PERSONA_POR_DEFECTO);
  assert.equal(PERSONA_POR_DEFECTO, 'individual');
});

test('se guarda fuera del proyecto y se vuelve a leer; un valor fuera de lista es error', () => {
  const env = { FORGE_HOME: temp('h') };
  const proyecto = temp('p');
  for (const p of PERSONAS) { guardarPersona(p, env); assert.equal(leerPersona(env), p); }
  assert.throws(() => guardarPersona(/** @type {any} */ ('jefe'), env), /persona/);
  assert.deepEqual(readdirSync(proyecto), []);
  assert.ok(existsSync(join(env.FORGE_HOME, 'persona.json')));
});

test('un persona.json dañado o editado a mano no se usa: se cae a la persona por defecto', async () => {
  const env = { FORGE_HOME: temp('h') };
  guardarPersona('experto', env);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(env.FORGE_HOME, 'persona.json'), '{"persona":"inventada"}');
  assert.equal(leerPersona(env), PERSONA_POR_DEFECTO);
});
