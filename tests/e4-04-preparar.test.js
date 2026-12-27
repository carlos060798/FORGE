// @ts-check
/** E4-04: con la tecnología decidida y la carpeta vacía, se crea el manifiesto mínimo y el ciclo puede arrancar. */

import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { ejecutar, escenario, lineas, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { prepararProyecto } from "../core/ciclo/preparar.js";
import { comprobarProyecto } from "../core/sandbox/preparar-imagen.js";
import { detectStack } from "../core/stack-detector.js";

const vacio = () => mkdtempSync(join(tmpdir(), "preparar-"));

describe("E4-04: preparar", () => {
  for (const [lenguaje, manifiesto, orden] of [["python", "requirements.txt", "python -m unittest discover"], ["javascript", "package.json", "npm test"], ["go", "go.mod", "go test ./..."]]) {
    test(`${lenguaje}: carpeta vacía`, () => {
      const cwd = vacio();
      assert.deepEqual(prepararProyecto(cwd, { lenguaje }), [manifiesto]);
      assert.equal(detectStack(cwd).lenguaje, lenguaje);
      assert.equal(comprobarProyecto(cwd, lenguaje, orden), null);
    });
  }

  test("no declara ninguna dependencia", () => {
    const cwd = vacio();
    prepararProyecto(cwd, { lenguaje: "javascript" });
    const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"));
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.scripts.test, "node --test");
  });

  test("con un manifiesto ya presente, o sin lenguaje cubierto, no escribe nada", () => {
    const cwd = vacio();
    writeFileSync(join(cwd, "go.mod"), "module x\n");
    assert.deepEqual(prepararProyecto(cwd, { lenguaje: "python" }), []);
    assert.deepEqual(readdirSync(cwd), ["go.mod"]);
    for (const decision of [{ lenguaje: "rust" }, { lenguaje: "estatico" }, null]) assert.deepEqual(prepararProyecto(vacio(), decision), []);
  });
});

describe("E4-04: `run` prepara antes de detectar la pila", () => {
  afterEach(() => matarPendientes());

  test("decisión Python y carpeta sin manifiesto: run crea requirements.txt y arranca el ciclo (Docker falso)", async () => {
    const e = escenario({ mutacion: "no" });
    const carpeta = join(e.dir, ".sdd", "especificaciones", "s1");
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, "spec.md"), "---\nid: s1\n---\n\n# spec de prueba\n");
    writeFileSync(join(carpeta, "decision-tecnica.yaml"), "lenguaje: python\n");
    rmSync(join(e.dir, "package.json"));
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
    assert.match(r.salida, /Preparado, sin dependencias: requirements\.txt \(python\)/);
    assert.match(r.salida, /Motor: ciclo verificado/);
    assert.ok(existsSync(join(e.dir, "requirements.txt")));
    assert.ok(lineas(e.llamadas).length > 0, r.salida);
  });

  test("carpeta sin manifiesto, decisión firmada y pruebas en el equipo: run lo crea y termina", async () => {
    const e = escenario({ mutacion: "no" });
    const carpeta = join(e.dir, ".sdd", "especificaciones", "s1");
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, "spec.md"), "---\nid: s1\npruebas_en: equipo\n---\n\n# spec de prueba\n");
    writeFileSync(join(carpeta, "decision-tecnica.yaml"), "lenguaje: javascript\n");
    rmSync(join(e.dir, "package.json"));
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"], { real: true, env: { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" } });
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /Preparado, sin dependencias: package\.json/);
    assert.ok(existsSync(join(e.dir, "package.json")));
  });
});
