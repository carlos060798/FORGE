// @ts-check
/**
 * Spec 2026-12-01-pruebas-que-detectan-2, CA-002-01 y CA-002-02: los guards de la máquina de estados que solo tenían
 * prueba del rechazo (`design → spec`, `plan → tasks`, `ir → design`) se prueban también cuando la condición SE CUMPLE,
 * y las salidas disponibles de cada paso y los errores de guard del paso actual quedan fijados.
 * Complementa tests/state-machine-guards.test.js (rechazos) y tests/state-machine-aprobacion.test.js (spec → plan).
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
  const dir = mkdtempSync(join(tmpdir(), "forge-sm-felices-"));
  mkdirSync(join(dir, "observabilidad"), { recursive: true });
  return { fsm: new PipelineStateMachine(store, new EventLog(join(dir, "observabilidad"))), store };
}

describe("caminos felices: cada guard deja pasar cuando se cumple la condición", () => {
  const CASOS = [
    { desde: "ir", hacia: "design", cumple: { ir_path: ".sdd/ir.json" }, noCumple: {}, error: /ir_path/ },
    { desde: "design", hacia: "spec", cumple: { product_design_aprobado: true }, noCumple: { product_design_aprobado: false }, error: /product design/ },
    // El plan lo comprueba quien llama sobre el archivo; lo que diga el estado no basta
    { desde: "plan", hacia: "tasks", cumple: {}, noCumple: { plan_activo: "2026-12-01-algo" }, error: /Falta el plan/, opciones: { localizarPlan: (/** @type {Record<string, any>} */ e) => (e.plan_activo ? { ok: false, motivo: "Falta el plan" } : { ok: true, ruta: "plan.md" }) } },
  ];
  for (const c of CASOS) {
    test(`${c.desde} → ${c.hacia}: con la condición avanza, la deja anotada y no devuelve error`, () => {
      const { fsm, store } = construir({ pipeline_step: c.desde, ...c.cumple });
      const r = fsm.advance(/** @type {any} */ (c.hacia), false, c.opciones ?? {});
      assert.equal(r.ok, true, String(r.error));
      assert.equal(r.error, undefined);
      assert.equal(r.from, c.desde);
      assert.equal(r.to, c.hacia);
      assert.equal(store.read().pipeline_step, c.hacia);
    });
    test(`${c.desde} → ${c.hacia}: sin la condición se rechaza con su motivo y el paso no cambia`, () => {
      const { fsm, store } = construir({ pipeline_step: c.desde, ...c.noCumple });
      const r = fsm.advance(/** @type {any} */ (c.hacia), false, c.opciones ?? {});
      assert.equal(r.ok, false);
      assert.match(String(r.error), c.error);
      assert.equal(store.read().pipeline_step, c.desde);
    });
  }

  test("el guard solo se evalúa en su propio paso: un paso sin guard avanza con el estado vacío", () => {
    const { fsm } = construir({ pipeline_step: "idea" });
    assert.equal(fsm.advance("discovery").ok, true);
  });

  // Spec 2026-12-04-pasos-con-guardas-y-ejecutor-local: la evidencia la comprueba quien llama y sin ella no se pasa
  for (const [desde, hacia] of [["tasks", "code"], ["code", "done"]]) {
    test(`${desde} → ${hacia}: solo con la evidencia comprobada; sin verificador falla cerrada`, () => {
      const { fsm, store } = construir({ pipeline_step: desde });
      const sin = fsm.advance(/** @type {any} */ (hacia));
      assert.equal(sin.ok, false);
      assert.match(String(sin.error), /verificarEvidencia/);
      assert.match(String(fsm.advance(/** @type {any} */ (hacia), false, { verificarEvidencia: () => "falta el verde" }).error), /falta el verde/);
      assert.equal(store.read().pipeline_step, desde);
      assert.equal(fsm.advance(/** @type {any} */ (hacia), false, { verificarEvidencia: () => null }).ok, true);
      assert.equal(store.read().pipeline_step, hacia);
    });
  }
});

describe("transiciones disponibles desde cada paso (CA-002-02)", () => {
  const SALIDAS = {
    idea: ["discovery"],
    discovery: ["ir"],
    ir: ["design"],
    design: ["spec"],
    spec: ["plan"],
    plan: ["tasks"],
    tasks: ["code"],
    code: ["done"],
    done: [],
  };
  for (const [paso, salidas] of Object.entries(SALIDAS)) {
    test(`desde ${paso}: ${salidas.length ? salidas.join(", ") : "ninguna"}`, () => {
      const { fsm } = construir({ pipeline_step: paso });
      assert.deepEqual(fsm.availableTransitions(), salidas);
    });
  }
  test("una transición que no está en la lista se rechaza y nombra las válidas", () => {
    const { fsm, store } = construir({ pipeline_step: "design" });
    const r = fsm.advance("plan");
    assert.equal(r.ok, false);
    assert.match(String(r.error), /Transición inválida: design → plan/);
    assert.match(String(r.error), /\[spec\]/);
    assert.equal(store.read().pipeline_step, "design");
  });
});

describe("errores de guard del paso actual (validateCurrentStep)", () => {
  test("solo trae los errores de las salidas del paso actual, no los de otros pasos", () => {
    // en `design` falta la aprobación del diseño; también faltarían ir_generado, ir_path, plan_activo y la spec, pero esos son de otros pasos
    const { fsm } = construir({ pipeline_step: "design" });
    const errores = fsm.validateCurrentStep();
    assert.equal(errores.length, 1);
    assert.match(errores[0], /product design/);
  });
  test("con la condición cumplida no hay errores", () => {
    const { fsm } = construir({ pipeline_step: "design", product_design_aprobado: true });
    assert.deepEqual(fsm.validateCurrentStep(), []);
  });
  test("cada paso con guard informa el suyo", () => {
    const ESPERADO = { discovery: /IR/, ir: /ir_path/, design: /product design/, spec: /spec activa/, plan: /plan activo/ };
    for (const [paso, patron] of Object.entries(ESPERADO)) {
      const { fsm } = construir({ pipeline_step: paso });
      const errores = fsm.validateCurrentStep();
      assert.equal(errores.length, 1, `${paso}: ${JSON.stringify(errores)}`);
      assert.match(errores[0], patron, paso);
    }
  });
  test("los pasos sin guard no informan errores", () => {
    for (const paso of ["idea", "tasks", "code", "done"]) {
      const { fsm } = construir({ pipeline_step: paso });
      assert.deepEqual(fsm.validateCurrentStep(), [], paso);
    }
  });
});
