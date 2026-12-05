// @ts-check
/**
 * Spec 2026-12-02-guardian-correcciones-de-auditoria (borrador), R001 (H01): el plugin de Claude Code trae los hooks. Se copia el
 * plugin a una carpeta temporal SIN `node_modules` (como lo deja una instalación desde el repositorio) y se ejecutan de verdad las
 * órdenes de `hooks/hooks.json`, sustituyendo `${CLAUDE_PLUGIN_ROOT}` como hace la forma de ejecución sin intérprete que documenta
 * Claude Code (code.claude.com/docs/en/hooks, leído el 2026-12-02). Ninguna sesión de Claude Code se abre aquí.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ROOT, forge } from "./instalacion-ayudas.js";

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const leer = (/** @type {string} */ r) => JSON.parse(readFileSync(join(ROOT, r), "utf8"));

/** Todos los manejadores de `hooks/hooks.json`, con su evento y su grupo */
function manejadores(/** @type {string} */ raiz = ROOT) {
  const { hooks } = JSON.parse(readFileSync(join(raiz, "hooks", "hooks.json"), "utf8"));
  return Object.entries(hooks).flatMap(([evento, grupos]) => /** @type {any[]} */ (grupos).flatMap((g) => g.hooks.map((/** @type {any} */ h) => ({ evento, matcher: g.matcher ?? "", ...h }))));
}
const modo = (/** @type {any} */ h) => String(h.args?.[h.args.length - 1] ?? "");

describe("CA-001-01: el plugin declara los hooks", () => {
  test("guardián antes de cada herramienta; memoria, contexto y convenciones después; rutas ancladas al plugin", () => {
    const todos = manejadores();
    assert.deepEqual(todos.map((h) => `${h.evento}:${h.matcher}:${modo(h)}`).sort(), ["PostToolUse::contexto", "PostToolUse:Write|Edit:convenciones", "PostToolUse:Write|Edit:memoria", "PreToolUse::guardian"]);
    for (const h of todos) {
      assert.equal(h.type, "command");
      assert.equal(h.command, "node", "forma sin intérprete: no depende de la shell");
      assert.match(h.args[0], /^\$\{CLAUDE_PLUGIN_ROOT\}\/guardian\/[\w-]+\.js$/);
      assert.ok(existsSync(join(ROOT, h.args[0].replace("${CLAUDE_PLUGIN_ROOT}", "."))), h.args[0]);
    }
    assert.equal(todos.find((h) => h.evento === "PreToolUse")?.onFailure, "block");
  });
  test("el paquete publicado incluye la carpeta hooks/", () => {
    assert.ok(leer("package.json").files.includes("hooks/"));
  });
  test("el manifiesto no los declara dos veces: la carpeta estándar se carga sola", () => {
    assert.equal(leer(".claude-plugin/plugin.json").hooks, undefined);
  });
});

describe("CA-001-02 a CA-001-06: ejecutados desde una copia del plugin", () => {
  /** @type {string} */ let plugin;
  /** @type {string} */ let casa;
  before(() => {
    plugin = temporal("fragua plugin ");
    for (const c of ["guardian", "core", "hooks", ".claude-plugin"]) cpSync(join(ROOT, c), join(plugin, c), { recursive: true });
    cpSync(join(ROOT, "package.json"), join(plugin, "package.json"));
    casa = temporal("fragua-casa-");
  });
  after(() => { for (const d of [plugin, casa]) { try { rmSync(d, { recursive: true, force: true }); } catch { /* temporal */ } } });

  function proyecto({ sdd = true } = {}) {
    const p = temporal("fragua-proy-");
    writeFileSync(join(p, ".env"), "CLAVE=falsa\n");
    if (sdd) mkdirSync(join(p, ".sdd"), { recursive: true });
    return p;
  }
  function correr(/** @type {string} */ cual, /** @type {string} */ cwd, /** @type {unknown} */ evento, raizPlugin = plugin) {
    const h = /** @type {any} */ (manejadores(raizPlugin).find((x) => modo(x) === cual));
    const env = /** @type {Record<string,string|undefined>} */ ({ ...process.env, HOME: casa, USERPROFILE: casa, CLAUDE_PLUGIN_ROOT: raizPlugin, CLAUDE_PROJECT_DIR: cwd });
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "CLAUDE_CONFIG_DIR"]) delete env[k];
    const r = spawnSync(process.execPath, h.args.map((/** @type {string} */ a) => a.replaceAll("${CLAUDE_PLUGIN_ROOT}", raizPlugin)), { cwd, env, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000 });
    return { codigo: r.status ?? -1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
  }
  const bash = (/** @type {string} */ command) => ({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } });
  const escritura = (/** @type {string} */ cwd) => ({ hook_event_name: "PostToolUse", tool_name: "Write", tool_input: { file_path: join(cwd, "a.js"), content: "export const a = 1;\n" }, tool_response: { success: true } });
  const ledger = (/** @type {string} */ p) => { try { return readFileSync(join(p, ".sdd", "observabilidad", "consumo.jsonl"), "utf8").trim().split("\n").length; } catch { return 0; } };

  test("CA-001-02: bloquea leer un secreto y deja pasar lo inofensivo en un proyecto ajeno", () => {
    const p = proyecto();
    const mala = correr("guardian", p, bash("cat .env"));
    assert.equal(mala.codigo, 2, mala.stderr);
    const buena = correr("guardian", p, bash("echo hola"));
    assert.equal(buena.codigo, 0, buena.stderr);
  });

  test("CA-001-02: los posteriores funcionan sin dependencias instaladas", () => {
    const p = proyecto();
    writeFileSync(join(p, "a.js"), "export const a = 1;\n");
    for (const cual of ["contexto", "memoria", "convenciones"]) {
      const r = correr(cual, p, escritura(p));
      assert.equal(r.codigo, 0, `${cual}: ${r.stderr}`);
      assert.doesNotMatch(r.stderr, /Cannot find|ERR_MODULE/, cual);
    }
    assert.ok(ledger(p) >= 1, "memoria y contexto registran en el proyecto");
  });

  test("CA-001-03: un plugin dañado bloquea", () => {
    const roto = temporal("fragua-roto-");
    cpSync(plugin, roto, { recursive: true });
    rmSync(join(roto, "guardian", "shared", "guardian-reglas.js"));
    assert.equal(correr("guardian", proyecto(), bash("echo hola"), roto).codigo, 2);
    rmSync(join(roto, "guardian", "pre-tool-guard.js"));
    assert.equal(correr("guardian", proyecto(), bash("echo hola"), roto).codigo, 2);
    rmSync(roto, { recursive: true, force: true });
  });

  test("CA-001-05: en un proyecto sin .sdd/ no crea memoria, consumo ni registro de bloqueos", () => {
    const p = proyecto({ sdd: false });
    assert.equal(correr("guardian", p, bash("cat .env")).codigo, 2);
    for (const cual of ["contexto", "memoria"]) assert.equal(correr(cual, p, escritura(p)).codigo, 0);
    assert.ok(!existsSync(join(p, ".sdd")), "el plugin no crea .sdd/ en un proyecto ajeno");
  });

  test("CA-001-04: con el registro literal de fragua init, los posteriores callan y el guardián sigue bloqueando sin registrar dos veces", () => {
    const p = temporal("fragua-ini-");
    const home = temporal("fragua-ini-h-");
    const r = forge(p, home, "init");
    assert.equal(r.status, 0, r.salida);
    writeFileSync(join(p, ".env"), "CLAVE=falsa\n");
    const antes = ledger(p);
    for (const cual of ["contexto", "memoria", "convenciones"]) {
      const s = correr(cual, p, escritura(p));
      assert.equal(s.codigo, 0);
      assert.equal(s.stderr, "", cual);
    }
    assert.equal(ledger(p), antes, "no duplica el registro de consumo");
    assert.equal(correr("guardian", p, bash("cat .env")).codigo, 2, "la barrera nunca calla");
    assert.ok(!existsSync(join(p, ".sdd", "observabilidad", "dlq.jsonl")), "el registro de bloqueos lo lleva el guardián del proyecto");
  });

  test("CA-001-04: un registro parecido pero no literal no calla nada", () => {
    const p = proyecto();
    mkdirSync(join(p, ".claude", "hooks"), { recursive: true });
    for (const n of ["pre-tool-guard.js", "agent-memory.js", "context-manager.js", "post-write-conventions.js"]) writeFileSync(join(p, ".claude", "hooks", n), "process.exit(0);\n");
    const falso = (/** @type {string} */ n) => ({ type: "command", command: `echo node .claude/hooks/${n}` });
    writeFileSync(join(p, ".claude", "settings.json"), JSON.stringify({ hooks: {
      PreToolUse: [{ matcher: "", hooks: [falso("pre-tool-guard.js")] }],
      PostToolUse: [{ matcher: "", hooks: [falso("context-manager.js")] }, { matcher: "Write|Edit", hooks: [falso("agent-memory.js")] }, { matcher: "Read", hooks: [{ type: "command", command: "node .claude/hooks/agent-memory.js" }] }],
    } }));
    assert.equal(correr("guardian", p, bash("cat .env")).codigo, 2);
    assert.ok(existsSync(join(p, ".sdd", "observabilidad", "dlq.jsonl")), "sin registro literal, el plugin anota el bloqueo");
    assert.equal(correr("memoria", p, escritura(p)).codigo, 0);
    assert.ok(ledger(p) >= 1);
  });

  test("CA-001-06: el agente no reescribe ni borra el guardián del plugin", () => {
    const p = proyecto();
    const objetivo = join(plugin, "guardian", "pre-tool-guard.js").replaceAll("\\", "/");
    assert.equal(correr("guardian", p, { hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: objetivo, content: "x" } }).codigo, 2);
    assert.equal(correr("guardian", p, bash(`rm "${objetivo}"`)).codigo, 2);
    assert.equal(correr("guardian", p, bash(`echo x > "${join(plugin, "hooks", "hooks.json").replaceAll("\\", "/")}"`)).codigo, 2);
    assert.equal(correr("guardian", p, { hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: join(p, "guardian", "mio.js"), content: "x" } }).codigo, 0);
  });
});
