// @ts-check
/**
 * E1-08: con un estado.json ilegible, `fragua doctor` no solo avisa: dice que no se borre y de dónde restaurarlo (el consejo
 * anterior, «bórralo para que se cree de nuevo», perdía el avance).
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CLI } from "./instalacion-ayudas.js";

const dir = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e108-doctor-")));
after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));

test("doctor, estado ilegible: aconseja restaurar una copia y no borrarlo", () => {
  const ruta = join(dir, ".sdd", "estado.json");
  mkdirSync(join(dir, ".sdd"), { recursive: true });
  writeFileSync(ruta, "{ no es json");
  const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd: dir, encoding: "utf8", timeout: 90_000 });
  const salida = r.stdout + r.stderr;
  assert.match(salida, /estado\.json malformado: no es un JSON válido/);
  assert.match(salida, /no lo borres: restaura una copia de \.sdd\/\.snapshots\//);
  assert.doesNotMatch(salida, /bórralo/);
  assert.equal(readFileSync(ruta, "utf8"), "{ no es json");
});
