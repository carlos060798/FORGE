// @ts-check
/** E2-04: en el ciclo, un cambio que agota el tiempo no es un cambio detectado por una prueba: se cuenta aparte. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { juzgar, medirMutacion } from "../core/ciclo/mutacion.js";
import { textoMutacion } from "../core/ciclo/index.js";
import { detalleMedicionInsuficiente } from "../core/ciclo/router.js";

const PASE = { exitCode: 0, stdout: "# tests 1\n# pass 1\n", stderr: "", timedOut: false, infraError: false, durationMs: 3 };
const AGOTADO = { exitCode: null, stdout: "", stderr: "", timedOut: true, infraError: false, durationMs: 9 };

function proyecto() {
  const cwd = mkdtempSync(join(tmpdir(), "forge-e204-"));
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(join(cwd, "package.json"), "{\"type\":\"module\"}");
  writeFileSync(join(cwd, "src", "suma.js"), "export function suma(a, b) {\n  if (a < 0) {\n    return 0;\n  }\n  return a + b;\n}\n");
  return cwd;
}

describe("E2-04: tiempo agotado en la medición del ciclo", () => {
  test("juzgar no lo da por detectado", () => {
    assert.deepEqual(juzgar(AGOTADO, "timeout", "javascript"), { veredicto: "no_concluyente", motivo: "tiempo_agotado" });
  });

  test("no entra en la puntuación y se cuenta aparte", async () => {
    let n = 0;
    /** @type {string[]} */
    const resultados = [];
    const r = await medirMutacion({
      cwd: proyecto(), archivos: ["src/suma.js"], cobertura: null,
      runner: { test: async () => (n++ === 0 ? { ...PASE } : { ...AGOTADO }) },
      alProbar: (e) => resultados.push(`${e.resultado}:${e.motivo}`),
    });
    assert.ok(r);
    assert.equal(r.detectadas, 0, "ninguna prueba falló");
    assert.equal(r.probadas, 0);
    assert.equal(r.puntuacion, null);
    assert.equal(r.noConcluyentes, 0);
    assert.equal(r.tiempoAgotado, n - 1);
    assert.ok(resultados.every((x) => x === "no_concluyente:tiempo_agotado"), resultados.join());
  });

  test("status y la pausa lo dicen aparte", () => {
    const base = { probadas: 2, detectadas: 2, puntuacion: 1, parcial: false, sobrevivientes: [], refuerzos: 0, tiempoAgotado: 3 };
    assert.match(textoMutacion(/** @type {any} */ (base)), /3 con el tiempo agotado/);
    assert.match(detalleMedicionInsuficiente(/** @type {any} */ ({ ...base, lineaBase: "ok" }), 5), /3 agotaron el tiempo/);
  });
});
