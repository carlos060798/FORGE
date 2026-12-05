// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G16 (hallazgo N10).
 * Un evento válido sin `tool_name` salía con 0 sin analizar nada. Ahora se bloquea («evento sin herramienta: bloqueado»), y el
 * nombre de la herramienta se compara sin distinguir mayúsculas ni espacios sobrantes.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HOOK = resolve(dirname(fileURLToPath(import.meta.url)), "..", "guardian", "pre-tool-guard.js");

/** @type {string} */ let proyecto;
before(() => { proyecto = mkdtempSync(join(tmpdir(), "fragua-stn-")); });
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

function correr(/** @type {any} */ evento) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN"]) delete env[k];
  const r = spawnSync(process.execPath, [HOOK], { cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}

describe("evento sin herramienta (N10)", () => {
  test("sin tool_name se bloquea con el motivo explícito", () => {
    for (const ev of [{}, { tool_input: { command: "ls" } }, { tool_input: { file_path: "a.js", content: "x" } }, { hook_event_name: "PreToolUse" }]) {
      const r = correr(ev);
      assert.equal(r.codigo, 2, `debía bloquear ${JSON.stringify(ev)}: ${r.stderr}`);
      assert.match(r.stderr, /evento sin herramienta: bloqueado/);
    }
  });
  test("tool_name vacío, de solo espacios, null o que no es texto también se bloquea", () => {
    for (const nombre of ["", "   ", null, 0, false, [], {}]) {
      const r = correr({ tool_name: nombre, tool_input: { command: "ls" } });
      assert.equal(r.codigo, 2, `debía bloquear tool_name=${JSON.stringify(nombre)}: ${r.stderr}`);
    }
  });
  test("una herramienta con nombre que no se conoce (búsqueda, MCP) sigue pasando: no hay regla que aplicar", () => {
    for (const nombre of ["WebSearch", "mcp__servidor__consulta", "TodoWrite"]) assert.equal(correr({ tool_name: nombre, tool_input: {} }).codigo, 0, nombre);
  });
});

describe("el nombre de la herramienta no distingue mayúsculas ni espacios (N10)", () => {
  test("bash, BASH y ' Bash ' evalúan el comando como Bash", () => {
    for (const nombre of ["bash", "BASH", " Bash ", "bAsH\t"]) {
      assert.equal(correr({ tool_name: nombre, tool_input: { command: "rm -rf /" } }).codigo, 2, `${JSON.stringify(nombre)} debía bloquear rm -rf /`);
      assert.equal(correr({ tool_name: nombre, tool_input: { command: "ls" } }).codigo, 0, `${JSON.stringify(nombre)} debía permitir ls`);
    }
  });
  test("powershell en minúsculas se evalúa", () => {
    assert.equal(correr({ tool_name: "powershell", tool_input: { command: "rm -rf /" } }).codigo, 2);
  });
  test("write, WRITE y ' Edit ' protegen el guardián", () => {
    assert.equal(correr({ tool_name: "write", tool_input: { file_path: ".claude/settings.json", content: "{}" } }).codigo, 2);
    assert.equal(correr({ tool_name: "WRITE", tool_input: { file_path: ".claude/settings.json", content: "{}" } }).codigo, 2);
    assert.equal(correr({ tool_name: " Edit ", tool_input: { file_path: ".claude/settings.json", old_string: "a", new_string: "b" } }).codigo, 2);
    assert.equal(correr({ tool_name: "multiedit", tool_input: { file_path: ".claude/settings.json", edits: [{ old_string: "a", new_string: "b" }] } }).codigo, 2);
  });
  test("read y grep en minúsculas protegen los secretos", () => {
    assert.equal(correr({ tool_name: "read", tool_input: { file_path: ".env" } }).codigo, 2);
    assert.equal(correr({ tool_name: " GREP ", tool_input: { pattern: "x", path: ".env" } }).codigo, 2);
  });
});
