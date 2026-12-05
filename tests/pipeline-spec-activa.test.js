// @ts-check
/**
 * ui/src/pipeline.js es un módulo de navegador (importa "/src/sse.js") y no se puede cargar en Node:
 * se comprueba su texto. La vista de pipeline debe leer los dos nombres del campo de la spec activa.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

test("ui/src/pipeline.js lee spec_activa y especificacion_activa", () => {
  const src = readFileSync(join(ROOT, "ui", "src", "pipeline.js"), "utf8");
  assert.match(src, /spec_activa/);
  assert.match(src, /especificacion_activa/);
});
