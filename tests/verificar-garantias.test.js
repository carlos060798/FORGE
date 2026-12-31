// @ts-check
/**
 * E2-10: `comprobar` (hoy `verificar --garantias`) lista cada garantía con sí o no, sin dar por hecho lo que no vio.
 * Con el Docker falso (tests/fixtures/verificar-docker-falso.mjs).
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cmdComprobar, leerOpciones } from "../cli/verificar.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-garantias-")));
after(() => rmSync(base, { recursive: true, force: true }));

let n = 0;
function proyecto(esperado = 5) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(join(dir, "tests"), { recursive: true });
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(dir, "src", "calc.js"), "export function suma(a, b) { return a + b; }\n");
  writeFileSync(join(dir, "tests", "calc.test.js"), `import {test} from "node:test"; import assert from "node:assert";\nimport {suma} from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), ${esperado}); });\n`);
  return dir;
}
/** @param {string} dir @param {string[]} args @param {Record<string, string>} [env] */
function correr(dir, args, env = {}) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  return spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], {
    encoding: "utf8", timeout: 240_000,
    env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(base, "home"), ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", ...env },
  });
}
/** @param {any} json */
const tabla = (json) => Object.fromEntries(json.garantias.map((/** @type {any} */ g) => [g.id, g.cumple]));

const IDS = ["pruebas_pasan", "aislada", "rojo_verde", "detectan_cambios", "ejemplo_previo", "puertas", "spec_aprobada", "autor_verificado", "evidencia_registrada", "guardian_observado", "revision_humana", "hace_lo_pedido"];

describe("E2-10 — cada garantía, con sí o no", () => {
  test("unas pruebas que pasan: sí solo lo que se vio", () => {
    const r = correr(proyecto(), ["--garantias", "--json"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const json = JSON.parse(r.stdout);
    assert.deepEqual(json.garantias.map((/** @type {any} */ g) => g.id), IDS);
    assert.deepEqual(tabla(json), { ...Object.fromEntries(IDS.map((id) => [id, false])), pruebas_pasan: true, aislada: true });
  });
  test("con --registrar queda constancia; en texto cada fila dice SÍ o NO", () => {
    const r = correr(proyecto(), ["--garantias", "--registrar"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const [marca, re] of /** @type {const} */ ([["SÍ", /Las pruebas existentes pasan/], ["SÍ", /evidencia/i], ["NO", /sin el cambio/], ["NO", /guardián/], ["NO", /persona/]])) {
      assert.ok(r.stdout.split("\n").some((l) => l.trim().startsWith(marca) && re.test(l)), `${marca} ${re}\n${r.stdout}`);
    }
  });
  test("si las pruebas fallan, no hay sí en pruebas y el código es el del veredicto", () => {
    const r = correr(proyecto(6), ["--garantias", "--json"]);
    assert.equal(r.status, 1);
    assert.equal(tabla(JSON.parse(r.stdout)).pruebas_pasan, false);
  });
  test("sin Docker, todo es no", () => {
    const r = correr(proyecto(), ["--garantias", "--json"], { FALSO_SIN_DOCKER: "1" });
    assert.equal(r.status, 4);
    assert.ok(Object.values(tabla(JSON.parse(r.stdout))).every((v) => v === false));
  });
  test("«medida» sin mínimo declarado no es un sí", () => {
    const r = correr(proyecto(), ["--garantias", "--json", "--mutacion", "--archivos", "src/calc.js"]);
    assert.equal(tabla(JSON.parse(r.stdout)).detectan_cambios, false, r.stdout);
  });
  test("cmdComprobar es la misma orden; no se combina con los modos de solo lectura", async () => {
    const o = leerOpciones(["--garantias", "--comprobar-evidencia"]);
    assert.ok("error" in o);
    /** @type {string[]} */ const errores = [];
    assert.equal(await cmdComprobar(["--informe-entrega"], { errores: (t) => errores.push(t), salida: () => {} }), 1);
    assert.match(errores.join(" "), /--garantias/);
  });
  test("E2-10: la orden `fragua comprobar` llega a cmdComprobar (despacho de cli/index.js)", () => {
    // Con una orden de solo lectura solo responde así quien añade --garantias: ni «verificar» ni «comando desconocido»
    const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "comprobar", "--comprobar-evidencia"], { cwd: proyecto(), encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /--garantias no se combina con --comprobar-evidencia/);
  });
});
