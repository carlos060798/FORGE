// @ts-check
/**
 * `fragua comprobar --sin-aislar` (spec 2026-12-29-resultado-sin-docker). Ejecuta de verdad en el equipo, sobre proyectos temporales.
 * La persona (terminal y código) es simulada: nadie lo ha tecleado en una ventana real.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RunnerLocal } from "../core/sandbox/runner-local.js";
import { informeDeEntrega } from "../core/evidencia/entrega.js";
import { leerOpciones } from "../cli/verificar.js";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "comprobar-sin-aislar.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-sin-aislar-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, stdio: "ignore" });
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string|null>} */ a) => { for (const [k, v] of Object.entries(a)) { if (v === null) { rmSync(join(dir, k)); continue; } mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\n';
const MAL = "export const suma = (a, b) => a - b;\n";
const BIEN = "export const suma = (a, b) => a + b;\n";
const BUENA = `${CAB}test("suma", () => { assert.equal(suma(2, 3), 5); });\n`;
const PKG = JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } });

/** @param {Record<string, string|null>} despues @param {Record<string, string>} [antes] */
function cambio(despues, antes = {}) {
  const dir = join(base, `p${++n}`, "mi proyecto ñ");
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  escribir(dir, { "package.json": PKG, "src/calc.js": MAL, ".gitignore": "node_modules\n", ...antes });
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "antes");
  escribir(dir, { "src/calc.js": BIEN, ...despues });
  return dir;
}
const temporalDe = (/** @type {string} */ dir) => join(dirname(dir), "tmp");

/** @param {string} dir @param {string[]} args @param {Record<string, string>} [extra] */
function lanzar(dir, args, extra = {}) {
  mkdirSync(temporalDe(dir), { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const casa = join(dirname(dir), "home");
  const p = spawn(process.execPath, [FIXTURE, "--cwd", dir, ...args], { env: { ...heredado, TEMP: temporalDe(dir), TMP: temporalDe(dir), TMPDIR: temporalDe(dir), FORGE_HOME: casa, FRAGUA_HOME: casa, ...extra } });
  let salida = ""; let errores = "";
  p.stdout.on("data", (d) => { salida += d; }); p.stderr.on("data", (d) => { errores += d; });
  return { p, fin: new Promise((/** @type {(r: { codigo: number|null, salida: string, errores: string }) => void} */ listo) => p.on("close", (codigo) => listo({ codigo, salida, errores }))) };
}
const comprobar = (/** @type {string} */ dir, /** @type {string[]} */ args = [], extra = {}) => lanzar(dir, args, extra).fin;
const restos = (/** @type {string} */ dir) => readdirSync(temporalDe(dir)).filter((x) => x.startsWith("forge-"));
const vive = (/** @type {number} */ pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const hasta = async (/** @type {() => boolean} */ f, ms = 60_000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 100)); return f(); };

describe("requisito 001: da un veredicto sin Docker y dice que no está aislado", () => {
  test("CA-001-01 y CA-001-02: demostrado, con SIN AISLAR en pantalla, en --json y en el registro", async () => {
    const dir = cambio({ "tests/calc.test.js": BUENA });
    const r = await comprobar(dir, ["--sin-aislar", "--registrar", "--detalle"]);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida.split("\n")[0], /^SIN AISLAR · DEMOSTRADO/);
    assert.match(r.salida, /^Aislada: NO\./m);
    assert.match(r.salida, /NO {2}Se ejecutaron en un contenedor aislado \(SIN AISLAR/);
    assert.match(r.errores, /con tus permisos[\s\S]*cualquier archivo tuyo[\s\S]*acceso a la red[\s\S]*ABCDEF/);
    const informe = JSON.parse(readFileSync(join(dir, ".sdd", "verificaciones", readdirSync(join(dir, ".sdd", "verificaciones")).filter((f) => f.endsWith(".json"))[0]), "utf8"));
    assert.equal(informe.sinAislar.autorizado, "persona");
    assert.equal(informe.imagen, null);
    assert.equal(informe.rojoVerde.comprobado, true);
    assert.ok(informe.rojoVerde.medida.detectados > 0);
    const evento = readFileSync(join(dir, ".sdd", "events.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).find((e) => e.type === "verificar:resultado");
    assert.equal(evento.payload.aislada, false);
    const entrega = /** @type {any} */ (informeDeEntrega(dir));
    assert.match(entrega.texto, /SIN AISLAR/);
    assert.deepEqual(restos(dir), [], "no quedan copias");
  });

  test("CA-001-03: los mismos veredictos y avisos graves, y --json lo dice", async () => {
    const vacia = await comprobar(cambio({ "tests/calc.test.js": `${CAB}test("nada", () => { assert.ok(suma); });\n` }), ["--sin-aislar", "--json"]);
    const v = JSON.parse(vacia.salida);
    assert.equal(vacia.codigo, 1);
    assert.equal(v.motivoCodigo, "rojo_no_demostrado");
    assert.equal(v.garantias.find((/** @type {any} */ g) => g.id === "aislada").cumple, false);
    assert.equal(v.sinAislar.autorizado, "persona");
    const borrada = await comprobar(cambio({ "tests/calc.test.js": BUENA, "tests/otra.test.js": null }, { "tests/otra.test.js": `${CAB}test("otra", () => { assert.equal(suma(1, 0), 1); });\n` }), ["--sin-aislar", "--json"]);
    const b = JSON.parse(borrada.salida);
    assert.equal(borrada.codigo, 1);
    assert.equal(b.motivoCodigo, "avisos_graves");
    assert.equal(b.avisosGraves[0].codigo, "pruebas_borradas");
  });
});

describe("requisito 002: lo decide una persona y nunca se activa sola", () => {
  const TESTIGO = (/** @type {string} */ f) => `${BUENA}import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(f)}, "corrió");\n`;
  const conTestigo = () => { const f = join(base, `testigo-${n + 1}`); return { f, dir: cambio({ "tests/calc.test.js": TESTIGO(f) }) }; };

  test("CA-002-01: sin la opción y sin Docker sale con 4, la menciona y no ejecuta nada", async () => {
    const { f, dir } = conTestigo();
    const r = await comprobar(dir);
    assert.equal(r.codigo, 4, r.salida);
    assert.match(r.salida, /--sin-aislar[^\n]*SIN AISLAR[^\n]*tus permisos, tus archivos y la red/);
    assert.ok(r.salida.trim().split("\n").length <= 12, r.salida);
    assert.equal(existsSync(f), false);
  });

  test("CA-002-02: un agente, la integración continua, sin terminal o con otro código: 1 y nada se ejecuta", async () => {
    const { f, dir } = conTestigo();
    for (const extra of [{ FRAGUA_AGENTE: "uno" }, { EN_CI: "true" }, { PERSONA: "no" }, { PERSONA: "mal" }, { FRAGUA_AGENTE: "uno", ELECCION: "aislado" }, { FRAGUA_AGENTE: "uno", ELECCION: "lanza" }]) {
      const r = await comprobar(dir, ["--sin-aislar", "--json"], extra);
      assert.equal(r.codigo, 1, JSON.stringify(extra));
      assert.equal(JSON.parse(r.salida).motivoCodigo, "sin_aislar_exige_persona", JSON.stringify(extra));
    }
    assert.equal(existsSync(f), false);
  });

  test("CA-002-03: un agente sí puede si la especificación aprobada dice pruebas_en: equipo", async () => {
    const r = await comprobar(cambio({ "tests/calc.test.js": BUENA }), ["--sin-aislar", "--json"], { FRAGUA_AGENTE: "uno", ELECCION: "local" });
    assert.equal(r.codigo, 0, r.errores);
    assert.equal(JSON.parse(r.salida).sinAislar.autorizado, "especificacion");
    assert.match(r.errores, /SIN AISLAR: tus pruebas/);
  });

  test("CA-002-03: con la aprobación de verdad; si después cambia la especificación, deja de autorizarlo", async () => {
    const dir = cambio({ "tests/calc.test.js": BUENA, ".sdd/estado.json": JSON.stringify({ paso_actual: "code", spec_activa: "s1", spec_aprobado: true }), ".sdd/especificaciones/s1/spec.md": "---\nid: s1\npruebas_en: equipo\n---\n\n# spec de prueba\n" });
    const casa = join(dirname(dir), "home");
    aprobarSpecDePrueba(dir, { ...process.env, FORGE_HOME: casa, FRAGUA_HOME: casa });
    const agente = { FRAGUA_AGENTE: "uno", ELECCION: "real" };
    const si = await comprobar(dir, ["--sin-aislar", "--json"], agente);
    assert.equal(JSON.parse(si.salida).sinAislar?.autorizado, "especificacion", si.salida + si.errores);
    assert.equal(si.codigo, 0, si.salida + si.errores);
    escribir(dir, { ".sdd/especificaciones/s1/spec.md": "---\nid: s1\npruebas_en: equipo\n---\n\n# otra cosa\n" });
    const no = await comprobar(dir, ["--sin-aislar", "--json"], agente);
    assert.equal(JSON.parse(no.salida).motivoCodigo, "sin_aislar_exige_persona", no.salida + no.errores);
  });

  test("CA-002-04: un proyecto que exige aislamiento no se prueba en el equipo", async () => {
    const { f, dir } = conTestigo();
    escribir(dir, { ".sdd/sdd.config.yaml": "sandbox:\n  requerido: true\n" });
    const r = await comprobar(dir, ["--sin-aislar", "--json"]);
    assert.equal(JSON.parse(r.salida).motivoCodigo, "aislamiento_exigido", r.errores);
    assert.equal(existsSync(f), false);
  });

  test("CA-002-05: verificar no la tiene, y los modos que solo leen la rechazan", async () => {
    assert.match(String(/** @type {any} */ (leerOpciones(["--sin-aislar"])).error), /desconocida/);
    assert.equal((await comprobar(cambio({}), ["--sin-aislar", "--criterios"])).codigo, 1);
  });
});

describe("requisito 003: sobre una copia, con límites y sin restos", () => {
  test("CA-003-01: ni el proyecto ni su node_modules cambian, y las claves del entorno no llegan", async () => {
    const dir = cambio({
      "tests/calc.test.js": `${CAB}import { dep } from "dep";\nimport { mkdirSync, writeFileSync } from "node:fs";\ntest("suma", () => { writeFileSync("basura.txt", "x"); writeFileSync("src/calc2.js", "x"); mkdirSync("node_modules/.cache", { recursive: true }); writeFileSync("node_modules/.cache/x", "x"); assert.equal(process.env.MI_TOKEN, undefined); assert.equal(suma(2, dep), 5); });\n`,
    }, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" }, dependencies: { dep: "1.0.0" } }) });
    escribir(dir, { "node_modules/dep/package.json": '{"name":"dep","version":"1.0.0","type":"module","main":"i.js"}', "node_modules/dep/i.js": "export const dep = 3;\n" });
    const r = await comprobar(dir, ["--sin-aislar", "--detalle"], { MI_TOKEN: "secreto" });
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /dependencias instaladas en tu proyecto/);
    assert.deepEqual(["basura.txt", "src/calc2.js", "node_modules/.cache"].filter((f) => existsSync(join(dir, f))), []);
    assert.equal(existsSync(join(dir, "node_modules", "dep", "i.js")), true, "borrar la copia no borra las dependencias");
  });

  test("CA-003-02: sin las dependencias instaladas lo dice, en vez de decir que las pruebas fallan", async () => {
    const r = await comprobar(cambio({ "tests/calc.test.js": BUENA }, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" }, dependencies: { dep: "1.0.0" } }) }), ["--sin-aislar"]);
    assert.equal(r.codigo, 4, r.salida);
    assert.match(r.salida, /no están instaladas/);
  });

  test("CA-003-03: un paquete de un repositorio con varios usa el código de la copia, no el de la carpeta original", async () => {
    const p = (/** @type {string} */ nombre, /** @type {object} */ mas = {}) => JSON.stringify({ name: nombre, type: "module", main: "src/calc.js", scripts: { test: "node --test" }, ...mas });
    const dir = cambio({ "src/calc.js": MAL, "packages/a/src/calc.js": BIEN, "packages/a/tests/a.test.js": BUENA.replace("../src/calc.js", "a") }, {
      "package.json": JSON.stringify({ name: "raiz", private: true, workspaces: ["packages/*"] }), "packages/a/package.json": p("a"), "packages/a/src/calc.js": MAL,
    });
    mkdirSync(join(dir, "node_modules"));
    symlinkSync(join(dir, "packages", "a"), join(dir, "node_modules", "a"), process.platform === "win32" ? "junction" : "dir");
    const r = await comprobar(dir, ["--sin-aislar"]);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /DEMOSTRADO/);
  });

  test("CA-003-04: una prueba que no termina se corta, con lo que lanzó", async () => {
    const pid = join(base, `nieto-${n + 1}`);
    const dir = cambio({ "tests/calc.test.js": `${CAB}import { spawn } from "node:child_process";\nimport { writeFileSync } from "node:fs";\ntest("eterna", async () => { const h = spawn(process.execPath, ["-e", "setInterval(()=>{},1000)"], { stdio: "ignore", detached: true }); h.unref(); writeFileSync(${JSON.stringify(pid)}, String(h.pid)); await new Promise((r) => setTimeout(r, 600000)); });\n`, ".sdd/sdd.config.yaml": "sandbox:\n  timeout_s: 10\n" });
    const r = await comprobar(dir, ["--sin-aislar"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /tiempo/);
    assert.equal(await hasta(() => !vive(Number(readFileSync(pid, "utf8"))), 10_000), true, "el proceso suelto se cierra");
    assert.deepEqual(restos(dir), []);
  });

  test("CA-003-05: si se corta de golpe, los procesos se cierran y la siguiente comprobación borra la copia", async () => {
    const pid = join(base, `nieto-${n + 1}`);
    const dir = cambio({ "tests/calc.test.js": `${BUENA}import { writeFileSync, existsSync } from "node:fs";\nif (!existsSync(${JSON.stringify(pid)})) { writeFileSync(${JSON.stringify(pid)}, String(process.pid)); await new Promise((r) => setTimeout(r, 600000)); }\n` });
    const { p, fin } = lanzar(dir, ["--sin-aislar"]);
    assert.equal(await hasta(() => existsSync(pid) && readFileSync(pid, "utf8") !== "", 90_000), true, "las pruebas llegaron a empezar");
    const nieto = Number(readFileSync(pid, "utf8"));
    p.kill("SIGKILL");
    await fin;
    assert.equal(await hasta(() => !vive(nieto), 20_000), true, "nada sigue corriendo");
    assert.equal(restos(dir).length > 0, true, "control: un corte de golpe deja la copia");
    const r = await comprobar(dir, ["--sin-aislar"]);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.deepEqual(restos(dir), []);
  });

  test("CA-003-06: una señal borra la copia antes de salir", { skip: process.platform === "win32" ? "Windows no entrega señales entre procesos: lo cubre CA-003-05" : false }, async () => {
    const pid = join(base, `nieto-${n + 1}`);
    const dir = cambio({ "tests/calc.test.js": `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(pid)}, String(process.pid));\nawait new Promise((r) => setTimeout(r, 600000));\n` });
    const { p, fin } = lanzar(dir, ["--sin-aislar"]);
    await hasta(() => existsSync(pid) && readFileSync(pid, "utf8") !== "", 90_000);
    p.kill("SIGTERM");
    assert.equal((await fin).codigo, 143);
    assert.equal(await hasta(() => !vive(Number(readFileSync(pid, "utf8"))), 10_000), true);
    assert.deepEqual(restos(dir), []);
  });

  test("CA-003-07: con más procesos de los permitidos no hay éxito", async () => {
    const dir = cambio({ "tests/calc.test.js": 'import { test } from "node:test";\nimport { spawn } from "node:child_process";\ntest("muchos", async () => { const hs = []; for (let i = 0; i < 30; i++) hs.push(spawn(process.execPath, ["-e", "setTimeout(()=>{},8000)"], { stdio: "ignore" })); await Promise.all(hs.map((h) => new Promise((si, no) => { h.on("error", no); h.on("exit", (c) => (c === 0 ? si(0) : no(new Error("cortado")))); }))); });\n' });
    const dirMotor = join(base, `sesion-${n}`, ".sdd", "motor", "r");
    const r = new RunnerLocal({ runId: "r", dirMotor, lenguaje: "javascript", testCmd: "node --test", proyecto: dir, maxProcesos: 8, timeoutMs: 60_000 });
    const e = await r.test(dir);
    assert.equal(r.sinTope, false, "el tope se pudo poner");
    assert.equal(e.ok, false);
    assert.equal(e.timedOut, false);
  });
});
