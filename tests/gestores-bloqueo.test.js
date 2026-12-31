// @ts-check
/**
 * Archivos de bloqueo (spec 2026-12-29-gestores-y-monorepos, requisito 001): si no se instalan sus versiones se dice, y nadie
 * afirma «demostrado». Docker falso: «el contenedor» es node --test sobre la copia.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { avisoDeBloqueo, bloqueoDe } from "../core/sandbox/gestores.js";

const FIXTURE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-bloqueo-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const carpeta = (/** @type {Record<string, string>} */ a) => { const dir = join(base, `p${++n}`, "mi proyecto ñ"); mkdirSync(dir, { recursive: true }); escribir(dir, a); return dir; };
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, stdio: "ignore" });
/** @param {string} dir @param {string[]} args @param {string} [orden] */
function lanzar(dir, args, orden = "comprobar") {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000, env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(dir), "home"), FALSO_ORDEN: orden } });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}
const PKG = (/** @type {object} */ mas = {}) => JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" }, dependencies: { ms: "^2.0.0" }, ...mas });

describe("requisito 001: qué archivo de bloqueo manda", () => {
  test("CA-001-01: sin ninguno no hay nada que decir; el de npm se respeta, también npm-shrinkwrap.json", () => {
    assert.equal(bloqueoDe(carpeta({ "package.json": PKG() }), "javascript"), null);
    for (const archivo of ["package-lock.json", "npm-shrinkwrap.json"]) {
      const b = bloqueoDe(carpeta({ "package.json": PKG(), [archivo]: "{}" }), "javascript");
      assert.deepEqual(b, { gestor: "npm", archivo, motivo: null, otros: [] });
      assert.equal(avisoDeBloqueo(b), null);
    }
  });

  test("CA-001-02: uno que no se puede respetar se nombra y se dice por qué", () => {
    for (const [lenguaje, archivos] of /** @type {[string, Record<string, string>][]} */ ([
      ["javascript", { "package.json": PKG(), "pnpm-lock.yaml": "lockfileVersion: 5.4\n" }],
      ["python", { "requirements.txt": "idna\n", "pdm.lock": "" }],
      ["python", { "requirements.txt": "idna\n", "Pipfile.lock": "{}" }],
    ])) {
      const b = bloqueoDe(carpeta(archivos), lenguaje);
      assert.ok(b?.motivo, JSON.stringify(archivos));
      assert.match(String(avisoDeBloqueo(b)), new RegExp(`^No se respeta ${b?.archivo.replace(".", "\\.")}: .+\\. Las dependencias se instalan sin sus versiones bloqueadas`));
    }
  });

  test("CA-001-03: con varios manda el que declara packageManager, y se dice cuál no se usa", () => {
    const dos = { "package-lock.json": "{}", "pnpm-lock.yaml": "lockfileVersion: '9.0'\n" };
    assert.equal(bloqueoDe(carpeta({ "package.json": PKG(), ...dos }), "javascript")?.gestor, "npm");
    const b = bloqueoDe(carpeta({ "package.json": PKG({ packageManager: "pnpm@10.0.0" }), ...dos }), "javascript");
    assert.equal(b?.gestor, "pnpm");
    assert.deepEqual(b?.otros, ["package-lock.json"]);
    assert.match(String(avisoDeBloqueo({ gestor: "npm", archivo: "package-lock.json", motivo: null, otros: ["yarn.lock"] })), /se usa package-lock\.json y no yarn\.lock/);
  });
});

describe("requisito 001: sin las versiones bloqueadas no se afirma nada", () => {
  const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\n';
  const antes = { "package.json": PKG(), "pnpm-lock.yaml": "lockfileVersion: 5.4\n", "src/calc.js": "export const suma = (a, b) => a - b;\n" };
  const cambio = { "src/calc.js": "export const suma = (a, b) => a + b;\n", "tests/calc.test.js": `${CAB}import { suma } from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n` };
  const repo = (/** @type {Record<string, string>} */ a) => { const d = carpeta(a); git(d, "init", "-q", "-b", "main"); git(d, "add", "-A"); git(d, "commit", "-q", "-m", "x"); escribir(d, cambio); return d; };

  test("CA-001-04: un cambio bueno no sale «demostrado», con código distinto de 0 y su motivo", () => {
    const r = lanzar(repo(antes), []);
    assert.equal(r.codigo, 1, r.salida + r.errores);
    assert.match(r.salida, /^NO CONCLUYENTE/);
    assert.match(r.salida, /no son las versiones de pnpm-lock\.yaml/);
    const j = JSON.parse(lanzar(repo(antes), ["--json"]).salida);
    assert.equal(j.motivoCodigo, "bloqueo_no_respetado");
    assert.equal(j.rojoVerde.comprobado, false);
    assert.ok(j.avisos.some((/** @type {string} */ a) => a.startsWith("No se respeta pnpm-lock.yaml")));
  });

  test("CA-001-05: el mismo cambio con el archivo de npm sigue saliendo demostrado", () => {
    const { "pnpm-lock.yaml": _fuera, ...resto } = antes;
    const r = lanzar(repo({ ...resto, "package-lock.json": "{}" }), []);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /^DEMOSTRADO/);
  });
});
