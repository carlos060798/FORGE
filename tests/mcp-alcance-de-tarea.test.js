// @ts-check
/**
 * D2-08 por MCP: `escribir_archivo` no tenía alcance de tarea. No hace falta que quien llama diga en qué tarea está: si TODAS las
 * tareas abiertas declaran `archivos`, el código solo se escribe dentro de alguno de ellos.
 */
import './helpers-sin-residuos.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { crearHerramientas } from '../core/mcp/herramientas.js';

/** @param {Record<string, any>|null} tareas @param {{ estado?: string }} [o] */
function proyecto(tareas, o = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'fragua-mcp-alcance-'));
  const spec = join(cwd, '.sdd', 'especificaciones', 'S1');
  mkdirSync(spec, { recursive: true });
  writeFileSync(join(cwd, '.sdd', 'estado.json'), o.estado ?? JSON.stringify({ spec_activa: 'S1' }));
  if (tareas) writeFileSync(join(spec, '.estado-tareas.json'), JSON.stringify({ tareas }));
  const h = Object.fromEntries(crearHerramientas({ cwd }).map((x) => [x.name, x]));
  const escribir = (/** @type {string} */ ruta, /** @type {Record<string, string>} */ extra = {}) => h.escribir_archivo.ejecutar({ ruta, contenido: 'x', ...extra });
  return { cwd, escribir };
}
const T = (/** @type {Record<string, any>} */ x) => ({ agente: 'desarrollador-backend', estado: 'pendiente', ...x });

describe('escribir_archivo respeta los «archivos» de las tareas abiertas', () => {
  test('dentro de alguna se escribe; fuera de todas, no', async () => {
    const { cwd, escribir } = proyecto({ T001: T({ archivos: ['src/a.js'] }), T002: T({ archivos: ['lib/'] }) });
    assert.equal((await escribir('src/a.js')).error, undefined);
    assert.equal((await escribir('lib/b/c.js')).error, undefined);
    const r = await escribir('src/otro.js');
    assert.equal(r.error, true);
    assert.match(r.texto, /ALCANCE-FUERA[\s\S]*src\/otro\.js/);
    assert.equal(existsSync(join(cwd, 'src', 'otro.js')), false);
  });

  test('las pruebas con su rol no quedan limitadas, como en el ciclo', async () => {
    const { escribir } = proyecto({ T001: T({ archivos: ['src/a.js'] }) });
    assert.equal((await escribir('tests/a.test.js', { rol: 'pruebas' })).error, undefined);
  });

  test('una tarea cerrada no abre sus archivos', async () => {
    const { escribir } = proyecto({ T001: T({ archivos: ['src/a.js'], estado: 'completada' }), T002: T({ archivos: ['src/b.js'] }) });
    assert.equal((await escribir('src/a.js')).error, true);
  });

  test('sin tareas, o con alguna abierta que no declara «archivos», todo sigue como antes', async () => {
    for (const tareas of [null, { T001: T({ archivos: ['src/a.js'] }), T002: T({}) }]) {
      assert.equal((await proyecto(tareas).escribir('src/libre.js')).error, undefined);
    }
  });

  test('un estado ilegible no se toma como «sin tareas»', async () => {
    const { cwd, escribir } = proyecto(null, { estado: '{ roto' });
    assert.equal((await escribir('src/a.js')).error, true);
    assert.equal(existsSync(join(cwd, 'src', 'a.js')), false);
  });
});
