// @ts-check
/**
 * Un aviso grave no puede contar como éxito (spec 2026-12-29-aviso-grave-no-es-exito).
 * Docker falso: «el contenedor» es node --test sobre la copia. No demuestra nada sobre un Docker real.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compararPruebas } from "../core/verificar/pruebas-cambiadas.js";
import { impedimentoParaAceptar, motivoDeAceptacion, pocosDetectados } from "../core/verificar/graves.js";
import { informeDeEntrega } from "../core/evidencia/entrega.js";

const FIXTURE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-graves-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
/** @param {string} dir @param {Record<string, string|null>} a */
const escribir = (dir, a) => { for (const [k, v] of Object.entries(a)) { if (v === null) { rmSync(join(dir, k)); continue; } mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };

const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma, doble } from "../src/calc.js";\n';
const MAL = "export const suma = (a, b) => a - b;\nexport const doble = (a) => a * 2;\n";
const BIEN = MAL.replace("a - b", "a + b");
const P_SUMA = `${CAB}test("suma", () => { assert.equal(suma(2, 3), 5); });\n`;
const P_DOBLE = `${CAB}test("doble", () => { assert.equal(doble(4), 8); assert.equal(doble(0), 0); });\n`;

/** Un arreglo bueno, con su prueba, más lo que se le quiera cambiar. @param {Record<string, string|null>} [mas] @param {Record<string, string>} [antes] */
function cambio(mas = {}, antes = {}) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/calc.js": MAL, "tests/doble.test.js": P_DOBLE, ...antes });
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "antes");
  escribir(dir, { "src/calc.js": BIEN, "tests/suma.test.js": P_SUMA, ...mas });
  return dir;
}

/** @param {string} dir @param {string[]} [args] @param {Record<string, string>} [extra] @returns {Promise<{ codigo: number|null, salida: string, errores: string, runs: number }>} */
function comprobar(dir, args = [], extra = {}) {
  const temporal = join(dirname(dir), "tmp"); mkdirSync(temporal, { recursive: true });
  const registro = join(dirname(dir), `docker-${Math.random().toString(36).slice(2)}.jsonl`);
  // Sin las señales de la herramienta desde la que se lancen estas pruebas: aquí se dice quién ejecuta
  const { NODE_TEST_CONTEXT: _o, CI: _c, ...heredado } = process.env;
  const casa = join(dirname(dir), "home");
  return new Promise((listo, mal) => {
    const p = spawn(process.execPath, [FIXTURE, "--cwd", dir, ...args], { env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: casa, FRAGUA_HOME: casa, FALSO_ORDEN: "comprobar", FALSO_REGISTRO: registro, ...extra } });
    let salida = ""; let errores = "";
    p.stdout.on("data", (d) => { salida += d; }); p.stderr.on("data", (d) => { errores += d; });
    p.on("error", mal);
    p.on("close", (codigo) => listo({ codigo, salida, errores, runs: existsSync(registro) ? readFileSync(registro, "utf8").split("\n").filter((l) => l.includes('"orden":"run"')).length : 0 }));
  });
}
const enJson = async (/** @type {string} */ dir, /** @type {string[]} */ args = [], extra = {}) => { const r = await comprobar(dir, ["--json", ...args], extra); return { ...r, j: JSON.parse(r.salida) }; };
const JUNTAS = { concurrency: 2 };
const TRAMO = "export function tramo(n) {\n  if (n < 0) return 0;\n  if (n > 10) return n * 2;\n  return n + 1;\n}\n";
const pruebaTramo = (/** @type {string} */ cuerpo) => `import { test } from "node:test";\nimport assert from "node:assert";\nimport { tramo } from "../src/tramo.js";\ntest("tramo", () => { ${cuerpo} });\n`;

describe("con un aviso grave no hay éxito", JUNTAS, () => {
  /** @type {[string, Record<string, string|null>, string][]} */
  const casos = [
    ["borra un archivo de pruebas", { "tests/doble.test.js": null }, "pruebas_borradas"],
    ["quita una prueba y pone otra en el mismo archivo", { "tests/suma.test.js": null, "tests/doble.test.js": P_SUMA }, "pruebas_borradas"],
    ["salta una prueba que ya existía", { "tests/doble.test.js": P_DOBLE.replace("test(", "test.skip(") }, "pruebas_saltadas"],
    ["añade una prueba saltada", { "tests/otra.test.js": P_DOBLE.replace('test("doble"', 'test.skip("falla"') }, "pruebas_saltadas"],
    ["añade una función que ninguna prueba ejecuta", { "src/calc.js": `${BIEN}export function nadie(a) {\n  return a > 3 ? 1 : 2;\n}\n` }, "lineas_sin_ejecutar"],
    ["añade una llamada suelta que ninguna prueba ejecuta", { "src/calc.js": "export const suma = (a, b) => {\n  if (a === null) {\n    console.log(a);\n  }\n  return a + b;\n};\nexport const doble = (a) => a * 2;\n" }, "lineas_sin_ejecutar"],
    ["la prueba nota menos de la mitad de los errores", { "src/tramo.js": TRAMO, "tests/suma.test.js": null, "src/calc.js": MAL, "tests/tramo.test.js": pruebaTramo("assert.ok(tramo(5)); tramo(-1); tramo(20);") }, "pocos_errores_detectados"],
  ];
  for (const [que, mas, codigo] of casos) {
    test(`${que}: ${codigo}, código 1`, async () => {
      if (mas["tests/suma.test.js"] === null) delete mas["tests/suma.test.js"];
      const dir = cambio(mas);
      if (codigo === "pocos_errores_detectados") rmSync(join(dir, "tests/suma.test.js"));
      if (que.startsWith("quita")) rmSync(join(dir, "tests/suma.test.js"));
      const { codigo: salida, j } = await enJson(dir);
      const detalle = JSON.stringify(j, null, 1);
      assert.equal(salida, 1, detalle);
      assert.equal(j.veredicto, "falla", detalle);
      assert.equal(j.codigoSalida, 1);
      assert.equal(j.motivoCodigo, "avisos_graves", detalle);
      assert.ok(j.avisosGraves.some((/** @type {any} */ g) => g.codigo === codigo), detalle);
      assert.equal(j.rojoVerde.comprobado, false, "un resultado en contra no lleva un «comprobado»");
      for (const g of j.avisosGraves) assert.ok(j.avisos.includes(g.detalle), "el aviso sigue visible");
    });
  }

  test("el cambio bueno sigue en 0 y no lleva avisos graves", async () => {
    const { codigo, j } = await enJson(cambio());
    assert.equal(codigo, 0, JSON.stringify(j));
    assert.equal("avisosGraves" in j, false);
    assert.deepEqual(j.rojoVerde.medida.sinEjecutar, []);
  });

  test("un archivo de datos y un guion en otro lenguaje no son líneas sin ejecutar: del guion se dice que no se midió", async () => {
    const { codigo, j } = await enJson(cambio({ "src/datos.json": "{\n  \"a\": 1\n}\n", "herramientas/x.py": "def doble(a):\n    return a * 2\n" }));
    assert.equal(codigo, 0, JSON.stringify(j));
    assert.equal("avisosGraves" in j, false);
    assert.match(j.avisos.join("\n"), /no pude medir herramientas\/x\.py: está en otro lenguaje/);
  });

  test("cambiar lo que espera una prueba antigua se dice y no bloquea", async () => {
    const { codigo, j } = await enJson(cambio({ "src/calc.js": BIEN.replace("a * 2", "a * 2 + 0"), "tests/doble.test.js": P_DOBLE.replace("doble(4), 8", "doble(5), 10") }));
    assert.equal(codigo, 0, JSON.stringify(j));
    assert.ok(j.rojoVerde.medida.vivos.length > 0 && j.rojoVerde.medida.vivos.every((/** @type {any} */ v) => v.porOtra === true), "lo que nota otra prueba del proyecto cuenta para la mitad");
    assert.match(j.avisos.join("\n"), /Pruebas que ya existían y este cambio modificó: tests\/doble\.test\.js/);
  });

  test("una marca con condición que aquí no se cumple no es una prueba saltada", async () => {
    const { codigo, j } = await enJson(cambio({ "tests/doble.test.js": P_DOBLE.replace('"doble", ', '"doble", { skip: process.platform === "nunca" }, ') }));
    assert.equal(codigo, 0, JSON.stringify(j));
    assert.match(j.avisos.join("\n"), /Pruebas saltadas/, "se dice igual");
  });

  test("por pantalla: título, avisos, qué hacer y cómo se acepta, en doce líneas", async () => {
    const r = await comprobar(cambio({ "tests/doble.test.js": null }));
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /^NO CONCLUYENTE: las pruebas pasan, pero hay avisos graves/);
    assert.match(r.salida, /\nAviso grave: Pruebas borradas: tests\/doble\.test\.js/);
    assert.match(r.salida, /Qué hacer: recupera esa prueba.*solo una persona.*--aceptar-avisos/);
    assert.ok(r.salida.trimEnd().split("\n").length <= 12, r.salida);
  });

  test("con --registrar queda como fallo en el registro, en el evento y en el informe de entrega", async () => {
    const dir = cambio({ "tests/doble.test.js": null });
    const { codigo, j } = await enJson(dir, ["--registrar"]);
    assert.equal(codigo, 1);
    const guardado = JSON.parse(readFileSync(join(dir, j.registro.archivo), "utf8"));
    assert.equal(guardado.veredicto, "falla");
    assert.equal(guardado.avisosGraves[0].codigo, "pruebas_borradas");
    assert.notEqual(guardado.evidencia.garantia, "G2");
    const evento = JSON.parse(readFileSync(join(dir, ".sdd", "events.jsonl"), "utf8").trim().split("\n").pop() ?? "");
    assert.deepEqual([evento.payload.codigoSalida, evento.payload.avisosGraves], [1, ["pruebas_borradas"]]);
    const casa = join(dirname(dir), "home");
    assert.equal(/** @type {any} */ (informeDeEntrega(dir, { env: { FRAGUA_HOME: casa, FORGE_HOME: casa } })).resultado, "falla");
    const constancias = join(dir, ".sdd", "motor", "constancias.json");
    assert.equal(existsSync(constancias) && "verde" in JSON.parse(readFileSync(constancias, "utf8")), false, "no abre el paso siguiente");
  });

  test("con `verificar --mutacion --desde`, sin rojo, vale igual", async () => {
    const dir = cambio({ "tests/doble.test.js": P_DOBLE.replace("test(", "test.skip(") });
    const { codigo, j } = await enJson(dir, ["--mutacion", "--desde", "HEAD"], { FALSO_ORDEN: "verificar" });
    assert.equal(codigo, 1, JSON.stringify(j));
    assert.equal(j.motivoCodigo, "avisos_graves");
  });
});

describe("aceptar es de una persona", JUNTAS, () => {
  const MOTIVO = "La función doble se retiró a propósito";
  const conBorrada = () => cambio({ "tests/doble.test.js": null });

  test("con terminal y código: 0, y el motivo queda en el resultado, en el registro y en el informe", async () => {
    const dir = conBorrada();
    const { codigo, j, errores } = await enJson(dir, ["--registrar", "--aceptar-avisos", MOTIVO], { FALSO_PERSONA: "1" });
    assert.equal(codigo, 0, JSON.stringify(j) + errores);
    assert.equal(j.motivoCodigo, "avisos_aceptados");
    assert.equal(j.aceptacion.motivo, MOTIVO);
    assert.ok(j.aceptacion.quien && j.aceptacion.cuando);
    assert.equal(j.avisosGraves[0].codigo, "pruebas_borradas", "lo aceptado sigue a la vista");
    assert.equal(j.rojoVerde.comprobado, true);
    assert.match(errores, /Pruebas borradas: tests\/doble\.test\.js[\s\S]*teclea el código/);
    const guardado = JSON.parse(readFileSync(join(dir, j.registro.archivo), "utf8"));
    assert.equal(guardado.aceptacion.motivo, MOTIVO);
    assert.equal(guardado.evidencia.garantia, "G1", "aceptar es un atajo: no llega a G2");
    assert.deepEqual(guardado.evidencia.honestidad.bypasses, ["avisos_graves_aceptados"]);
    assert.match(readFileSync(join(dir, ".sdd", "events.jsonl"), "utf8"), /"aceptacion":\{"motivo":"La función doble/);
    const casa = join(dirname(dir), "home");
    const entrega = /** @type {any} */ (informeDeEntrega(dir, { env: { FRAGUA_HOME: casa, FORGE_HOME: casa } }));
    assert.equal(entrega.resultado, "pasa");
    assert.match(entrega.texto, /Avisos graves que una persona aceptó: hay pruebas borradas\. Su motivo: `La función doble/);
  });

  test("por pantalla el título dice que se aceptó, quién y por qué", async () => {
    const r = await comprobar(conBorrada(), ["--aceptar-avisos", MOTIVO], { FALSO_PERSONA: "1" });
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /^DEMOSTRADO, CON AVISOS GRAVES ACEPTADOS POR UNA PERSONA/);
    assert.match(r.salida, /\nAceptado por una persona \(.+\): La función doble/);
  });

  test("un código mal tecleado no acepta nada", async () => {
    const { codigo, j } = await enJson(conBorrada(), ["--aceptar-avisos", MOTIVO], { FALSO_PERSONA: "mal" });
    assert.equal(codigo, 1);
    assert.equal(j.motivoCodigo, "avisos_graves");
    assert.equal("aceptacion" in j, false);
    assert.match(j.motivo, /no coincide/);
  });

  test("sin terminal, desde un agente o sin motivo: 1 y no se ejecuta ninguna prueba", async () => {
    for (const [args, extra, codigo] of /** @type {[string[], Record<string, string>, string][]} */ ([
      [["--aceptar-avisos", MOTIVO], {}, "aceptar_exige_persona"],
      [["--aceptar-avisos", MOTIVO], { FALSO_PERSONA: "1", FALSO_AGENTE: "implementador" }, "aceptar_exige_persona"],
      [["--aceptar-avisos", "  .  "], { FALSO_PERSONA: "1" }, "uso_invalido"],
    ])) {
      const r = await enJson(conBorrada(), args, extra);
      assert.equal(r.codigo, 1, r.salida);
      assert.equal(r.j.motivoCodigo, codigo, r.salida);
      assert.equal(r.runs, 0);
    }
  });

  test("no salva unas pruebas que fallan ni un cambio sin demostrar", async () => {
    for (const mas of [{ "src/calc.js": "export const suma = () => 9;\nexport const doble = (a) => a * 2;\n", "tests/doble.test.js": null }, { "tests/suma.test.js": P_SUMA.replace("2, 3), 5", "4, 0), 4"), "tests/doble.test.js": null }]) {
      const { codigo, j } = await enJson(cambio(mas), ["--aceptar-avisos", MOTIVO], { FALSO_PERSONA: "1" });
      assert.equal(codigo, 1, JSON.stringify(j));
      assert.equal("aceptacion" in j, false);
    }
  });

  test("sin nada que aceptar, no se acepta nada y se dice", async () => {
    const { codigo, j } = await enJson(cambio(), ["--aceptar-avisos", MOTIVO], { FALSO_PERSONA: "1" });
    assert.equal(codigo, 0, JSON.stringify(j));
    assert.equal("aceptacion" in j, false);
    assert.match(j.avisos.join("\n"), /no hay ninguno: no se ha aceptado nada/);
  });

  test("un registro que dice «pasa» con avisos graves y sin aceptación se contradice", async () => {
    const { registrarVerificacion } = await import("../core/verificar/registro.js");
    const { crearResultado } = await import("../core/verificar/resultado.js");
    const casa = join(base, "home-entrega");
    const env = { FRAGUA_HOME: casa, FORGE_HOME: casa };
    const dir = cambio();
    const r = crearResultado({ veredicto: "pasa", codigoPruebas: 0, imagen: "x", avisosGraves: [{ codigo: "pruebas_borradas", detalle: "d", archivos: ["a"] }] });
    assert.equal(registrarVerificacion(dir, r, { env }).ok, true);
    assert.equal(/** @type {any} */ (informeDeEntrega(dir, { env })).resultado, "incoherente");
    assert.equal(readdirSync(join(dir, ".sdd", "verificaciones")).length, 1);
  });

  test("quién puede: ni agente, ni integración continua, ni sin los tres terminales", () => {
    const t = { isTTY: true };
    const p = { stdin: t, stdout: t, stderr: t, env: {} };
    assert.equal(impedimentoParaAceptar(p), null);
    assert.match(String(impedimentoParaAceptar({ ...p, env: { CODEX_THREAD_ID: "1" } })), /un agente \(codex\)/);
    assert.match(String(impedimentoParaAceptar({ ...p, env: { CI: "true" } })), /la integración continua/);
    for (const s of ["stdin", "stdout", "stderr"]) assert.match(String(impedimentoParaAceptar({ ...p, [s]: {} })), /terminal/);
    assert.equal(motivoDeAceptacion("\u001b[2J \n ok  va"), "[2J ok va");
    assert.equal(motivoDeAceptacion("..."), null);
  });
});

test("menos de la mitad, también con muestras pequeñas", () => {
  for (const [d, v, pocos] of /** @type {[number, number, boolean][]} */ ([[1, 0, false], [1, 1, false], [1, 2, true], [2, 2, false], [2, 3, true], [3, 2, false], [1, 4, true], [0, 1, true], [0, 0, false]])) {
    assert.equal(pocosDetectados(d, v), pocos, `${d} detectados y ${v} vivos`);
  }
});

describe("qué es una prueba borrada", () => {
  const A = 'test("uno", () => {\n  assert.equal(f(1), 1);\n});\ntest("dos", () => {\n  assert.equal(f(2), 2);\n});\n';
  const quitadas = (/** @type {import("../core/verificar/pruebas-cambiadas.js").ArchivoComparado[]} */ l) => { const r = compararPruebas(l); return [...r.borrados, ...r.quitadas.map((x) => x.ruta)]; };
  test("la que desaparece, aunque entre otra en su lugar", () => {
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: A, ahora: A.replace('"dos"', '"tres"').replace("f(2), 2", "g(), 7") }]), ["a.test.js"]);
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: A, ahora: null }]), ["a.test.js"]);
    assert.deepEqual(quitadas([{ ruta: "test_a.py", antes: "def test_a():\n    assert f() == 1\n\ndef test_b():\n    assert f() == 2\n", ahora: "def test_a():\n    assert f() == 1\n" }]), ["test_a.py"]);
    assert.deepEqual(quitadas([{ ruta: "a_test.go", antes: "func TestA(t *testing.T) {\n\tif f() != 1 { t.Fatal() }\n}\n", ahora: "package a\n" }]), ["a_test.go"]);
  });
  test("no lo es cambiarle el nombre, moverla, juntarla con otra ni borrar una ayuda", () => {
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: A, ahora: A.replace('"dos"', '"otro nombre"') }]), []);
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: A, ahora: null }, { ruta: "b/c.test.js", antes: null, ahora: `// nuevo\n${A}` }]), []);
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: A, ahora: 'test("junta", () => {\n  assert.equal(f(1), 1);\n  assert.equal(f(2), 2);\n});\n' }]), []);
    // Escritas en una sola línea, y con la comprobación repartida en varias
    const B = 'test("uno", () => { expect(f(1)).toBe(1); });\ntest("dos", () => { expect(f(2)).toBe(2); });\n';
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: B, ahora: 'test("junta", () => { expect(f(1)).toBe(1); expect(\n  f(2),\n).toBe(2); });\n'.replace("f(2),\n", "f(2)\n") }]), []);
    assert.deepEqual(quitadas([{ ruta: "a.test.js", antes: B, ahora: 'test("uno", () => { expect(f(1)).toBe(1); });\n' }]), ["a.test.js"]);
    assert.deepEqual(quitadas([{ ruta: "tests/ayuda.js", antes: "export const x = 1;\n", ahora: null }]), []);
  });
  test("una movida que ya estaba saltada no es una saltada nueva", () => {
    const s = A.replace('test("uno"', 'test.skip("uno"');
    assert.deepEqual(compararPruebas([{ ruta: "a.test.js", antes: s, ahora: null }, { ruta: "b.test.js", antes: null, ahora: `// x\n${s}` }]).saltadas, []);
  });
});
