// @ts-check
/** E4-01: la orden de regresión (`no_cambiar`) por defecto es una orden válida en Go y en Python. Sin Go ni Python: se mira la orden. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import { comandoConArchivos, comandosDeRegresion, ejecutarNoCambiar } from "../core/ciclo/regresion.js";
import { dividirComando } from "../core/sandbox/sandbox-runner.js";

function proyecto(/** @type {Record<string, string>} */ archivos) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "e4-01-")));
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(cwd, ruta)), { recursive: true });
    writeFileSync(join(cwd, ruta), texto);
  }
  return cwd;
}
const prueba = (/** @type {string} */ n) => `package calc\n\nimport "testing"\n\nfunc ${n}(t *testing.T) {}\n`;

describe("E4-01: Python con unittest", () => {
  test("`discover` se sustituye por los archivos declarados", () => {
    assert.equal(comandoConArchivos("python -m unittest discover", ["tests/test_a.py", "tests/test_b.py"]),
      "python -m unittest tests/test_a.py tests/test_b.py");
  });
  test("las opciones de discover se quitan con su valor y las demás se conservan", () => {
    assert.equal(comandoConArchivos("python3 -m unittest discover -s tests -p test_*.py -v", ["tests/test_a.py"]),
      "python3 -m unittest -v tests/test_a.py");
  });
  test("pytest sigue añadiendo las rutas", () => {
    assert.equal(comandoConArchivos("python -m pytest", ["tests/test_a.py"]), "python -m pytest tests/test_a.py");
  });
});

describe("E4-01: Go", () => {
  test("un paquete: sus archivos menos las pruebas nuevas de la tarea, y solo las funciones declaradas", () => {
    const cwd = proyecto({
      "go.mod": "module x\n", "calc/calc.go": "package calc\n", "calc/calc_test.go": prueba("TestSuma"),
      "calc/nueva_test.go": prueba("TestNueva"),
    });
    const ordenes = comandosDeRegresion(cwd, "go test ./...", ["calc/calc_test.go"], { excluir: ["calc/nueva_test.go"] });
    assert.equal(ordenes.length, 1);
    assert.deepEqual(dividirComando(ordenes[0]), ["go", "test", "-run", "^(TestSuma)$", "./calc/calc.go", "./calc/calc_test.go"]);
  });
  test("dos paquetes dan dos órdenes; la raíz también vale", () => {
    const cwd = proyecto({ "a.go": "package m\n", "a_test.go": prueba("TestA"), "b/b.go": "package b\n", "b/b_test.go": prueba("TestB") });
    const ordenes = comandosDeRegresion(cwd, "go test -count=1 ./...", ["a_test.go", "b/b_test.go"]);
    assert.deepEqual(ordenes.map((o) => dividirComando(o)), [
      ["go", "test", "-count=1", "-run", "^(TestA)$", "./a.go", "./a_test.go"],
      ["go", "test", "-count=1", "-run", "^(TestB)$", "./b/b.go", "./b/b_test.go"],
    ]);
  });
  test("sin disco que mirar, la orden apunta al paquete y no repite ./...", () => {
    assert.equal(comandoConArchivos("go test ./...", ["calc/calc_test.go"]), "go test ./calc");
  });
  test("se detiene en el primer paquete que no pasa", async () => {
    const cwd = proyecto({ "a/a_test.go": prueba("TestA"), "b/b_test.go": prueba("TestB") });
    /** @type {string[]} */ const lanzadas = [];
    class Falso {
      constructor(o) { this.o = o; }
      async test() { lanzadas.push(this.o.testCmd); return { exitCode: 1, stdout: "FAIL", stderr: "" }; }
    }
    const r = await ejecutarNoCambiar({ runner: new Falso({ runId: "r", testCmd: "go test ./..." }), cwd, testCmd: "go test ./...", rutas: ["a/a_test.go", "b/b_test.go"], fase: "base" });
    assert.equal(r.categoria, "fail");
    assert.equal(lanzadas.length, 1);
  });
});
