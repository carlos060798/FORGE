// @ts-check
/** Spec 2026-12-04-marca-sin-modelo-real (brecha C-03). Sin Docker ni modelo: resultado construido como lo daría `verificar`. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registrarVerificacion } from '../core/verificar/registro.js';
import { crearResultado, textoDelResultado } from '../core/verificar/resultado.js';
import { StubProvider } from '../core/llm-providers/stub-provider.js';
import { MARCA_SIN_MODELO_REAL } from '../core/modos/garantia.js';

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });
const temp = () => { const d = realpathSync(mkdtempSync(join(tmpdir(), 'marca-stub-'))); temporales.push(d); return d; };

/** @param {any[]|undefined} modelos */
function verificado(modelos) {
  const d = temp();
  const r = crearResultado({ veredicto: 'pasa', comando: 'npm test', lenguaje: 'javascript', codigoPruebas: 0, imagen: 'node:22' });
  const reg = registrarVerificacion(d, r, { env: { FORGE_HOME: temp() }, modelos });
  assert.equal(reg.ok, true, JSON.stringify(reg));
  const g = /** @type {any} */ (reg);
  r.registro = { id: g.id, archivo: g.archivo, garantia: g.garantia, ...(g.sinModeloReal ? { sinModeloReal: true } : {}) };
  return { r, reg: g };
}

describe('CA-001: salida legible', () => {
  test('con stub: campo legible por máquina y marca en la primera línea', () => {
    const { r, reg } = verificado([{ rol: 'coder', modelo: 'x', proveedor: 'stub' }]);
    assert.equal(reg.sinModeloReal, true);
    assert.equal(reg.garantia, 'G0');
    const primera = textoDelResultado(r).split('\n')[0];
    assert.match(primera, /SIN MODELO REAL \/ NO REAL MODEL/);
  });
  test('sin stub: ni campo ni marca', () => {
    const { r, reg } = verificado(undefined);
    assert.notEqual(reg.sinModeloReal, true);
    assert.doesNotMatch(textoDelResultado(r), /SIN MODELO REAL/);
  });
});

describe('CA-002/CA-003: respuestas por defecto del proveedor de pruebas', () => {
  const p = new StubProvider({});
  test('texto: marca en la primera línea', async () => {
    for (const userPrompt of ['hola', 'escribe la spec.md']) {
      const { output } = await p.complete({ model: 'sonnet', systemPrompt: '', userPrompt });
      assert.ok(output.split('\n')[0].includes(MARCA_SIN_MODELO_REAL), output);
    }
  });
  test('datos estructurados: sin_modelo_real: true', async () => {
    const { output } = await p.complete({ model: 'sonnet', systemPrompt: '', userPrompt: 'genera ir.json' });
    assert.equal(JSON.parse(output).sin_modelo_real, true);
  });
  test('la constante es la del banner de la consola', async () => {
    const { readFileSync } = await import('node:fs');
    const motor = readFileSync(new URL('../core/engine-cli.js', import.meta.url), 'utf8');
    assert.match(motor, /MARCA_SIN_MODELO_REAL/);
    assert.equal(MARCA_SIN_MODELO_REAL, 'SIN MODELO REAL / NO REAL MODEL');
  });
});
