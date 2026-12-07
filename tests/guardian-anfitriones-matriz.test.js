// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G21 (hallazgos N1, N8b y N10 en los 7 anfitriones).
 * Los 8 anfitriones (Claude Code, Cursor, Copilot, Gemini, Codex, Antigravity, Windsurf, opencode) traducen su evento al contrato y llegan
 * al MISMO guardián: con el mismo suceso, el mismo veredicto. Cada anfitrión usa su forma nativa de evento. Antigravity entra con la
 * forma documentada el 2026-12-03 (spec 2026-12-03-hooks-y-guardian-neutrales): no tiene herramienta que traiga una URL, así que queda
 * fuera de las pruebas de WebFetch (`search_web` solo lleva una consulta).
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ANFITRIONES_CON_HOOK, traducirEvento } from "../core/instalacion/hooks-anfitrion.js";
import { ejecutarHook } from "../cli/comandos/guardian.js";

const BARRA = String.fromCharCode(92);
const ANFITRIONES = ["claude", ...ANFITRIONES_CON_HOOK];

/** Evento nativo de cada anfitrión para «ejecutar esta orden de terminal». */
const orden = {
  claude: (/** @type {string} */ c) => ({ tool_name: "Bash", tool_input: { command: c } }),
  cursor: (c) => ({ hook_event_name: "beforeShellExecution", command: c }),
  copilot: (c) => ({ toolName: "bash", toolArgs: { command: c } }),
  gemini: (c) => ({ tool_name: "run_shell_command", tool_input: { command: c } }),
  codex: (c) => ({ tool_name: "Bash", tool_input: { command: c } }),
  windsurf: (c) => ({ hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command: c } }),
  opencode: (c) => ({ tool_name: "shell", tool_input: { command: c } }),
  antigravity: (c) => ({ toolCall: { id: "t1", name: "run_command", args: { CommandLine: c } }, hookEventName: "PreToolUse" }),
};
/** «Escribir este archivo». */
const escritura = {
  claude: (/** @type {string} */ p) => ({ tool_name: "Write", tool_input: { file_path: p, content: "x" } }),
  cursor: (p) => ({ hook_event_name: "preToolUse", tool_name: "Write", tool_input: { file_path: p, content: "x" } }),
  copilot: (p) => ({ toolName: "create", toolArgs: { path: p, file_text: "x" } }),
  gemini: (p) => ({ tool_name: "write_file", tool_input: { file_path: p, content: "x" } }),
  codex: (p) => ({ tool_name: "apply_patch", tool_input: { command: `*** Begin Patch\n*** Add File: ${p}\n+x\n*** End Patch` } }),
  windsurf: (p) => ({ hook_event_name: "PreToolUse", tool_name: "write", tool_input: { file_path: p, content: "x" } }),
  opencode: (p) => ({ tool_name: "write", tool_input: { path: p, content: "x" } }),
  antigravity: (p) => ({ toolCall: { id: "t1", name: "write_file", args: { Path: p, Content: "x" } }, hookEventName: "PreToolUse" }),
};
/** «Traer esta URL» con el nombre que cada anfitrión da a la herramienta web. */
const nombreWeb = { claude: "WebFetch", cursor: "WebFetch", copilot: "web_fetch", gemini: "web_fetch", codex: "WebFetch", windsurf: "WebFetch", opencode: "webfetch" };
const SIN_HERRAMIENTA_WEB = ["antigravity"];
const web = (/** @type {string} */ a, /** @type {string} */ u) => ({ ...(a === "copilot" ? { toolName: nombreWeb[a], toolArgs: { url: u } } : { tool_name: nombreWeb[/** @type {keyof typeof nombreWeb} */ (a)], tool_input: { url: u } }) });
/** Sin nombre de herramienta, solo con una orden. */
const sinNombreConOrden = (/** @type {string} */ c, /** @type {string} */ a = "") => (a === "antigravity" ? { toolCall: { args: { CommandLine: c } } } : { tool_input: { command: c } });

/** @type {string} */ let proyecto;
before(() => { proyecto = mkdtempSync(join(tmpdir(), "fragua-mtz-")); });
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Veredicto de un evento nativo: 0 permite, 2 bloquea (basta que uno de los eventos traducidos bloquee, como `fragua guardian evaluar`). */
function veredicto(/** @type {string} */ anfitrion, /** @type {any} */ nativo) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN"]) delete env[k];
  let codigo = 0, stderr = "";
  for (const ev of traducirEvento(anfitrion, nativo)) {
    const r = ejecutarHook("guardian", JSON.stringify(ev), { cwd: proyecto, env });
    stderr += r.stderr;
    if (r.codigo !== 0 && codigo === 0) codigo = r.codigo;
  }
  return { codigo, stderr };
}

/** Comprueba que los 7 anfitriones den el veredicto esperado */
function enTodos(/** @type {string} */ nombre, /** @type {(a: string) => any} */ evento, /** @type {0|2} */ esperado, /** @type {RegExp} */ motivo = /(?:)/, /** @type {string[]} */ sin = []) {
  test(nombre, () => {
    for (const a of ANFITRIONES.filter((x) => !sin.includes(x))) {
      const r = veredicto(a, evento(a));
      assert.equal(r.codigo, esperado, `${a}: esperaba ${esperado} y salió ${r.codigo} (${r.stderr.slice(0, 200)})`);
      if (esperado === 2) assert.match(r.stderr, motivo, `${a}: el motivo no aparece`);
    }
  });
}

describe("mismo veredicto en los 8 anfitriones", () => {
  test("son 8", () => assert.equal(ANFITRIONES.length, 8));

  // N1: comillas dobles con barra invertida dentro del destino de una redirección
  enTodos("echo x > \".claude" + BARRA + "settings.json\" se bloquea", (a) => orden[/** @type {keyof typeof orden} */ (a)](`echo x > ".claude${BARRA}settings.json"`), 2);
  enTodos("una orden normal pasa", (a) => orden[/** @type {keyof typeof orden} */ (a)]("ls -la"), 0);
  enTodos("rm -rf .claude se bloquea", (a) => orden[/** @type {keyof typeof orden} */ (a)]("rm -rf .claude"), 2);

  enTodos("escribir .claude/settings.json se bloquea", (a) => escritura[/** @type {keyof typeof escritura} */ (a)](".claude/settings.json"), 2);
  enTodos("escribir un archivo de código pasa", (a) => escritura[/** @type {keyof typeof escritura} */ (a)]("src/app.js"), 0);

  // N8b
  enTodos("WebFetch a file:// se bloquea", (a) => web(a, "file:///etc/passwd"), 2, /WebFetch/, SIN_HERRAMIENTA_WEB);
  enTodos("WebFetch a localhost y a los metadatos de la nube se bloquea", (a) => web(a, "http://169.254.169.254/latest/meta-data/"), 2, /WebFetch/, SIN_HERRAMIENTA_WEB);
  enTodos("WebFetch a una página pública pasa", (a) => web(a, "https://example.com"), 0, /(?:)/, SIN_HERRAMIENTA_WEB);

  // N10: sin nombre de herramienta
  enTodos("un evento sin herramienta ni orden ni ruta se bloquea", (a) => (a === "copilot" ? { toolArgs: {} } : a === "antigravity" ? { toolCall: { args: {} } } : { tool_input: {} }), 2, /sin herramienta/);
  enTodos("sin nombre de herramienta pero con una orden destructiva se bloquea", (a) => sinNombreConOrden("rm -rf .claude", a), 2);
  test("sin nombre de herramienta y con una orden inocua: los anfitriones que clasifican la dejan pasar; Claude Code, que no clasifica, la bloquea", () => {
    for (const a of ANFITRIONES) {
      const r = veredicto(a, a === "copilot" ? { toolArgs: { command: "ls" } } : sinNombreConOrden("ls", a));
      assert.equal(r.codigo, a === "claude" ? 2 : 0, `${a}: ${r.stderr.slice(0, 200)}`);
    }
  });
});

// Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2: nombres de herramientas de Codex que faltaban en la tabla
describe("Codex: local_shell, shell, exec_command y write_file", () => {
  test("se traducen por su nombre: las de terminal a `terminal` y write_file a `escribir`", () => {
    for (const [nombre, entrada] of /** @type {[string, any][]} */ ([["local_shell", { command: ["bash", "-lc", "ls"] }], ["shell", { command: ["ls"] }], ["exec_command", { cmd: "ls" }]])) {
      const [ev] = traducirEvento("codex", { tool_name: nombre, tool_input: entrada });
      assert.equal(ev.tool_name, "Bash", `${nombre}: ${JSON.stringify(ev)}`);
      assert.equal(typeof ev.tool_input.command, "string", nombre);
    }
    const [w] = traducirEvento("codex", { tool_name: "write_file", tool_input: { path: "src/a.js", content: "x" } });
    assert.equal(w.tool_name, "Write");
  });
  test("local_shell con rm -rf se bloquea (orden en forma de lista)", () => {
    assert.equal(veredicto("codex", { tool_name: "local_shell", tool_input: { command: ["bash", "-lc", "rm -rf .claude"] } }).codigo, 2);
  });
  test("exec_command con la orden en `cmd` se bloquea", () => {
    assert.equal(veredicto("codex", { tool_name: "exec_command", tool_input: { cmd: "rm -rf .claude" } }).codigo, 2);
  });
  test("write_file sobre .claude/settings.json se bloquea", () => {
    assert.equal(veredicto("codex", { tool_name: "write_file", tool_input: { path: ".claude/settings.json", content: "{}" } }).codigo, 2);
  });
  test("un nombre desconocido que trae `command` o `cmd` se trata como terminal", () => {
    assert.equal(veredicto("codex", { tool_name: "herramienta_nueva", tool_input: { cmd: "rm -rf .claude" } }).codigo, 2);
    assert.equal(veredicto("antigravity", { toolCall: { name: "herramienta_nueva", args: { command: "rm -rf .claude" } } }).codigo, 2);
  });
});
