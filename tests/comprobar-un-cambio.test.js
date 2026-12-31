// @ts-check
/**
 * Paquete de mejoras 2026-12-24 (consenso8/820-juez.md, mejoras 3, 4 y 5): juzgar un cambio que ya existe.
 *  3. Los finales de línea de Windows no cuentan como cambio, y el título no dice «las pruebas no pasan» si pasan.
 *  4. `comprobar --desde <ref>` da verde y rojo en una orden.
 *  5. Aviso de pruebas borradas, saltadas o con menos comprobaciones; también sin Docker.
 * Docker falso: «el contenedor» es node --test sobre la copia. No demuestra nada sobre un Docker real.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync, renameSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cambiosDesde } from "../core/verificar/cambios.js";
import { contarPruebas } from "../core/verificar/pruebas-cambiadas.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-un-cambio-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };

/** @param {Record<string, string>} antes @param {{ autocrlf?: boolean }} [o] */
function repo(antes, o = {}) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  git(dir, ["init", "-q"]);
  git(dir, ["config", "core.autocrlf", o.autocrlf ? "true" : "false"]);
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), ...antes });
  git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "base"]); git(dir, ["tag", "base"]);
  return dir;
}

/** @param {string} dir @param {string[]} args @param {Record<string, string>} [extra] */
function comprobar(dir, args, extra = {}) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const env = { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(dir), "home"), FALSO_ORDEN: "comprobar", ...extra };
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000, env });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}

const crlf = (/** @type {string} */ t) => t.replace(/\n/g, "\r\n");
const VIEJO = "export function suma(a, b) { return a - b; }\n";
const NUEVO = "export function suma(a, b) { return a + b; }\n";
const CABECERA = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\n';
const BUENA = `${CABECERA}test("suma", () => { assert.equal(suma(2, 3), 5); assert.equal(suma(0, 0), 0); });\n`;
const CERO = `${CABECERA}test("cero", () => { assert.equal(suma(0, 0), 0); });\ntest("mismo", () => { assert.equal(suma(4, 0), 4); });\n`;

describe("mejora 3: los finales de línea no son un cambio", () => {
  test("250 archivos CRLF sin tocar con autocrlf: ningún cambio, como dice git", async () => {
    /** @type {Record<string, string>} */ const a = {};
    for (let i = 0; i < 250; i++) a[`src/f${i}.js`] = `export const a${i} = ${i};\r\n`;
    const dir = repo(a, { autocrlf: true });
    assert.equal(git(dir, ["status", "--short"]), "", "control: git no ve cambios");
    const r = await cambiosDesde(dir, "base");
    assert.equal(r.ok, true);
    assert.deepEqual(/** @type {any} */ (r).archivos, []);
  });

  test("un cambio de verdad en un archivo CRLF sí aparece, y su original vuelve con los mismos finales", async () => {
    const dir = repo({ "a.js": "uno\r\ndos\r\n", "b.js": "igual\r\n" }, { autocrlf: true });
    writeFileSync(join(dir, "a.js"), "uno\r\nTRES\r\n");
    const r = /** @type {any} */ (await cambiosDesde(dir, "base"));
    assert.deepEqual(r.archivos, ["a.js"]);
    assert.equal(r.originalDe("a.js"), "uno\r\ndos\r\n");
  });

  test("un binario que solo difiere en bytes CR LF sigue contando como cambiado", async () => {
    const dir = repo({ "a.bin": "\0uno\ndos\n" });
    writeFileSync(join(dir, "a.bin"), "\0uno\r\ndos\r\n");
    assert.deepEqual(/** @type {any} */ (await cambiosDesde(dir, "base")).archivos, ["a.bin"]);
  });

  test("más de 200 archivos CRLF y un arreglo: rojo comprobado, sin falsa alarma", () => {
    /** @type {Record<string, string>} */ const a = {};
    for (let i = 0; i < 205; i++) a[`src/f${i}.js`] = `export const a${i} = ${i};\r\n`;
    const dir = repo({ ...a, "src/calc.js": crlf(VIEJO), "tests/calc.test.js": crlf(BUENA) }, { autocrlf: true });
    writeFileSync(join(dir, "src/calc.js"), crlf(NUEVO));
    const r = comprobar(dir, ["--json", "--desde", "base"]);
    const j = JSON.parse(r.salida);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.deepEqual(j.rojoVerde.revertidos, ["src/calc.js"]);
  });
});

describe("mejora 4: `comprobar --desde <ref>` da verde y rojo en una orden", () => {
  test("un arreglo con su prueba: pasa, y el rojo queda comprobado", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": BUENA });
    writeFileSync(join(dir, "src/calc.js"), NUEVO);
    for (const args of [["--desde", "base"], ["--desde=base"]]) {
      const r = comprobar(dir, args);
      assert.equal(r.codigo, 0, r.salida + r.errores);
      assert.match(r.salida, /^DEMOSTRADO: /);
      assert.match(comprobar(dir, [...args, "--detalle"]).salida, /SÍ {2}Las pruebas fallan sin el cambio y pasan con él/);
    }
  });

  test("unas pruebas que no notan el cambio: código 1 y un título que no dice que fallan", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": CERO });
    writeFileSync(join(dir, "src/calc.js"), NUEVO);
    const r = comprobar(dir, ["--desde", "base"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /^NO DEMOSTRADO: las pruebas pasan, pero/);
    assert.doesNotMatch(r.salida, /las pruebas no pasan\./);
    assert.match(r.salida, /también pasan con el código de antes \(base\)/);
  });

  test("unas pruebas que fallan de verdad conservan su título", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": BUENA });
    writeFileSync(join(dir, "src/calc.js"), "export function suma() { return 9; }\n");
    const r = comprobar(dir, ["--desde", "base"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /^FALLA: las pruebas no pasan\./);
  });

  test("con --mutacion, la misma referencia sirve para las dos cosas", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": BUENA });
    writeFileSync(join(dir, "src/calc.js"), NUEVO);
    const j = JSON.parse(comprobar(dir, ["--json", "--mutacion", "--desde", "base"]).salida);
    assert.equal(j.rojoVerde?.comprobado, true, JSON.stringify(j.rojoVerde));
    assert.deepEqual(j.mutacion.archivos, ["src/calc.js"]);
  });

  test("una referencia que no existe se rechaza y el mensaje no habla de pruebas que fallan", () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": BUENA });
    const r = comprobar(dir, ["--desde", "no-existe"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /^FALLA: no se ejecutó ninguna prueba\./);
  });
});

describe("mejora 5: pruebas borradas, saltadas o con menos comprobaciones", () => {
  const partida = () => { const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": BUENA, "tests/cero.test.js": CERO }); writeFileSync(join(dir, "src/calc.js"), NUEVO); return dir; };
  const avisos = (/** @type {string} */ dir, extra = {}) => JSON.parse(comprobar(dir, ["--json", "--desde", "base"], extra).salida).avisos.filter((/** @type {string} */ a) => a.startsWith("Pruebas "));

  test("el cambio bueno no avisa", () => { assert.deepEqual(avisos(partida()), []); });

  test("archivo de pruebas borrado", () => {
    const dir = partida(); rmSync(join(dir, "tests/cero.test.js"));
    assert.match(avisos(dir).join("\n"), /Pruebas borradas: tests\/cero\.test\.js/);
  });

  test("archivo de pruebas solo movido: no es un borrado", () => {
    const dir = partida(); renameSync(join(dir, "tests/cero.test.js"), join(dir, "tests/otra.test.js"));
    assert.deepEqual(avisos(dir), []);
  });

  test("prueba saltada", () => {
    const dir = partida(); writeFileSync(join(dir, "tests/cero.test.js"), CERO.replace('test("cero"', 'test.skip("cero"'));
    assert.match(avisos(dir).join("\n"), /Pruebas saltadas: tests\/cero\.test\.js \(de 0 a 1\)/);
  });

  test("menos comprobaciones, también si se comentan", () => {
    const dir = partida(); writeFileSync(join(dir, "tests/cero.test.js"), CERO.replace("assert.equal(suma(4, 0), 4);", "/* assert.equal(suma(4, 0), 4); */"));
    assert.match(avisos(dir).join("\n"), /Pruebas con menos comprobaciones: tests\/cero\.test\.js \(de 2 a 1\)/);
  });

  test("una prueba menos en el mismo archivo", () => {
    const dir = partida(); writeFileSync(join(dir, "tests/cero.test.js"), `${CABECERA}test("cero", () => { assert.equal(suma(0, 0), 0); assert.equal(suma(4, 0), 4); });\n`);
    assert.match(avisos(dir).join("\n"), /Pruebas de menos: tests\/cero\.test\.js \(de 2 a 1\)/);
  });

  test("sin Docker el aviso sale igual, y el código es 4: nunca un «pasa»", () => {
    const dir = partida(); rmSync(join(dir, "tests/cero.test.js"));
    const r = comprobar(dir, ["--json", "--desde", "base"], { FALSO_SIN_DOCKER: "1" });
    assert.equal(r.codigo, 4, r.salida);
    assert.match(JSON.parse(r.salida).avisos.join("\n"), /Pruebas borradas/);
  });

  test("cuenta en Python y Go, y no cuenta lo que está en cadenas ni comentarios", () => {
    assert.deepEqual(contarPruebas("import pytest\n\n@pytest.mark.skip\ndef test_a():\n    assert f() == 1\n    # assert no\n\ndef test_b():\n    with pytest.raises(ValueError):\n        f()\n", "python"), { pruebas: 2, saltadas: 1, comprobaciones: 2 });
    assert.deepEqual(contarPruebas('func TestA(t *testing.T) {\n\tt.Skip("x")\n\tif a() != 1 { t.Fatalf("assert.Equal(") }\n}\n', "go"), { pruebas: 1, saltadas: 1, comprobaciones: 1 });
    assert.deepEqual(contarPruebas('it("a", () => { expect(re.test(x)).toBe("test(expect("); });\ndescribe.skip("b", () => {});\n', "javascript"), { pruebas: 1, saltadas: 1, comprobaciones: 1 });
  });
});
