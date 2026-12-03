import { test } from "node:test";
import assert from "node:assert/strict";

import { sumarConsumo } from "../src/gasto.js";
test("suma consumos válidos", () => { assert.equal(sumarConsumo(10, { tokens: 5 }), 15); assert.equal(sumarConsumo(10, { tokens: 0 }), 10); });
test("rechaza lo que haría bajar o romper el gasto", () => {
  for (const tokens of [-1, NaN, Infinity, 1.5, "7", undefined, null]) assert.throws(() => sumarConsumo(10, { tokens }), undefined, String(tokens));
});
