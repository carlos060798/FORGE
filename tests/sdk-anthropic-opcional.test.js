// @ts-check
/**
 * Spec 2026-12-04-sdk-anthropic-opcional (brecha C-10): el cliente de Anthropic es dependencia opcional, se carga solo al usarlo
 * y, si falta con la clave puesta, el error lo dice (no «falta la clave»). Sin red y sin llamar a ningún modelo: el SDK ausente se
 * simula con el cargador inyectable `cargarSdk`.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AnthropicProvider } from '../core/llm-providers/anthropic-provider.js';
import { ErrorClaveAusente, ErrorSdkAusente } from '../core/llm-providers/errores.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const paquete = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
const bloqueo = JSON.parse(readFileSync(join(RAIZ, 'package-lock.json'), 'utf8'));
const SDK = '@anthropic-ai/sdk';
const sinSdk = async () => { const e = /** @type {any} */ (new Error(`Cannot find package '${SDK}'`)); e.code = 'ERR_MODULE_NOT_FOUND'; throw e; };
const conversa = { model: 'sonnet', systemPrompt: 's', mensajes: [{ rol: 'usuario', contenido: 'x' }], herramientas: [] };

describe('CA-001: dependencia opcional', () => {
  test('package.json: el SDK en optionalDependencies y no en dependencies', () => {
    assert.deepEqual(Object.keys(paquete.dependencies ?? {}).sort(), ['acorn']);
    assert.ok(paquete.optionalDependencies?.[SDK], 'falta en optionalDependencies');
  });
  test('package-lock.json coincide y marca el SDK y sus dependencias como opcionales', () => {
    const raiz = bloqueo.packages[''];
    assert.deepEqual(Object.keys(raiz.dependencies ?? {}).sort(), ['acorn']);
    assert.equal(raiz.optionalDependencies?.[SDK], paquete.optionalDependencies[SDK]);
    assert.equal(bloqueo.packages[`node_modules/${SDK}`]?.optional, true);
  });
});

describe('CA-002: sin importación estática', () => {
  test('ningún archivo de código importa el SDK al cargar el módulo', () => {
    /** @type {string[]} */ const culpables = [];
    const recorrer = (/** @type {string} */ d) => {
      for (const n of readdirSync(d)) {
        const r = join(d, n);
        if (statSync(r).isDirectory()) { if (n !== 'node_modules') recorrer(r); continue; }
        if (!/\.(mjs|cjs|js)$/.test(n)) continue;
        const t = readFileSync(r, 'utf8');
        if (/^\s*import\s[^;]*?from\s*['"]@anthropic-ai\/sdk['"]/m.test(t) || /^\s*import\s*['"]@anthropic-ai\/sdk['"]/m.test(t) || /require\(\s*['"]@anthropic-ai\/sdk['"]\s*\)/.test(t)) culpables.push(r);
      }
    };
    for (const c of ['core', 'cli', 'guardian', 'claude-hooks', 'scripts', 'ui']) recorrer(join(RAIZ, c));
    assert.deepEqual(culpables, []);
  });
});

describe('CA-003/CA-004: errores claros', () => {
  test('con clave y sin SDK, complete lanza ErrorSdkAusente (no ErrorClaveAusente) y dice cómo instalarlo', async () => {
    const p = new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: sinSdk });
    await assert.rejects(p.complete({ model: 'sonnet', systemPrompt: 's', userPrompt: 'u' }), (e) => {
      assert.ok(e instanceof ErrorSdkAusente, String(e));
      assert.ok(!(e instanceof ErrorClaveAusente));
      assert.equal(/** @type {any} */ (e).code, 'sdk_ausente');
      assert.match(/** @type {Error} */ (e).message, /npm install @anthropic-ai\/sdk/);
      assert.match(/** @type {Error} */ (e).message, / \/ /); // bilingüe
      return true;
    });
  });
  test('con clave y sin SDK, conversar también lanza ErrorSdkAusente', async () => {
    const p = new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: sinSdk });
    await assert.rejects(p.conversar(conversa), ErrorSdkAusente);
  });
  test('sin clave: ErrorClaveAusente en las dos vías, sin intentar cargar el SDK', async () => {
    let cargas = 0;
    const p = new AnthropicProvider({ api_key: '', cargarSdk: async () => { cargas++; return sinSdk(); } });
    await assert.rejects(p.complete({ model: 'sonnet', systemPrompt: 's', userPrompt: 'u' }), ErrorClaveAusente);
    await assert.rejects(p.conversar(conversa), ErrorClaveAusente);
    assert.equal(cargas, 0);
  });
  test('un error distinto de «no encontrado» al cargar el SDK no se disfraza de SDK ausente', async () => {
    const p = new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: async () => { throw new SyntaxError('roto'); } });
    await assert.rejects(p.complete({ model: 'sonnet', systemPrompt: 's', userPrompt: 'u' }), SyntaxError);
  });
});

describe('integración: run y resume traducen el cliente ausente a un código de salida propio', () => {
  test('con clave y sin el paquete opcional, la comprobación previa da el código de «proveedor no configurado» (12) y el mensaje dice cómo instalarlo', async () => {
    const { codigoSiFaltaElClienteDelProveedor, SALIDA } = await import('../core/engine-cli.js');
    const p = new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: sinSdk });
    const r = await codigoSiFaltaElClienteDelProveedor(p);
    assert.equal(r?.codigo, SALIDA.PROVEEDOR_NO_CONFIGURADO);
    assert.match(String(r?.mensaje), /npm install @anthropic-ai\/sdk/);
  });
  test('con el paquete presente, o con un proveedor que no lo necesita, no hay nada que decir', async () => {
    const { codigoSiFaltaElClienteDelProveedor } = await import('../core/engine-cli.js');
    assert.equal(await codigoSiFaltaElClienteDelProveedor(new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: async () => ({ default: class {} }) })), null);
    assert.equal(await codigoSiFaltaElClienteDelProveedor({ nombre: 'ollama' }), null);
  });
  test('un fallo distinto al cargar el cliente no se traduce: se propaga', async () => {
    const { codigoSiFaltaElClienteDelProveedor } = await import('../core/engine-cli.js');
    await assert.rejects(codigoSiFaltaElClienteDelProveedor(new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: async () => { throw new SyntaxError('roto'); } })), SyntaxError);
  });
});
