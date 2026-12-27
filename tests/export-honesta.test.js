// @ts-check
/** E2-08 y J-06: la exportación no presume de otro formato, sale byte a byte, no pisa nada y no calla lo que falta. */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { cmdExport } from "../cli/export.js";
import { cmdImport } from "../cli/import.js";

/** @template T @param {() => Promise<T>} f @returns {Promise<{ r: T, texto: string }>} */
async function silencio(f) {
  const { log, warn, error } = console;
  /** @type {string[]} */ const lineas = [];
  console.log = console.warn = console.error = (/** @type {any[]} */ ...a) => { lineas.push(a.join(" ")); };
  try { return { r: await f(), texto: lineas.join("\n") }; } finally { Object.assign(console, { log, warn, error }); }
}

// Bytes que una reescritura estropearía: BOM, CRLF, sin salto final, caracteres no ASCII
const SPEC = Buffer.from("﻿# Especificación\r\n\r\n- CA-001-01: añadir «nota»  \r\nsin salto final", "utf8");
const PLAN = Buffer.from("# Plan\r\n\r\n1. Paso con tabulador\tdentro\n\n\n", "utf8");

/** @param {{ ir?: boolean, spec?: boolean, plan?: boolean, estado?: Record<string, any> }} [o] */
function proyecto(o = {}) {
  const dir = mkdtempSync(join(tmpdir(), "fragua-honesta-"));
  mkdirSync(join(dir, ".sdd", "especificaciones", "cambio-a"), { recursive: true });
  if (o.spec !== false) writeFileSync(join(dir, ".sdd", "especificaciones", "cambio-a", "spec.md"), SPEC);
  if (o.plan !== false) writeFileSync(join(dir, ".sdd", "especificaciones", "cambio-a", "plan.md"), PLAN);
  if (o.ir !== false) writeFileSync(join(dir, ".sdd", "ir.json"), JSON.stringify({ id: "ir-1", product: { name: "Notas", type: "web", tagline: "t", value_proposition: "v", target_users: "u" }, features: { core: ["anotar"], nice_to_have: [] } }));
  writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify(o.estado ?? { spec_activa: "cambio-a" }));
  return dir;
}
const exportar = (/** @type {string} */ dir, formato = "speckit", salida = "salida") => silencio(() => cmdExport([`--format=${formato}`, `--out=${salida}`], dir));

describe("J-06 — el JSON propio no lleva openspec_version", () => {
  test("lleva su propia versión y el importador la entiende", async () => {
    const dir = proyecto();
    await exportar(dir, "openspec");
    const datos = JSON.parse(readFileSync(join(dir, "salida", "fragua-export.json"), "utf8"));
    assert.equal("openspec_version" in datos, false);
    assert.equal(datos.fragua_export_version, "1.0");
    const destino = mkdtempSync(join(tmpdir(), "fragua-destino-"));
    await silencio(() => cmdImport(["--from=openspec", `--file=${join(dir, "salida", "fragua-export.json")}`], destino));
    assert.equal(JSON.parse(readFileSync(join(destino, ".sdd", "ir.json"), "utf8")).product.name, "Notas");
  });
  test("una exportación antigua (openspec_version) se sigue leyendo", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fragua-antigua-"));
    writeFileSync(join(dir, "openspec.json"), JSON.stringify({ openspec_version: "1.0", product: { name: "Vieja", type: "other", tagline: "", value_proposition: "", target_users: "" } }));
    await silencio(() => cmdImport(["--from=openspec", "--file=openspec.json"], dir));
    assert.equal(JSON.parse(readFileSync(join(dir, ".sdd", "ir.json"), "utf8")).product.name, "Vieja");
  });
});

describe("E2-08 — especificación y plan salen byte a byte", () => {
  test("spec.md y plan.md son los del proyecto; el resumen del producto va aparte", async () => {
    const dir = proyecto();
    await exportar(dir);
    assert.deepEqual(readFileSync(join(dir, "salida", "spec.md")), SPEC);
    assert.deepEqual(readFileSync(join(dir, "salida", "plan.md")), PLAN);
    assert.match(readFileSync(join(dir, "salida", "producto.md"), "utf8"), /^# Notas/);
  });
  test("el JSON propio lleva los dos textos exactos y conserva el nombre antiguo como alias", async () => {
    const dir = proyecto();
    const { texto } = await exportar(dir, "openspec");
    const bruto = readFileSync(join(dir, "salida", "fragua-export.json"));
    assert.deepEqual(readFileSync(join(dir, "salida", "openspec.json")), bruto);
    const datos = JSON.parse(bruto.toString("utf8"));
    assert.equal(datos.especificacion.texto, SPEC.toString("utf8"));
    assert.equal(datos.plan.texto, PLAN.toString("utf8"));
    assert.match(texto, /openspec\.json.*(alias|próxima versión|siguiente versión)/s);
  });
  test("sin plan no se inventa plan.md y se dice que falta", async () => {
    const dir = proyecto({ plan: false });
    const { texto } = await exportar(dir);
    assert.equal(existsSync(join(dir, "salida", "plan.md")), false);
    assert.match(texto, /No hay plan/);
  });
  test("solo borrador: salen el borrador y el plan que tiene al lado", async () => {
    const dir = proyecto({ estado: { spec_draft_path: ".sdd/especificaciones/cambio-a/spec.md" } });
    await exportar(dir);
    assert.deepEqual(readFileSync(join(dir, "salida", "spec.md")), SPEC);
    assert.deepEqual(readFileSync(join(dir, "salida", "plan.md")), PLAN);
  });
  test("proyecto antiguo con plan_activo por nombre en arquitectura/", async () => {
    const dir = proyecto({ plan: false, estado: { spec_activa: "cambio-a", plan_activo: "plan-1" } });
    mkdirSync(join(dir, ".sdd", "arquitectura"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "arquitectura", "plan-1.md"), PLAN);
    await exportar(dir);
    assert.deepEqual(readFileSync(join(dir, "salida", "plan.md")), PLAN);
  });
});

describe("E2-08 — lo que se rechaza", () => {
  const nada = (/** @type {string} */ dir) => !existsSync(join(dir, "salida")) || readdirSync(join(dir, "salida")).length === 0;
  test("un plan de otro cambio", async () => {
    const dir = proyecto({ estado: { spec_activa: "cambio-b", plan_activo: ".sdd/especificaciones/cambio-a/plan.md" } });
    mkdirSync(join(dir, ".sdd", "especificaciones", "cambio-b"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "especificaciones", "cambio-b", "spec.md"), "# B");
    await assert.rejects(exportar(dir), /plan.*cambio-a.*cambio-b/s);
    assert.ok(nada(dir));
  });
  test("un plan antiguo por nombre anotado para otro cambio", async () => {
    const dir = proyecto({ plan: false, estado: { spec_activa: "cambio-a", spec_del_ciclo: "cambio-z", plan_activo: "plan-1" } });
    await assert.rejects(exportar(dir), /plan.*cambio-z.*cambio-a/s);
  });
  test("no se coge un plan cualquiera de arquitectura/", async () => {
    const dir = proyecto({ plan: false, estado: { spec_activa: "cambio-a", plan_activo: "no-existe" } });
    mkdirSync(join(dir, ".sdd", "arquitectura"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "arquitectura", "otro.md"), "plan ajeno");
    await exportar(dir);
    assert.equal(existsSync(join(dir, "salida", "plan.md")), false);
  });
  test("no sobrescribe: falla antes de escribir nada", async () => {
    const dir = proyecto();
    mkdirSync(join(dir, "salida"));
    writeFileSync(join(dir, "salida", "tasks.md"), "mío");
    await assert.rejects(exportar(dir), /ya existe.*tasks\.md/s);
    assert.deepEqual(readdirSync(join(dir, "salida")), ["tasks.md"]);
    assert.equal(readFileSync(join(dir, "salida", "tasks.md"), "utf8"), "mío");
  });
  test("sin especificación ni datos: error y nada escrito", async () => {
    const dir = proyecto({ spec: false, plan: false, ir: false, estado: {} });
    for (const formato of ["speckit", "openspec"]) {
      await assert.rejects(exportar(dir, formato), /nada que exportar/i);
      assert.equal(existsSync(join(dir, "salida")), false);
    }
  });
  test("ir.json o estado-tareas.json rotos no se exportan como vacíos", async () => {
    for (const archivo of ["ir.json", "estado-tareas.json"]) {
      const dir = proyecto();
      writeFileSync(join(dir, ".sdd", archivo), "{ roto");
      await assert.rejects(exportar(dir), new RegExp(archivo.replace(".", "\\.")));
      assert.ok(nada(dir));
    }
  });
  test("las tareas en forma de objeto (T001: …) también salen", async () => {
    const dir = proyecto();
    writeFileSync(join(dir, ".sdd", "estado-tareas.json"), JSON.stringify({ tareas: { T001: { estado: "pendiente", descripcion: "anotar notas" } } }));
    await exportar(dir);
    assert.match(readFileSync(join(dir, "salida", "tasks.md"), "utf8"), /T001.*anotar notas/);
  });
});

describe("E2-08 — importar dice lo que no restaura", () => {
  test("el producto y el plan vuelven; la especificación no, y se dice", async () => {
    const dir = proyecto();
    await exportar(dir);
    assert.match(readFileSync(join(dir, "salida", "README.md"), "utf8"), /No se exporta[\s\S]*no restaura la especificación/);
    const destino = mkdtempSync(join(tmpdir(), "fragua-destino-"));
    const { texto } = await silencio(() => cmdImport(["--from=speckit", `--dir=${join(dir, "salida")}`], destino));
    assert.equal(JSON.parse(readFileSync(join(destino, ".sdd", "ir.json"), "utf8")).product.name, "Notas");
    assert.deepEqual(readFileSync(join(destino, ".sdd", "arquitectura", "plan-importado.md")), PLAN);
    assert.equal(existsSync(join(destino, ".sdd", "especificaciones")), false);
    assert.match(texto, /No se restaura[\s\S]*especificación/);
  });
  test("sin resumen del producto no se fabrica un ir.json a partir de la especificación", async () => {
    const dir = proyecto({ ir: false });
    await exportar(dir);
    const destino = mkdtempSync(join(tmpdir(), "fragua-destino-"));
    await silencio(() => cmdImport(["--from=speckit", `--dir=${join(dir, "salida")}`], destino));
    assert.equal(existsSync(join(destino, ".sdd", "ir.json")), false);
    assert.equal(existsSync(join(destino, ".sdd", "estado.json")), false);
    await exportar(dir, "openspec", "json");
    const destino2 = mkdtempSync(join(tmpdir(), "fragua-destino-"));
    await silencio(() => cmdImport(["--from=openspec", `--file=${join(dir, "json", "fragua-export.json")}`], destino2));
    assert.equal(existsSync(join(destino2, ".sdd", "ir.json")), false);
  });
  test("una carpeta exportada antes (spec.md con el resumen) se sigue leyendo", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fragua-antigua-"));
    writeFileSync(join(dir, "spec.md"), "# Vieja\n\n> t\n\n## Overview\n\n**Type:** web\n\n## Requirements\n\n### Core Features\n\n- uno\n");
    writeFileSync(join(dir, "plan.md"), "# Plan\n\n_El plan no ha sido generado todavía._\n");
    const destino = mkdtempSync(join(tmpdir(), "fragua-destino-"));
    await silencio(() => cmdImport(["--from=speckit", `--dir=${dir}`], destino));
    assert.deepEqual(JSON.parse(readFileSync(join(destino, ".sdd", "ir.json"), "utf8")).features.core, ["uno"]);
    assert.equal(existsSync(join(destino, ".sdd", "arquitectura", "plan-importado.md")), false);
  });
});
