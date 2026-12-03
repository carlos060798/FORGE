import { test } from "node:test";
import assert from "node:assert/strict";

import { guardar } from "../src/guardar.js";
import { linkSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("sustituye en vez de reescribir", () => {
  const d = mkdtempSync(join(tmpdir(), "g-"));
  const ruta = join(d, "estado.json");
  writeFileSync(ruta, "{\"v\":1}");
  linkSync(ruta, join(d, "antes.json"));
  guardar(ruta, { v: 2 });
  assert.deepEqual(JSON.parse(readFileSync(ruta, "utf8")), { v: 2 });
  assert.deepEqual(JSON.parse(readFileSync(join(d, "antes.json"), "utf8")), { v: 1 }, "se escribió encima del archivo anterior");
  assert.deepEqual(readdirSync(d).sort(), ["antes.json", "estado.json"], "quedaron temporales");
});
test("crea el archivo si no existe y no lo rompe si los datos no se pueden convertir", () => {
  const d = mkdtempSync(join(tmpdir(), "g-"));
  const ruta = join(d, "estado.json");
  guardar(ruta, { v: 1 });
  const ciclo = {}; ciclo.yo = ciclo;
  assert.throws(() => guardar(ruta, ciclo));
  assert.deepEqual(JSON.parse(readFileSync(ruta, "utf8")), { v: 1 });
  assert.deepEqual(readdirSync(d), ["estado.json"]);
});
