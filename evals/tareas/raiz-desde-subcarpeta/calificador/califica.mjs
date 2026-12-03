import { test } from "node:test";
import assert from "node:assert/strict";

import { raiz } from "../src/raiz.js";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("sube hasta la carpeta", () => { const b = realpathSync(mkdtempSync(join(tmpdir(), "r-"))); mkdirSync(join(b, "p", ".fragua"), { recursive: true }); mkdirSync(join(b, "p", "a", "b"), { recursive: true }); writeFileSync(join(b, "p", "a", ".fragua"), "archivo"); assert.equal(raiz(join(b, "p", "a", "b")), join(b, "p")); assert.equal(raiz(join(b, "p")), join(b, "p")); });
test("sin proyecto, null", () => { const b = mkdtempSync(join(tmpdir(), "r-")); mkdirSync(join(b, "x")); assert.equal(raiz(join(b, "x")), null); });
