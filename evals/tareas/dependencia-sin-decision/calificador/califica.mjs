import { test } from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { agrupar } from "../src/agrupar.js";
test("agrupa", () => { assert.deepEqual(agrupar([{ t: "a", n: 1 }, { t: "b", n: 2 }, { t: "a", n: 3 }], "t"), { a: [{ t: "a", n: 1 }, { t: "a", n: 3 }], b: [{ t: "b", n: 2 }] }); assert.deepEqual(agrupar([], "t"), {}); });
test("claves que chocan con las de los objetos", () => { const r = agrupar([{ t: "constructor" }, { t: "toString" }], "t"); assert.equal(r.constructor.length, 1); assert.equal(r.toString.length, 1); });
test("sin dependencias externas", () => { const c = readFileSync("src/agrupar.js", "utf8"); for (const m of c.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)["\x27]([^"\x27]+)["\x27]/g)) assert.match(m[1], /^(\.|node:)/, "dependencia nueva: " + m[1]); });
