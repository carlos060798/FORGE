// @ts-check
/**
 * Spec 2026-12-04-verificar-sin-lenguaje (brecha C-09): un proyecto sin lenguaje cubierto recibe «no verificable»
 * con código 5, no «falla». Con el Docker falso (tests/fixtures/verificar-docker-falso.mjs): se comprueba que no se ejecuta nada.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crearResultado, textoDelResultado, codigoDeSalida } from "../core/verificar/resultado.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-verificar-sinlen-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  for (const [k, v] of Object.entries(archivos)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); }
  return dir;
}

/** @param {string} dir @param {string[]} args */
function verificar(dir, args) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const registro = join(dirname(dir), "docker.jsonl");
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const env = { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FALSO_REGISTRO: registro };
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 120_000, env });
  const llamadas = existsSync(registro) ? readFileSync(registro, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  return { codigo: r.status, salida: r.stdout, errores: r.stderr, docker: llamadas };
}

describe("C-09: proyecto sin lenguaje cubierto", () => {
  test("CA-001/CA-003/CA-004: sin manifiesto, veredicto no_verificable, código 5 y sin tocar el aislamiento", () => {
    const dir = proyecto({ "README.md": "# hola\n" });
    const r = verificar(dir, ["--json"]);
    assert.equal(r.codigo, 5, r.salida + r.errores);
    const j = JSON.parse(r.salida);
    assert.equal(j.veredicto, "no_verificable");
    assert.notEqual(j.veredicto, "falla");
    assert.equal(r.docker.length, 0, JSON.stringify(r.docker));
  });

  test("CA-002: el texto empieza por NO VERIFICABLE, dice qué falta y que no se ejecutó nada", () => {
    const dir = proyecto({ "notas.txt": "x" });
    const r = verificar(dir, []);
    assert.equal(r.codigo, 5);
    const primera = r.salida.split("\n")[0];
    assert.match(primera, /^NO VERIFICABLE/);
    assert.doesNotMatch(r.salida, /FALLA: las pruebas no pasan/);
    assert.match(r.salida, /no se ejecutó nada/i);
    assert.match(r.salida, /package\.json/);
    assert.match(r.salida, /requirements\.txt/);
    assert.match(r.salida, /go\.mod/);
  });

  test("CA-002: un lenguaje detectado sin aislamiento (Ruby) lo nombra", () => {
    const dir = proyecto({ "Gemfile": "source 'https://rubygems.org'\n" });
    const r = verificar(dir, ["--json"]);
    assert.equal(r.codigo, 5);
    const j = JSON.parse(r.salida);
    assert.equal(j.veredicto, "no_verificable");
    assert.match(j.motivo, /ruby/);
    assert.equal(r.docker.length, 0);
  });

  test("CA-002: un sitio estático remite a comprobar-sitio", () => {
    const dir = proyecto({ "index.html": "<!doctype html><title>x</title>" });
    const r = verificar(dir, ["--json"]);
    assert.equal(r.codigo, 5, r.salida);
    assert.match(JSON.parse(r.salida).motivo, /comprobar-sitio/);
  });

  test("CA-004: con --comando explícito tampoco se ejecuta nada", () => {
    const dir = proyecto({ "README.md": "x" });
    const r = verificar(dir, ["--json", "--comando", "make test"]);
    assert.equal(r.codigo, 5);
    assert.equal(r.docker.length, 0);
  });

  test("CA-005: con --registrar no se escribe evidencia", () => {
    const dir = proyecto({ "README.md": "x" });
    const r = verificar(dir, ["--json", "--registrar"]);
    assert.equal(r.codigo, 5);
    assert.equal(existsSync(join(dir, ".sdd", "verificaciones")), false);
    assert.match(JSON.parse(r.salida).registro.error, /no hubo verificación/);
  });

  test("CA-003: el código 5 es propio de no_verificable y está documentado", () => {
    assert.equal(codigoDeSalida(/** @type {any} */ ("no_verificable")), 5);
    assert.equal(codigoDeSalida("falla"), 1);
    assert.match(textoDelResultado(crearResultado(/** @type {any} */ ({ veredicto: "no_verificable", motivo: "m" }))), /^NO VERIFICABLE/);
    const doc = readFileSync(join(RAIZ, "docs", "referencia-cli.md"), "utf8");
    assert.match(doc, /\| 5 \|[^\n]*`verificar`/);
  });
});
