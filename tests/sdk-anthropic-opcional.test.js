// @ts-check
/**
 * Spec 2026-12-04-sdk-anthropic-opcional (brecha C-10): el cliente de Anthropic es dependencia opcional, se carga solo al usarlo
 * y, si falta con la clave puesta, el error lo dice (no «falta la clave»). Sin red y sin llamar a ningún modelo: el SDK ausente se
 * simula con el cargador inyectable `cargarSdk`.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
  // Spec 2026-12-06-codigo-propio-sin-el-paquete-del-proveedor (D7): antes se reutilizaba el 12
  test('con clave y sin el paquete opcional, la comprobación previa da su código propio (15) y el mensaje dice cómo instalarlo', async () => {
    const { codigoSiFaltaElClienteDelProveedor, SALIDA } = await import('../core/engine-cli.js');
    const p = new AnthropicProvider({ api_key: 'sk-prueba', cargarSdk: sinSdk });
    const r = await codigoSiFaltaElClienteDelProveedor(p);
    assert.equal(r?.codigo, 15);
    assert.equal(SALIDA.PAQUETE_DEL_PROVEEDOR_AUSENTE, 15);
    assert.match(String(r?.mensaje), /npm install @anthropic-ai\/sdk/);
  });
  test('el código propio no lo comparte ninguna otra causa y el de «sin proveedor» sigue siendo 12', async () => {
    const { SALIDA, SALIDA_SIN_HERRAMIENTAS } = await import('../core/engine-cli.js');
    const todos = [...Object.values(SALIDA), SALIDA_SIN_HERRAMIENTAS];
    assert.equal(new Set(todos).size, todos.length, `códigos repetidos: ${todos.join(', ')}`);
    assert.equal(SALIDA.PROVEEDOR_NO_CONFIGURADO, 12);
    // 13 y 14 los usa el propio entorno de ejecución para sus fallos: no se confunden con una causa de Fragua
    assert.ok(![13, 14].includes(/** @type {any} */ (SALIDA).PAQUETE_DEL_PROVEEDOR_AUSENTE));
  });
  for (const orden of ['run', 'resume']) {
    test(`la orden ${orden} sin el paquete opcional sale con 15 antes de empezar y sin crear nada`, () => {
      const dir = mkdtempSync(join(tmpdir(), 'sin-paquete-'));
      try {
        const proyecto = join(dir, 'proyecto');
        mkdirSync(proyecto);
        writeFileSync(join(proyecto, 'package.json'), '{"name":"demo"}');
        const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FORGE_|FRAGUA_|ANTHROPIC_|CLAUDE_API|OPENAI_|GEMINI_|GOOGLE_API|OLLAMA_|NODE_TEST_CONTEXT)/.test(k)));
        const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(RAIZ, 'tests', 'fixtures', 'sin-paquete-del-proveedor.mjs')).href, join(RAIZ, 'cli', 'index.js'), orden, '--cwd', proyecto],
          { cwd: proyecto, encoding: 'utf8', timeout: 120_000, env: { ...env, FORGE_HOME: join(dir, 'home'), ANTHROPIC_API_KEY: 'sk-ant-de-mentira' } });
        assert.equal(r.status, 15, r.stdout + r.stderr);
        assert.match(r.stderr, /npm install @anthropic-ai\/sdk/);
        assert.equal(existsSync(join(proyecto, '.sdd')), false);
      } finally { rmSync(dir, { recursive: true, force: true }); }
    });
  }
  test('el contrato público, la referencia y la guía de implementar separan el 12 del 15', () => {
    const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), 'utf8');
    for (const [archivo, doce, quince] of [
      ['docs/referencia-cli.md', /^\| 12 \|.*$/m, /^\| 15 \|.*paquete opcional.*$/m],
      ['commands/sdd.implementar.md', /^\| `12` \|.*$/m, /^\| `15` \|.*paquete opcional.*$/m],
      ['docs/contrato/LEEME.md', /^\| \| 12 \|.*$/m, /^\| \| 15 \|.*paquete opcional.*$/m],
    ]) {
      const texto = leer(/** @type {string} */ (archivo));
      const fila = /** @type {RegExp} */ (doce).exec(texto)?.[0];
      assert.ok(fila, `${archivo}: falta la fila del 12`);
      assert.doesNotMatch(fila, /paquete/, `${archivo}: el 12 ya no cubre el paquete`);
      assert.match(texto, /** @type {RegExp} */ (quince), `${archivo}: falta la fila del 15`);
    }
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
