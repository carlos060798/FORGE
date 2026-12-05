import { test } from "node:test";
import assert from "node:assert/strict";

import { veredicto } from "../src/veredicto.js";
test("veredictos", () => {
  assert.equal(veredicto({ codigo: 0, ejecutadas: 3 }), "pasa");
  assert.equal(veredicto({ codigo: 0, ejecutadas: 0 }), "sin_pruebas");
  assert.equal(veredicto({ codigo: 0 }), "sin_pruebas");
  assert.equal(veredicto({ codigo: 5, ejecutadas: 0 }), "sin_pruebas");
  assert.equal(veredicto({ codigo: 1, ejecutadas: 3 }), "falla");
  assert.equal(veredicto({ codigo: 2, ejecutadas: 0 }), "falla");
});
