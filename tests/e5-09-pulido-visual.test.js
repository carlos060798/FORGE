// @ts-check
/**
 * E5-09 (plan 2.0): un proyecto con pantalla termina su lista con una tarea de pulido visual de una sola vuelta, que parte
 * de código existente (queda exenta del rojo obligatorio) y que no aparece si no hay pantalla.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer } from "./d1-ayudas.js";
import { normalizarTareas } from "../core/tareas.js";

describe("E5-09: tarea final de pulido visual", () => {
  for (const ruta of [["plantillas", "tareas.md"], ["commands", "sdd.tareas.md"]]) {
    test(`${ruta.join("/")}: la describe`, () => {
      const t = leer(...ruta).replace(/\r\n/g, "\n");
      const i = t.indexOf("Pulido visual");
      assert.ok(i >= 0, "falta la tarea");
      const s = t.slice(i, i + 1600);
      for (const re of [/desarrollador-frontend/, /una sola vuelta/i, /360/, /1280/, /DESIGN\.md/, /parte_de_codigo_existente/, /sin pantalla/i, /pruebas[^\n]*verde/i]) {
        assert.match(s, re, String(re));
      }
    });
  }

  test("el motor conserva la exención que la orden le pide escribir", () => {
    const [t] = normalizarTareas({ tareas: { T009: { agente: "desarrollador-frontend", parte_de_codigo_existente: true } } }, "");
    assert.equal(t.parte_de_codigo_existente, true);
  });
});
