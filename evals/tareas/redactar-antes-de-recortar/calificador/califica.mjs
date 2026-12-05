import { test } from "node:test";
import assert from "node:assert/strict";

import { cola } from "../src/salida.js";
const clave = "TKN-" + "abcde".repeat(4);
test("redacta", () => { assert.equal(cola("x " + clave + " y", 200), "x [REDACTADO] y"); });
test("recortada tampoco", () => {
  const texto = "a".repeat(30) + clave + "z".repeat(10);
  for (let max = 1; max <= texto.length; max++) { const r = cola(texto, max); assert.ok(r.length <= max, "largo " + max); assert.doesNotMatch(r, /abcde|bcdea|cdeab|deabc|eabcd/, "max " + max); }
});
