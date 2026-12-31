// @ts-check
/**
 * D2-06: un criterio de pantalla sin boceto detiene el arranque (`run` y `resume`) sin llamar a ningún modelo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { comprobarArranque } from "../core/arranque.js";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-d206-")));
  creadas.push(d);
  for (const [rel, texto] of Object.entries({ ".sdd/estado.json": JSON.stringify({ pipeline_step: "code", spec_activa: "s1" }), ...archivos })) {
    mkdirSync(dirname(join(d, rel)), { recursive: true });
    writeFileSync(join(d, rel), texto);
  }
  return d;
}
const SPEC = ".sdd/especificaciones/s1/spec.md";
const SIN = "# s1\n\n- CA-01 [pantalla] La persona ve la lista.\n";
const CON = "# s1\n\n- CA-01 [pantalla] La persona ve la lista (pantallas/01-lista.html).\n";

describe("D2-06: parada de diseño al arrancar", () => {
  test("el criterio de pantalla sin boceto sale con su código y el criterio", () => {
    const r = comprobarArranque(proyecto({ [SPEC]: SIN }));
    assert.equal(r.length, 1);
    assert.equal(r[0].codigo, "DIS-CRITERIO-SIN-BOCETO");
    assert.match(r[0].texto, /CA-01/);
  });

  test("con el boceto citado y presente, o sin criterios de pantalla, no hay parada", () => {
    assert.deepEqual(comprobarArranque(proyecto({ [SPEC]: CON, ".sdd/diseno/pantallas/01-lista.html": "<p>x</p>" })), []);
    assert.deepEqual(comprobarArranque(proyecto({ [SPEC]: "# s1\n\n- CA-01 Suma dos números.\n" })), []);
    assert.deepEqual(comprobarArranque(proyecto({})), []);
  });

  for (const orden of ["run", "resume"]) {
    test(`fragua ${orden} se detiene antes de pedir proveedor, también con --force`, () => {
      const d = proyecto({ [SPEC]: SIN });
      const env = { ...process.env, FRAGUA_HOME: join(d, "..", "casa-d206"), FRAGUA_LLM_PROVIDER: "", FORGE_LLM_PROVIDER: "", ANTHROPIC_API_KEY: "" };
      for (const extra of [["--detalle"], ["--force"]]) {
        const r = spawnSync(process.execPath, [CLI, orden, ...extra], { cwd: d, encoding: "utf8", timeout: 60_000, env });
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stderr, /DIS-CRITERIO-SIN-BOCETO/);
        assert.match(r.stderr, /No se construye nada/);
      }
      const claro = spawnSync(process.execPath, [CLI, orden], { cwd: d, encoding: "utf8", timeout: 60_000, env });
      assert.equal(claro.status, 1, claro.stdout + claro.stderr);
      assert.match(claro.stderr, /Falta el dibujo de una pantalla\.\s+Por qué: [\s\S]*Qué hacer: /);
      assert.doesNotMatch(claro.stderr, /DIS-CRITERIO|--force/);
    });
  }
});
