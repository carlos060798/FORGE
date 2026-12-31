// @ts-check
/**
 * CA-001-01 (E1-08): la comprobación de cobertura que acompaña a `verificar` lee el estado por el lector único; con un
 * estado ilegible lo dice en vez de callar.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coberturaDe } from "../cli/verificar.js";

const base = mkdtempSync(join(tmpdir(), "fragua-cob-estado-"));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

/** @param {string|null} estado texto de estado.json; null: sin archivo */
function proyecto(estado) {
  const dir = join(base, `p${++n}`);
  mkdirSync(join(dir, ".sdd", "especificaciones", "001-a"), { recursive: true });
  writeFileSync(join(dir, ".sdd", "especificaciones", "001-a", "spec.md"), "- **CA-001-01** algo\n");
  writeFileSync(join(dir, ".sdd", "especificaciones", "001-a", ".estado-tareas.json"), JSON.stringify([{ id: "T1", cubre_cas: ["CA-001-09"] }]));
  if (estado !== null) writeFileSync(join(dir, ".sdd", "estado.json"), estado);
  return dir;
}

describe("CA-001-01: cobertura y estado", () => {
  test("estado ilegible: lo dice", async () => {
    const t = await coberturaDe(proyecto("{ roto"));
    assert.match(String(t), /no se comprobó.*cobertura/i);
    assert.match(String(t), /estado\.json no se puede leer/);
  });
  test("con marca de orden de bytes se lee como en las demás órdenes", async () => {
    assert.match(String(await coberturaDe(proyecto('﻿{"especificacion_activa":"001-a"}'))), /COBERTURA-CA-SIN-TAREA/);
  });
  test("sin archivo no hay nada que decir", async () => {
    assert.equal(await coberturaDe(proyecto(null)), null);
  });
});
