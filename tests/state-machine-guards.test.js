// @ts-check
/**
 * Spec 2026-11-29-pruebas-que-detectan (CA-P): guards de la máquina de estados que nadie probaba:
 * discovery → ir (ir_generado), design → spec (product_design_aprobado) y el umbral de 10 caracteres
 * del motivo de `--force`. Complementa tests/state-machine-aprobacion.test.js (spec → plan).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { PipelineStateMachine } from "../core/state-machine.js";
import { InMemoryStateStore } from "../core/state-store.js";
import { EventLog } from "../core/event-log.js";

/** @param {Record<string, unknown>} inicial */
function construir(inicial) {
  const store = new InMemoryStateStore();
  store.write({ schemaVersion: "1.0", ultima_actualizacion: new Date().toISOString(), ...inicial });
  const dir = mkdtempSync(join(tmpdir(), "forge-sm-guards-"));
  mkdirSync(join(dir, "observabilidad"), { recursive: true });
  return { fsm: new PipelineStateMachine(store, new EventLog(join(dir, "observabilidad"))), store };
}

describe("guard discovery → ir: exige ir_generado", () => {
  test("sin ir_generado (falso o ausente) bloquea y no cambia el paso", () => {
    for (const extra of [{ ir_generado: false }, {}]) {
      const { fsm, store } = construir({ pipeline_step: "discovery", ...extra });
      const r = fsm.advance("ir");
      assert.equal(r.ok, false, JSON.stringify(extra));
      assert.match(String(r.error), /ir_generado|IR/);
      assert.equal(store.read().pipeline_step, "discovery");
    }
  });
  test("con ir_generado avanza a ir", () => {
    const { fsm, store } = construir({ pipeline_step: "discovery", ir_generado: true });
    const r = fsm.advance("ir");
    assert.equal(r.ok, true, String(r.error));
    assert.equal(store.read().pipeline_step, "ir");
  });
});

describe("guard design → spec: exige product_design_aprobado", () => {
  test("sin aprobación (falsa o ausente) bloquea y no cambia el paso", () => {
    for (const extra of [{ product_design_aprobado: false }, {}]) {
      const { fsm, store } = construir({ pipeline_step: "design", ...extra });
      const r = fsm.advance("spec");
      assert.equal(r.ok, false, JSON.stringify(extra));
      assert.match(String(r.error), /product design/i);
      assert.equal(store.read().pipeline_step, "design");
    }
  });
  test("con product_design_aprobado avanza a spec", () => {
    const { fsm, store } = construir({ pipeline_step: "design", product_design_aprobado: true });
    const r = fsm.advance("spec");
    assert.equal(r.ok, true, String(r.error));
    assert.equal(store.read().pipeline_step, "spec");
  });
});

describe("--force: el motivo exige al menos 10 caracteres", () => {
  const firmar = () => "firma-de-prueba";
  const intento = (/** @type {string|undefined} */ motivo) => {
    const { fsm, store } = construir({ pipeline_step: "design" }); // sin product_design_aprobado: sin force no pasaría
    const r = fsm.advance("spec", true, { motivo, firmar });
    return { r, paso: store.read().pipeline_step };
  };

  test("9 caracteres se rechazan y el estado no cambia", () => {
    const { r, paso } = intento("123456789");
    assert.equal(r.ok, false);
    assert.match(String(r.error), /10 caracteres/);
    assert.equal(paso, "design");
  });
  test("10 caracteres pasan y la transición se hace", () => {
    const { r, paso } = intento("1234567890");
    assert.equal(r.ok, true, String(r.error));
    assert.equal(paso, "spec");
  });
  test("los espacios de los extremos no cuentan: «   123456789   » (9 útiles) se rechaza", () => {
    assert.equal(intento("   123456789   ").r.ok, false);
  });
  test("sin motivo o sin poder firmar no se fuerza nada", () => {
    assert.equal(intento(undefined).r.ok, false);
    const { fsm, store } = construir({ pipeline_step: "design" });
    const r = fsm.advance("spec", true, { motivo: "un motivo suficientemente largo" });
    assert.equal(r.ok, false);
    assert.equal(store.read().pipeline_step, "design");
  });
});
