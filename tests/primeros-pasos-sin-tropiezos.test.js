// @ts-check
/**
 * Spec 2026-12-06-primeros-pasos-sin-tropiezos: una sola puerta al terminar de instalar, un asistente que explica por qué para
 * y nada de códigos de color fuera de una terminal.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { CLI } from "./instalacion-ayudas.js";

const RAIZ = dirname(dirname(CLI));
const COLOR = /\u001b\[/;

function entorno() {
  const home = mkdtempSync(join(tmpdir(), "fragua-paso-h-"));
  /** @type {NodeJS.ProcessEnv} */ const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, DOCKER_HOST: "tcp://127.0.0.1:1" };
  delete env.FORGE_HOME; delete env.FORCE_COLOR; delete env.NO_COLOR;
  return env;
}
const proyecto = () => mkdtempSync(join(tmpdir(), "fragua-paso-"));
const ejecutar = (/** @type {string} */ cwd, /** @type {string[]} */ args, /** @type {{ env?: NodeJS.ProcessEnv, input?: string, programa?: string }} */ o = {}) => {
  const r = spawnSync(process.execPath, [o.programa ?? CLI, ...args], { cwd, env: o.env ?? entorno(), encoding: "utf8", input: o.input ?? "", timeout: 200_000 });
  return { status: r.status, out: r.stdout ?? "", err: r.stderr ?? "" };
};

describe("al terminar de instalar (CA-001-01)", () => {
  test("se propone una sola forma de pedir la primera tarea", () => {
    const r = ejecutar(proyecto(), ["init"]);
    assert.equal(r.status, 0, r.out + r.err);
    // Enmendado por 2026-12-05-panel-marca-y-guiado (CA-004-02): la forma propuesta es la de la portada y el diagnóstico
    assert.match(r.out, /\/sdd\.especificar "describe tu idea aquí"/);
    assert.doesNotMatch(r.out, /\/forge "|camino de cinco comandos/);
  });
});

describe("la instalación guiada a la que se le acaba la entrada (CA-002)", () => {
  test("dice cuántas preguntas hace, cuántas respuestas llegaron y dónde paró", () => {
    const cwd = proyecto();
    const r = ejecutar(cwd, ["init", "--guided"], { input: "\n\n\n\n" });
    assert.equal(r.status, 1);
    assert.match(r.out, /Son 11 preguntas/);
    assert.match(r.err, /después de 4 respuesta\(s\)/);
    assert.match(r.err, /antes de contestar «/);
    assert.match(r.err, /Enter/);
    assert.deepEqual(readdirSync(cwd), []);
  });

  test("con una respuesta vacía por pregunta termina bien", () => {
    const r = ejecutar(proyecto(), ["init", "--guided"], { input: "\n".repeat(11) });
    assert.equal(r.status, 0, r.out + r.err);
  });
});

describe("sin terminal no hay códigos de color (CA-003-01)", () => {
  let cwd = "";
  const env = entorno();
  before(() => { cwd = proyecto(); ejecutar(cwd, ["init"], { env }); });

  for (const args of [["status"], ["decisions", "list"]]) {
    test(`fragua ${args.join(" ")}`, () => {
      const r = ejecutar(cwd, args, { env });
      assert.ok((r.out + r.err).length > 0);
      assert.doesNotMatch(r.out + r.err, COLOR);
    });
  }

  test("la demostración", () => {
    const carpeta = join(proyecto(), "demo");
    const r = ejecutar(proyecto(), ["--carpeta", carpeta, "--sin-preguntas"], { env: entorno(), programa: join(RAIZ, "scripts", "demostracion.mjs") });
    assert.match(r.out, /SIN MODELO REAL/);
    assert.doesNotMatch(r.out + r.err, COLOR);
  });

  test("hay color solo en una terminal y sin NO_COLOR", async () => {
    const { hayColor } = await import("../core/color.js");
    assert.equal(hayColor({ isTTY: true }, {}), true);
    assert.equal(hayColor({ isTTY: true }, { NO_COLOR: "1" }), false);
    assert.equal(hayColor({ isTTY: true }, { NO_COLOR: "" }), true);
    assert.equal(hayColor({ isTTY: false }, {}), false);
    assert.equal(hayColor({}, {}), false);
  });
});
