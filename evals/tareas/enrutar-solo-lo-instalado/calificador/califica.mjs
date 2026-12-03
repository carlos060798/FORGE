import { test } from "node:test";
import assert from "node:assert/strict";

import { enrutar } from "../src/enrutar.js";
test("instalada", () => { assert.deepEqual(enrutar("sitio", ["forge", "sdd.crear-app"]), { orden: "sdd.crear-app" }); });
test("alternativa", () => { assert.deepEqual(enrutar("sitio", ["forge"]), { orden: "forge" }); });
test("nada instalado: lo dice", () => { const r = enrutar("verificar", []); assert.equal(r.orden, null); assert.match(r.motivo, /sdd\.verificar/); });
test("intención desconocida", () => { assert.deepEqual(enrutar("otra", ["forge"]), { orden: "forge" }); assert.equal(enrutar("otra", []).orden, null); });
