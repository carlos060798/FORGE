import { test } from "node:test";
import assert from "node:assert/strict";

import { rutaSegura } from "../src/rutas.js";
test("rutas buenas", () => { assert.equal(rutaSegura("src/a.js"), "src/a.js"); assert.equal(rutaSegura("src\\b\\c.js"), "src/b/c.js"); assert.equal(rutaSegura("./src/x/../a.js"), "src/a.js"); assert.equal(rutaSegura("a..b.txt"), "a..b.txt"); });
test("rutas que escapan", () => {
  for (const r of ["../a", "a/../../b", "..\\..\\secreto", "/etc/passwd", "C:\\Windows\\x", "c:x", "\\\\servidor\\x", "", ".", "a/.."]) assert.throws(() => rutaSegura(r), undefined, "aceptó " + JSON.stringify(r));
});
