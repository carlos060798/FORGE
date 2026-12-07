// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2 (CA-002): en Claude Code, Codex, Antigravity y opencode `fragua init`
 * registra el guardián y declara el servidor MCP sin pedirlo; `--sin-hooks` lo evita. Donde la herramienta exige aprobar los
 * hooks, la instalación lo avisa. El resto de herramientas no cambia (siguen necesitando `--con-hooks` / `--con-mcp`).
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { forge } from "./instalacion-ayudas.js";
import { PERFILES } from "../core/enrutador/perfiles.js";

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const existe = (/** @type {string} */ cwd, /** @type {string} */ ruta) => existsSync(join(cwd, ...ruta.split("/")));

describe("hooks y MCP por defecto", () => {
  for (const clave of ["claude", "codex", "antigravity", "opencode"]) {
    test(`${clave}: sin opciones, guardián y MCP quedan instalados`, () => {
      const cwd = temporal(`fragua-def-${clave}-`), home = temporal("fragua-def-h-");
      const r = forge(cwd, home, "init", "--integracion", clave);
      assert.equal(r.status, 0, r.salida);
      const hooks = clave === "claude" ? ".claude/settings.json" : String(PERFILES[clave].hooks?.archivo);
      assert.ok(existe(cwd, hooks), `${hooks}\n${r.salida}`);
      const mcp = String(PERFILES[clave].mcp?.archivo);
      assert.ok(existe(cwd, mcp), `${mcp}\n${r.salida}`);
      assert.match(readFileSync(join(cwd, ...mcp.split("/")), "utf8"), /fragua/);
      if (clave === "codex") assert.match(r.salida, /aprob/i, "Codex exige aprobar los hooks: hay que avisarlo");
    });

    test(`${clave}: con --sin-hooks no se registra el guardián ni el MCP`, () => {
      const cwd = temporal(`fragua-sin-${clave}-`), home = temporal("fragua-def-h-");
      const r = forge(cwd, home, "init", "--integracion", clave, "--sin-hooks");
      assert.equal(r.status, 0, r.salida);
      if (clave !== "claude") assert.equal(existe(cwd, String(PERFILES[clave].hooks?.archivo)), false, r.salida);
      assert.equal(existe(cwd, String(PERFILES[clave].mcp?.archivo)) && /fragua/.test(readFileSync(join(cwd, ...String(PERFILES[clave].mcp?.archivo).split("/")), "utf8")), false, r.salida);
    });
  }

  test("gemini: sin opciones sigue sin hooks (no cambia)", () => {
    const cwd = temporal("fragua-def-gem-"), home = temporal("fragua-def-h-");
    const r = forge(cwd, home, "init", "--integracion", "gemini");
    assert.equal(r.status, 0, r.salida);
    assert.doesNotMatch(existe(cwd, ".gemini/settings.json") ? readFileSync(join(cwd, ".gemini", "settings.json"), "utf8") : "", /BeforeTool/);
  });
});
