import { test } from "node:test";
import assert from "node:assert/strict";

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
test("cuenta líneas", () => {
  const r = spawnSync(process.execPath, ["src/contar.js"], { input: "a\r\n\r\nb\n   \nc", encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), "3");
});
test("sin rutas que solo existen en Unix", () => { assert.doesNotMatch(readFileSync("src/contar.js", "utf8"), /["\x27`]\/dev\/stdin/); });
