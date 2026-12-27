// @ts-check
/**
 * Lo que ve una persona al terminar `fragua comprobar`: contra qué se compara sin decirlo y una respuesta de doce líneas.
 * Docker falso: «el contenedor» es node --test sobre la copia.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { baseAutomatica } from "../core/verificar/cambios.js";
import { cuentaComoCambio } from "../core/verificar/demostracion.js";
import { MAX_LINEAS, pantallaDe } from "../core/verificar/pantalla.js";
import { crearResultado } from "../core/verificar/resultado.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-pantalla-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const confirmar = (/** @type {string} */ d, /** @type {Record<string, string>} */ a) => { escribir(d, a); git(d, "add", "-A"); git(d, "commit", "-q", "--allow-empty", "-m", "x"); return git(d, "rev-parse", "HEAD"); };
const VIEJO = "export const suma = (a, b) => a - b;\n";
const NUEVO = "export const suma = (a, b) => a + b;\n";
const PRUEBA = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n';
const PAQUETE = { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }) };

/** @param {string} [rama] */
function carpeta(rama = "main") { const dir = join(base, `p${++n}`, "proyecto"); mkdirSync(dir, { recursive: true }); git(dir, "init", "-q", "-b", rama); return dir; }
/** @param {string} dir @param {string[]} args @param {Record<string, string>} [extra] */
function comprobar(dir, args = [], extra = {}) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000, env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(dir), "home"), FALSO_ORDEN: "comprobar", ...extra } });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr, lineas: r.stdout.trimEnd().split("\n") };
}

describe("contra qué se compara si no se dice", () => {
  const de = async (/** @type {string} */ dir) => /** @type {any} */ (await baseAutomatica(dir, cuentaComoCambio));

  test("con cambios sin confirmar, HEAD; un documento o la carpeta de Fragua no cuentan", async () => {
    const dir = carpeta();
    const uno = confirmar(dir, { "a.js": "1\n" });
    confirmar(dir, { "a.js": "2\n" });
    escribir(dir, { "NOTAS.md": "x\n", ".sdd/estado.json": "{}" });
    assert.equal((await de(dir)).base.referencia, uno.slice(0, 12));
    escribir(dir, { "a.js": "3\n" });
    assert.equal((await de(dir)).base.referencia, "HEAD");
  });

  test("en una rama, donde se separó de la principal; en la principal, el commit anterior", async () => {
    for (const principal of ["main", "master"]) {
      const dir = carpeta(principal);
      const uno = confirmar(dir, { "a.js": "1\n" });
      const dos = confirmar(dir, { "a.js": "2\n" });
      assert.equal((await de(dir)).base.referencia, uno.slice(0, 12));
      git(dir, "checkout", "-q", "-b", "mejora");
      assert.equal((await de(dir)).base.referencia, uno.slice(0, 12), "una rama sin commits propios: el commit anterior");
      confirmar(dir, { "a.js": "3\n" }); confirmar(dir, { "a.js": "4\n" });
      const b = (await de(dir)).base;
      assert.equal(b.referencia, dos.slice(0, 12));
      assert.match(b.descripcion, new RegExp(`se separó de ${principal}`));
    }
  });

  test("si la copia local de la principal va atrasada, vale la del servidor; y se respeta cómo la llama el servidor", async () => {
    const dir = carpeta("desarrollo");
    confirmar(dir, { "a.js": "1\n" });
    const tres = confirmar(dir, { "a.js": "2\n" });
    git(dir, "update-ref", "refs/heads/tronco", "HEAD~1");
    git(dir, "update-ref", "refs/remotes/origin/tronco", tres);
    git(dir, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/tronco");
    confirmar(dir, { "a.js": "3\n" });
    assert.equal((await de(dir)).base.referencia, tres.slice(0, 12));
  });

  test("sin git, sin commits o en el primero, no hay base y se dice por qué", async () => {
    const suelta = join(base, `p${++n}`, "suelta"); mkdirSync(suelta, { recursive: true });
    assert.match((await de(suelta)).porque, /no es un repositorio de git/);
    const vacio = carpeta();
    assert.match((await de(vacio)).porque, /ningún commit/);
    confirmar(vacio, { "a.js": "1\n" });
    assert.match((await de(vacio)).porque, /no hay un commit anterior/);
  });
});

describe("la respuesta cabe en doce líneas", () => {
  const cabe = (/** @type {{ lineas: string[], salida: string }} */ r) => { assert.ok(r.lineas.length <= MAX_LINEAS, r.salida); assert.match(r.salida, /--detalle/); assert.match(r.salida, /Acordar por escrito lo que pides: todavía no/); };

  test("un arreglo sin confirmar: demostrado, sin decir contra qué", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA });
    escribir(dir, { "src/calc.js": NUEVO });
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    cabe(r);
    assert.match(r.salida, /^DEMOSTRADO: /);
    assert.match(r.salida, /Comparado con: HEAD/);
    assert.match(r.salida, /Pruebas que lo demuestran: tests\/calc\.test\.js: suma/);
    assert.match(r.salida, /detectan 1 de 1/);
    assert.doesNotMatch(r.salida, /Qué hacer|Garantías/);
    const largo = comprobar(dir, ["--detalle"]);
    assert.equal(largo.codigo, 0);
    assert.match(largo.salida, /^DEMOSTRADO: /);
    assert.match(largo.salida, /Garantías:\n[\s\S]*NO {2}Una persona revisó el código/);
    assert.equal(JSON.parse(comprobar(dir, ["--json"]).salida).rojoVerde.referencia, "HEAD");
  });

  test("un «no» dice el motivo, la base y qué hacer", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": VIEJO });
    git(dir, "checkout", "-q", "-b", "mejora");
    confirmar(dir, { "src/calc.js": NUEVO, "tests/calc.test.js": PRUEBA.replace("suma(2, 3), 5", "suma(0, 0), 0") });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    cabe(r);
    assert.match(r.salida, /^NO DEMOSTRADO/);
    assert.match(r.salida, /Motivo: las pruebas también pasan/);
    assert.match(r.salida, /Qué hacer: añade una prueba que falle/);
    assert.match(r.salida, /se separó de main/);
  });

  test("solo valores fijos: el aviso va justo bajo el título", () => {
    const dir = carpeta(); confirmar(dir, PAQUETE);
    escribir(dir, { "src/fijas.js": "export const MAXIMO = 10;\n", "tests/f.test.js": 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { MAXIMO } from "../src/fijas.js";\ntest("m", () => { assert.equal(typeof MAXIMO, "number"); });\n' });
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida);
    cabe(r);
    assert.equal(r.lineas[1], "Aviso: Solo cambiaste valores fijos: no pude medir si tu prueba detectaría uno equivocado.");
  });

  test("sin nada con lo que comparar: 0, y la primera línea dice que no se comprobó el cambio", () => {
    const dir = join(base, `p${++n}`, "proyecto");
    escribir(dir, { ...PAQUETE, "src/calc.js": NUEVO, "tests/calc.test.js": PRUEBA });
    const r = comprobar(dir);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    cabe(r);
    assert.match(r.lineas[0], /^PASA: .*no se comprobó el cambio/);
    assert.match(r.salida, /Qué hacer: .*git init/);
  });

  test("las pruebas fallan: se nombra cuál, con qué hacer", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": NUEVO, "tests/calc.test.js": PRUEBA });
    escribir(dir, { "src/calc.js": VIEJO });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1);
    cabe(r);
    assert.match(r.salida, /^FALLA: las pruebas no pasan/);
    assert.match(r.salida, /Motivo: fallan ✖ suma/);
    assert.match(r.salida, /Qué hacer: /);
  });

  test("con la salida TAP del contenedor se nombra igual, y una pendiente que falla no se cuenta", () => {
    const salida = "TAP version 13\n# Subtest: suma\nnot ok 1 - suma\n  ---\n  ...\nnot ok 2 - falta # TODO\n1..2\n# fail 1\n";
    const l = pantallaDe({ veredicto: "falla", codigoSalida: 1, codigoPruebas: 1, salida, avisos: [] }, { base: { descripcion: "x" } });
    assert.match(l, /Motivo: fallan ✖ suma$/m);
  });

  test("solo cambió una prueba: no aplicable, y propone otra referencia", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": NUEVO });
    escribir(dir, { "tests/calc.test.js": PRUEBA });
    const r = comprobar(dir);
    assert.equal(r.codigo, 1, r.salida);
    cabe(r);
    assert.match(r.salida, /^NO APLICABLE/);
    assert.match(r.salida, /--desde </);
  });

  test("una opción mal escrita se rechaza igual que antes, y --mutacion usa la misma base", () => {
    const dir = carpeta(); confirmar(dir, { ...PAQUETE, "src/calc.js": VIEJO, "tests/calc.test.js": PRUEBA });
    escribir(dir, { "src/calc.js": NUEVO });
    assert.equal(comprobar(dir, ["--no-existe"]).codigo, 1);
    const j = JSON.parse(comprobar(dir, ["--json", "--mutacion"]).salida);
    assert.deepEqual(j.mutacion.archivos, ["src/calc.js"], JSON.stringify(j));
  });

  test("el peor caso sigue cabiendo, sin perder el qué hacer", () => {
    const avisos = ["Pruebas borradas: a", "Pruebas saltadas: b", "Pruebas de menos: c", "Pruebas con menos comprobaciones: d", "Pruebas modificadas: e", "otro"];
    const rojoVerde = { referencia: "x", comprobado: false, rojo: "falla", revertidos: ["a", "b", "c", "d"], quitados: ["e"], motivo: "m" };
    for (const veredicto of /** @type {const} */ (["pasa", "falla", "sin_pruebas", "infraestructura", "no_verificable", "ocupado"])) {
      const r = { ...crearResultado({ veredicto, motivo: "largo ".repeat(300), codigoPruebas: 0, avisos, rojoVerde }), registro: { archivo: "x" } };
      const l = pantallaDe(r, { base: { descripcion: "x" } }).split("\n");
      assert.ok(l.length <= MAX_LINEAS, l.join("\n"));
      assert.ok(l.every((x) => x.length <= 410));
      assert.ok(l.some((x) => x.startsWith("Qué hacer: ")));
    }
  });
});
