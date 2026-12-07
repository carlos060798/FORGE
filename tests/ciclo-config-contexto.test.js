// @ts-check
/** Claves de compactación y memoria en el prompt (spec 2026-12-06, CA-004 y CA-005). */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { leerConfigCiclo, POR_DEFECTO } from "../core/ciclo/config.js";

function proyecto(motor) {
  const cwd = mkdtempSync(join(tmpdir(), "forge-cfg-ctx-"));
  mkdirSync(join(cwd, ".sdd"), { recursive: true });
  writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), `motor:\n${motor}\n`);
  return cwd;
}

test("por defecto la compactación y la memoria en el prompt están activas", () => {
  assert.equal(POR_DEFECTO.motor.compactacion, "si");
  assert.equal(POR_DEFECTO.motor.compactacion_umbral_bytes, 196608);
  assert.equal(POR_DEFECTO.motor.compactacion_conservar_turnos, 4);
  assert.equal(POR_DEFECTO.motor.memoria_en_prompt, "si");
  assert.equal(POR_DEFECTO.motor.memoria_max_bytes, 4096);
});

test("el proyecto puede apagarlas y bajar los umbrales", () => {
  const c = leerConfigCiclo(proyecto("  compactacion: no\n  compactacion_umbral_bytes: 50000\n  memoria_en_prompt: no\n  memoria_max_bytes: 1024"));
  assert.equal(c.motor.compactacion, "no");
  assert.equal(c.motor.compactacion_umbral_bytes, 50000);
  assert.equal(c.motor.memoria_en_prompt, "no");
  assert.equal(c.motor.memoria_max_bytes, 1024);
});

test("el proyecto no puede subir el umbral de compactación ni el tope de memoria", () => {
  const c = leerConfigCiclo(proyecto("  compactacion_umbral_bytes: 99999999\n  memoria_max_bytes: 99999999"));
  assert.equal(c.motor.compactacion_umbral_bytes, 196608);
  assert.equal(c.motor.memoria_max_bytes, 4096);
});

test("valores que no se entienden detienen la lectura", () => {
  assert.throws(() => leerConfigCiclo(proyecto("  compactacion: quizas")), /motor\.compactacion/);
  assert.throws(() => leerConfigCiclo(proyecto("  compactacion_conservar_turnos: 0")), /compactacion_conservar_turnos/);
  assert.throws(() => leerConfigCiclo(proyecto("  memoria_en_prompt: tal")), /memoria_en_prompt/);
  assert.throws(() => leerConfigCiclo(proyecto("  compactacion_umbral_bytes: mucho")), /compactacion_umbral_bytes/);
});
