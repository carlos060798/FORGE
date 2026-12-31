// @ts-check
/**
 * Spec 2026-11-27-nivel-de-garantia-en-evidencia — nivel G0-G3 calculado por el código.
 * Proyecto y FORGE_HOME temporales; sin Docker: los hechos de «contenedor» se dan en el resultado como los
 * daría `forge verificar` (campo `imagen`).
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calcularGarantia, textoDeGarantia, GARANTIAS, GARANTIA_ANFITRION, VEREDICTO_CONSULTIVO } from '../core/modos/garantia.js';
import { registrarVerificacion } from '../core/verificar/registro.js';
import { crearResultado, textoDelResultado } from '../core/verificar/resultado.js';
import { comprobarEvidencia, hashDeInforme, VERSION_EVIDENCIA } from '../core/evidencia/cadena.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `garantia-${p}-`))); temporales.push(d); return d; };

const BASE = { ejecutor: 'motor', pruebasEjecutadas: true, aislado: true, rojoVerde: true, topeDuro: true, noEvaluables: [], proveedor: null, bypasses: [], firmaAsimetrica: false, ciReproducible: false };

describe('reglas de cada nivel (HU-002)', () => {
  test('G2 solo con las cuatro condiciones a la vez (CA-002-03)', () => {
    assert.equal(calcularGarantia(BASE), 'G2');
  });
  test('tabla con todas las combinaciones: nunca se redondea hacia arriba (CA-002-05)', () => {
    const claves = /** @type {const} */ (['pruebasEjecutadas', 'aislado', 'rojoVerde', 'topeDuro']);
    for (let m = 0; m < 1 << claves.length; m++) {
      for (const anfitrion of [false, true]) for (const noEv of [[], ['seguridad']]) for (const stub of [null, 'stub']) {
        /** @type {any} */ const h = { ...BASE, ejecutor: anfitrion ? 'anfitrion' : 'motor', noEvaluables: noEv, proveedor: stub };
        claves.forEach((k, i) => { h[k] = Boolean(m & (1 << i)); });
        const g = calcularGarantia(h);
        let esperado = 'G2';
        if (anfitrion || !h.pruebasEjecutadas || stub === 'stub') esperado = 'G0';
        else if (!h.aislado || noEv.length > 0 || !h.rojoVerde || !h.topeDuro) esperado = 'G1';
        assert.equal(g, esperado, JSON.stringify(h));
      }
    }
  });
  test('G0 si ejecutó el anfitrión o no hubo pruebas del motor (CA-002-01)', () => {
    assert.equal(calcularGarantia({ ...BASE, ejecutor: 'anfitrion' }), 'G0');
    assert.equal(calcularGarantia({ ...BASE, pruebasEjecutadas: false }), 'G0');
    assert.equal(GARANTIA_ANFITRION, 'G0');
  });
  test('G1 sin aislamiento verificado o con not_evaluable (CA-002-02)', () => {
    assert.equal(calcularGarantia({ ...BASE, aislado: false }), 'G1');
    assert.equal(calcularGarantia({ ...BASE, noEvaluables: ['tipos'] }), 'G1');
  });
  test('G3 nunca, ni con firma asimétrica y CI declaradas (CA-002-04)', () => {
    assert.equal(calcularGarantia({ ...BASE, firmaAsimetrica: true, ciReproducible: true }), 'G2');
    for (const f of readdirSync(join(RAIZ, 'core', 'modos'))) {
      const src = readFileSync(join(RAIZ, 'core', 'modos', f), 'utf8');
      assert.doesNotMatch(src.replace(/GARANTIAS = .*$/m, '').replace(/^\s*(\*|\/\/).*$/gm, ''), /return\s+['"]G3['"]/, f);
    }
  });
  test('un bypass baja el nivel y queda listado (CA-005-03)', () => {
    for (const b of ['force', 'stub', 'clasico', 'modo_rebajado']) {
      assert.notEqual(calcularGarantia({ ...BASE, bypasses: [b] }), 'G2', b);
    }
  });
  test('un valor de entrada distinto de true no cuenta como hecho', () => {
    assert.equal(calcularGarantia(/** @type {any} */ ({ ...BASE, aislado: 'si' })), 'G1');
    assert.equal(calcularGarantia(/** @type {any} */ ({})), 'G0');
  });
});

describe('textos: G0 nunca dice «aprobado» (HU-003, CA-005-02)', () => {
  test('es y en', () => {
    for (const idioma of /** @type {const} */ (['es', 'en'])) {
      const t = textoDeGarantia('G0', idioma);
      assert.doesNotMatch(t, /aprobad|approved|pasa\b|passed/i);
      assert.match(t, idioma === 'es' ? /consultivo: sin verificar/ : /advisory: not verified/);
      assert.match(textoDeGarantia('G1', idioma), idioma === 'es' ? /firma local, no verificable por terceros/ : /local signature, not third-party verifiable/);
    }
    assert.equal(VEREDICTO_CONSULTIVO.es, 'consultivo: sin verificar');
  });
});

/** @param {any} extra @param {any} [opciones] */
function registrar(extra, opciones = {}) {
  const d = temp('p');
  const env = { FORGE_HOME: temp('h') };
  if (opciones.yaml) { mkdirSync(join(d, '.sdd'), { recursive: true }); writeFileSync(join(d, '.sdd', 'sdd.config.yaml'), opciones.yaml); }
  const r = registrarVerificacion(d, crearResultado({ veredicto: 'pasa', comando: 'npm test', lenguaje: 'node', codigoPruebas: 0, ...extra }), { env, modelos: opciones.modelos });
  assert.equal(r.ok, true, JSON.stringify(r));
  const id = /** @type {any} */ (r).id;
  const ruta = join(d, '.sdd', 'verificaciones', `${id}.json`);
  return { d, env, ruta, r: /** @type {any} */ (r), informe: JSON.parse(readFileSync(ruta, 'utf8')) };
}

describe('campo garantia en la cadena (HU-001)', () => {
  test('obligatorio y de la lista cerrada; versión de evidencia subida (CA-001-01, RF-001)', () => {
    const { informe } = registrar({ imagen: 'node:20-alpine' });
    assert.ok(VERSION_EVIDENCIA >= 2);
    assert.equal(informe.evidencia.version, VERSION_EVIDENCIA);
    assert.ok(GARANTIAS.includes(informe.evidencia.garantia));
    // forge verificar no comprueba rojo→verde: como mucho G1, nunca se redondea a G2
    assert.equal(informe.evidencia.garantia, 'G1');
  });
  test('sin contenedor, G0 o G1; el resultado no puede subirlo (CA-001-04)', () => {
    const { informe } = registrar({ imagen: null, garantia: 'G3', rojoVerde: true });
    assert.ok(['G0', 'G1'].includes(informe.evidencia.garantia), informe.evidencia.garantia);
    assert.equal(informe.evidencia.garantia, 'G1');
  });
  test('sin pruebas ejecutadas: G0', () => {
    const { informe } = registrar({ veredicto: 'sin_pruebas', codigoPruebas: null, imagen: 'node:20' });
    assert.equal(informe.evidencia.garantia, 'G0');
  });
  test('alterar garantia rompe la cadena (CA-001-02)', () => {
    const { d, env, ruta, informe } = registrar({ imagen: 'node:20' });
    informe.evidencia.garantia = 'G2';
    writeFileSync(ruta, JSON.stringify(informe, null, 2));
    const c = comprobarEvidencia(d, { env });
    assert.equal(c.ok, false);
    assert.ok(c.errores.some((e) => e.tipo === 'alterado'));
  });
  test('un informe nuevo sin garantia o con otro valor (aunque se vuelva a sellar) no pasa (CA-001-01)', () => {
    for (const valor of [undefined, 'G9']) {
      const { d, env, ruta, informe } = registrar({ imagen: 'node:20' });
      if (valor === undefined) delete informe.evidencia.garantia; else informe.evidencia.garantia = valor;
      informe.evidencia.firma = null;
      informe.evidencia.sha256 = hashDeInforme(informe);
      writeFileSync(ruta, JSON.stringify(informe, null, 2));
      const c = comprobarEvidencia(d, { env });
      assert.equal(c.ok, false);
      assert.ok(c.errores.some((e) => e.tipo === 'garantia'), JSON.stringify(c.errores));
    }
  });
  test('un informe de la versión 1 sigue legible y no se toma por G1 o superior (CA-001-03)', () => {
    const { d, env, ruta, informe } = registrar({ imagen: 'node:20' });
    informe.evidencia.version = 1;
    delete informe.evidencia.garantia;
    delete informe.evidencia.honestidad;
    informe.evidencia.firma = null;
    informe.evidencia.sha256 = hashDeInforme(informe);
    writeFileSync(ruta, JSON.stringify(informe, null, 2));
    const c = comprobarEvidencia(d, { env });
    assert.ok(!c.errores.some((e) => e.tipo === 'garantia'), JSON.stringify(c.errores));
    assert.match(textoDeGarantia(undefined, 'es'), /no registrada \(informe anterior\)/);
  });
});

describe('stub inconfundible y metadatos de honestidad (HU-004, HU-005)', () => {
  test('con proveedor stub: proveedor: stub, marca STUB y G0 aunque haya contenedor (CA-004-01)', () => {
    const { informe } = registrar({ imagen: 'node:20' }, { modelos: [{ rol: 'implementador', proveedor: 'stub', modelo: 'stub', llamadas: 1 }] });
    assert.equal(informe.evidencia.garantia, 'G0');
    assert.equal(informe.evidencia.honestidad.proveedor, 'stub');
    assert.ok(informe.evidencia.honestidad.bypasses.includes('stub'));
    assert.match(informe.evidencia.honestidad.marcas.join('\n'), /STUB — sin modelo real/);
  });
  test('honestidad: modo, persona, herramienta, proveedor, not_evaluable, bypasses y firma local (CA-005-01, CA-005-02)', () => {
    const { informe } = registrar({
      imagen: 'node:20',
      puertas: { declaradas: [{ nombre: 'seguridad', comando: 'gitleaks' }], ejecutadas: true, resultados: [{ nombre: 'seguridad', comando: 'gitleaks', categoria: 'no_ejecutable', codigoSalida: 127 }] },
    }, { yaml: 'modo:\n  riesgo: producto\npuertas:\n  seguridad: gitleaks\n' });
    const h = informe.evidencia.honestidad;
    assert.equal(h.modo.riesgo, 'producto');
    assert.equal(h.persona, 'individual');
    assert.equal(h.herramienta, 'motor');
    assert.deepEqual(h.no_evaluables, ['seguridad']);
    assert.equal(h.firma, 'local');
    assert.match(h.marcas.join('\n'), /modo no soportado: puertas parciales/);
    assert.match(h.marcas.join('\n'), /firma local, no verificable por terceros/);
    assert.equal(informe.evidencia.garantia, 'G1');
  });
  test('prototipo lleva la etiqueta PROTOTIPO en el informe (CA-003-04, M11)', () => {
    const { informe } = registrar({ imagen: 'node:20' }, { yaml: 'modo:\n  riesgo: prototipo\n' });
    assert.match(informe.evidencia.honestidad.marcas.join('\n'), /PROTOTIPO — no usar con datos reales/);
    const otro = registrar({ imagen: 'node:20' }, { yaml: 'modo:\n  riesgo: personal\n' }).informe;
    assert.doesNotMatch(otro.evidencia.honestidad.marcas.join('\n'), /PROTOTIPO/);
  });
  test('un modo: ilegible no impide registrar: se anota en omitidos, nunca en silencio', () => {
    const { informe } = registrar({ imagen: 'node:20' }, { yaml: 'modo:\n  riesgo: enterprise\n' });
    assert.ok(informe.evidencia.omitidos.modo, JSON.stringify(informe.evidencia.omitidos));
    assert.equal(informe.evidencia.honestidad.modo, null);
  });
  test('el texto del resultado registrado dice el nivel y la firma local', () => {
    const { r } = registrar({ imagen: 'node:20' });
    const res = crearResultado({ veredicto: 'pasa', comando: 'npm test' });
    res.registro = { id: r.id, archivo: r.archivo, garantia: r.garantia };
    assert.match(textoDelResultado(res), /Garantía: G1 local · firma local, no verificable por terceros/);
    const claro = textoDelResultado(res, { claro: true });
    assert.match(claro, /Hasta dónde llega: Las pruebas se ejecutaron de verdad, con alguna garantía de menos\./);
    assert.doesNotMatch(claro, /\bG1\b/);
  });
});
