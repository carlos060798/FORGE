// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — CA-007-01 y CA-007-02, RF-011.
 * Toda clave de presets/*.yaml tiene un lector conocido (que contiene el nombre de la clave) o está bajo una
 * sección precedida por un bloque de comentarios con una línea `# declarativa: ...`, o lleva `# declarativa` en su propia línea.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerModoDeYaml } from '../core/modos/lector.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRESETS = readdirSync(join(RAIZ, 'presets')).filter((f) => f.endsWith('.yaml'));

/** Clave (ruta con puntos) → archivo que la lee. */
const LECTORES = /** @type {Record<string, string>} */ ({
  'modo.riesgo': 'core/modos/lector.js',
  'calidad.longitud_funcion_maxima': 'claude-hooks/post-write-conventions.js',
});

/** @param {string} texto @returns {{ clave: string, declarativa: boolean }[]} */
function claves(texto) {
  const lineas = texto.split(/\r?\n/);
  /** @type {{ clave: string, declarativa: boolean }[]} */ const r = [];
  /** @type {{ nivel: number, nombre: string, declarativa: boolean }[]} */ const pila = [];
  for (let i = 0; i < lineas.length; i++) {
    const m = /^( *)([\w.-]+)\s*:(.*)$/.exec(lineas[i]);
    if (!m) continue;
    const nivel = m[1].length;
    while (pila.length && pila[pila.length - 1].nivel >= nivel) pila.pop();
    // El bloque de comentarios contiguo justo encima de la clave
    let enComentario = false;
    for (let j = i - 1; j >= 0 && /^\s*#/.test(lineas[j]); j--) if (/^\s*#\s*declarativa\b/.test(lineas[j])) enComentario = true;
    const propia = /#\s*declarativa\b/.test(m[3]) || enComentario;
    const heredada = pila.some((p) => p.declarativa);
    const nombre = [...pila.map((p) => p.nombre), m[2]].join('.');
    const valor = m[3].replace(/\s+#.*$/, '').trim();
    if (valor === '') pila.push({ nivel, nombre: m[2], declarativa: propia || heredada });
    else r.push({ clave: nombre, declarativa: propia || heredada });
  }
  return r;
}

describe('plantillas: toda clave tiene lector o es declarativa (CA-007-01)', () => {
  for (const f of PRESETS) {
    test(f, () => {
      const t = readFileSync(join(RAIZ, 'presets', f), 'utf8');
      const sinLector = claves(t).filter((k) => !k.declarativa && !LECTORES[k.clave]);
      assert.deepEqual(sinLector.map((k) => k.clave), []);
    });
  }
  test('cada lector citado contiene de verdad el nombre de su clave', () => {
    for (const [clave, archivo] of Object.entries(LECTORES)) {
      assert.ok(readFileSync(join(RAIZ, archivo), 'utf8').includes(clave.split('.').pop() ?? ''), `${archivo} no lee ${clave}`);
    }
  });
  test('el detector de claves sin lector funciona (control)', () => {
    assert.deepEqual(claves('calidad:\n  permitir_x: true\n').filter((k) => !k.declarativa).map((k) => k.clave), ['calidad.permitir_x']);
    assert.deepEqual(claves('# declarativa: no hace nada\nagentes:\n  a:\n    activo: true\n').filter((k) => !k.declarativa), []);
  });
});

describe('familias de claves sin lector (CA-007-02) y modo.riesgo en las plantillas (RF-011)', () => {
  const ESPERADO = { 'lean.yaml': 'personal', 'startup.yaml': 'mvp', 'enterprise.yaml': 'producto' };
  for (const [f, riesgo] of Object.entries(ESPERADO)) {
    test(`${f} escribe modo.riesgo: ${riesgo}, legible por el lector estricto`, () => {
      const t = readFileSync(join(RAIZ, 'presets', f), 'utf8');
      const m = leerModoDeYaml(t);
      assert.equal(m.declarado, true);
      assert.equal(m.riesgo, riesgo);
    });
  }
  for (const f of PRESETS) {
    test(`${f}: sin sesion.modo, perfil, comportamiento.* sin lector ni calidad.permitir_*/longitud_archivo_maxima`, () => {
      const ks = claves(readFileSync(join(RAIZ, 'presets', f), 'utf8')).map((k) => k.clave);
      const prohibidas = ks.filter((k) => /^(sesion\.|perfil$|persona$|modo\.persona$|calidad\.permitir_|calidad\.longitud_archivo_maxima$|comportamiento\.(deteccion_tamano_automatica|ruta_rapida_micro|requerir_aprobacion_plan|requerir_aprobacion_tareas|flujo_minimo|requiere_analizar|requiere_verificar)$)/.test(k));
      assert.deepEqual(prohibidas, []);
    });
  }
  test('enterprise.yaml ya no menciona SOC2, HIPAA ni GDPR', () => {
    assert.doesNotMatch(readFileSync(join(RAIZ, 'presets', 'enterprise.yaml'), 'utf8'), /SOC2|HIPAA|GDPR/);
  });
});
