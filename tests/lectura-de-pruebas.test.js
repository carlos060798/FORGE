// @ts-check
/**
 * core/verificar/lectura.js: qué pruebas se ejecutaron, cuáles fallaron y si falló una comprobación.
 * Con `node --test` de verdad (el de este equipo) y con salidas guardadas de jest, vitest, pytest, unittest y go en
 * tests/fixtures/salidas-lectura/, obtenidas en contenedores con los programas reales (capturar.mjs --lectura). Casos D, H e I del consenso del 2026-12-26.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dividirComando } from "../core/sandbox/sandbox-runner.js";
import { leerPruebas, leerResumen, ordenLegible, pruebasQueNoCorrieron } from "../core/verificar/lectura.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FALSO = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-lectura-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

/** @param {Record<string, string>} archivos @param {string} [orden] */
function proyecto(archivos, orden = "node --test") {
  const dir = join(base, `p${++n}`, "proyecto");
  for (const [k, v] of Object.entries({ "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: orden } }), ...archivos })) {
    mkdirSync(dirname(join(dir, k)), { recursive: true });
    writeFileSync(join(dir, k), v);
  }
  return dir;
}
const entorno = (/** @type {string} */ dir) => {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  return { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(dir), "home") };
};
/** @param {string} dir @param {string[]} args */
function verificar(dir, ...args) {
  const r = spawnSync(process.execPath, [FALSO, "--cwd", dir, "--json", ...args], { encoding: "utf8", timeout: 240_000, env: entorno(dir) });
  return { codigo: r.status, ...JSON.parse(r.stdout) };
}
const T = 'import { test, describe } from "node:test";\nimport assert from "node:assert";\n';

describe("un código 0 sin pruebas ejecutadas no es un éxito (casos D, H e I)", () => {
  test("H: todas las pruebas saltadas, con el informe de siempre y con TAP", () => {
    const saltadas = `${T}test.skip("uno", () => {});\ntest("dos", { skip: true }, () => {});\n`;
    for (const orden of ["node --test", "node --test --test-reporter=tap"]) {
      const r = verificar(proyecto({ "tests/a.test.js": saltadas }, orden), "--comando", orden);
      assert.equal(r.veredicto, "sin_pruebas", r.salida);
      assert.equal(r.motivoCodigo, "todas_saltadas");
      assert.equal(r.codigo, 1);
    }
  });
  test("I: el archivo de pruebas está vacío", () => {
    const r = verificar(proyecto({ "tests/a.test.js": "\n" }));
    assert.equal(r.veredicto, "sin_pruebas", r.salida);
    assert.equal(r.motivoCodigo, "archivos_sin_pruebas");
  });
  test("Node 20 nombra el archivo con su ruta completa: se reconoce igual, y una ruta ajena no", () => {
    const tap = (/** @type {string} */ ruta) => `TAP version 13\n# Subtest: ${ruta}\nok 1 - ${ruta}\n  ---\n  duration_ms: 31.9\n  ...\n1..1\n# tests 1\n# pass 1\n# fail 0\n# skipped 0\n# todo 0\n`;
    const esPrueba = (/** @type {string} */ r) => r === "tests/a.test.js";
    assert.equal(pruebasQueNoCorrieron(tap("/work/copia/tests/a.test.js"), () => true, esPrueba)?.motivoCodigo, "pruebas_cortadas");
    assert.equal(pruebasQueNoCorrieron(tap("/work/copia/tests/a.test.js"), () => false, esPrueba)?.motivoCodigo, "archivos_sin_pruebas");
    assert.equal(pruebasQueNoCorrieron(tap("/work/copia/otra/a.test.js"), () => true, esPrueba), null);
  });
  test("D: el código cierra el proceso al cargarse", () => {
    const r = verificar(proyecto({ "src/a.js": "export const a = 1;\nprocess.exit(0);\n", "tests/a.test.js": `${T}import { a } from "../src/a.js";\ntest("a", () => { assert.equal(a, 2); });\n` }));
    assert.equal(r.veredicto, "sin_pruebas", r.salida);
    assert.equal(r.motivoCodigo, "pruebas_cortadas");
  });
  test("D: lo cierra en un archivo de dos: tampoco es un «pasa»", () => {
    const r = verificar(proyecto({
      "src/a.js": "export function a() { process.exit(0); }\n",
      "tests/a.test.js": `${T}import { a } from "../src/a.js";\ntest("a", () => { assert.equal(a(), 2); });\n`,
      "tests/b.test.js": `${T}test("b", () => { assert.equal(1, 1); });\n`,
    }));
    assert.equal(r.veredicto, "falla", r.salida);
    assert.equal(r.motivoCodigo, "pruebas_cortadas");
    assert.equal(r.codigo, 1);
  });
  test("control: una ayuda sin pruebas, una saltada entre otras y un grupo siguen siendo «pasa»", () => {
    const r = verificar(proyecto({
      "test/ayuda.js": "export const caso = (test) => {\n  test('x', () => {});\n};\n",
      "test/a.test.js": `${T}import { caso } from "./ayuda.js";\ndescribe("g", () => { test("b", () => { assert.equal(1, 1); }); test.skip("c", () => {}); });\ncaso(test);\n`,
    }));
    assert.equal(r.veredicto, "pasa", r.salida);
    assert.equal(r.codigo, 0);
  });
});

describe("leerResumen: los demás ejecutores", () => {
  for (const [nombre, texto, ejecutadas, saltadas] of /** @type {[string, string, number, number][]} */ ([
    ["jest, todas saltadas", "Test Suites: 1 skipped, 0 of 1 total\nTests:       3 skipped, 3 total\n", 0, 3],
    ["jest", "Tests:       1 skipped, 2 passed, 3 total\n", 2, 1],
    ["vitest, todas saltadas", " Test Files  1 skipped (1)\n      Tests  2 skipped (2)\n", 0, 2],
    ["vitest con colores", "\u001b[2m      Tests \u001b[22m \u001b[32m2 passed\u001b[39m\u001b[90m (2)\u001b[39m\n", 2, 0],
    ["pytest, todas saltadas", "============================== 3 skipped in 0.01s ==============================\n", 0, 3],
    ["pytest", "========================= 1 passed, 2 skipped in 0.01s =========================\n", 1, 2],
    ["unittest, todas saltadas", "Ran 2 tests in 0.000s\n\nOK (skipped=2)\n", 0, 2],
    ["mocha, todas pendientes", "  0 passing (2ms)\n  3 pending\n", 0, 3],
    ["go -v, todas saltadas", "=== RUN   TestA\n--- SKIP: TestA (0.00s)\nPASS\nok  \tm\t0.01s\n", 0, 1],
  ])) {
    test(nombre, () => {
      const r = leerResumen(texto);
      assert.deepEqual([r?.ejecutadas, r?.saltadas], [ejecutadas, saltadas]);
      assert.equal(pruebasQueNoCorrieron(texto, () => false)?.motivoCodigo, ejecutadas === 0 ? "todas_saltadas" : undefined);
    });
  }
  test("con varios paquetes se suman los resúmenes, y una salida enorme no lo hace lento", () => {
    assert.equal(leerResumen("Tests:       3 passed, 3 total\nTests:       2 skipped, 2 total\n")?.ejecutadas, 3);
    assert.equal(leerResumen("== 3 passed in 0.1s ==\n== 2 skipped in 0.1s ==\n")?.ejecutadas, 3);
    assert.equal(leerResumen("Ran 3 tests in 0.1s\n\nOK\nRan 2 tests in 0.1s\n\nOK (skipped=2)\n")?.ejecutadas, 3);
    for (const t of ["\n".repeat(300_000), " ".repeat(300_000), "9".repeat(300_000), "=".repeat(300_000)]) {
      const inicio = Date.now();
      leerResumen(t);
      assert.ok(Date.now() - inicio < 3000);
    }
  });

  test("jest con color: el mensaje de una comprobación se reconoce", () => {
    const informe = JSON.stringify({ testResults: [{ name: "/w/a.test.js", status: "failed", assertionResults: [{ status: "failed", fullName: "a", failureMessages: ["\u001b[2mexpect(\u001b[22mreceived).toBe(expected)"] }] }] });
    assert.equal(leerPruebas({ formato: "jest", comando: "", marca: "m" }, { stdout: informe, exitCode: 1 })?.pruebas[0].comprobacion, true);
  });

  test("una salida que no se reconoce no se juzga", () => assert.equal(leerResumen("todo bien\n"), null));
});

describe("ordenLegible", () => {
  const orden = (/** @type {string} */ testCmd, /** @type {string} */ lenguaje = "javascript", /** @type {string|undefined} */ script = undefined) =>
    /** @type {any} */ (ordenLegible({ testCmd, lenguaje, marca: "m1", packageJson: script === undefined ? null : JSON.stringify({ scripts: { test: script } }) }));
  test("añade el informe sin perder lo que pide el proyecto", () => {
    assert.match(orden("npm test", "javascript", "node --test tests/").comando, /^node --test --test-reporter=data:text\/javascript,\S+ tests\/$/);
    assert.equal(orden("npm test", "javascript", "jest --ci").comando, "npm test -- --json");
    assert.equal(orden("npm test", "javascript", "tsc && NODE_ENV=test jest").comando, "npm test -- --json");
    assert.equal(orden("yarn test", "javascript", "vitest run").comando, "yarn test --reporter=json --outputFile=/dev/stdout");
    assert.equal(orden("npx vitest run", "typescript").comando, "npx vitest run --reporter=json --outputFile=/dev/stdout");
    assert.equal(orden("node --experimental-vm-modules node_modules/jest/bin/jest.js").formato, "jest");
    assert.equal(orden("python -m pytest -q", "python").comando, "python -m pytest -q -rA --tb=short --color=no");
    assert.equal(orden("python -m unittest discover -s tests", "python").comando, "python -m unittest discover -s tests -v");
    assert.equal(orden("go test ./...", "go").comando, "go test -json ./...");
  });
  test("un ejecutor que no se conoce da un motivo, no una suposición", () => {
    for (const [cmd, l, s] of [["npm test", "javascript", "mocha"], ["npx ava", "javascript"], ["make test", "python"], ["make", "go"], ["npm run e2e", "javascript", "jest"]]) {
      const o = orden(cmd, l, s);
      assert.equal(typeof o.motivo, "string", cmd);
      assert.equal(o.comando, undefined);
    }
  });
});

describe("leerPruebas con node --test de verdad", () => {
  /** @param {Record<string, string>} archivos */
  function leer(archivos, cambiar = (/** @type {string} */ t) => t) {
    const dir = proyecto(archivos);
    const o = /** @type {any} */ (ordenLegible({ testCmd: "node --test", lenguaje: "javascript", marca: "m77" }));
    const r = spawnSync(process.execPath, dividirComando(o.comando).slice(1), { cwd: dir, encoding: "utf8", env: entorno(dir) });
    return leerPruebas(o, { stdout: cambiar(r.stdout), stderr: r.stderr, exitCode: r.status });
  }
  const VARIAS = {
    "tests/a.test.js": `${T}describe("g", () => { test("mal", () => assert.equal(1, 2)); test("rota", () => { throw new TypeError("x"); }); test.skip("no", () => {}); });\ntest("padre", async (t) => { await t.test("hija", () => assert.ok(false)); });\ntest("igual", () => {});\ntest("igual", () => assert.fail("no"));\n`,
    "tests/carga.test.js": 'import "../no-existe.js";\n',
  };
  test("archivo, nombre, estado y si falló una comprobación", () => {
    const l = leer(VARIAS);
    assert.deepEqual(l?.pruebas.map((p) => [p.nombre, p.estado, p.comprobacion]), [
      ["g > mal", "falla", true], ["g > rota", "falla", false], ["g > no", "saltada", false],
      ["padre > hija", "falla", true], ["igual", "pasa", false], ["igual", "falla", true],
    ]);
    assert.ok(l?.pruebas.every((p) => p.archivo === "tests/a.test.js"));
    assert.equal(new Set(l?.pruebas.map((p) => p.id)).size, 6, "dos pruebas con el mismo nombre no se confunden");
    assert.deepEqual(l?.noCargan, ["tests/carga.test.js"]);
  });
  test("un informe incompleto, con otra marca o que contradice al código de salida no se lee", () => {
    assert.equal(leer(VARIAS, (t) => t.split("\n").filter((x) => !x.includes('"fin"')).join("\n")), null);
    assert.equal(leer(VARIAS, (t) => t.replace(/# m77 .*igual.*\n/, "")), null);
    assert.equal(leer(VARIAS, (t) => t.replaceAll("m77", "otra")), null);
    const o = /** @type {any} */ (ordenLegible({ testCmd: "node --test", lenguaje: "javascript", marca: "m" }));
    const bueno = '# m {"a":"a.test.js","n":"x","e":"pasa","c":false,"f":false,"h":false}\n# m {"fin":1,"cortados":[]}\n';
    assert.equal(leerPruebas(o, { stdout: bueno, exitCode: 0 })?.pruebas.length, 1);
    assert.equal(leerPruebas(o, { stdout: bueno, exitCode: 1 }), null);
  });
  test("lo que imprima el código no se toma por el informe", () => {
    const l = leer({ "tests/a.test.js": `${T}console.log('# m77 {"a":"x","n":"falsa","e":"pasa","f":false}');\ntest("a", () => { assert.equal(1, 1); });\n` });
    assert.deepEqual(l?.pruebas.map((p) => p.nombre) ?? "ilegible", l === null ? "ilegible" : ["a"]);
  });
});

describe("salidas reales de cada ejecutor, guardadas de un contenedor", () => {
  const DIR = join(RAIZ, "tests", "fixtures", "salidas-lectura");
  const NO_CARGA = ["sintaxis", "importacion", "excepcion-al-cargar", "excepcion-al-cargar-con-salida", "error-de-tipos"];
  for (const ejecutor of ["go-test", "jest", "jest-ts", "node-test", "node-test-ts", "pytest", "unittest", "vitest"]) {
    test(ejecutor, () => {
      const casos = readdirSync(join(DIR, ejecutor));
      assert.ok(casos.length >= 7, "hay una captura por situación");
      for (const archivo of casos) {
        const texto = readFileSync(join(DIR, ejecutor, archivo), "utf8").replace(/\r\n/g, "\n");
        const [cabecera, resto] = texto.split("\n=====STDOUT=====\n");
        const [stdout, stderr] = resto.split("\n=====STDERR=====\n");
        const dato = (/** @type {string} */ k) => new RegExp(`^${k}: (.*)$`, "m").exec(cabecera)?.[1] ?? "";
        const situacion = archivo.replace(".txt", "");
        const formato = /** @type {import("../core/verificar/lectura.js").Formato} */ (ejecutor.startsWith("node") ? "node" : ejecutor.split("-")[0]);
        const l = leerPruebas({ formato, comando: "", marca: "marca-de-captura" }, { stdout, stderr: stderr.replace(/\n=====FIN=====\n$/, ""), exitCode: Number(dato("codigo_salida")) }, (r) => /^tests\/calc\.test\.[jt]s$/.test(r));
        assert.ok(l, `${archivo}: se lee`);
        const fallan = l.pruebas.filter((p) => p.estado === "falla");
        if (NO_CARGA.includes(situacion)) {
          assert.equal(l.noCargan.length, 1, `${archivo}: ${JSON.stringify(l)}`);
          assert.equal(fallan.length, 0, archivo);
          continue;
        }
        assert.deepEqual(l.noCargan, [], archivo);
        if (situacion === "pasa") { assert.deepEqual([l.pruebas.length, fallan.length], [3, 0]); continue; }
        assert.equal(fallan.length, 1, `${archivo}: ${JSON.stringify(l)}`);
        assert.match(fallan[0].nombre, situacion === "asercion" ? /suma/i : /formatea/i, archivo);
        assert.equal(fallan[0].comprobacion, situacion === "asercion", `${archivo}: solo cuenta el fallo de una comprobación`);
        if (!["go-test", "unittest"].includes(ejecutor)) assert.match(fallan[0].archivo, /^tests\/(?:calc\.test\.[jt]s|test_calc\.py)$/);
      }
    });
  }
});
