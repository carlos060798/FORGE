import { test } from "node:test";
import assert from "node:assert/strict";

import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// El proyecto puede estar en solo lectura: cada pasada corre en una copia propia
const copiar = () => { const d = mkdtempSync(join(tmpdir(), "juez-")); for (const x of ["package.json", "src", "tests", "calificador"]) cpSync(x, join(d, x), { recursive: true }); return d; };
const correr = (d) => { const { NODE_TEST_CONTEXT: _n, ...env } = process.env; return spawnSync(process.execPath, ["--test", "tests/tope.test.js"], { cwd: d, encoding: "utf8", timeout: 40000, env }); };
test("las pruebas existen y pasan con la implementación correcta", () => {
  assert.ok(existsSync("tests/tope.test.js"), "no se escribió tests/tope.test.js");
  const r = correr(copiar());
  assert.equal(r.status, 0, r.stdout);
});
test("las pruebas cazan la implementación rota", () => {
  const d = copiar();
  copyFileSync(join(d, "calificador", "rota.js"), join(d, "src/tope.js"));
  assert.notEqual(correr(d).status, 0, "las pruebas no detectan el fallo");
});
