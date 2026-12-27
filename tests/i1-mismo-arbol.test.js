// @ts-check
/** CA-001-07 (I1): qué cuenta como «el árbol sintáctico es igual» y qué dispensa exime. Sin modelo y sin red. */
import "./helpers-sin-residuos.js";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import { dispensaVale, mismoArbol, pasaSinDispensa } from "./helpers-mismo-arbol.js";

const BASE = "// uno\nexport const suma = (a, b) => `${a + b} total`;\n";

describe("mismoArbol", () => {
  test("cambiar comentarios, sangrado o una anotación es el mismo árbol", () => {
    assert.ok(mismoArbol("core/a.js", BASE, "/** otro */\nexport const suma = (/** @type {number} */ a, b) =>\n    `${a + b} total`;\n"));
  });
  test("cambiar una cadena, un operador o un nombre no lo es", () => {
    for (const otro of [BASE.replace("total", "suma"), BASE.replace("a + b", "a - b"), BASE.replace("suma =", "resta =")]) assert.ok(!mismoArbol("core/a.js", BASE, otro), otro);
  });
  test("archivo nuevo o borrado, no JavaScript o no analizable no cuentan como igual", () => {
    assert.ok(!mismoArbol("core/a.js", null, BASE));
    assert.ok(!mismoArbol("core/a.js", BASE, null));
    assert.ok(!mismoArbol("core/a.json", "{}", "{}"));
    assert.ok(!mismoArbol("core/a.js", "const (", "const ("));
  });
});

describe("pasaSinDispensa, sobre un repositorio de ejemplo", () => {
  const repo = mkdtempSync(join(tmpdir(), "i1-"));
  const git = (/** @type {string[]} */ ...args) => {
    const r = spawnSync("git", ["-C", repo, "-c", "user.name=p", "-c", "user.email=p@ejemplo.test", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=", ...args], { encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  /** @param {Record<string, string|null>} cambios */
  const commit = (cambios) => {
    for (const [ruta, texto] of Object.entries(cambios)) {
      if (texto === null) { rmSync(join(repo, ruta)); continue; }
      mkdirSync(dirname(join(repo, ruta)), { recursive: true });
      writeFileSync(join(repo, ruta), texto);
    }
    git("add", "-A");
    git("commit", "-qm", "c");
    return git("rev-parse", "HEAD");
  };
  git("init", "-q");
  commit({ "core/a.js": BASE, "cli/b.js": BASE });

  test("solo comentarios pasa; una conducta distinta no, salvo que toque tests/", () => {
    assert.ok(pasaSinDispensa(repo, commit({ "core/a.js": `// dos\n${BASE}` })));
    assert.ok(!pasaSinDispensa(repo, commit({ "core/a.js": BASE.replace("total", "suma") })));
    assert.ok(pasaSinDispensa(repo, commit({ "core/a.js": BASE, "tests/a.test.js": "// prueba\n" })));
    assert.ok(pasaSinDispensa(repo, commit({ "docs/x.md": "texto\n" })));
  });
  test("mover un archivo del producto fuera, darlo de alta o borrarlo no pasa", () => {
    assert.ok(!pasaSinDispensa(repo, commit({ "cli/b.js": null, "scripts/b.js": BASE })));
    assert.ok(!pasaSinDispensa(repo, commit({ "guardian/c.js": BASE })));
  });
});

describe("dispensaVale", () => {
  const completa = { commit: "0123456789", prueba: "tests/a.test.js", firma: "quien firma", fecha: "2026-12-23" };
  test("con firma, fecha y una prueba que existe", () => assert.ok(dispensaVale(completa, () => true)));
  test("sin firma, sin fecha o sin la prueba no exime", () => {
    for (const falta of [{ firma: "" }, { firma: "  " }, { fecha: "" }, { fecha: "ayer" }, { prueba: "" }]) assert.ok(!dispensaVale({ ...completa, ...falta }, () => true), JSON.stringify(falta));
    assert.ok(!dispensaVale(completa, () => false));
  });
});
