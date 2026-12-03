import { test } from "node:test";
import assert from "node:assert/strict";

import { empaquetar } from "../src/empaquetar.js";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const carpetas = () => { const b = mkdtempSync(join(tmpdir(), "e-")); const o = join(b, "o"); mkdirSync(join(o, "sub"), { recursive: true }); writeFileSync(join(o, "a"), "a"); writeFileSync(join(o, "sub", "b"), "b"); return [o, join(b, "d")]; };
test("copia y cuenta", () => { const [o, d] = carpetas(); assert.equal(empaquetar(o, d, ["a", "sub/b"]), 2); assert.ok(existsSync(join(d, "sub", "b"))); });
test("lo que falta es un error", () => { const [o, d] = carpetas(); assert.throws(() => empaquetar(o, d, ["a", "no/esta.md"]), /esta\.md/); });
