// @ts-check
/**
 * Spec 2026-12-04-pruebas-sin-residuos: CA-003-01
 * Los archivos de prueba que más carpetas dejaban limpian lo suyo también cuando se ejecutan sueltos.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const AYUDA = join(RAIZ, "tests", "helpers-sin-residuos.js");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-limpieza-test-")));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));

/** Los que más dejaban en la medición del 2026-12-02, archivo a archivo. */
const PESADOS = readFileSync(join(RAIZ, "tests", "pesados-en-temporales.txt"), "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));

describe("limpieza por archivo (HU-003)", () => {
  test("CA-003-01: lo que crea un archivo que usa la ayuda, y sus procesos, desaparece al terminar", () => {
    const zona = join(base, "zona");
    mkdirSync(zona);
    const prueba = join(base, "residuos.test.js");
    // Un módulo importado DESPUÉS de la ayuda y que mira la zona temporal al cargarse: ya debe ver la propia
    writeFileSync(join(base, "al-cargar.mjs"), `import { tmpdir } from "node:os";
export const alCargar = tmpdir();
`);
    writeFileSync(prueba, `import ${JSON.stringify(pathToFileURL(AYUDA).href)};
import { alCargar } from "./al-cargar.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("deja carpetas", () => {
  const d = mkdtempSync(join(tmpdir(), "suyo-"));
  mkdirSync(join(d, "a"));
  writeFileSync(join(d, "a", "f"), "x");
  const hijo = execFileSync(process.execPath, ["-e", "console.log(require('os').tmpdir())"], { encoding: "utf8" }).trim();
  assert.equal(hijo, tmpdir());
  assert.equal(alCargar, tmpdir(), "la ayuda se ejecutó después que los demás imports");
});
`);
    const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
    const r = spawnSync(process.execPath, ["--test", prueba], { encoding: "utf8", timeout: 60_000, env: { ...heredado, TEMP: zona, TMP: zona, TMPDIR: zona } });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(readdirSync(zona), []);
  });

  test("CA-003-01: cada archivo pesado importa la ayuda antes que cualquier otra cosa", () => {
    assert.ok(PESADOS.length >= 10, `solo ${PESADOS.length}`);
    for (const archivo of PESADOS) {
      const primero = readFileSync(join(RAIZ, archivo), "utf8").split(/\r?\n/).find((l) => l.startsWith("import "));
      assert.match(String(primero), /^import ["']\.{1,2}\/helpers-sin-residuos\.js["'];/, archivo);
    }
  });
});
