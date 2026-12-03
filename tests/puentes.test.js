// Spec 2026-12-03-antigravity-y-mcp, requisito 002: puentes que hacen llegar AGENTS.md a Claude Code y a Gemini CLI.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asegurarImport, fusionarConfiguracionJson, planPuente } from '../core/instalacion/puentes.js';
import { CLAVES_PERFIL, PERFILES } from '../core/enrutador/perfiles.js';
import { ROOT } from './instalacion-ayudas.js';

describe('asegurarImport (CA-002-01)', () => {
  test('archivo inexistente o vacío: solo la línea', () => {
    assert.deepEqual(asegurarImport(null, '@AGENTS.md'), { texto: '@AGENTS.md\n', cambiado: true });
    assert.equal(asegurarImport('', '@AGENTS.md').texto, '@AGENTS.md\n');
    assert.equal(asegurarImport('  \n\n', '@AGENTS.md').texto, '@AGENTS.md\n');
  });

  test('pone la línea al principio, deja una línea en blanco y conserva todo lo demás', () => {
    const previo = '# Mi proyecto\n\nReglas propias.\n';
    const r = asegurarImport(previo, '@AGENTS.md');
    assert.equal(r.cambiado, true);
    assert.equal(r.texto, '@AGENTS.md\n\n' + previo);
  });

  test('idempotente: con la línea ya presente no cambia nada, esté donde esté', () => {
    for (const t of ['@AGENTS.md\n\n# X\n', '# X\n\n@AGENTS.md\n\nMás.\n', '# X\n@AGENTS.md', '# X\r\n  @AGENTS.md  \r\n', '@./AGENTS.md\n# X\n']) {
      const r = asegurarImport(t, '@AGENTS.md');
      assert.equal(r.cambiado, false, JSON.stringify(t));
      assert.equal(r.texto, t);
    }
    const primera = asegurarImport('# X\n', '@AGENTS.md').texto;
    assert.equal(asegurarImport(primera, '@AGENTS.md').cambiado, false);
  });

  test('CRLF y BOM: se respetan', () => {
    const r = asegurarImport('﻿# X\r\n\r\nTexto\r\n', '@AGENTS.md');
    assert.equal(r.texto, '﻿@AGENTS.md\r\n\r\n# X\r\n\r\nTexto\r\n');
  });

  test('una línea @AGENTS.md dentro de un bloque de código no es una importación', () => {
    const t = '# X\n\n```md\n@AGENTS.md\n```\n';
    const r = asegurarImport(t, '@AGENTS.md');
    assert.equal(r.cambiado, true);
    assert.ok(r.texto.startsWith('@AGENTS.md\n\n# X'));
  });

  test('«@AGENTS.mdx» o una mención en prosa no cuentan', () => {
    assert.equal(asegurarImport('Ver @AGENTS.mdx y el archivo AGENTS.md\n', '@AGENTS.md').cambiado, true);
  });

  test('el CLAUDE.md de este repositorio ya es el resultado esperado', () => {
    const texto = readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8');
    assert.equal(asegurarImport(texto, '@AGENTS.md').cambiado, false);
    assert.match(texto, /^@AGENTS\.md\r?\n/);
  });
});

describe('fusionarConfiguracionJson (CA-002-02)', () => {
  const RUTA = 'context.fileName';
  const VALOR = ['AGENTS.md', 'GEMINI.md'];

  test('archivo inexistente: crea el objeto anidado con la lista', () => {
    const r = fusionarConfiguracionJson(null, RUTA, VALOR);
    assert.equal(r.cambiado, true);
    assert.deepEqual(JSON.parse(r.texto), { context: { fileName: ['AGENTS.md', 'GEMINI.md'] } });
    assert.ok(r.texto.endsWith('\n'));
  });

  test('conserva otras claves y los demás valores de context', () => {
    const previo = JSON.stringify({ theme: 'x', mcpServers: { a: { command: 'b' } }, context: { includeDirectoryTree: false } }, null, 2) + '\n';
    const j = JSON.parse(fusionarConfiguracionJson(previo, RUTA, VALOR).texto);
    assert.equal(j.theme, 'x');
    assert.deepEqual(j.mcpServers, { a: { command: 'b' } });
    assert.equal(j.context.includeDirectoryTree, false);
    assert.deepEqual(j.context.fileName, VALOR);
  });

  test('una cadena previa se normaliza a lista conservándola; una lista previa solo recibe lo que falta', () => {
    assert.deepEqual(JSON.parse(fusionarConfiguracionJson('{"context":{"fileName":"CONTEXTO.md"}}', RUTA, VALOR).texto).context.fileName, ['CONTEXTO.md', 'AGENTS.md', 'GEMINI.md']);
    assert.deepEqual(JSON.parse(fusionarConfiguracionJson('{"context":{"fileName":"GEMINI.md"}}', RUTA, VALOR).texto).context.fileName, ['GEMINI.md', 'AGENTS.md']);
    assert.deepEqual(JSON.parse(fusionarConfiguracionJson('{"context":{"fileName":["Z.md","AGENTS.md"]}}', RUTA, VALOR).texto).context.fileName, ['Z.md', 'AGENTS.md', 'GEMINI.md']);
  });

  test('idempotente: si ya contiene todo, devuelve el mismo texto sin cambios (aunque el orden sea otro)', () => {
    for (const t of ['{"context":{"fileName":["GEMINI.md","AGENTS.md"]}}', '{ "context": { "fileName": ["AGENTS.md", "GEMINI.md", "X.md"] } }\n']) {
      const r = fusionarConfiguracionJson(t, RUTA, VALOR);
      assert.equal(r.cambiado, false);
      assert.equal(r.texto, t);
    }
    const primera = fusionarConfiguracionJson('{"a":1}', RUTA, VALOR).texto;
    assert.equal(fusionarConfiguracionJson(primera, RUTA, VALOR).cambiado, false);
  });

  test('CRLF, tabuladores y BOM se conservan', () => {
    const previo = '﻿{\r\n\t"a": 1\r\n}\r\n';
    const r = fusionarConfiguracionJson(previo, RUTA, VALOR);
    assert.ok(r.texto.startsWith('﻿'));
    assert.ok(!/(^|[^\r])\n/.test(r.texto.slice(1)));
    assert.match(r.texto, /\n\t"a": 1/);
  });

  test('JSON ilegible, que no es un objeto o con tipos inesperados: error y texto intacto', () => {
    for (const malo of ['{"context":', '[]', '{"context":"texto"}', '{"context":{"fileName":5}}', '{"context":{"fileName":["a",3]}}', '// c\n{}']) {
      const r = fusionarConfiguracionJson(malo, RUTA, VALOR);
      assert.ok(r.error, malo);
      assert.equal(r.cambiado, false);
      assert.equal(r.texto, malo);
    }
  });

  test('ruta de un solo nivel y rutas con más niveles', () => {
    assert.deepEqual(JSON.parse(fusionarConfiguracionJson('{}', 'a', ['x']).texto), { a: ['x'] });
    assert.deepEqual(JSON.parse(fusionarConfiguracionJson('{"a":{"b":{}}}', 'a.b.c', ['x']).texto), { a: { b: { c: ['x'] } } });
    assert.ok(fusionarConfiguracionJson('{}', '', ['x']).error);
  });
});

describe('planPuente: dirigido por el perfil (CA-002-03)', () => {
  test('Claude: importar @AGENTS.md en CLAUDE.md; Gemini: context.fileName en .gemini/settings.json', () => {
    const c = planPuente('claude');
    assert.ok(c);
    assert.equal(c.archivo, 'CLAUDE.md');
    assert.equal(c.aplicar(null).texto, '@AGENTS.md\n');
    const g = planPuente('gemini');
    assert.ok(g);
    assert.equal(g.archivo, '.gemini/settings.json');
    assert.deepEqual(JSON.parse(g.aplicar(null).texto), { context: { fileName: ['AGENTS.md', 'GEMINI.md'] } });
  });

  test('donde el perfil no declara puente, devuelve null; la clave desconocida también', () => {
    for (const c of CLAVES_PERFIL) {
      const esperado = PERFILES[c].instrucciones.puente;
      assert.equal(planPuente(c) === null, esperado === null, c);
    }
    for (const c of ['codex', 'antigravity', 'copilot', 'cursor']) assert.equal(planPuente(c), null, c);
    assert.equal(planPuente('nada'), null);
  });
});
