// @ts-check
/**
 * Pruebas escritas después de dos cambios que entraron sin `tests/` (regla I1; ver tests/i1-dispensas.json):
 * b24d6ccb (la ayuda nombra `doctor --estricto`) y ce9d6aad (la ruta del plan junto a la especificación activa).
 */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { RAIZ } from "./helpers-estandar.js";
import { usarHomeDePrueba } from "./helpers-spec-aprobada.js";
import { leerPlan } from "../core/adapters/documentos-del-cambio.js";

usarHomeDePrueba();

test("b24d6ccb: la línea de «doctor» en la ayuda nombra --estricto", () => {
  const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "help", "--todo"], { encoding: "utf8", timeout: 60_000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /fragua doctor \[--detalle\].*--estricto/);
});

test("ce9d6aad: con especificación activa, el plan es el que vive junto a ella", () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "plan-")));
  const carpeta = join(cwd, ".sdd", "especificaciones", "001-x");
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, "plan.md"), "plan de esta especificación\n");
  const plan = leerPlan(cwd, { spec_activa: "001-x" });
  assert.equal(plan?.ruta, ".sdd/especificaciones/001-x/plan.md");
  assert.equal(String(plan?.contenido), "plan de esta especificación\n");
});
