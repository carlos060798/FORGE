// @ts-check
/**
 * Spec 2026-11-29-instalacion-y-primer-paso-2a: CA-I01…I05, I07
 * `fusionarSettings` es pura: (texto existente | null, plantilla) -> { texto, cambiado, error }.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { fusionarSettings } from "../core/instalacion/fusionar-settings.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLANTILLA = JSON.parse(readFileSync(join(RAIZ, ".claude-plugin", ".claude", "settings.json"), "utf8"));

/** Todas las órdenes registradas en un evento, con sus argumentos (el guardián se registra con `command` y `args`). */
const ordenes = (/** @type {any} */ s, /** @type {string} */ ev) =>
  (s.hooks?.[ev] ?? []).flatMap((/** @type {any} */ g) => (g.hooks ?? []).map((/** @type {any} */ h) => [h.command, ...(h.args ?? [])].join(" ")));
const cuenta = (/** @type {string[]} */ xs, /** @type {string} */ t) => xs.filter((x) => x.includes(t)).length;

describe("fusionarSettings", () => {
  test("CA-I01: sin settings previo devuelve la plantilla completa", () => {
    const r = fusionarSettings(null, PLANTILLA);
    assert.equal(r.error, undefined);
    assert.equal(r.cambiado, true);
    const s = JSON.parse(r.texto);
    assert.equal(cuenta(ordenes(s, "PreToolUse"), "pre-tool-guard"), 1);
  });

  test("CA-I01/I02: con settings previo sin hooks añade el guardián y conserva permissions y claves de la persona", () => {
    const previo = { permissions: { allow: ["Bash(ls)"] }, env: { A: "1" }, model: "x" };
    const r = fusionarSettings(JSON.stringify(previo), PLANTILLA);
    assert.equal(r.error, undefined);
    assert.equal(r.cambiado, true);
    const s = JSON.parse(r.texto);
    assert.deepEqual(s.permissions, previo.permissions);
    assert.deepEqual(s.env, previo.env);
    assert.equal(s.model, "x");
    assert.equal(cuenta(ordenes(s, "PreToolUse"), "pre-tool-guard"), 1);
    for (const h of ["agent-memory", "post-write-conventions", "context-manager"]) assert.equal(cuenta(ordenes(s, "PostToolUse"), h), 1, h);
  });

  test("CA-I02: conserva los hooks propios de la persona y no los duplica", () => {
    const propio = { matcher: "Bash", hooks: [{ type: "command", command: "echo mio" }] };
    const previo = { hooks: { PreToolUse: [propio], Stop: [{ hooks: [{ type: "command", command: "echo fin" }] }] } };
    const s = JSON.parse(fusionarSettings(JSON.stringify(previo), PLANTILLA).texto);
    assert.deepEqual(s.hooks.PreToolUse[0], propio);
    assert.equal(cuenta(ordenes(s, "PreToolUse"), "echo mio"), 1);
    assert.deepEqual(s.hooks.Stop, previo.hooks.Stop);
    assert.equal(cuenta(ordenes(s, "PreToolUse"), "pre-tool-guard"), 1);
  });

  test("CA-I01: un hook ya registrado (aunque con otra ruta) no se duplica", () => {
    const previo = { hooks: { PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "node .claude/hooks/pre-tool-guard.js" }] }] } };
    const r = fusionarSettings(JSON.stringify(previo), PLANTILLA);
    const s = JSON.parse(r.texto);
    assert.equal(cuenta(ordenes(s, "PreToolUse"), "pre-tool-guard"), 1);
    assert.equal(ordenes(s, "PreToolUse")[0], "node .claude/hooks/pre-tool-guard.js", "no reescribe el de la persona");
  });

  test("CA-I03: es idempotente", () => {
    const previo = JSON.stringify({ permissions: { allow: ["Bash(ls)"] }, hooks: { Stop: [] } });
    const una = fusionarSettings(previo, PLANTILLA);
    const dos = fusionarSettings(una.texto, PLANTILLA);
    assert.equal(dos.texto, una.texto);
    assert.equal(dos.cambiado, false);
    assert.equal(dos.error, undefined);
  });

  test("CA-I04: JSON ilegible no se toca y se avisa", () => {
    const roto = '{ "hooks": { ';
    const r = fusionarSettings(roto, PLANTILLA);
    assert.ok(r.error, "debe traer un error");
    assert.equal(r.cambiado, false);
    assert.equal(r.texto, roto);
  });

  test("CA-I05: lo que no es un objeto, o tiene hooks con otra forma, no se toca", () => {
    for (const malo of ["[]", "42", "null", '"x"', '{"hooks":[]}', '{"hooks":{"PreToolUse":"x"}}']) {
      const r = fusionarSettings(malo, PLANTILLA);
      assert.ok(r.error, `debe dar error con ${malo}`);
      assert.equal(r.cambiado, false);
      assert.equal(r.texto, malo);
    }
  });

  test("CA-I04: un archivo vacío o con BOM se trata como JSON, no como ausente", () => {
    assert.ok(fusionarSettings("", PLANTILLA).error);
    const conBom = "﻿" + JSON.stringify({ model: "x" });
    const r = fusionarSettings(conBom, PLANTILLA);
    assert.equal(r.error, undefined);
    assert.equal(JSON.parse(r.texto).model, "x");
  });
});

describe("plantilla de settings", () => {

  test("CA-I07: no trae permisos de desarrollo del propio repositorio", () => {
    const allow = PLANTILLA.permissions?.allow ?? [];
    assert.ok(!allow.some((/** @type {string} */ x) => x.includes("node --test") || x.includes("arxiv.org")), JSON.stringify(allow));
  });
});
