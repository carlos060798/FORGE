// @ts-check
/** E4-05: lenguaje, marco, datos y orden de pruebas llegan a los tres roles. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { proyecto, ejecutarRol } from "./helpers-contexto.js";
import { seccionProyecto } from "../core/ciclo/nodos.js";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const python = () => {
  const cwd = mkdtempSync(join(tmpdir(), "py-"));
  writeFileSync(join(cwd, "requirements.txt"), "flask==3.0.0\nsqlalchemy==2.0.0\npsycopg2==2.9.0\n");
  return cwd;
};

describe("E4-05: la tecnología en los tres mensajes", () => {
  for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
    test(`${rol}: proyecto Python`, async () => {
      const r = await ejecutarRol(rol, python(), {}, { extra: { testCmd: "python -m unittest discover" } });
      assert.match(r.mensaje, /Lenguaje: python[^]*Marco: Flask[^]*Datos: /);
      assert.match(r.mensaje, /## Comando de pruebas del proyecto\npython -m unittest discover/);
    });
  }

  test("un proyecto de JavaScript sin marco ni datos queda como estaba", () => {
    assert.doesNotMatch(seccionProyecto(proyecto()), /Lenguaje:|Marco:|Datos:/);
  });
});

describe("E4-05: la decisión de tecnología también llega", () => {
  test("carpeta sin manifiesto: lenguaje, marco y datos salen de decision-tecnica.yaml", () => {
    const cwd = mkdtempSync(join(tmpdir(), "dec-"));
    mkdirSync(join(cwd, ".sdd", "especificaciones", "s1"), { recursive: true });
    writeFileSync(join(cwd, ".sdd", "estado.json"), JSON.stringify({ spec_activa: "s1" }));
    writeFileSync(join(cwd, ".sdd", "especificaciones", "s1", "decision-tecnica.yaml"), "lenguaje: python\nmarco: FastAPI\ndatos: SQLite\n");
    assert.match(seccionProyecto(cwd), /Lenguaje: python[^]*Marco: FastAPI[^]*Datos: SQLite/);
  });
});
