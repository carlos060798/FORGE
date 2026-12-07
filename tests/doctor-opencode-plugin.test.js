// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 1: `fragua doctor` avisa si `opencode.json` excluye la extensión del guardián
 * (`"-fragua-guardian"` o `"-*"` en `plugin`/`plugins`) y comprueba que el servidor MCP de Fragua figura.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exclusionDelPluginOpencode } from "../core/instalacion/diagnostico-anfitrion.js";
import { forge } from "./instalacion-ayudas.js";

describe("exclusionDelPluginOpencode", () => {
  test("detecta -fragua-guardian y -* en plugin o plugins", () => {
    assert.equal(exclusionDelPluginOpencode(JSON.stringify({ plugin: ["-fragua-guardian"] })), "-fragua-guardian");
    assert.equal(exclusionDelPluginOpencode(JSON.stringify({ plugins: ["otro", "-*"] })), "-*");
  });
  test("sin exclusión, otra exclusión o JSON ilegible: null", () => {
    assert.equal(exclusionDelPluginOpencode(JSON.stringify({ plugin: ["-otro"] })), null);
    assert.equal(exclusionDelPluginOpencode("{}"), null);
    assert.equal(exclusionDelPluginOpencode("no es json"), null);
  });
});

describe("fragua doctor con opencode", () => {
  const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
  test("avisa si opencode.json excluye la extensión del guardián o le falta el servidor MCP", () => {
    const cwd = temporal("fragua-doc-oc-"), home = temporal("fragua-doc-oc-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "opencode", "--con-hooks").status, 0);
    writeFileSync(join(cwd, "opencode.json"), JSON.stringify({ plugin: ["-fragua-guardian"] }));
    const r = forge(cwd, home, "doctor");
    assert.match(r.salida, /excluye la extensión del guardián/);
    assert.match(r.salida, /opencode\.json.*servidor MCP|servidor MCP.*opencode\.json/);
  });
});
