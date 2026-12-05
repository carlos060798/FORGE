// @ts-check
/** CA-I05: export lee spec_activa y especificacion_activa (manda spec_activa). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { cmdExport } from "../cli/export.js";

async function exportar(estado, formato) {
  const dir = mkdtempSync(join(tmpdir(), "fragua-export-"));
  const log = console.log; console.log = () => {};
  try {
    for (const id of ["spec-a", "spec-b"]) {
      mkdirSync(join(dir, ".sdd", "especificaciones", id), { recursive: true });
      writeFileSync(join(dir, ".sdd", "especificaciones", id, "spec.md"), `CONTENIDO ${id}`);
    }
    writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify(estado));
    await cmdExport([`--format=${formato}`, "--out=salida"], dir);
    return { dir, leer: (n) => readFileSync(join(dir, "salida", n), "utf8") };
  } finally { console.log = log; }
}

test("plan.md toma la spec del alias especificacion_activa", async () => {
  const { dir, leer } = await exportar({ especificacion_activa: "spec-a" }, "speckit");
  try { assert.match(leer("plan.md"), /CONTENIDO spec-a/); } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("si están los dos nombres manda spec_activa", async () => {
  const { dir, leer } = await exportar({ spec_activa: "spec-b", especificacion_activa: "spec-a" }, "speckit");
  try { assert.match(leer("plan.md"), /CONTENIDO spec-b/); } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("openspec.json lleva la spec activa del alias en meta", async () => {
  const { dir, leer } = await exportar({ especificacion_activa: "spec-a" }, "openspec");
  try { assert.equal(JSON.parse(leer("openspec.json")).meta.spec_activa, "spec-a"); } finally { rmSync(dir, { recursive: true, force: true }); }
});
