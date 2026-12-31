// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — resolver puro, tabla congelada, lector estricto de `modo:`.
 * CA-001-01, CA-001-02, CA-001-03, CA-002-03, CA-002-04, CA-002-05, CA-004-01.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  RIESGOS, PERSONAS, DATOS, SUELO_NUCLEO, MINIMOS, CAMPOS, CODIGOS_SALIDA_MODO, RIESGO_POR_DEFECTO,
} from '../core/modos/tabla.js';
import { resolverModo, exigenciasPara, compararCampo } from '../core/modos/resolver.js';
import { leerModoDeYaml, ErrorModo } from '../core/modos/lector.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('lector de modo: (CA-001-01, CA-001-03, CA-004-01)', () => {
  test('sin sección modo: el riesgo es personal y no se declara (CA-001-04)', () => {
    const m = leerModoDeYaml('motor:\n  mutacion: no\n');
    assert.equal(m.riesgo, RIESGO_POR_DEFECTO);
    assert.equal(RIESGO_POR_DEFECTO, 'personal');
    assert.equal(m.declarado, false);
    assert.deepEqual(m.datos, []);
  });

  test('lee riesgo y datos (lista en línea y valor suelto), con CRLF', () => {
    assert.deepEqual(leerModoDeYaml('modo:\r\n  riesgo: mvp\r\n  datos: [pagos, auth]\r\n').datos, ['pagos', 'auth']);
    const m = leerModoDeYaml('modo:\n  riesgo: "producto"  # comentario\n  datos: personales\n');
    assert.equal(m.riesgo, 'producto');
    assert.deepEqual(m.datos, ['personales']);
  });

  for (const yaml of ['modo:\n  persona: experto\n', 'persona: guiado\n', 'modo:\n  riesgo: mvp\npersona: experto\n']) {
    test(`persona en el repo es error con código propio: ${JSON.stringify(yaml)}`, () => {
      assert.throws(() => leerModoDeYaml(yaml), (e) => e instanceof ErrorModo && e.codigo === 'persona_en_repo'
        && e.salida === CODIGOS_SALIDA_MODO.CONFIGURACION && /persona/.test(e.message));
    });
  }

  test('valor de riesgo fuera de lista: error que nombra la clave y los valores válidos', () => {
    assert.throws(() => leerModoDeYaml('modo:\n  riesgo: enterprise\n'), (e) => e instanceof ErrorModo && e.codigo === 'riesgo_no_valido'
      && /modo\.riesgo/.test(e.message) && RIESGOS.every((r) => e.message.includes(r)));
  });

  test('clave desconocida bajo modo: es error que nombra la clave', () => {
    assert.throws(() => leerModoDeYaml('modo:\n  riesgo: mvp\n  nivel: bajo\n'), (e) => e instanceof ErrorModo && e.codigo === 'clave_desconocida' && /nivel/.test(e.message));
  });

  test('sangría distinta de 2 espacios bajo modo: es error (no se ignora)', () => {
    assert.throws(() => leerModoDeYaml('modo:\n    riesgo: prototipo\n'), (e) => e instanceof ErrorModo && e.codigo === 'sangria');
    assert.throws(() => leerModoDeYaml('modo:\n\triesgo: prototipo\n'), (e) => e instanceof ErrorModo && e.codigo === 'sangria');
  });

  test('modo.datos fuera de lista es error (CA-004-01)', () => {
    assert.throws(() => leerModoDeYaml('modo:\n  datos: [pagos, tarjetas]\n'), (e) => e instanceof ErrorModo && e.codigo === 'dato_no_valido'
      && /tarjetas/.test(e.message) && DATOS.every((d) => e.message.includes(d)));
  });

  test('sección modo: repetida o con valor en la misma línea es error', () => {
    assert.throws(() => leerModoDeYaml('modo:\n  riesgo: mvp\nmodo:\n  riesgo: prototipo\n'), ErrorModo);
    assert.throws(() => leerModoDeYaml('modo: prototipo\n'), ErrorModo);
    assert.throws(() => leerModoDeYaml('modo:\n  riesgo: mvp\n  riesgo: prototipo\n'), ErrorModo);
  });
});

describe('resolver (CA-001-02, CA-002-03)', () => {
  test('la persona no entra en el cálculo: las cuatro dan exactamente lo mismo (CA-001-02)', () => {
    for (const riesgo of RIESGOS) {
      const proyecto = { mutacion: 'no', mutacion_minima: 0.2, tope_proyecto_usd: 1 };
      const base = exigenciasPara({ riesgo, datos: [], proyecto, persona: 'individual' });
      for (const persona of PERSONAS) {
        assert.deepEqual(exigenciasPara({ riesgo, datos: [], proyecto, persona }), base, `${riesgo}/${persona}`);
      }
    }
  });

  // CA-002-03: por campo, valor del proyecto bajo el mínimo ⇒ efectivo = mínimo + aviso con la clave
  const bajos = /** @type {Record<string, any>} */ ({ mutacion: 'no', mutacion_minima: 0, mutacion_max: 1, mutacion_max_archivos: 1, mutacion_min_concluyentes: 1, mutacion_timeout_s: 1, tope_proyecto_usd: 99, puertas_obligatorias: [], aislamiento: 'directo', piso_nivel_qa: 'ninguno', aprobacion_plan: false, tope_duro: false });
  for (const campo of Object.keys(CAMPOS)) {
    test(`campo ${campo}: el proyecto no baja del mínimo de mvp y se avisa`, () => {
      const r = resolverModo({ riesgo: 'mvp', datos: [], proyecto: { [campo]: bajos[campo] } });
      assert.deepEqual(r.exigencias[campo], MINIMOS.mvp[campo]);
      if (compararCampo(campo, bajos[campo], MINIMOS.mvp[campo]) < 0) {
        assert.ok(r.avisos.some((a) => a.includes(CAMPOS[campo].clave)), `aviso para ${campo}: ${r.avisos.join(' | ')}`);
      }
    });
  }

  test('el proyecto sí puede subir: exigir y umbral mayor se respetan', () => {
    const r = resolverModo({ riesgo: 'personal', datos: [], proyecto: { mutacion: 'exigir', mutacion_minima: 0.9, tope_proyecto_usd: 0.5 } });
    assert.equal(r.exigencias.mutacion, 'exigir');
    assert.equal(r.exigencias.mutacion_minima, 0.9);
    assert.equal(r.exigencias.tope_proyecto_usd, 0.5);
    assert.deepEqual(r.avisos, []);
  });

  test('un disparador que pide mvp sube el modo efectivo y queda como riesgo no declarado', () => {
    const r = resolverModo({ riesgo: 'personal', datos: [] }, [{ dato: 'pagos', fuente: 'package.json', detalle: 'stripe' }]);
    assert.equal(r.riesgoEfectivo, 'mvp');
    assert.deepEqual(r.riesgoNoDeclarado.map((d) => d.dato), ['pagos']);
    assert.deepEqual(r.exigencias, resolverModo({ riesgo: 'mvp', datos: [] }).exigencias);
  });

  test('producto y plataforma se aceptan pero se marcan como no soportados', () => {
    assert.equal(resolverModo({ riesgo: 'producto', datos: [] }).noSoportado, true);
    assert.equal(resolverModo({ riesgo: 'plataforma', datos: [] }).noSoportado, true);
    assert.equal(resolverModo({ riesgo: 'mvp', datos: [] }).noSoportado, false);
  });
});

describe('tabla congelada y resolver puro (CA-002-04, CA-002-05)', () => {
  test('escribir en el suelo o en los mínimos lanza y no cambia nada', () => {
    assert.throws(() => { /** @type {any} */ (SUELO_NUCLEO).mutacion = 'exigir'; }, TypeError);
    assert.throws(() => { /** @type {any} */ (MINIMOS).mvp.mutacion = 'no'; }, TypeError);
    assert.throws(() => { /** @type {any} */ (MINIMOS.mvp.puertas_obligatorias).push('x'); }, TypeError);
    assert.throws(() => { /** @type {any} */ (MINIMOS).nuevo = {}; }, TypeError);
    assert.equal(MINIMOS.mvp.mutacion, 'exigir');
  });

  test('mutar el entorno o lo que devuelve el resolver no cambia la tabla', () => {
    const antes = JSON.stringify(MINIMOS);
    process.env.FRAGUA_MODO_RIESGO = 'prototipo';
    process.env.FORGE_MUTACION = 'no';
    try {
      const r = resolverModo({ riesgo: 'mvp', datos: [] });
      r.exigencias.mutacion = 'no';
      r.exigencias.puertas_obligatorias.length = 0;
      assert.equal(resolverModo({ riesgo: 'mvp', datos: [] }).exigencias.mutacion, 'exigir');
    } finally { delete process.env.FRAGUA_MODO_RIESGO; delete process.env.FORGE_MUTACION; }
    assert.equal(JSON.stringify(MINIMOS), antes);
  });

  test('el resolver y la tabla no importan E/S ni leen el entorno o el reloj', () => {
    for (const f of ['tabla.js', 'resolver.js']) {
      const src = readFileSync(join(RAIZ, 'core', 'modos', f), 'utf8');
      const importaciones = [...src.matchAll(/^import .* from ['"]([^'"]+)['"]/gm)].map((m) => m[1]);
      assert.ok(importaciones.every((i) => i.startsWith('./')), `${f} importa ${importaciones.join(', ')}`);
      assert.doesNotMatch(src, /process\.env|Date\.now|new Date|Math\.random|require\(/, f);
    }
  });

  test('mismas entradas, mismo resultado', () => {
    const e = { riesgo: 'mvp', datos: ['pagos'], proyecto: { mutacion_minima: 0.8 } };
    assert.deepEqual(resolverModo(e, []), resolverModo(e, []));
  });
});
