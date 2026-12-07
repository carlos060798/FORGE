// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2: `fragua decisions add` registra la identidad neutral del agente
 * (FRAGUA_AGENTE), con CLAUDE_AGENT_NAME solo como respaldo.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
/** @type {string[]} */ const carpetas = [];
after(() => { for (const c of carpetas) try { rmSync(c, { recursive: true, force: true }); } catch { /* temporal */ } });

function registrar(/** @type {Record<string,string>} */ identidad) {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-dec-"));
  carpetas.push(cwd);
  mkdirSync(join(cwd, ".sdd", "arquitectura"), { recursive: true });
  const env = /** @type {any} */ ({ ...process.env, NO_COLOR: "1" });
  for (const v of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME"]) delete env[v];
  Object.assign(env, identidad);
  const add = spawnSync(process.execPath, [CLI, "decisions", "add", "usar una cola"], { cwd, env, encoding: "utf8", timeout: 60_000 });
  assert.equal(add.status, 0, add.stderr);
  return spawnSync(process.execPath, [CLI, "decisions", "list"], { cwd, env, encoding: "utf8", timeout: 60_000 }).stdout;
}

test("con FRAGUA_AGENTE la decisión queda a nombre de ese agente, aunque exista CLAUDE_AGENT_NAME", () => {
  assert.match(registrar({ FRAGUA_AGENTE: "arquitecto", CLAUDE_AGENT_NAME: "otro" }), /arquitecto/);
});

test("sin FRAGUA_AGENTE, CLAUDE_AGENT_NAME sirve de respaldo; sin ninguna, main", () => {
  assert.match(registrar({ CLAUDE_AGENT_NAME: "tester" }), /tester/);
  assert.match(registrar({}), /main/);
});
