// @ts-check
/**
 * E2-08 (resto, plan Fragua 2.0): el adaptador «speckit» (`fragua dispatch --adapter=speckit`) entrega la especificación
 * y el plan de ESE cambio byte a byte, no mezcla el plan de otro y falla antes de sobrescribir nada.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { SpecKitAdapter } from "../core/adapters/speckit-adapter.js";

const SPEC = "# Especificación\r\n\r\nCA-1  con dos espacios y sin salto final";
const PLAN = "# Plan\n\n\tcon tabulador\n";

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "fragua-traspaso-")));
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(dir, ruta)), { recursive: true });
    writeFileSync(join(dir, ruta), texto);
  }
  return dir;
}

const base = () => ({
  ".sdd/estado.json": JSON.stringify({ pipeline_step: "plan", spec_activa: "cambio-a" }),
  ".sdd/ir.json": JSON.stringify({ product: { name: "Producto" } }),
  ".sdd/especificaciones/cambio-a/spec.md": SPEC,
  ".sdd/especificaciones/cambio-a/plan.md": PLAN,
});

const despachar = (/** @type {string} */ cwd) => new SpecKitAdapter().ejecutar({ agente: "tester", tarea: "probar", cwd });
const salida = (/** @type {string} */ dir, /** @type {string} */ nombre) => readFileSync(join(dir, "speckit-handoff", nombre), "utf8");

describe("E2-08: traspaso del adaptador speckit", () => {
  test("spec.md y plan.md salen byte a byte; el resumen del producto va aparte", async () => {
    const dir = proyecto(base());
    const r = await despachar(dir);
    assert.equal(r.ok, true, r.error);
    assert.equal(salida(dir, "spec.md"), SPEC);
    assert.equal(salida(dir, "plan.md"), PLAN);
    assert.match(salida(dir, "producto.md"), /^# Producto/);
    assert.ok(r.artefactos?.includes("speckit-handoff/plan.md"));
    for (const f of ["spec.md", "plan.md", "producto.md"]) assert.ok(salida(dir, "README.md").includes(`\`${f}\``), f);
  });

  test("sin especificación no se inventa spec.md a partir del resumen", async () => {
    const dir = proyecto({ ".sdd/estado.json": "{}", ".sdd/ir.json": base()[".sdd/ir.json"] });
    const r = await despachar(dir);
    assert.equal(r.ok, true, r.error);
    assert.equal(existsSync(join(dir, "speckit-handoff", "spec.md")), false);
    assert.equal(existsSync(join(dir, "speckit-handoff", "plan.md")), false);
    assert.doesNotMatch(salida(dir, "README.md"), /`spec\.md`/);
  });

  test("falla antes de sobrescribir: no pisa lo que hay ni deja archivos a medias", async () => {
    const dir = proyecto({ ...base(), "speckit-handoff/spec.md": "lo mío" });
    const r = await despachar(dir);
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /spec\.md/);
    assert.deepEqual(readdirSync(join(dir, "speckit-handoff")), ["spec.md"]);
    assert.equal(salida(dir, "spec.md"), "lo mío");
  });

  test("un plan anotado de otra especificación se rechaza sin escribir nada", async () => {
    const archivos = base();
    delete (/** @type {Record<string, string>} */ (archivos))[".sdd/especificaciones/cambio-a/plan.md"];
    const dir = proyecto({
      ...archivos,
      ".sdd/estado.json": JSON.stringify({ spec_activa: "cambio-a", plan_activo: ".sdd/especificaciones/cambio-b/plan.md" }),
      ".sdd/especificaciones/cambio-b/plan.md": "plan ajeno",
    });
    const r = await despachar(dir);
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /cambio-b/);
    assert.equal(existsSync(join(dir, "speckit-handoff")), false);
  });
});
