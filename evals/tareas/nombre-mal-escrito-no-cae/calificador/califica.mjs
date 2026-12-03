import { test } from "node:test";
import assert from "node:assert/strict";

import { elegir } from "../src/elegir.js";
test("reconoce", () => { assert.equal(elegir("Local"), "local"); assert.equal(elegir("remoto"), "remoto"); });
test("no sustituye", () => { assert.throws(() => elegir("remto"), /remto/); assert.throws(() => elegir(undefined)); assert.throws(() => elegir("")); assert.throws(() => elegir("toString"), /toString/); });
