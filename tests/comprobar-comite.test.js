// @ts-check
/**
 * Casos que el comité de la beta.3 (2026-12-26) encontró: un «demostrado» que callaba algo y un repositorio que git no puede leer.
 * Docker falso: «el contenedor» es node --test sobre la copia.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FIXTURE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-comite-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
/** Un proyecto con `antes` en un commit y `ahora` sin confirmar. @param {Record<string, string>} antes @param {Record<string, string>} ahora */
function proyecto(antes, ahora) {
  const dir = join(base, `p${++n}`, "proyecto"); mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), ...antes });
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "x");
  escribir(dir, ahora);
  return dir;
}
/** @param {string} dir @param {string[]} args */
function comprobar(dir, args = []) {
  const temporal = join(dirname(dir), "tmp"); mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000, env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(dir), "home"), FALSO_ORDEN: "comprobar" } });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}
const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\n';
const SUMA = "export function suma(a, b) {\n  return a - b;\n}\n";
const prueba = (/** @type {string} */ importa, /** @type {string} */ cuerpo) => `${CAB}import { ${importa} } from "../src/c.js";\ntest("nueva", () => { ${cuerpo} });\n`;

// Desde la spec 2026-12-29-aviso-grave-no-es-exito los tres primeros casos no son un éxito: antes salían con 0 y un aviso
describe("un «demostrado» dice lo que no se midió", () => {
  test("una función nueva que ninguna prueba ejecuta sale con su archivo y su línea", () => {
    const dir = proyecto({ "src/c.js": "export const OTRA = 1;\n" }, { "src/c.js": "export const OTRA = 1;\nexport const MAX = 10;\nexport function cobrar(n) {\n  return n > MAX ? n - 1 : n;\n}\n", "tests/c.test.js": prueba("MAX", "assert.equal(MAX, 10);") });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida + r.errores);
    assert.match(r.salida, /^NO CONCLUYENTE/, r.salida);
    assert.match(r.salida.split("\n")[1], /Ninguna prueba ejecuta parte de lo que cambiaste \(src\/c\.js:4\)/, r.salida);
  });

  test("una comprobación floja, que solo nota que no se devuelva nada, no basta si es menos de la mitad", () => {
    const dir = proyecto({ "src/c.js": "export const OTRA = 1;\n" }, { "src/c.js": `export const OTRA = 1;\nexport function suma(a, b) {\n  const total = a > 100 ? a : a - b;\n  return total;\n}\n`, "tests/c.test.js": prueba("suma", "assert.ok(suma(2, 3));") });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida + r.errores);
    assert.match(r.salida.split("\n")[1], /^Aviso grave: Tus pruebas solo notan \d de \d errores/, r.salida);
  });

  test("con 1 de 2 basta, y se dice que solo nota que no se devuelva nada", () => {
    const dir = proyecto({ "src/c.js": "export const OTRA = 1;\n" }, { "src/c.js": "export const OTRA = 1;\nexport function mas(a) {\n  return a + 1;\n}\n", "tests/c.test.js": prueba("mas", "assert.ok(mas(2));") });
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /detectan 1 de 2/);
    assert.match(r.salida.split("\n")[1], /^Aviso: Lo único que notaron tus pruebas fue que se dejara de devolver un valor/, r.salida);
  });

  test("una prueba vacía no se da por buena porque el propio código use assert", () => {
    const codigo = 'import assert from "node:assert";\nexport function media(xs) {\n  assert(xs.length > 0);\n  return xs.reduce((a, b) => a + b, 0) / xs.length;\n}\n';
    const dir = proyecto({ "src/c.js": "export const OTRA = 1;\n" }, { "src/c.js": codigo, "tests/c.test.js": prueba("media", "media([1, 2]);") });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /^NO CONCLUYENTE/, r.salida);
    assert.match(r.salida, /\nAviso grave: .*no contienen ninguna comprobación/, r.salida);
  });

  test("una prueba que comprueba el valor sigue sin avisos", () => {
    const dir = proyecto({ "src/c.js": SUMA }, { "src/c.js": SUMA.replace("a - b", "a + b"), "tests/c.test.js": prueba("suma", "assert.equal(suma(2, 3), 5);") });
    assert.match(comprobar(dir).salida, /^DEMOSTRADO: /);
  });
});

test("una función del proyecto que se llama equals no es una comprobación", () => {
  const codigo = 'import assert from "node:assert";\nexport function equals(a, b) {\n  assert(a !== null);\n  return a === b;\n}\n';
  const dir = proyecto({ "src/c.js": "export const OTRA = 1;\n" }, { "src/c.js": codigo, "tests/c.test.js": prueba("equals", "equals(1, 1);") });
  assert.match(comprobar(dir).salida, /\nAviso grave: .*no contienen ninguna comprobación/);
});

test("strictEqual suelto cuenta como comprobación, y lo que no se pudo medir se nombra aunque otro error se note", () => {
  const grande = `export const RELLENO = "${"x".repeat(140_000)}";\n`;
  const dir = proyecto({ "src/c.js": "export const OTRA = 1;\n" }, { "src/c.js": 'import assert from "node:assert";\nexport function suma(a, b) {\n  assert(a > 0);\n  return a + b;\n}\n', "src/grande.js": grande, "tests/c.test.js": 'import { test } from "node:test";\nimport { strictEqual } from "node:assert";\nimport { suma } from "../src/c.js";\ntest("nueva", () => { strictEqual(suma(2, 3), 5); });\n' });
  const r = comprobar(dir);
  assert.equal(r.codigo, 0, r.salida + r.errores);
  assert.doesNotMatch(r.salida, /ninguna comprobación/);
  assert.match(r.salida, /no pude medir src\/grande\.js: es demasiado grande/);
});

describe("un repositorio que git no puede leer no es «sin git»", () => {
  test("formato no admitido: código 1 y el error de git, sin dar por buena la comprobación", () => {
    const dir = proyecto({ "src/c.js": SUMA }, {});
    git(dir, "config", "core.repositoryformatversion", "99");
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    assert.doesNotMatch(r.salida + r.errores, /no es un repositorio de git|PASA/);
    assert.match(r.salida + r.errores, /git no pudo leer el repositorio de esta carpeta: .*(?:version|repo)/i);
  });

  test("falta el commit de HEAD: no se dice que el repositorio esté sin commits", () => {
    const dir = proyecto({ "src/c.js": SUMA }, {});
    const id = git(dir, "rev-parse", "HEAD");
    rmSync(join(dir, ".git", "objects", id.slice(0, 2), id.slice(2)), { force: true });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida + r.errores, /git no pudo leer el repositorio/);
  });

  test("la referencia de la rama está vacía o con basura: estropeado; un repositorio sin commits sigue siendo otra cosa", async () => {
    const { baseAutomatica, cambiosDesde } = await import("../core/verificar/cambios.js");
    for (const contenido of ["", "basura\n", `${"0".repeat(40)}\n`]) {
      const dir = proyecto({ "src/c.js": SUMA }, {});
      writeFileSync(join(dir, ".git", "refs", "heads", "main"), contenido);
      assert.equal(/** @type {any} */ (await baseAutomatica(dir)).base?.referencia, "HEAD", JSON.stringify(contenido));
      assert.match(/** @type {any} */ (await cambiosDesde(dir, "HEAD")).error, /git no pudo leer el repositorio/);
    }
    const nuevo = join(base, `p${++n}`); mkdirSync(nuevo); git(nuevo, "init", "-q", "-b", "main");
    assert.match(/** @type {any} */ (await baseAutomatica(nuevo)).porque, /no tiene todavía ningún commit/);
  });

  test("un .git estropeado, también desde una subcarpeta", () => {
    const dir = join(base, `p${++n}`, "proyecto");
    escribir(dir, { ".git": "esto no es un repositorio\n", "a/package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "a/x.test.js": `${CAB}test("x", () => { assert.ok(true); });\n` });
    const r = comprobar(join(dir, "a"));
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida + r.errores, /git no pudo leer el repositorio/);
  });
});

test("una prueba pendiente (todo) que falla no estropea la lectura de las demás, pero cuenta como saltada", () => {
  const dir = proyecto({ "src/c.js": SUMA }, { "src/c.js": SUMA.replace("a - b", "a + b"), "tests/c.test.js": `${prueba("suma", "assert.equal(suma(2, 3), 5);")}test.todo("falta", () => { assert.equal(1, 2); });\n` });
  const r = comprobar(dir);
  assert.equal(r.codigo, 1, r.salida);
  assert.match(r.salida, /^NO CONCLUYENTE/);
  assert.match(r.salida, /\nAviso grave: Pruebas saltadas: tests\/c\.test\.js/);
  assert.doesNotMatch(r.salida, /fallan/);
});

test("pruebas que dependen de una variable: el «no» nombra esa causa posible", () => {
  const dir = proyecto({ "src/c.js": SUMA }, { "src/c.js": SUMA.replace("a - b", "a + b"), "tests/c.test.js": prueba("suma", "assert.equal(suma(2, 3), 5);"), "tests/bd.test.js": `${CAB}if (process.env.BASE_DE_DATOS) {\n  test("bd", () => { assert.ok(true); });\n}\n` });
  const r = comprobar(dir);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /si se cumple una condición/);
});

test("un error antes de verificar tampoco lleva controles de terminal", () => {
  const dir = proyecto({ "src/c.js": SUMA }, {});
  const r = comprobar(dir, ["--desde", "a\u202eb\u009b2J"]);
  assert.equal(r.codigo, 1);
  assert.doesNotMatch(r.errores, /[\u202e\u009b]/);
});

test("con --mutacion-minima, un resultado que falla no deja «comprobado» en verdadero", () => {
  const dir = proyecto({ "src/c.js": SUMA }, { "src/c.js": "export function suma(a, b) {\n  if (a > 100) return 100;\n  if (b > 200) return 200;\n  return a + b;\n}\n", "tests/c.test.js": prueba("suma", "assert.equal(suma(2, 3), 5);") });
  const r = comprobar(dir, ["--mutacion", "--mutacion-minima", "1", "--json"]);
  const j = JSON.parse(r.salida);
  assert.equal(j.veredicto, "falla", r.salida);
  assert.equal(j.rojoVerde.comprobado, false);
  assert.match(j.rojoVerde.motivo, /mutación/);
  assert.doesNotMatch(j.noComprobado.join(" "), /fallen sin el cambio/, "eso sí se midió");
});

test("al empezar se avisa por la salida de errores de que tarda; con --json, no", () => {
  const dir = proyecto({ "src/c.js": SUMA }, {});
  const r = comprobar(dir);
  assert.match(r.errores, /varios minutos/);
  assert.doesNotMatch(r.salida, /varios minutos/);
  assert.doesNotMatch(comprobar(dir, ["--json"]).errores, /varios minutos/);
});
