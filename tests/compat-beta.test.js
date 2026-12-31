// @ts-check
/**
 * E1-14 (plan Fragua 2.0, puerta P15): un proyecto dejado por la beta publicada (5.0.0-beta.1, commit 6933c7cd) se sigue
 * leyendo. Los archivos de `tests/fixtures/beta-5.0.0-beta.1/sdd/` los escribió el código de ESA versión (`init`,
 * `step discovery` y dos registros de verificación); aquí se copian a un proyecto temporal como `.sdd/`.
 * No se guarda ninguna clave: quien lee no tiene la firma del autor, como al cambiar de equipo.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { validar } from "../core/contrato/validar.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "beta-5.0.0-beta.1", "sdd");
const CLI = join(RAIZ, "cli", "index.js");

function proyectoBeta() {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "compat-beta-")));
  cpSync(FIXTURE, join(cwd, ".sdd"), { recursive: true });
  const casa = join(cwd, "casa");
  mkdirSync(casa);
  /** @type {Record<string, string|undefined>} */
  const env = { ...process.env, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, APPDATA: casa, NO_COLOR: "1", ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "" };
  for (const k of ["FRAGUA_HOME", "FORGE_HOME", "HOMEDRIVE", "HOMEPATH", "NODE_TEST_CONTEXT"]) delete env[k];
  const fragua = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env: /** @type {any} */ (env), encoding: "utf8", timeout: 180_000 });
    return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
  };
  return { cwd, fragua };
}

describe("P15: lo que dejó la beta publicada se sigue leyendo", () => {
  test("estado: `status` y `state` salen con 0 y dicen la fase que dejó la beta", () => {
    const { fragua } = proyectoBeta();
    // `status` habla sin nombres internos: discovery es el paso «Idea»
    for (const [orden, dice] of /** @type {const} */ ([["status", /Paso 1 de 5 — Idea/], ["state", /discovery/]])) {
      const r = fragua(orden);
      assert.equal(r.status, 0, `${orden}: ${r.salida}`);
      assert.match(r.salida, dice, orden);
    }
  });

  test("configuración: `config validate` acepta la que instaló la beta", () => {
    const { fragua } = proyectoBeta();
    const r = fragua("config", "validate");
    assert.equal(r.status, 0, r.salida);
    assert.doesNotMatch(r.salida, /no se entiende/);
  });

  test("evidencia: sus informes se leen sin su clave y no salen ni «firmada» ni «modificada»", () => {
    const { fragua } = proyectoBeta();
    const r = fragua("verificar", "--comprobar-evidencia");
    assert.equal(r.status, 0, r.salida);
    assert.doesNotMatch(r.salida, /nivel «?firmada|modificad|con_ruptura|se rompió/i);
    const e = fragua("verificar", "--informe-entrega");
    // El mismo resultado que da el código de la beta sobre estos archivos (informes sin pruebas anotadas): se lee y no autoriza entregar
    assert.match(e.salida, /# Informe de entrega/);
    assert.match(e.salida, /Resultado: REGISTRO CONTRADICTORIO/);
  });

  test("contrato: sus informes validan contra el esquema que se publica hoy", () => {
    const esquema = JSON.parse(readFileSync(join(RAIZ, "docs", "contrato", "resultado-verificar.schema.json"), "utf8"));
    const informes = readdirSync(join(FIXTURE, "verificaciones"));
    assert.equal(informes.length, 2);
    for (const n of informes) {
      const informe = JSON.parse(readFileSync(join(FIXTURE, "verificaciones", n), "utf8"));
      assert.deepEqual(validar(esquema, informe), [], n);
    }
  });

  test("diagnóstico: `doctor --sin-ping` termina con 0", () => {
    const { fragua } = proyectoBeta();
    const r = fragua("doctor", "--sin-ping");
    assert.equal(r.status, 0, r.salida);
  });
});
