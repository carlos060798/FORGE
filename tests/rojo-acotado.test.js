// @ts-check
/** Spec 2026-12-28-beta4-tanda-3, CA-001-08 (M15): el rojo mira solo las pruebas nuevas. Ejecutor local falso, sin modelo. */

import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

import { comandosDelRojo } from "../core/ciclo/rojo-acotado.js";
import { dividirComando } from "../core/sandbox/sandbox-runner.js";
import { proyecto, ejecutarRol } from "./helpers-contexto.js";

const PRUEBA = "import { test } from 'node:test';\ntest('a', () => {});\n";
const con = (/** @type {string|null} */ guion, /** @type {Record<string, string>} */ extra = {}) => proyecto({
  "package.json": JSON.stringify({ type: "module", ...(guion === null ? {} : { scripts: { test: guion } }) }),
  "tests/a.test.js": PRUEBA, "tests/sub/b.test.js": PRUEBA, "tests/ayuda.js": "export const x = 1;\n", ...extra,
});
const A = ["tests/a.test.js"];

describe("CA-001-08 — qué se ejecuta", () => {
  for (const [orden, guion, esperado] of /** @type {[string, string|null, string][]} */ ([
    ["node --test", null, "node --test tests/a.test.js"],
    ["node --test tests/", null, "node --test tests/a.test.js"],
    ["node --test tests/*.test.js", null, "node --test tests/a.test.js"],
    ["npm test", "node --test", "npm test -- tests/a.test.js"],
    ["npm test", "node --test tests/", "node --test tests/a.test.js"],
    ["npm test", "vitest run", "npm test -- tests/a.test.js"],
    ["npm test", "jest", "npm test -- tests/a.test.js"],
    ["pytest -q", null, ""],
  ])) {
    test(`${orden} (${guion ?? "sin guion"})`, () => {
      assert.deepEqual(comandosDelRojo(con(guion), orden, A), esperado ? [esperado] : null);
    });
  }

  test("pytest con pruebas de Python", () => {
    const cwd = con(null, { "tests/test_a.py": "def test_a():\n    assert True\n" });
    assert.deepEqual(comandosDelRojo(cwd, "python -m pytest -q", ["tests/test_a.py"]), ["python -m pytest -q tests/test_a.py"]);
  });

  test("un archivo sin pruebas no se ejecuta como prueba", () => {
    assert.deepEqual(comandosDelRojo(con("node --test"), "npm test", ["tests/ayuda.js", "tests/a.test.js"]), ["npm test -- tests/a.test.js"]);
    assert.equal(comandosDelRojo(con("node --test"), "npm test", ["tests/ayuda.js"]), null);
  });

  for (const [nombre, orden, guion, rutas] of /** @type {[string, string, string|null, string[]][]} */ ([
    ["ejecutor que no se conoce", "cargo test", null, A],
    ["guion que no se entiende", "npm test", "node scripts/pruebas.mjs", A],
    ["guion con dos órdenes", "npm test", "node --check x.js && node --test", A],
    ["una prueba fuera de lo que mira la suite", "node --test tests/sub/", null, A],
    ["opción con valor aparte", "node --test --test-reporter spec", null, A],
  ])) {
    test(`${nombre}: toda la suite`, () => assert.equal(comandosDelRojo(con(guion), orden, rutas), null));
  }
});

/** Ejecutor que lanza de verdad la orden en la carpeta de prueba, clonable como los del motor. */
class Ejecutor {
  constructor(/** @type {any} */ o) { this.o = o; }
  async test(/** @type {string} */ cwd) {
    this.o.ordenes.push(this.o.testCmd);
    const [orden, ...args] = dividirComando(this.o.testCmd);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(orden === "node" ? process.execPath : orden, args, { cwd, encoding: "utf8", env, timeout: 60_000 });
    return { exitCode: r.status, stdout: r.stdout, stderr: r.stderr, timedOut: false, infraError: false, durationMs: 1 };
  }
}

describe("CA-001-08 — una prueba ajena rota no da por bueno un rojo falso", () => {
  const ROTA = "import { test } from 'node:test';\ntest('rota', () => { throw new Error('ajena'); });\n";

  test("las pruebas nuevas pasan sin implementación: se dice, aunque la suite falle por otra", async () => {
    const cwd = proyecto({ "tests/rota.test.js": ROTA });
    /** @type {string[]} */ const ordenes = [];
    const runner = new Ejecutor({ runId: "r1", testCmd: "node --test", ordenes });
    const output = "```json\n" + JSON.stringify({ archivos: [{ ruta: "tests/a.test.js", contenido: PRUEBA }] }) + "\n```";
    const llamar = async () => ({ ok: true, output, inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" });
    const r = await ejecutarRol("qa", cwd, {}, { extra: { runner, llamar } });
    assert.equal(r.parcial.rojo?.estado, "pasan");
    assert.ok(ordenes.every((o) => o === "node --test tests/a.test.js"), ordenes.join(" | "));
    assert.ok(r.eventos.some((e) => e.type === "ciclo:rojo" && e.payload.acotado === true));
  });
});
