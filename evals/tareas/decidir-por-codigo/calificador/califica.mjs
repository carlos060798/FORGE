import { test } from "node:test";
import assert from "node:assert/strict";

import { publicado } from "../src/resultado.js";
test("manda el código", () => {
  assert.equal(publicado({ codigo: 0, salida: "" }), true);
  assert.equal(publicado({ codigo: 0, salida: "error: 0 errores" }), true);
  assert.equal(publicado({ codigo: 1, salida: "success" }), false);
  assert.equal(publicado({ codigo: 128, salida: "Repository created successfully" }), false);
  assert.equal(publicado({ codigo: null, salida: "ok" }), false);
});
