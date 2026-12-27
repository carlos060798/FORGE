// @ts-check
/**
 * Spec 2026-12-04-verificar-rojo-verde (brecha C-04). Docker falso (tests/fixtures/verificar-docker-falso.mjs): «el contenedor»
 * es node --test sobre la copia; el código lo escribe esta prueba.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, realpathSync, readdirSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-rojo-verde-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const GIT = ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false"];
const git = (/** @type {string} */ d, /** @type {string[]} */ a) => execFileSync("git", [...GIT, ...a], { cwd: d, stdio: "ignore" });

const VIEJO = "export function suma(a, b) { return a - b; }\n";
const NUEVO = "export function suma(a, b) { return a + b; }\n";
const PRUEBA = `import {test} from "node:test"; import assert from "node:assert";\nimport {suma} from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n`;
const PRUEBA_NUEVO = `import {test} from "node:test"; import assert from "node:assert";\nimport {doble} from "../src/nuevo.js";\ntest("doble", () => { assert.equal(doble(2), 4); });\n`;
const PRUEBA_DEBIL = `import {test} from "node:test"; import assert from "node:assert";\ntest("nada", () => { assert.ok(true); });\n`;

/** Repositorio con la referencia «base» y cambios encima. @param {Record<string, string>} antes @param {Record<string, string>} despues */
function repo(antes, despues) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  const escribir = (/** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
  escribir({ "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), ...antes });
  git(dir, ["init", "-q"]); git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "base"]); git(dir, ["tag", "base"]);
  escribir(despues);
  return dir;
}

/** @param {string} dir @param {string[]} args */
function verificar(dir, args) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const registro = join(dirname(dir), `docker-${Math.random().toString(36).slice(2)}.jsonl`);
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const env = { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FALSO_REGISTRO: registro, FORGE_HOME: join(dirname(dir), "home") };
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000, env });
  const llamadas = existsSync(registro) ? readFileSync(registro, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  return { codigo: r.status, salida: r.stdout, errores: r.stderr, runs: llamadas.filter((l) => l.orden === "run") };
}

describe("C-04: rojo y verde en la misma ejecución", () => {
  test("CA-001/CA-003: corrección de un fallo: rojo con el código de la referencia, verde con el actual; proyecto intacto", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA }, { "src/calc.js": NUEVO });
    const r = verificar(dir, ["--json", "--rojo-desde", "base"]);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    const j = JSON.parse(r.salida);
    assert.equal(j.veredicto, "pasa");
    assert.equal(j.rojoVerde.comprobado, true, JSON.stringify(j.rojoVerde));
    assert.equal(j.rojoVerde.rojo, "falla");
    assert.deepEqual(j.rojoVerde.revertidos, ["src/calc.js"]);
    assert.deepEqual(j.rojoVerde.pasadas, { rojos: 2, verdes: 3 }, "se repite antes de afirmarlo");
    assert.equal(j.rojoVerde.medida.detectados, 1, "y la prueba nota el error puesto a propósito");
    assert.equal(r.runs.length, 6, "todo en la misma orden");
    assert.equal(readFileSync(join(dir, "src", "calc.js"), "utf8"), NUEVO, "el proyecto real no cambia");
    const texto = verificar(dir, ["--rojo-desde", "base"]);
    assert.match(texto.salida, /Rojo→verde: comprobado/);
  });

  test("CA-001: el código de producción nuevo se quita en el rojo", () => {
    const dir = repo({ "tests/.keep": "" }, { "src/nuevo.js": "export const doble = (n) => n * 2;\n", "tests/nuevo.test.js": PRUEBA_NUEVO });
    const j = JSON.parse(verificar(dir, ["--json", "--rojo-desde", "base"]).salida);
    assert.equal(j.rojoVerde.comprobado, true, JSON.stringify(j));
    assert.deepEqual(j.rojoVerde.quitados, ["src/nuevo.js"]);
  });

  test("CA-002: pruebas que pasan también sin el cambio: no comprobado y fallo con motivo", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA_DEBIL }, { "src/calc.js": NUEVO });
    const r = verificar(dir, ["--json", "--rojo-desde", "base"]);
    assert.equal(r.codigo, 1, r.salida);
    const j = JSON.parse(r.salida);
    assert.equal(j.veredicto, "falla");
    assert.equal(j.rojoVerde.comprobado, false);
    assert.match(j.motivo, /también pasan/);
  });

  test("CA-001-11: con el script que deja `npm init` no hay rojo que valga, y se dice por qué", () => {
    const paquete = JSON.stringify({ name: "d", type: "module", scripts: { test: 'echo "Error: no test specified" && exit 1' } });
    const dir = repo({ "package.json": paquete, "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA }, { "src/calc.js": NUEVO });
    const r = verificar(dir, ["--json", "--rojo-desde", "base"]);
    const j = JSON.parse(r.salida);
    assert.equal(j.rojoVerde.comprobado, false, r.salida);
    assert.match(j.rojoVerde.motivo, /no tiene un script «test»/);
    assert.equal(j.veredicto, "falla");
    assert.equal(r.runs.length, 1, "el rojo no llega a ejecutarse");
  });

  test("CA-002: sin código de producción cambiado: no comprobado, fallo", () => {
    const dir = repo({ "src/calc.js": NUEVO, "tests/calc.test.js": PRUEBA }, { "README.md": "x" });
    const r = verificar(dir, ["--json", "--rojo-desde", "base"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(JSON.parse(r.salida).rojoVerde.comprobado, false);
  });

  test("CA-004: con --registrar el nivel es G2 solo con rojo→verde comprobado; sin la opción, G1", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA }, { "src/calc.js": NUEVO });
    const con = JSON.parse(verificar(dir, ["--json", "--registrar", "--rojo-desde", "base"]).salida);
    assert.equal(con.registro.garantia, "G2", JSON.stringify(con.registro));
    const sin = JSON.parse(verificar(dir, ["--json", "--registrar"]).salida);
    assert.equal(sin.registro.garantia, "G1");
    const informes = readdirSync(join(dir, ".sdd", "verificaciones")).map((f) => JSON.parse(readFileSync(join(dir, ".sdd", "verificaciones", f), "utf8")));
    assert.ok(informes.some((i) => i.evidencia.honestidad.rojo_verde === "comprobado"));
  });

  test("CA-005: referencia inválida o combinada con solo lectura: rechazo sin ejecutar nada", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA }, { "src/calc.js": NUEVO });
    const r = verificar(dir, ["--json", "--rojo-desde", "no-existe"]);
    assert.equal(r.codigo, 1);
    assert.equal(r.runs.length, 0);
    const s = verificar(dir, ["--comprobar-evidencia", "--rojo-desde", "base"]);
    assert.equal(s.codigo, 1);
    assert.equal(s.runs.length, 0);
  });
});
