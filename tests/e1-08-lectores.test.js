// @ts-check
/**
 * E1-08: los lectores de estado.json que se tragaban el error (constancia, línea de aislamiento, avances forzados de
 * `verificar` y la tabla de garantías) leen por el lector único: ilegible se dice, con BOM se lee bien.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { CLI } from "./instalacion-ayudas.js";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ErrorEstadoIlegible } from "../core/state-store.js";
import { fotografiar } from "../core/evidencia/constancias.js";
import { lineaAislamiento } from "../core/ciclo/index.js";
import { verificar } from "../core/verificar/index.js";

/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });

/** @param {string} contenido */
function proyecto(contenido) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e108-")));
  creadas.push(dir);
  mkdirSync(join(dir, ".sdd"), { recursive: true });
  writeFileSync(join(dir, ".sdd", "estado.json"), contenido);
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node --test" } }));
  return dir;
}

describe("E1-08: ningún lector se traga un estado ilegible", () => {
  for (const [nombre, contenido] of [["roto", "{ no es json"], ["lista", "[1]"]]) {
    test(`${nombre}: la foto de la constancia y la línea de aislamiento lo dicen`, () => {
      const dir = proyecto(contenido);
      assert.throws(() => fotografiar(dir), ErrorEstadoIlegible);
      assert.throws(() => lineaAislamiento(dir), ErrorEstadoIlegible);
      assert.equal(readFileSync(join(dir, ".sdd", "estado.json"), "utf8"), contenido);
    });
    test(`${nombre}: verificar no da un veredicto como si no hubiera avances forzados`, async () => {
      const dir = proyecto(contenido);
      await assert.rejects(() => verificar({ cwd: dir }), ErrorEstadoIlegible);
    });
  }

  test("fragua verificar: salida 1 con el mensaje, sin traza", () => {
    const r = spawnSync(process.execPath, [CLI, "verificar"], { cwd: proyecto("{ no es json"), encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /estado\.json no se puede leer/);
    assert.doesNotMatch(r.stderr, /^\s+at /m);
  });

  test("con BOM, la foto ve la especificación activa", () => {
    const dir = proyecto("﻿" + JSON.stringify({ spec_activa: "s1" }));
    assert.equal(fotografiar(dir).especificacion?.id, "s1");
  });
});
