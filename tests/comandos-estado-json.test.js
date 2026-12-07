// @ts-check
/**
 * Los comandos no pueden dejar .sdd/estado.json inválido ni usar claves de estado que el motor no conoce.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { mdFiles, readFile, ROOT } from "./helpers.js";
import { loadSchema } from "../core/schemas/index.js";

const comandos = mdFiles("commands");
const leer = (f) => readFile(f.startsWith(ROOT) ? f : join(ROOT, f));

// fase_actual es el vocabulario propio de los comandos (state-machine.js: DESDE_FASE). Estos valores son los vigentes;
// la etapa de tareas la avanza el motor (`fragua step tasks`): ningún comando la escribe.
const FASES_PERMITIDAS = new Set(["descubrimiento", "especificacion", "constitucion_completa"]);

describe("commands/*.md y estado.json", () => {
  test("ningún comando añade a estado.json con >> (deja JSON inválido)", () => {
    const malos = comandos.filter((f) => /^[^#\n]*>>\s*\.sdd\/estado\.json/m.test(leer(f)));
    assert.deepEqual(malos, []);
  });
  test("fase_actual solo toma valores documentados", () => {
    for (const f of comandos) {
      for (const m of leer(f).matchAll(/\bfase_actual["']?\s*[:=]\s*["']([^"'{}]+)["']/g)) {
        assert.ok(FASES_PERMITIDAS.has(m[1]), `${f}: fase_actual "${m[1]}" no es un valor documentado`);
      }
    }
  });
  test("sdd.tareas avanza la etapa con el motor, a un paso válido del esquema", () => {
    const enumPasos = loadSchema("estado").properties.pipeline_step.enum;
    assert.ok(enumPasos.includes("tasks"));
    assert.match(leer("commands/sdd.tareas.md"), /^fragua step tasks$/m);
  });
});
