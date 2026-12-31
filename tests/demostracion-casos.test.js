// @ts-check
/**
 * Los casos que decide el rojo→verde: cambios en los que las pruebas NO demuestran nada y que antes daban «sí», y cambios buenos
 * que tienen que seguir dándolo. Cada fila es permanente: si una cambia de resultado, cambió lo que Fragua afirma.
 * Docker falso: «el contenedor» es node --test sobre la copia. No demuestra nada sobre un Docker real.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dentroDeFuncion, medirErrores } from "../core/verificar/mutacion.js";
import { cambioDeManifiesto } from "../core/verificar/demostracion.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-casos-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ a, /** @type {string} */ entrada = "") => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", input: entrada }).trim();
/** @param {string} dir @param {Record<string, string|null>} a */
const escribir = (dir, a) => { for (const [k, v] of Object.entries(a)) { if (v === null) { rmSync(join(dir, k)); continue; } mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const paquete = (/** @type {Record<string, any>} */ mas = {}) => JSON.stringify({ name: "d", version: "1.0.0", type: "module", scripts: { test: "node --test" }, ...mas });

/** @param {Record<string, string>} antes @param {Record<string, string|null>} ahora @param {(dir: string) => void} [enBase] */
function repo(antes, ahora, enBase) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  git(dir, ["init", "-q"]);
  escribir(dir, { "package.json": paquete(), "LEEME.md": "x\n", ...antes });
  git(dir, ["add", "-A"]);
  enBase?.(dir);
  git(dir, ["commit", "-q", "-m", "base"]); git(dir, ["tag", "base"]);
  escribir(dir, ahora);
  return dir;
}

/** @param {string} dir @param {string[]} args @param {Record<string, string>} [extra] @returns {Promise<{ codigo: number|null, j: any, runs: number, salida: string }>} */
function lanzar(dir, args, extra = {}) {
  const casa = join(dirname(dir), "home");
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const registro = join(dirname(dir), `docker-${Math.random().toString(36).slice(2)}.jsonl`);
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  return new Promise((listo, mal) => {
    const p = spawn(process.execPath, [FIXTURE, "--cwd", dir, "--json", ...args], { env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: casa, FRAGUA_HOME: casa, FALSO_REGISTRO: registro, ...extra } });
    let salida = ""; let errores = "";
    p.stdout.on("data", (d) => { salida += d; }); p.stderr.on("data", (d) => { errores += d; });
    p.on("error", mal);
    p.on("close", (codigo) => {
      const runs = existsSync(registro) ? readFileSync(registro, "utf8").split("\n").filter((l) => l.includes('"orden":"run"')).length : 0;
      try { listo({ codigo, j: JSON.parse(salida), runs, salida }); } catch { mal(new Error(`salida ilegible: ${salida}\n${errores}`)); }
    });
  });
}
const demostrar = (/** @type {string} */ dir) => lanzar(dir, ["--rojo-desde", "base"]);
const JUNTAS = { concurrency: 2 };

// ── La regla de los errores puestos a propósito, con import y con require ────

/** Lo mismo escrito de las dos maneras. @param {boolean} cjs */
const modo = (cjs) => ({
  paquete: paquete(cjs ? { type: undefined } : {}),
  /** @param {string} codigo @param {string[]} nombres */
  modulo: (codigo, nombres) => (cjs ? `${codigo}module.exports = { ${nombres.join(", ")} };\n` : codigo.replace(/^(function|const|class) /gm, "export $1 ")),
  /** @param {string} que  lo que se importa: «{ a, b }» o «todo» @param {string} cuerpo */
  prueba: (que, cuerpo) => (cjs
    ? `const { test } = require("node:test");\nconst assert = require("node:assert");\nconst ${que} = require("../src/m.js");\n${cuerpo}`
    : `import { test } from "node:test";\nimport assert from "node:assert";\nimport ${que.startsWith("{") ? que : `* as ${que}`} from "../src/m.js";\n${cuerpo}`),
});

const TRAMO = "function tramo(n) {\n  if (n < 0) return 0;\n  if (n > 10 && n < 20) return n * 2;\n  return n + 1;\n}\n";
const TRAMO_MAL = "function tramo(n) {\n  if (n < 0) return 0;\n  return n;\n}\n";
const AVISAR = "function avisar(caja) {\n  caja.total = 3 + 4;\n  if (caja.total > 5) caja.lleno = true;\n}\n";
const FIJAS = "const MAXIMO = 10;\nconst MINIMO = 2;\nconst PASO = 5;\nconst VUELTAS = 7;\n";
const OTRA = "function otra() {\n  return 'x';\n}\n";
const EXISTE = (/** @type {string} */ f, /** @type {string} */ args) => `test("existe", () => { assert.equal(typeof todo.${f}, "function"); todo.${f}(${args}); });\n`;
const FUERTE = 'test("tramo", () => { assert.equal(tramo(-1), 0); assert.equal(tramo(0), 1); assert.equal(tramo(15), 30); assert.equal(tramo(10), 11); assert.equal(tramo(20), 21); });\n';
const VALORES = (/** @type {string} */ de) => `test("valores", () => { assert.equal(typeof ${de}MAXIMO, "number"); assert.ok(${de}MINIMO < ${de}MAXIMO); assert.ok(${de}PASO); assert.ok(${de}VUELTAS); });\n`;
const TODAS = "{ MAXIMO, MINIMO, PASO, VUELTAS }";

/**
 * @typedef {{ n: string, antes?: [string, string[]], ahora: [string, string[]], que: string, cuerpo: string, otras?: Record<string, string>, codigos: (string|null)[], comprueba?: (j: any) => void }} Caso
 * `codigos`: con import y con require; null es «sí» sin aviso
 */
/** @type {Caso[]} */
const CASOS = [
  { n: "1. prueba vacía de una función nueva", ahora: [TRAMO, ["tramo"]], que: "{ tramo }", cuerpo: 'test("tramo", () => { tramo(5); tramo(15); tramo(-1); });\n', codigos: ["errores_no_detectados", "errores_no_detectados"] },
  { n: "2. solo afirma que existe y la llama", antes: [OTRA, ["otra"]], ahora: [OTRA + TRAMO, ["otra", "tramo"]], que: "todo", cuerpo: EXISTE("tramo", "15"), codigos: ["errores_no_detectados", "errores_no_detectados"] },
  { n: "3. lo mismo con una función de una línea", antes: [OTRA, ["otra"]], ahora: [`${OTRA}function doble(n) { return n * 2; }\n`, ["otra", "doble"]], que: "todo", cuerpo: EXISTE("doble", "2"), codigos: ["errores_no_detectados", "errores_no_detectados"] },
  { n: "4. lo mismo con números y sin return", antes: [OTRA, ["otra"]], ahora: [OTRA + AVISAR, ["otra", "avisar"]], que: "todo", cuerpo: EXISTE("avisar", "{}"), codigos: ["errores_no_detectados", "errores_no_detectados"] },
  { n: "5. vacía, y otra prueba que ya estaba detecta un retoque distinto", antes: [OTRA + TRAMO_MAL, ["otra", "tramo"]], ahora: [`${OTRA}${TRAMO_MAL.replace("return n;", "return n + 0;")}${AVISAR}`, ["otra", "tramo", "avisar"]], que: "todo", cuerpo: EXISTE("avisar", "{}"),
    otras: { "tests/vieja.test.js": 'test("vieja", () => { assert.equal(todo.tramo(4), 4); assert.equal(todo.tramo(-3), 0); });\n' }, codigos: ["errores_no_detectados", "errores_no_detectados"] },
  { n: "6. buena, función nueva", ahora: [TRAMO, ["tramo"]], que: "{ tramo }", cuerpo: FUERTE, codigos: [null, null], comprueba: (j) => assert.ok(j.rojoVerde.medida.detectados > 0) },
  { n: "7. buena, arreglo de una línea", antes: [TRAMO.replace("n + 1", "n + 3"), ["tramo"]], ahora: [TRAMO, ["tramo"]], que: "{ tramo }", cuerpo: FUERTE, codigos: [null, null], comprueba: (j) => assert.ok(j.rojoVerde.medida.detectados > 0) },
  { n: "8. constantes en un archivo nuevo", ahora: [FIJAS, ["MAXIMO", "MINIMO", "PASO", "VUELTAS"]], que: TODAS, cuerpo: VALORES(""), codigos: ["solo_constantes", "solo_constantes"] },
  { n: "9. constantes nuevas de un archivo que ya estaba", antes: [OTRA, ["otra"]], ahora: [OTRA + FIJAS, ["otra", "MAXIMO", "MINIMO", "PASO", "VUELTAS"]], que: TODAS, cuerpo: VALORES(""), codigos: ["solo_constantes", "solo_constantes"] },
  { n: "10. constantes, importándolo todo", antes: [OTRA, ["otra"]], ahora: [OTRA + FIJAS, ["otra", "MAXIMO", "MINIMO", "PASO", "VUELTAS"]], que: "todo", cuerpo: VALORES("todo."), codigos: ["solo_constantes", "solo_constantes"] },
  { n: "11. una clase sin errores que poner", ahora: ["class Aviso extends Error {}\n", ["Aviso"]], que: "{ Aviso }", cuerpo: 'test("aviso", () => { assert.ok(new Aviso("x") instanceof Error); });\n', codigos: ["sin_errores_que_medir", "sin_errores_que_medir"] },
  { n: "12. buena, pero lanza su propio Error (límite conocido)", ahora: [TRAMO, ["tramo"]], que: "{ tramo }", cuerpo: 'test("tramo", () => { if (tramo(-1) !== 0 || tramo(0) !== 1 || tramo(15) !== 30 || tramo(10) !== 11) throw new Error("mal"); });\n', codigos: ["no_medido", "no_medido"] },
  { n: "13. veinte constantes que tapan una función con prueba floja", antes: [OTRA, ["otra"]],
    ahora: [OTRA + Array.from({ length: 20 }, (_, i) => `const AJUSTE_${i} = ${i + 3};\n`).join("") + TRAMO, ["otra", "tramo", ...Array.from({ length: 20 }, (_, i) => `AJUSTE_${i}`)]], que: "todo", cuerpo: EXISTE("tramo", "15"), codigos: ["errores_no_detectados", "errores_no_detectados"] },
  { n: "14. constantes con prueba y una función que nadie ejecuta", antes: [OTRA, ["otra"]], ahora: [OTRA + FIJAS + TRAMO, ["otra", "tramo", "MAXIMO", "MINIMO", "PASO", "VUELTAS"]], que: "todo", cuerpo: VALORES("todo."), codigos: ["no_medido", "no_medido"] },
];

for (const cjs of [false, true]) {
  const m = modo(cjs);
  describe(`qué demuestra una prueba, con ${cjs ? "require" : "import"}`, JUNTAS, () => {
    for (const c of CASOS) {
      const esperado = c.codigos[cjs ? 1 : 0];
      const si = esperado === null || esperado === "solo_constantes" || esperado === "sin_errores_que_medir";
      test(`${c.n} → ${si ? "sí" : "no"}${esperado ? ` (${esperado})` : ""}`, async () => {
        const viejas = Object.fromEntries(Object.entries(c.otras ?? {}).map(([k, v]) => [k, m.prueba("todo", v)]));
        const dir = repo({ "package.json": m.paquete, ...(c.antes ? { "src/m.js": m.modulo(...c.antes) } : {}), ...viejas },
          { "src/m.js": m.modulo(...c.ahora), "tests/m.test.js": m.prueba(c.que, c.cuerpo) });
        const { codigo, j } = await demostrar(dir);
        const detalle = JSON.stringify({ motivo: j.motivo, rv: j.rojoVerde });
        assert.equal(j.rojoVerde.comprobado, si, detalle);
        assert.equal(codigo, si ? 0 : 1, detalle);
        assert.equal(j.motivoCodigo ?? null, esperado, detalle);
        assert.deepEqual(j.rojoVerde.pasadas, { rojos: 2, verdes: 3 });
        if (si && esperado) assert.ok(j.avisos.some((/** @type {string} */ a) => a.includes("no pude medir si tu prueba detectaría uno")), j.avisos.join("\n"));
        c.comprueba?.(j);
      });
    }
  });
}

describe("los errores puestos a propósito, sin contenedor", () => {
  const R = [{ id: "t\0a", archivo: "tests/a.test.js", nombre: "a", estado: /** @type {const} */ ("pasa"), comprobacion: false }];
  const preparar = () => { const cwd = join(base, `m${++n}`); escribir(cwd, { "src/m.js": `export ${TRAMO}`, "tests/a.test.js": 'test("a", () => { assert.ok(1); });\n' }); return cwd; };
  const plan = { quitar: ["src/m.js"], deCodigo: ["src/m.js"], originalDe: () => null };
  const de = (/** @type {Partial<import('../core/verificar/lectura.js').Prueba>} */ p) => () => ({ pruebas: [{ ...R[0], ...p }], noCargan: [], sinPruebas: [], cortados: [] });
  const falla = { exitCode: 1, stdout: "", stderr: "", timedOut: false };

  test("un informe ilegible o una excepción no cuentan como detectado ni como vivo", async () => {
    for (const leer of [() => null, de({ estado: "falla", comprobacion: false }), de({ id: "otra" })]) {
      const m = await medirErrores({ cwd: preparar(), plan, R, lector: { test: async () => falla }, leer, temporal: base });
      assert.equal(m.motivoCodigo, "no_medido");
      assert.equal(m.medida.detectados + m.medida.vivos.length, 0);
    }
  });

  test("si se acaba el tiempo sin detectar ninguno, no se afirma nada; el proyecto no se toca", async () => {
    let t = 0;
    const cwd = preparar();
    const antes = readFileSync(join(cwd, "src", "m.js"), "utf8");
    const m = await medirErrores({ cwd, plan, R, lector: { test: async () => { t += 60_000; return { ...falla, exitCode: 0 }; } }, leer: de({}), temporal: base, ahora: () => t });
    assert.equal(m.motivoCodigo, "no_medido");
    assert.match(String(m.motivo), /no dio tiempo/);
    assert.equal(m.medida.vivos.length, 2, "120 segundos: dos de 60");
    assert.equal(readFileSync(join(cwd, "src", "m.js"), "utf8"), antes);
  });

  test("dentro o fuera de una función, en cada lenguaje; ante la duda, dentro", async () => {
    for (const [ruta, texto] of [
      ["a.js", "const F = 1;\nconst T = { a: 2 };\nfunction f() { return D; }\nconst g = () => D;\n"],
      ["a.ts", "const F: number = 1;\nexport const T: Record<string, number> = { a: F };\nfunction f(a: { b: number }): { ok: number } {\n  return D;\n}\nasync function h(): Promise<{ ok: number }> {\n  return D;\n}\nfunction i(): number {\n  return D;\n}\nconst g = (x: number) => D;\nconst Z = F;\n"],
      ["a.go", "package a\nvar F = 1\nvar T = []int{F}\nvar M = map[string]P{\n  \"a\": {F},\n}\nfunc f(x interface{}, y struct{ a int }) int {\n  return D\n}\nfunc (p *P) g() (int, error) {\n  return D, nil\n}\nvar Z = F\n"],
      ["a.py", "F = 1\nT = {\n  'a': F,\n}\ndef f(a,\n      b):\n    x = D\n\n    return D\nZ = F\nclass C:\n    z = F\n    def g(self):\n        return D\ng = lambda: D\n"],
    ]) {
      const dentro = await dentroDeFuncion(ruta, texto);
      for (const m of texto.matchAll(/\b[FD]\b/g)) assert.equal(dentro(m.index ?? 0), m[0] === "D", `${ruta}: ${texto.slice(Math.max(0, (m.index ?? 0) - 20), (m.index ?? 0) + 5)}`);
    }
  });

  test("una tabla grande no se queda analizando, y un archivo enorme no se mide", async () => {
    const cwd = preparar();
    const tabla = (/** @type {number} */ k) => `export const T = [\n${Array.from({ length: k }, (_, i) => `  { a: ${i} },`).join("\n")}\n];\n`;
    writeFileSync(join(cwd, "src", "m.js"), tabla(2000));
    const inicio = Date.now();
    const bien = { ...falla, exitCode: 0 };
    assert.equal((await medirErrores({ cwd, plan, R, lector: { test: async () => bien }, leer: de({}), temporal: base })).avisoCodigo, "solo_constantes");
    assert.ok(Date.now() - inicio < 30_000, `${Date.now() - inicio} ms`);
    writeFileSync(join(cwd, "src", "m.js"), tabla(20_000));
    const m = await medirErrores({ cwd, plan, R, lector: { test: async () => bien }, leer: de({}), temporal: base });
    assert.equal(m.motivoCodigo, "no_medido");
    assert.match(String(m.motivo), /demasiado grande/);
  });

  test("la ruta que trae el informe no lleva a leer nada de fuera del proyecto", async () => {
    const cwd = preparar();
    writeFileSync(join(cwd, "src", "m.js"), "export class A {}\n");
    writeFileSync(join(cwd, "tests", "a.test.js"), 'test("a", () => {});\n');
    writeFileSync(join(base, "fuera.js"), 'test("a", () => { assert.ok(1); });\n');
    const m = await medirErrores({ cwd, plan, R: [{ ...R[0], archivo: "../fuera.js" }], lector: { test: async () => falla }, leer: de({}), temporal: base });
    assert.equal(m.motivoCodigo, "sin_comprobaciones");
  });

  test("si ninguna prueba ejecuta las líneas cambiadas, no se mide ni se afirma", async () => {
    let veces = 0;
    const m = await medirErrores({ cwd: preparar(), plan, R, lector: { test: async () => { veces++; return falla; } }, leer: de({}), coberturaDe: () => false, temporal: base });
    assert.equal(m.motivoCodigo, "no_medido");
    assert.equal(veces, 0);
  });
});

// ── Rojos que no se deben al cambio ─────────────────────────────────────────

const VIEJO = "export const suma = (a, b) => a - b;\n";
const NUEVO = "export const suma = (a, b) => a + b;\n";
const P = (/** @type {string} */ cuerpo, /** @type {string} */ de = "../src/calc.js") => `import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "${de}";\n${cuerpo}`;
const SUMA = 'test("suma", () => { assert.equal(suma(2, 3), 5); });\n';

describe("un rojo que no se debe al cambio no demuestra nada", JUNTAS, () => {
  const no = async (/** @type {string} */ dir, /** @type {string} */ codigo) => {
    const r = await demostrar(dir);
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(r.j.motivoCodigo, codigo, r.salida);
    assert.equal(r.j.rojoVerde?.comprobado ?? false, false);
    return r;
  };

  test("A. la configuración cambia a la vez que el código, sin cambiar lo que hace", async () => {
    const codigo = (/** @type {string} */ k) => `import c from "../app.config.js";\nexport const suma = (a, b) => a + b + c.${k};\n`;
    const dir = repo({ "app.config.js": "export default { extra: 0 };\n", "src/calc.js": codigo("extra"), "tests/calc.test.js": P(SUMA) },
      { "app.config.js": "export default { anadido: 0 };\n", "src/calc.js": codigo("anadido") });
    const { j, runs } = await no(dir, "cambio_sin_reponer");
    assert.match(j.motivo, /app\.config\.js/);
    assert.equal(runs, 1, "no se gasta un rojo que no diría nada");
  });

  test("B. una prueba inestable y un cambio que solo toca un comentario", async () => {
    const dir = repo({ "src/calc.js": NUEVO, "tests/calc.test.js": P('test("suerte", () => { assert.ok(Math.random() < 2); });\n') }, { "src/calc.js": `// suma\n${NUEVO}` });
    assert.equal((await no(dir, "no_aplicable")).runs, 1);
  });

  // La suerte, fija: cada ejecución gasta un paso de la secuencia, que está fuera de la copia
  const secuencia = (/** @type {string} */ pasos) => {
    const dir = repo({ "src/calc.js": VIEJO }, { "src/calc.js": NUEVO });
    const cuenta = join(dirname(dir), "cuenta.txt").replace(/\\/g, "/");
    writeFileSync(cuenta, "");
    escribir(dir, { "tests/calc.test.js": P(`import { appendFileSync, readFileSync } from "node:fs";\ntest("suerte", () => { suma(1, 1); const i = readFileSync(${JSON.stringify(cuenta)}, "utf8").length; appendFileSync(${JSON.stringify(cuenta)}, "."); assert.equal(${JSON.stringify(pasos)}[i], "V"); });\n`) });
    return dir;
  };
  for (const [pasos, codigo, runs] of /** @type {[string, string, number][]} */ ([["VRV", "resultado_inestable", 3], ["VRRR", "resultado_inestable", 4], ["VRRVR", "resultado_inestable", 5], ["VV", "rojo_no_demostrado", 2]])) {
    test(`B. secuencia fija ${pasos} (V pasa, R falla): ${codigo}`, async () => { assert.equal((await no(secuencia(pasos), codigo)).runs, runs); });
  }
  test("B. secuencia VRRVV: pasa el filtro de repetición, pero no nota ningún error", async () => { await no(secuencia("VRRVVVVVVVVVVVVVVV"), "errores_no_detectados"); });

  test("C. arregla un archivo, rompe otro y recorta la orden de pruebas", async () => {
    const dir = repo({ "package.json": paquete({ scripts: { test: "node --test tests/a.test.js tests/b.test.js" } }), "src/calc.js": VIEJO, "src/b.js": "export const b = 1;\n", "tests/a.test.js": P(SUMA), "tests/b.test.js": 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { b } from "../src/b.js";\ntest("b", () => { assert.equal(b, 1); });\n' },
      { "package.json": paquete({ scripts: { test: "node --test tests/a.test.js" } }), "src/calc.js": NUEVO, "src/b.js": "export const b = 2;\n" });
    assert.match((await no(dir, "cambio_sin_reponer")).j.motivo, /package\.json/);
  });

  test("D. el arreglo cierra el proceso antes de que corran las pruebas", async () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": P(SUMA) }, { "src/calc.js": `${VIEJO}process.exit(0);\n` });
    const r = await lanzar(dir, ["--rojo-desde", "base"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(r.j.motivoCodigo, "pruebas_cortadas", r.salida);
  });

  test("E. una ayuda nueva de las pruebas dentro de src y solo un comentario en el código", async () => {
    const dir = repo({ "src/calc.js": NUEVO, "tests/calc.test.js": P(SUMA) },
      { "src/calc.js": `// suma\n${NUEVO}`, "src/tests/ayuda.js": "export const cinco = 5;\n", "tests/calc.test.js": P('import { cinco } from "../src/tests/ayuda.js";\ntest("suma", () => { assert.equal(suma(2, 3), cinco); });\n') });
    await no(dir, "no_aplicable");
  });

  test("F. borra un enlace simbólico que usaba el código anterior", async () => {
    const dir = repo({ "src/real.js": NUEVO, "src/calc.js": 'export { suma } from "./enlace.js";\n', "tests/calc.test.js": P(SUMA) }, { "src/calc.js": 'export { suma } from "./real.js";\n' }, (d) => {
      // Sin permiso para crear enlaces en Windows, se anota en git y el archivo queda como lo deja git: con el destino dentro
      const blob = git(d, ["hash-object", "-w", "--stdin"], "real.js");
      git(d, ["update-index", "--add", "--cacheinfo", `120000,${blob},src/enlace.js`]);
    });
    assert.match((await no(dir, "cambio_sin_reponer")).j.motivo, /src\/enlace\.js/);
  });

  test("G. pasar de CommonJS a módulos sin cambiar lo que hace", async () => {
    const dir = repo({ "package.json": paquete({ type: undefined }), "src/calc.js": "module.exports.suma = (a, b) => a + b;\n", "tests/calc.test.js": P(SUMA).replace(/import (.*) from (.*);/g, "const $1 = require($2);") },
      { "package.json": paquete(), "src/calc.js": NUEVO, "tests/calc.test.js": P(SUMA) });
    assert.match((await no(dir, "cambio_sin_reponer")).j.motivo, /package\.json/);
  });

  test("solo pruebas o solo configuración: no aplicable, con código 1", async () => {
    await no(repo({ "src/calc.js": NUEVO }, { "tests/calc.test.js": P(SUMA) }), "no_aplicable");
    await no(repo({ "src/calc.js": NUEVO, "tests/calc.test.js": P(SUMA) }, { "app.config.js": "export default {};\n" }), "no_aplicable");
  });

  test("datos nuevos de las pruebas y solo un comentario en el código", async () => {
    const dir = repo({ "src/calc.js": NUEVO }, { "src/calc.js": `// suma\n${NUEVO}`, "tests/fixtures/e.json": "[1]", "fixtures/f.json": "[1]", "tests/e.test.js": 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { readFileSync } from "node:fs";\ntest("e", () => { assert.ok(readFileSync("fixtures/f.json", "utf8")); });\n' });
    await no(dir, "no_aplicable");
  });

  test("archivos de solo lectura y cambios de configuración inocuos no impiden el sí", async () => {
    const dir = repo({ "src/calc.js": VIEJO }, { "src/calc.js": NUEVO, "src/m.js": `export ${TRAMO}`, ".env.example": "A=1\n", "package.json": paquete({ engines: { node: ">=20" } }), "tests/calc.test.js": P(`import { tramo } from "../src/m.js";\n${SUMA}${FUERTE}`) });
    for (const f of ["src/calc.js", "src/m.js"]) chmodSync(join(dir, f), 0o444);
    try {
      const { codigo, salida } = await demostrar(dir);
      assert.equal(codigo, 0, salida);
    } finally { for (const f of ["src/calc.js", "src/m.js"]) chmodSync(join(dir, f), 0o644); }
  });

  test("bajo el mínimo de --mutacion-minima no queda el motivo del «sí» con aviso", async () => {
    const dir = repo({}, { "src/m.js": modo(false).modulo(FIJAS, []), "tests/m.test.js": modo(false).prueba(TODAS, VALORES("")) });
    const { codigo, j } = await lanzar(dir, ["--rojo-desde", "base", "--mutacion", "--desde", "base", "--mutacion-minima", "1"]);
    assert.equal(codigo, 1, JSON.stringify(j));
    assert.equal("motivoCodigo" in j, false);
  });

  test("cambiar solo dependencias avisa y no impide el sí", async () => {
    const dir = repo({ "src/calc.js": VIEJO, "tests/calc.test.js": P(SUMA) }, { "package.json": paquete({ version: "1.0.1", devDependencies: {} }), "src/calc.js": NUEVO });
    const { codigo, j, salida } = await demostrar(dir);
    assert.equal(codigo, 0, salida);
    assert.ok(j.avisos.some((/** @type {string} */ a) => /Cambiaron dependencias \(package\.json\)/.test(a)), salida);
  });

  test("sin un «sí» final no se registra G2", async () => {
    const flojo = repo({ "src/calc.js": VIEJO }, { "src/calc.js": NUEVO, "src/m.js": `export ${TRAMO}`, "tests/m.test.js": 'import { test } from "node:test";\nimport { tramo } from "../src/m.js";\ntest("m", () => { tramo(3); tramo(15); });\n' });
    const f = await lanzar(flojo, ["--registrar", "--rojo-desde", "base"]);
    assert.equal(f.codigo, 1, f.salida);
    assert.notEqual(f.j.registro?.garantia, "G2", f.salida);
  });
});

describe("terminar bien sin haber ejecutado nada no es pasar", JUNTAS, () => {
  const SALTADA = 'import { test } from "node:test";\ntest.skip("a", () => {});\ntest("b", { skip: true }, () => {});\n';
  test("H. todas las pruebas saltadas, también con salida TAP", async () => {
    for (const orden of ["node --test", "node --test --test-reporter=tap"]) {
      const r = await lanzar(repo({ "package.json": paquete({ scripts: { test: orden } }), "tests/a.test.js": SALTADA }, {}), []);
      assert.equal(r.codigo, 1, r.salida);
      assert.equal(r.j.veredicto, "sin_pruebas", r.salida);
      assert.equal(r.j.motivoCodigo, "todas_saltadas");
    }
  });
  test("un grupo o una prueba con nombre de archivo no son un archivo vacío", async () => {
    const con = (/** @type {string} */ t) => `import { test, describe, it } from "node:test";\n${t}\n`;
    for (const orden of ["node --test", "node --test --test-reporter=tap"]) {
      const r = await lanzar(repo({ "package.json": paquete({ scripts: { test: orden } }), "src/calc.js": NUEVO,
        "tests/a.test.js": con('describe("src/calc.js", () => { it("va", () => {}); });'), "tests/b.test.js": con('describe("tests/b.test.js", () => { it("va", () => {}); });'), "tests/c.test.js": con('test("lee app.config.js", () => {});') }, {}), []);
      assert.equal(r.codigo, 0, r.salida);
    }
  });
  test("un cierre anticipado se ve también en un archivo sin sufijo", async () => {
    const r = await lanzar(repo({ "src/calc.js": `${NUEVO}process.exit(0);\n`, "test/calc.js": P(SUMA), "test/otra.test.js": 'import { test } from "node:test";\ntest("va", () => {});\n' }, {}), []);
    assert.equal(r.j.motivoCodigo, "pruebas_cortadas", r.salida);
  });
  test("I. un archivo de pruebas vacío", async () => {
    const r = await lanzar(repo({ "tests/a.test.js": "" }, {}), []);
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(r.j.motivoCodigo, "archivos_sin_pruebas", r.salida);
  });
});

test("qué cambios de un manifiesto cuentan como configuración", () => {
  const j = JSON.stringify;
  assert.equal(cambioDeManifiesto("package.json", j({ version: "1" }), j({ version: "2" })), "nada");
  assert.equal(cambioDeManifiesto("package.json", j({}), j({ dependencies: { a: "1" } })), "dependencias");
  assert.equal(cambioDeManifiesto("package.json", j({}), j({ type: "module" })), "configuracion");
  assert.equal(cambioDeManifiesto("package.json", j({ scripts: { test: "x", lint: "a" } }), j({ scripts: { test: "x", lint: "b" } })), "nada");
  assert.equal(cambioDeManifiesto("package.json", j({ scripts: { test: "npm run u", u: "a" } }), j({ scripts: { test: "npm run u", u: "b" } })), "configuracion");
  assert.equal(cambioDeManifiesto("package-lock.json", "a", "b"), "dependencias");
  assert.equal(cambioDeManifiesto("pyproject.toml", "[project]\nversion='1'\n", "[project]\nversion='2'\n"), "dependencias");
  assert.equal(cambioDeManifiesto("pyproject.toml", "[tool.pytest.ini_options]\naddopts='-x'\n", "[tool.pytest.ini_options]\n"), "configuracion");
  assert.equal(cambioDeManifiesto("vite.config.js", "a", "b"), "configuracion");
});
