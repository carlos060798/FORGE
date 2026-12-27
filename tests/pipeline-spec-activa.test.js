// @ts-check
/**
 * La vista de pasos pinta `estado-cambio` (E2-09): los dos nombres del campo de la especificación activa los lee el
 * lector común, así que aquí se comprueba el comportamiento y no el texto del módulo del panel.
 */
import "./helpers-sin-residuos.js";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { estadoCambio } from "../core/estado-local.js";
import { usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true }); });

for (const campo of ["spec_activa", "especificacion_activa"]) {
  test(`estado-cambio lee ${campo}`, async () => {
    const dir = mkdtempSync(join(tmpdir(), "fragua-spec-activa-"));
    creadas.push(dir);
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "spec", [campo]: "s1" }));
    assert.equal((await estadoCambio(dir)).cambio, "s1");
  });
}
