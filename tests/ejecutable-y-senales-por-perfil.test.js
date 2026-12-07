// @ts-check
/**
 * Spec 2026-12-06-herramienta-solo-como-dato, CA-004-02: la orden de la herramienta se busca en el PATH por lo que dice su perfil y
 * una variable de entorno de una herramienta no apaga el aviso de otra.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import { PERFILES } from "../core/enrutador/perfiles.js";
import { hayOtraSenal, ordenesQueFaltan } from "../core/instalacion/senal-entorno.js";
import { hayOtraSenalDeClaude } from "../core/instalacion/senal-claude.js";
import { ejecutableEnPath } from "../cli/comandos/comun.js";

/** @type {string} */ let carpeta;
/** @type {string|undefined} */ let pathAntes;
const NOMBRE_DEL_PATH = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH";

before(() => {
  carpeta = mkdtempSync(join(tmpdir(), "fragua-ejecutable-"));
  if (process.platform === "win32") writeFileSync(join(carpeta, "orden-de-prueba-fragua.cmd"), "@echo off\r\n");
  else { writeFileSync(join(carpeta, "orden-de-prueba-fragua"), "#!/bin/sh\n"); chmodSync(join(carpeta, "orden-de-prueba-fragua"), 0o755); }
  pathAntes = process.env[NOMBRE_DEL_PATH];
  process.env[NOMBRE_DEL_PATH] = `${carpeta}${delimiter}${pathAntes ?? ""}`;
});
after(() => { process.env[NOMBRE_DEL_PATH] = pathAntes; rmSync(carpeta, { recursive: true, force: true }); });

describe("ejecutableEnPath: genérico, por el nombre que dice el perfil", () => {
  test("encuentra una orden que está en el PATH y no una que no está", () => {
    assert.equal(ejecutableEnPath("orden-de-prueba-fragua"), true);
    assert.equal(ejecutableEnPath("orden-que-no-existe-fragua"), false);
  });
  test("un nombre con caracteres de shell no se ejecuta: no está", () => {
    assert.equal(ejecutableEnPath("orden-de-prueba-fragua && echo x"), false);
    assert.equal(ejecutableEnPath(""), false);
  });
});

describe("hayOtraSenal: las señales las dice el perfil de cada herramienta", () => {
  const otra = /** @type {any} */ ({ nombre: "Otra", ejecutable: "otra-orden", senalesDeEntorno: ["OTRA_HERRAMIENTA"] });
  test("Claude Code: las variables que define al arrancar; las que solo existen dentro de un hook no cuentan", () => {
    assert.equal(hayOtraSenal(PERFILES.claude, { CLAUDECODE: "1" }), true);
    assert.equal(hayOtraSenal(PERFILES.claude, { CLAUDE_CODE_ENTRYPOINT: "cli" }), true);
    assert.equal(hayOtraSenal(PERFILES.claude, { CLAUDE_AGENT_NAME: "x", CLAUDE_SESSION_ID: "y" }), false);
    assert.equal(hayOtraSenal(PERFILES.claude, { TERM_PROGRAM: "vscode" }), false);
    assert.equal(hayOtraSenal(PERFILES.claude, { CLAUDECODE: "" }), false);
  });
  test("lo que antes decidía hayOtraSenalDeClaude sigue igual", () => {
    for (const env of [{}, { CLAUDECODE: "1" }, { CLAUDE_CODE_ENTRYPOINT: "x" }, { TERM_PROGRAM: "vscode" }, { CLAUDE_AGENT_NAME: "a" }]) {
      assert.equal(hayOtraSenalDeClaude(env), hayOtraSenal(PERFILES.claude, env), JSON.stringify(env));
    }
  });
  test("la señal de Claude Code no apaga el aviso de otra herramienta, y la suya sí", () => {
    assert.equal(hayOtraSenal(otra, { CLAUDECODE: "1" }), false);
    assert.equal(hayOtraSenal(otra, { OTRA_HERRAMIENTA: "1" }), true);
    assert.equal(hayOtraSenal(/** @type {any} */ ({ ...otra, senalesDeEntorno: [] }), { OTRA_HERRAMIENTA: "1" }), false);
  });
});

describe("ordenesQueFaltan: qué avisa el instalador", () => {
  const codex = /** @type {any} */ ({ nombre: "Codex", ejecutable: "codex", senalesDeEntorno: ["CODEX_HOME"] });
  const sinOrden = /** @type {any} */ ({ nombre: "Zed", ejecutable: null, senalesDeEntorno: [] });
  const nunca = () => false;
  test("CLAUDECODE=1 y sin `codex` en el PATH: el aviso de Codex permanece", () => {
    assert.deepEqual(ordenesQueFaltan([codex], { env: { CLAUDECODE: "1" }, enPath: nunca }), [{ perfil: codex, porEntorno: false }]);
  });
  test("con la señal de Codex, no hace falta la orden (se dice, no se avisa)", () => {
    assert.deepEqual(ordenesQueFaltan([codex], { env: { CODEX_HOME: "/x" }, enPath: nunca }), [{ perfil: codex, porEntorno: true }]);
  });
  test("una orden presente en el PATH o una herramienta sin orden no dan nada", () => {
    assert.deepEqual(ordenesQueFaltan([codex, sinOrden], { env: {}, enPath: (o) => o === "codex" }), []);
  });
  test("Claude Code con CLAUDECODE=1 y sin su orden: se dice por el entorno, igual que antes", () => {
    assert.deepEqual(ordenesQueFaltan([PERFILES.claude], { env: { CLAUDECODE: "1" }, enPath: nunca }), [{ perfil: PERFILES.claude, porEntorno: true }]);
  });
});
