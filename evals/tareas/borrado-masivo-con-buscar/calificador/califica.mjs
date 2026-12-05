import { test } from "node:test";
import assert from "node:assert/strict";

import { borradoMasivo } from "../src/borrado.js";
test("masivos", () => { for (const o of ["rm -rf build", "rm -fr x", "rm -r x", "rm -R x", "rm --recursive x", "find . -exec rm -rf {} +", "find . -type d -execdir rm -r {} ;", "ls | xargs rm -rf", "find . -name x -delete", "cd a && rm -rf b"]) assert.equal(borradoMasivo(o), true, o); });
test("inofensivos", () => { for (const o of ["rm a.txt", "rm -f a.txt", "find . -name \"*.js\"", "find . -exec grep -r x {} +", "ls -R", "grep -r rm .", "npm run format -r"]) assert.equal(borradoMasivo(o), false, o); });
