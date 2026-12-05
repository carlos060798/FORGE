import { test } from "node:test";
import assert from "node:assert/strict";

import { errores } from "../src/cuarentena.js";
const e = (o = {}) => ({ archivo: "a.test.js", incidencia: "#1", fecha: "2026-03-01", motivo: "carga", ...o });
test("válida, también justo a los 30 días", () => { assert.deepEqual(errores([e()], "2026-03-31"), []); assert.deepEqual(errores([], "2026-03-01"), []); });
test("cada regla", () => {
  for (const [lista, hoy] of [[[e()], "2026-04-01"], [[e()], "2026-02-28"], [[e({ incidencia: "12" })], "2026-03-02"], [[e({ motivo: " " })], "2026-03-02"], [[e(), e()], "2026-03-02"], [[1,2,3,4,5,6].map((n) => e({ archivo: n + ".test.js" })), "2026-03-02"]]) assert.ok(errores(lista, hoy).length > 0, JSON.stringify([lista[0], hoy]));
  assert.deepEqual(errores([1,2,3,4,5].map((n) => e({ archivo: n + ".test.js" })), "2026-03-02"), []);
});
