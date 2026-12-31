// @ts-check
/**
 * E1-01 (plan Fragua 2.0, puerta P1 y P10): al leer la configuración, el proyecto solo puede ENDURECER.
 *  - P1: ningún precio de los cuatro (entrada, salida, escritura y lectura de caché) baja por el proyecto; un modelo
 *    que no está en la tabla se cuenta al más caro salvo que la persona lo permita en su entorno.
 *  - P10: el modo fija como mínimos los cinco umbrales de mutación.
 *  - N9: quitar o cambiar `puertas:` después de aprobar baja la protección y no deja cerrar.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { leerConfigCiclo, limitarPreciosDelProyecto } from '../core/ciclo/config.js';
import { TABLA, precioMasCaro, tablaPorToken } from '../core/precios.js';
import { costoDe } from '../core/libro-costos.js';
import { tienePrecio } from '../core/precio-llamada.js';
import { resolverModo } from '../core/modos/resolver.js';
import { evidenciaPara, puertasCambiadasDesdeLaAprobacion } from '../core/evidencia/etapas.js';
import { anotarComprobacion, comandoDelProyecto, fotografiar, puertasDeclaradas } from '../core/evidencia/constancias.js';
import { aprobarSpecDePrueba, usarHomeDePrueba } from './helpers-spec-aprobada.js';

const MODELO = Object.keys(tablaPorToken().anthropic)[0];
const MILLON = { inputTokens: 1_000_000, outputTokens: 1_000_000 };

/** @param {string} yaml */
function proyecto(yaml) {
  const cwd = mkdtempSync(join(tmpdir(), 'fragua-endurece-'));
  mkdirSync(join(cwd, '.sdd'));
  writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), yaml);
  return cwd;
}

/** @template T @param {() => T} fn @returns {{ r: T, avisos: string[] }} */
function conAvisos(fn) {
  const w = console.warn; /** @type {string[]} */ const avisos = [];
  console.warn = (...a) => avisos.push(a.join(' '));
  try { return { r: fn(), avisos }; } finally { console.warn = w; }
}

describe('P1: el proyecto no puede bajar ningún precio', () => {
  test('los precios de caché de un modelo de la tabla no bajan de los de la tabla', () => {
    const t = tablaPorToken().anthropic[MODELO];
    const avisos = /** @type {string[]} */ ([]);
    const r = limitarPreciosDelProyecto({ [MODELO]: { input: t.input, output: t.output, cacheWrite: 0, cacheRead: 0 } }, { avisar: (m) => avisos.push(m), env: {} });
    const fila = TABLA.anthropic[MODELO];
    assert.ok(r[MODELO].cacheWrite > 0 && r[MODELO].cacheRead > 0, 'la caché a 0 no se acepta');
    assert.equal(r[MODELO].cacheRead, fila.cache_lectura / 1_000_000);
    assert.ok(avisos.some((a) => /caché/.test(a)), 'se avisa');
  });

  test('un modelo que no está en la tabla y declara un precio bajo se cuenta al más caro conocido', () => {
    const { r: config } = conAvisos(() => leerConfigCiclo(proyecto('precios:\n  modelo-nuevo_entrada: 0.01\n  modelo-nuevo_salida: 0.01\n')));
    const caro = precioMasCaro();
    const usd = costoDe({ proveedor: 'openai', modelo: 'modelo-nuevo', ...MILLON }, { precios: config.precios });
    assert.ok(usd >= (caro.input + caro.output) * 1_000_000 - 1e-9, `se cuenta al más caro (${usd})`);
    assert.equal(tienePrecio('openai', 'modelo-nuevo', config.precios), false, 'no cuenta como precio conocido (sin_precio: rechazar sigue mordiendo)');
  });

  test('con permiso del entorno de la persona, el precio del proyecto vale', () => {
    const r = limitarPreciosDelProyecto({ 'modelo-nuevo': { input: 1e-8, output: 1e-8 } }, { avisar: () => {}, env: { FRAGUA_PRECIOS_PROPIOS: 'modelo-nuevo' } });
    const usd = costoDe({ proveedor: 'openai', modelo: 'modelo-nuevo', ...MILLON }, { precios: r });
    assert.ok(Math.abs(usd - 0.02) < 1e-9, `vale el del proyecto (${usd})`);
    assert.equal(tienePrecio('openai', 'modelo-nuevo', r), true);
  });

  test('un precio del proyecto por encima del más caro se respeta (endurecer sí)', () => {
    const caro = precioMasCaro();
    const r = limitarPreciosDelProyecto({ 'modelo-nuevo': { input: caro.input * 2, output: caro.output * 2 } }, { avisar: () => {}, env: {} });
    const usd = costoDe({ proveedor: 'openai', modelo: 'modelo-nuevo', ...MILLON }, { precios: r });
    assert.ok(usd >= (caro.input + caro.output) * 2 * 1_000_000 - 1e-6);
  });

  test('un proveedor sin coste (stub) con precio declarado sigue contando ese precio, no cero', () => {
    const r = limitarPreciosDelProyecto({ 'stub-opus': { input: 1e-6, output: 1e-6 } }, { avisar: () => {}, env: {} });
    const usd = costoDe({ proveedor: 'stub', modelo: 'stub-opus', ...MILLON }, { precios: r });
    assert.ok(Math.abs(usd - 2) < 1e-9, `el precio declarado sube desde cero (${usd})`);
  });
});

describe('P10: el modo fija los cinco umbrales de mutación como mínimos', () => {
  test('bajar cualquiera de los cinco se ignora con aviso', () => {
    const yaml = 'motor:\n  mutacion_minima: 0\n  mutacion_max: 1\n  mutacion_max_archivos: 1\n  mutacion_min_concluyentes: 1\n  mutacion_timeout_s: 5\nmodo:\n  riesgo: mvp\n';
    const { r, avisos } = conAvisos(() => leerConfigCiclo(proyecto(yaml)).motor);
    assert.deepEqual([r.mutacion_minima, r.mutacion_max, r.mutacion_max_archivos, r.mutacion_min_concluyentes, r.mutacion_timeout_s], [0.5, 10, 5, 3, 300]);
    for (const c of ['mutacion_max', 'mutacion_max_archivos', 'mutacion_min_concluyentes', 'mutacion_timeout_s']) {
      assert.ok(avisos.some((a) => a.includes(`motor.${c}`)), `aviso de ${c}: ${avisos.join(' | ')}`);
    }
  });

  test('también sin modo declarado: los de fábrica son el suelo', () => {
    const { r } = conAvisos(() => leerConfigCiclo(proyecto('motor:\n  mutacion_max: 2\n  mutacion_timeout_s: 60\n')).motor);
    assert.deepEqual([r.mutacion_max, r.mutacion_timeout_s], [10, 300]);
  });

  test('subirlos se respeta', () => {
    const { r } = conAvisos(() => leerConfigCiclo(proyecto('motor:\n  mutacion_max: 20\n  mutacion_max_archivos: 8\n  mutacion_min_concluyentes: 6\n  mutacion_timeout_s: 600\n')).motor);
    assert.deepEqual([r.mutacion_max, r.mutacion_max_archivos, r.mutacion_min_concluyentes, r.mutacion_timeout_s], [20, 8, 6, 600]);
  });

  test('el resolver los trata como exigencias que solo suben', () => {
    const e = resolverModo({ riesgo: 'personal', proyecto: { mutacion_max: 1, mutacion_timeout_s: 9999 } }).exigencias;
    assert.equal(e.mutacion_max, 10);
    assert.equal(e.mutacion_timeout_s, 9999);
  });
});

describe('N9: quitar puertas después de aprobar baja la protección', () => {
  test('quitar la sección puertas: tras aprobar se detecta; sin tocarla, no', () => {
    usarHomeDePrueba();
    const cwd = proyecto('puertas:\n  lint: npm run lint\n');
    writeFileSync(join(cwd, '.sdd', 'estado.json'), JSON.stringify({ spec_activa: 's1', spec_aprobado: true }));
    aprobarSpecDePrueba(cwd);
    const estado = { spec_activa: 's1', spec_aprobado: true };
    assert.equal(puertasCambiadasDesdeLaAprobacion(cwd, estado), null);
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), '# sin puertas\n');
    assert.match(String(puertasCambiadasDesdeLaAprobacion(cwd, estado)), /puertas/);
  });

  test('el cierre se detiene: una verificación en verde no sirve si después se quitan las puertas', () => {
    usarHomeDePrueba();
    const cwd = proyecto('puertas:\n  linter: npm run lint\n');
    writeFileSync(join(cwd, '.sdd', 'estado.json'), JSON.stringify({ spec_activa: 's1', spec_aprobado: true }));
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'x', scripts: { test: 'node --test', lint: 'node --version' } }));
    aprobarSpecDePrueba(cwd);
    const estado = { spec_activa: 's1', spec_aprobado: true };
    const verificar = () => anotarComprobacion(cwd, {
      antes: fotografiar(cwd), origen: 'verificar', nivel: 'aislado', veredicto: 'pasa', codigoPruebas: 0,
      comando: comandoDelProyecto(cwd), puertas: puertasDeclaradas(cwd) ?? [],
    });
    verificar();
    const antes = evidenciaPara(cwd, estado, 'done');
    assert.equal(antes.ok, true, JSON.stringify(antes));
    writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), '# sin puertas\n');
    verificar();
    const despues = evidenciaPara(cwd, estado, 'done');
    assert.equal(despues.ok, false);
    assert.match(String(despues.ok === false && despues.motivo), /puertas/);
  });

  test('sin aprobación con huella no se inventa nada', () => {
    const cwd = proyecto('# nada\n');
    assert.equal(puertasCambiadasDesdeLaAprobacion(cwd, {}), null);
  });
});
