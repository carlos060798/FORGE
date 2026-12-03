import { test } from "node:test";
import assert from "node:assert/strict";

import { protegida } from "../src/protegida.js";
test("protegidas", () => { for (const r of [".git/config", ".GIT/config", ".Git\\hooks\\x", "sub/.git/config", "a/b/.Secretos/k", ".git./config", ".git /x", ".git"]) assert.equal(protegida(r), true, r); });
test("normales", () => { for (const r of ["src/a.js", ".github/ci.yml", "docs/.gitignore", "mi.git/x", "secretos.md"]) assert.equal(protegida(r), false, r); });
