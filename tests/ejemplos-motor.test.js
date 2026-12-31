// @ts-check
/**
 * Los ejemplos acordados dentro de `fragua run` y frente a los agentes (spec 2026-12-29-ejemplos-acordados, CA-001-04, CA-001-06 y
 * CA-001-10). El nodo que ejecuta las pruebas de una tarea, con el ejecutor local de pruebas y sin modelo.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmdEjemplos } from "../cli/comandos/ejemplos.js";
import { sandbox } from "../core/ciclo/nodos.js";
import { estadoInicial } from "../core/ciclo/estado.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";
import { huella, validarRuta } from "../core/ciclo/protocolo-archivos.js";
import { anadirEjemplo } from "../core/ejemplos/anadir.js";
import { esRutaCriticaDelGuardian, evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { RunnerLocal } from "../core/sandbox/runner-local.js";
import { proyecto, escribir } from "./helpers-contexto.js";

const PRUEBA = 'import { test } from "node:test"; import assert from "node:assert"; import { descuento } from "../src/descuento.js"; test("d", () => assert.ok(descuento(100) < 100));\n';
const codigo = (/** @type {number} */ f) => `export const descuento = (n) => n * ${f};\n`;
const EJEMPLO = { que: "Rebaja acordada", archivo: "src/descuento.js", funcion: "descuento", entrada: [100], salida: 90 };
const casa = realpathSync(mkdtempSync(join(tmpdir(), "forge-ej-casa-")));
const antes = process.env.FRAGUA_HOME;
process.env.FRAGUA_HOME = casa;
after(() => { if (antes === undefined) delete process.env.FRAGUA_HOME; else process.env.FRAGUA_HOME = antes; rmSync(casa, { recursive: true, force: true }); });

function tienda(/** @type {number} */ f) {
  const cwd = proyecto({ "package.json": '{"name":"t","type":"module"}', "src/descuento.js": codigo(f), "tests/u.test.js": PRUEBA });
  anadirEjemplo(cwd, EJEMPLO);
  return cwd;
}
/** @param {string} cwd @param {string[]} [archivos] */
async function tarea(cwd, archivos = ["src/descuento.js"]) {
  const estado = { ...estadoInicial(/** @type {any} */ ({ id: "T1", agente: "desarrollador-backend", prompt: "x", archivos }), { runId: "r1", cwd }) };
  estado.pruebas = { archivos: [{ ruta: "tests/u.test.js", sha256: huella(readFileSync(join(cwd, "tests/u.test.js"))) }], comando: "node --test tests/u.test.js" };
  /** @type {any[]} */ const eventos = [];
  const deps = {
    config: POR_DEFECTO, testCmd: "node --test tests/u.test.js",
    runner: new RunnerLocal({ runId: "r1", dirMotor: join(cwd, ".sdd", "motor", "r1"), lenguaje: "javascript", testCmd: "node --test tests/u.test.js", timeoutMs: 60_000 }),
    log: { append: (/** @type {string} */ t, /** @type {any} */ p) => eventos.push([t, p]) }, respaldo: { registrar: () => {} },
  };
  return { r: /** @type {any} */ (await sandbox(estado, deps)), eventos };
}

describe("en el motor", () => {
  test("el 1 % no da la tarea por buena, y quien programa no ve lo acordado", async () => {
    const { r, eventos } = await tarea(tienda(0.99));
    const e = r.ejecuciones[0];
    assert.equal(e.categoria, "fail");
    assert.match(e.stdoutCola, /Rebaja acordada · src\/descuento\.js: descuento\(100\) dio 99, y no es lo acordado/);
    assert.doesNotMatch(JSON.stringify([r, eventos]), /\b90\b/, "la salida acordada no sale en nada de lo que recibe");
    assert.deepEqual(eventos.find(([t]) => t === "ciclo:ejemplos")?.[1], { categoria: "fail", total: 1, cumplen: 0 });
  });
  test("el 10 % sí; y una tarea de otro archivo no responde por este", async () => {
    assert.equal((await tarea(tienda(0.9))).r.ejecuciones[0].categoria, "pass");
    assert.equal((await tarea(tienda(0.99), ["src/otro.js"])).r.ejecuciones[0].categoria, "pass");
  });
  test("unos ejemplos que no se entienden los arregla una persona, no el agente", async () => {
    const cwd = tienda(0.9);
    writeFileSync(join(cwd, ".sdd/ejemplos/otro.json"), "{");
    assert.match((await tarea(cwd)).r.revision.detalle, /No se entienden los ejemplos/);
  });
});

describe("frente a los agentes", () => {
  test("los del ciclo no pueden leerlos ni escribirlos, y el guardián protege la carpeta y las órdenes", () => {
    const cwd = tienda(0.9);
    const v = validarRuta(cwd, ".sdd/ejemplos/descuento.json");
    assert.equal(v.ok, false);
    assert.equal(esRutaCriticaDelGuardian(".sdd/ejemplos/descuento.json"), true);
    assert.equal(esRutaCriticaDelGuardian(".sdd/especificaciones/x/spec.md"), false);
    for (const orden of ["fragua ejemplos firmar", "npx fragua ejemplos anadir --que x", "echo x > .sdd/ejemplos/a.json", "rm -rf .sdd/ejemplos", "rm .sdd/ejemplos/descuento.json"]) {
      assert.equal(evaluarComando(orden) !== null, true, orden);
    }
    for (const orden of ["fragua ejemplos", "fragua ejemplos --json", "fragua comprobar"]) assert.equal(evaluarComando(orden), null, orden);
  });
});

describe("fragua ejemplos", () => {
  const tty = { isTTY: true };
  /** @param {string[]} args @param {any} [persona] */
  async function orden(args, persona) {
    const dicho = /** @type {string[]} */ ([]);
    const [log, err] = [console.log, console.error];
    console.log = console.error = (/** @type {any[]} */ ...a) => { dicho.push(a.join(" ")); };
    try { return { codigo: await cmdEjemplos(args, { persona }), dicho: dicho.join("\n") }; } finally { console.log = log; console.error = err; }
  }
  const env = { FRAGUA_HOME: casa };
  test("pregunta, guarda y firma; después los enseña", async () => {
    const cwd = proyecto({ "package.json": "{}", "src/descuento.js": codigo(1) });
    assert.match((await orden(["--cwd", cwd])).dicho, /No hay ejemplos/);
    const respuestas = ["El descuento es del 10 %", "src/descuento.js", "descuento", "100", "", "90", "ABC234"];
    const r = await orden(["anadir", "--cwd", cwd], { stdin: tty, stdout: tty, env, codigo: "ABC234", leerLinea: async () => respuestas.shift() ?? "" });
    assert.equal(r.codigo, 0, r.dicho);
    assert.match(r.dicho, /descuento\(100\) → 90 {2}\(El descuento es del 10 %\)[^]*Firmado en este equipo: 1 ejemplo/);
    assert.deepEqual(JSON.parse(readFileSync(join(cwd, ".sdd/ejemplos/descuento.json"), "utf8")), { formato: 1, que: "El descuento es del 10 %", archivo: "src/descuento.js", funcion: "descuento", ejemplos: [{ entrada: [100], salida: 90 }] });
    const v = await orden(["--cwd", cwd]);
    assert.equal(v.codigo, 0); assert.match(v.dicho, /✓ firmado/);
    escribir(cwd, { ".sdd/ejemplos/descuento.json": readFileSync(join(cwd, ".sdd/ejemplos/descuento.json"), "utf8").replace("90", "99") });
    const c = await orden(["--cwd", cwd, "--json"]);
    assert.equal(c.codigo, 1); assert.equal(JSON.parse(c.dicho).cambiados.length, 1);
  });
  test("un agente no los añade, y lo mal escrito se dice sin guardar nada", async () => {
    const cwd = proyecto({ "package.json": "{}" });
    const todo = ["anadir", "--cwd", cwd, "--que", "La regla", "--archivo", "src/a.js", "--funcion", "f", "--entrada", "1", "--salida", "2"];
    const a = await orden(todo, { env: { ...env, FRAGUA_AGENTE: "robot" } });
    assert.equal(a.codigo, 1); assert.match(a.dicho, /lo ejecuta un agente \(robot\)/);
    const p = { stdin: {}, stdout: {}, env };
    assert.equal((await orden(todo.with(8, "f()"), p)).codigo, 1);
    assert.equal((await orden([...todo, "--otra", "1"], p)).codigo, 1);
    assert.equal((await orden(["anadir", "--cwd", cwd, "--que", "La regla"], p)).codigo, 1);
    assert.match((await orden(["--cwd", cwd])).dicho, /No hay ejemplos/);
    const si = await orden(todo, p);
    assert.equal(si.codigo, 0); assert.match(si.dicho, /Falta firmarlo/);
  });
});
