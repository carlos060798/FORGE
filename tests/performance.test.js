// @ts-check
/**
 * Rendimiento local de FORGE medido contra el código REAL del proyecto, sin umbrales absolutos
 * (spec 2026-11-29-pruebas-que-detectan).
 *
 * Antes se medían reimplementaciones locales (un parser de frontmatter copiado, `Set.has`, una función
 * `compact` escrita en la prueba) contra milisegundos fijos que dependían de la carga de la máquina: una
 * regresión del producto no las movía y un pico de carga las tumbaba. Aquí:
 *   - se llama a las funciones de verdad (`AgentRegistry.load`, `evaluarComando`, `limpiarTypeScript`);
 *   - cada medida es la MEDIANA de varias repeticiones, tomada en el mismo proceso;
 *   - se compara con una operación de control hecha en el mismo momento (leer los mismos archivos) o con
 *     la misma operación sobre una entrada más pequeña. Lo que se vigila es la razón entre las dos, con un
 *     factor amplio: el objetivo es cazar una degradación de orden de magnitud (algo que pasa a ser
 *     cuadrático, un parseo que relee el disco), no medir milisegundos.
 *
 * No mide la latencia de los modelos (depende del proveedor y no es reproducible aquí). Retiradas con
 * su razón en la spec: lectura de comandos y de skills (solo medían el disco), el recorrido de carpetas
 * (reimplementación local) y la compresión de memoria (función copiada en la prueba).
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";
import { AgentRegistry } from "../core/agent-registry.js";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { limpiarTypeScript } from "../guardian/ast-indexer.js";

/** @param {number[]} v */
function mediana(v) {
  const t = [...v].sort((a, b) => a - b);
  return t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2;
}

/**
 * Mediana en ms de `n` ejecuciones, tras una de calentamiento que no cuenta.
 * @param {() => void} fn @param {number} [n]
 */
function medir(fn, n = 15) {
  fn();
  const tiempos = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    fn();
    tiempos.push(performance.now() - t0);
  }
  return mediana(tiempos);
}

/**
 * Silencia `console.warn` mientras corre `fn` (el registro avisa de las cabeceras que normaliza).
 * @template T @param {() => T} fn @returns {T}
 */
function sinAvisos(fn) {
  const original = console.warn;
  console.warn = () => {};
  try { return fn(); } finally { console.warn = original; }
}

describe("rendimiento: cargar los agentes con el código real", () => {
  const dir = join(ROOT, "agents");
  const archivos = readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => join(dir, f));

  test("AgentRegistry.load tarda como mucho 25 veces lo que leer esos mismos archivos", () => {
    assert.ok(archivos.length >= 10, `solo hay ${archivos.length} agentes`);
    const operacion = medir(() => { const r = new AgentRegistry(); sinAvisos(() => r.load(dir)); assert.ok(r.agents.size >= 10); });
    const control = medir(() => { for (const f of archivos) readFileSync(f, "utf8"); });
    assert.ok(
      operacion < 25 * control,
      `AgentRegistry.load: mediana ${operacion.toFixed(2)} ms frente a ${control.toFixed(2)} ms de leer los ${archivos.length} archivos (límite: 25 veces)`,
    );
  });
});

describe("rendimiento: reglas del guardián (evaluarComando real)", () => {
  const unidad = "ls -la && git status ; npm test -- --foo ; ";

  test("el coste crece de forma acotada con el tamaño: una orden 4 veces más larga no tarda más de 12 veces", () => {
    const corta = unidad.repeat(10);
    const larga = unidad.repeat(40);
    // La salida de las dos ha de ser la misma clase (ni una ni otra se bloquea): mide lo mismo.
    assert.equal(evaluarComando(corta), null);
    assert.equal(evaluarComando(larga), null);
    const tCorta = medir(() => { evaluarComando(corta); }, 21);
    const tLarga = medir(() => { evaluarComando(larga); }, 21);
    assert.ok(
      tLarga < 12 * Math.max(tCorta, 0.05),
      `evaluarComando: ${tCorta.toFixed(3)} ms con la orden corta y ${tLarga.toFixed(3)} ms con una 4 veces más larga (límite: 12 veces)`,
    );
  });
});

describe("rendimiento: indexado de código (limpiarTypeScript real)", () => {
  const fuente = readFileSync(join(ROOT, "guardian", "ast-indexer.js"), "utf8");

  test("limpiar un archivo real tarda como mucho 200 veces lo que recorrerlo línea a línea", () => {
    const operacion = medir(() => { assert.ok(limpiarTypeScript(fuente).length > 0); });
    const control = medir(() => { fuente.split("\n").map((l) => l.trim()); });
    assert.ok(
      operacion < 200 * Math.max(control, 0.02),
      `limpiarTypeScript: mediana ${operacion.toFixed(3)} ms frente a ${control.toFixed(3)} ms de control (límite: 200 veces)`,
    );
  });

  test("el coste crece de forma acotada con el tamaño: el doble de código no tarda más de 10 veces", () => {
    const simple = medir(() => { limpiarTypeScript(fuente); });
    const doble = medir(() => { limpiarTypeScript(fuente + "\n" + fuente); });
    assert.ok(
      doble < 10 * Math.max(simple, 0.05),
      `limpiarTypeScript: ${simple.toFixed(3)} ms con el archivo y ${doble.toFixed(3)} ms con el doble (límite: 10 veces)`,
    );
  });
});
