// @ts-check
/**
 * Cambios que daban «DEMOSTRADO» sin serlo, o una pantalla que decía más de lo medido (revisión del 2026-12-26).
 * Docker falso: «el contenedor» es node --test sobre la copia.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { baseAutomatica, cambiosDesde } from "../core/verificar/cambios.js";
import { cuentaSinConfirmar } from "../core/verificar/demostracion.js";
import { pantallaDe } from "../core/verificar/pantalla.js";
import { crearResultado } from "../core/verificar/resultado.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-si-falsos-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string|Buffer>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const confirmar = (/** @type {string} */ d, /** @type {Record<string, string|Buffer>} */ a) => { escribir(d, a); git(d, "add", "-A"); git(d, "commit", "-q", "--allow-empty", "-m", "x"); return git(d, "rev-parse", "HEAD"); };
const PAQUETE = { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }) };
function carpeta() { const dir = join(base, `p${++n}`, "proyecto"); mkdirSync(dir, { recursive: true }); git(dir, "init", "-q", "-b", "main"); return dir; }
/** @param {string} dir @param {string[]} args */
function comprobar(dir, args = []) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000, env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(dir), "home"), FALSO_ORDEN: "comprobar" } });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}
const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\n';
const CALC = "export function suma(a, b) {\n  return a + b;\n}\n";
const CALC2 = "export function suma(x, y) {\n  return x + y;\n}\n";
const P_SUMA = 'test("suma", () => { assert.equal(suma(2, 3), 5); });\n';
const puntero = (/** @type {Buffer} */ b) => `version https://git-lfs.github.com/spec/v1\noid sha256:${createHash("sha256").update(b).digest("hex")}\nsize ${b.length}\n`;

describe("un filtro de git no es un cambio", () => {
  test("git-lfs: el contenido real en el disco es lo confirmado; si cambia, no se finge un original", async () => {
    const dir = carpeta(); const datos = Buffer.from("1;2;3\n");
    const cabeza = confirmar(dir, { "datos/t.dat": puntero(datos), "a.js": "1\n" });
    writeFileSync(join(dir, "datos/t.dat"), datos);
    assert.deepEqual(/** @type {any} */ (await cambiosDesde(dir, cabeza)).archivos, []);
    writeFileSync(join(dir, "datos/t.dat"), "otra cosa\n");
    const r = /** @type {any} */ (await cambiosDesde(dir, cabeza));
    assert.deepEqual(r.archivos, ["datos/t.dat"]);
    assert.equal(r.bytesDe("datos/t.dat"), null);
  });

  test("ident: la marca que git rellena no cuenta, con LF y con CRLF", async () => {
    const dir = carpeta();
    const cabeza = confirmar(dir, { "a.js": "// $Id$\n1\n", "b.js": "// $Id$\n1\n" });
    escribir(dir, { "a.js": "// $Id: 0123456789abcdef $\n1\n", "b.js": "// $Id: 0123456789abcdef $\r\n1\r\n" });
    assert.deepEqual(/** @type {any} */ (await cambiosDesde(dir, cabeza)).archivos, []);
  });

  test("con otro filtro declarado se dice que el original no es seguro", async () => {
    const dir = carpeta();
    const cabeza = confirmar(dir, { ".gitattributes": "*.sec filter=cifrado\n*.txt working-tree-encoding=UTF-16\n", "c.sec": "uno\n", "a.js": "1\n" });
    escribir(dir, { "c.sec": "dos\n", "a.js": "2\n" });
    const r = /** @type {any} */ (await cambiosDesde(dir, cabeza));
    assert.deepEqual(r.filtrados, ["c.sec"]);
  });

  test("de punta a punta: un árbol sin cambios y con LFS no da «demostrado»", () => {
    const dir = carpeta(); const datos = Buffer.from("1;2;3\n");
    confirmar(dir, { ...PAQUETE, "datos/t.dat": puntero(datos), "t.test.js": `${CAB}import { readFileSync } from "node:fs";\ntest("lee", () => { assert.equal(readFileSync("datos/t.dat", "utf8"), "1;2;3\\n"); });\n` });
    writeFileSync(join(dir, "datos/t.dat"), datos);
    const r = comprobar(dir);
    assert.doesNotMatch(r.salida, /^DEMOSTRADO/);
  });
});

describe("una prueba que ya estaba no demuestra lo nuevo", () => {
  const antes = { ...PAQUETE, "src/calc.js": CALC, "tests/calc.test.js": `${CAB}import { suma } from "../src/calc.js";\n${P_SUMA}` };
  const ahora = (/** @type {string} */ cuerpo) => ({ "src/calc.js": `${CALC2}export function descuento(p) {\n  return p * 2;\n}\n`, "tests/calc.test.js": `${CAB}import { suma, descuento } from "../src/calc.js";\n${P_SUMA}test("descuento", () => { ${cuerpo} });\n` });

  test("la nueva está vacía, en el archivo de siempre: no", () => {
    const dir = carpeta(); confirmar(dir, antes); escribir(dir, ahora("descuento(3);"));
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /^NO DEMOSTRADO/);
  });

  test("la nueva comprueba: sí, y solo se nombra ella", () => {
    const dir = carpeta(); confirmar(dir, antes); escribir(dir, ahora("assert.equal(descuento(3), 6);"));
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /Pruebas que lo demuestran: tests\/calc\.test\.js: descuento$/m);
  });

  test("solo cambió el nombre que se importa: ninguna prueba nueva, no", () => {
    const dir = carpeta(); confirmar(dir, antes);
    escribir(dir, { "src/calc.js": CALC2.replace("suma(", "sumar("), "tests/calc.test.js": `${CAB}import { sumar as suma } from "../src/calc.js";\n${P_SUMA}` });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /ya pasaban con el código de antes/);
  });

  test("separadas por una línea en blanco y un comentario, tampoco cuela la vieja", () => {
    const dir = carpeta(); confirmar(dir, antes);
    const a = ahora("descuento(3);");
    escribir(dir, { ...a, "tests/calc.test.js": a["tests/calc.test.js"].replace('test("descuento"', '\n// descuento\ntest("descuento"') });
    assert.equal(comprobar(dir).codigo, 1);
  });

  test("renombrar a la vez el archivo de pruebas no convierte la vieja en nueva; con el título repetido se avisa", () => {
    const dir = carpeta(); confirmar(dir, antes); const a = ahora("descuento(3);");
    rmSync(join(dir, "tests/calc.test.js"));
    escribir(dir, { "src/calc.js": a["src/calc.js"], "tests/calculadora.test.js": a["tests/calc.test.js"] });
    assert.equal(comprobar(dir).codigo, 1);
    const otra = carpeta(); confirmar(otra, antes);
    escribir(otra, { ...a, "tests/calc.test.js": a["tests/calc.test.js"].replace('test("suma"', 'test("suma", () => { descuento(3); });\ntest("suma"') });
    // La vieja no nota nada de lo nuevo: es un aviso grave (spec 2026-12-29-aviso-grave-no-es-exito), y el otro sigue saliendo con --detalle
    const r = comprobar(otra, ["--detalle"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /Sin el cambio no carga el archivo de pruebas y no pude separar/, r.salida);
  });

  test("la prueba primero, confirmada, y después el código: sí", () => {
    const dir = carpeta(); const a = ahora("assert.equal(descuento(3), 6);");
    confirmar(dir, { ...antes, "tests/calc.test.js": a["tests/calc.test.js"] });
    escribir(dir, { "src/calc.js": a["src/calc.js"] });
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /^DEMOSTRADO/);
  });
});

describe("lo que limita un «sí» se dice debajo del título", () => {
  test("un archivo de datos nuevo puede ser la única causa del rojo", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": CALC });
    escribir(dir, { "src/calc.js": CALC2, "src/casos.json": "[[2,3,5]]", "tests/c.test.js": `${CAB}import { readFileSync } from "node:fs";\nimport { suma } from "../src/calc.js";\nfor (const [a, b, c] of JSON.parse(readFileSync("src/casos.json", "utf8"))) test("suma", () => { assert.equal(suma(a, b), c); });\n` });
    const r = comprobar(dir);
    assert.match(r.salida.split("\n")[1], /^Aviso: .*src\/casos\.json/, r.salida);
  });

  test("un archivo de datos con un filtro no se repone, no impide el «sí» y se avisa", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, ".gitattributes": "*.ipynb filter=nbstripout\n", "c.ipynb": "{}", "src/calc.js": CALC.replace("+", "-"), "tests/c.test.js": `${CAB}import { suma } from "../src/calc.js";\n${P_SUMA}` });
    escribir(dir, { "c.ipynb": '{"salida":1}', "src/calc.js": CALC });
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida.split("\n")[1], /^Aviso: No pude reponer c\.ipynb/);
  });

  test("un archivo que no es UTF-8 no se altera: no se midió", () => {
    const dir = carpeta(); confirmar(dir, PAQUETE);
    escribir(dir, { "src/t.js": Buffer.concat([Buffer.from("// "), Buffer.from([0xf1]), Buffer.from("\nexport function doble(a) {\n  return a * 2;\n}\n")]), "tests/t.test.js": `${CAB}import { readFileSync } from "node:fs";\nimport { doble } from "../src/t.js";\ntest("t", () => { doble(1); assert.equal(readFileSync("src/t.js")[3], 0xf1); });\n` });
    const r = comprobar(dir, ["--json"]);
    const j = JSON.parse(r.salida);
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(j.motivoCodigo, "no_medido");
    assert.match(j.motivo, /UTF-8/);
  });

  test("el nombre de una prueba no puede borrar la pantalla", () => {
    const dir = carpeta(); confirmar(dir, PAQUETE);
    escribir(dir, { "src/calc.js": CALC, "tests/c.test.js": `${CAB}import { suma } from "../src/calc.js";\ntest("x\\u001b[2J\\u001b]0;t\\u0007\\u202e", () => { assert.equal(suma(2, 3), 5); });\n` });
    for (const args of [[], ["--detalle"]]) assert.doesNotMatch(comprobar(dir, args).salida, /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e]/);
  });

  test("cambios de dependencias bajo el título, y un registro fallido no se titula como un éxito", () => {
    const rojoVerde = { referencia: "x", comprobado: true, rojo: "falla", revertidos: ["a.js"], quitados: [], motivo: null, pruebas: ["t: a"], medida: { probados: 1, detectados: 1, vivos: [] } };
    const r = crearResultado({ veredicto: "pasa", codigoPruebas: 0, avisos: ["Cambiaron dependencias (package.json): el rojo se ejecutó con las nuevas."], rojoVerde });
    assert.match(pantallaDe(r).split("\n")[1], /^Aviso: Cambiaron dependencias/);
    const s = pantallaDe({ ...r, codigoSalida: 1, registro: { error: "sin permiso" } });
    assert.match(s, /^NO REGISTRADO/);
    assert.match(s, /Qué hacer: /);
  });
});

describe("contra qué se compara", () => {
  const de = async (/** @type {string} */ dir) => /** @type {any} */ (await baseAutomatica(dir, cuentaSinConfirmar));
  test("un registro o un informe sin seguimiento no son cambios; código nuevo sí", async () => {
    const dir = carpeta(); const uno = confirmar(dir, { "a.js": "1\n" }); confirmar(dir, { "a.js": "2\n" });
    escribir(dir, { "salida.log": "x\n", "coverage/i.html": "<p>\n" });
    assert.equal((await de(dir)).base.referencia, uno.slice(0, 12));
    escribir(dir, { "b.js": "1\n" });
    assert.equal((await de(dir)).base.referencia, "HEAD");
  });

  test("lo que sparse-checkout deja fuera no está borrado", async () => {
    const dir = carpeta(); const cabeza = confirmar(dir, { "a.js": "1\n", "otra/b.js": "1\n" });
    git(dir, "update-index", "--skip-worktree", "otra/b.js"); rmSync(join(dir, "otra"), { recursive: true });
    const r = /** @type {any} */ (await cambiosDesde(dir, cabeza));
    assert.deepEqual([r.borrados, r.ausentes], [[], []]);
  });

  test("con dos --cwd manda el último, también para elegir la referencia", () => {
    const otra = carpeta(); confirmar(otra, { "a.js": "1\n" });
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": CALC.replace("+", "-"), "tests/c.test.js": `${CAB}import { suma } from "../src/calc.js";\n${P_SUMA}` });
    escribir(dir, { "src/calc.js": CALC });
    const r = comprobar(otra, ["--cwd", dir]);
    assert.match(r.salida, /^DEMOSTRADO: /, r.salida + r.errores);
  });
});
