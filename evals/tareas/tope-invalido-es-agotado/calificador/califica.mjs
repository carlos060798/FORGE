import { test } from "node:test";
import assert from "node:assert/strict";

import { estado } from "../src/presupuesto.js";
test("casos normales", () => { assert.equal(estado({ tope: 2, gastado: 1 }), "ok"); assert.equal(estado({ tope: 2, gastado: 2 }), "agotado"); assert.equal(estado({ tope: 0, gastado: 0 }), "agotado"); });
test("falla cerrado", () => {
  for (const tope of [undefined, null, NaN, Infinity, -1, "5"]) assert.equal(estado({ tope, gastado: 0 }), "agotado", "tope " + String(tope));
  for (const gastado of [NaN, undefined]) assert.equal(estado({ tope: 5, gastado }), "agotado", "gastado " + String(gastado));
});
