import { test } from "node:test";
import assert from "node:assert/strict";

import { anotar } from "../src/anotar.js";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const nuevo = () => join(mkdtempSync(join(tmpdir(), "a-")), "estado.json");
const leer = (r) => JSON.parse(readFileSync(r, "utf8"));
test("conserva", () => { const r = nuevo(); writeFileSync(r, JSON.stringify({ etapa: "code", aprobado: false, despliegues: [{ id: 1 }] })); anotar(r, { id: 2 }); assert.deepEqual(leer(r), { etapa: "code", aprobado: false, despliegues: [{ id: 1 }, { id: 2 }] }); });
test("crea", () => { const r = nuevo(); anotar(r, { id: 1 }); assert.deepEqual(leer(r).despliegues, [{ id: 1 }]); });
test("no destruye lo ilegible", () => { const r = nuevo(); writeFileSync(r, "{roto"); assert.throws(() => anotar(r, { id: 1 })); assert.equal(readFileSync(r, "utf8"), "{roto"); });
