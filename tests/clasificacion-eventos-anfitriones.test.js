// @ts-check
/**
 * Spec 2026-12-01-clasificacion-eventos-anfitriones (CA-H01 a CA-H08). Hallazgos T3b, E1, T5 y M1 del barrido D3.
 * La clasificación de una herramienta desconocida mira primero qué CAMPOS trae el evento. Los eventos se pasan al guardián como
 * JSON (por `traducirEvento` y el hook), nunca a un shell.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { ANFITRIONES_CON_HOOK, traducirEvento } from "../core/instalacion/hooks-anfitrion.js";
import { ejecutarHook } from "../cli/comandos/guardian.js";
import * as ENTORNO from "../claude-hooks/shared/entorno.js";
/** @type {any} */ const E = ENTORNO;

const AQUI = dirname(fileURLToPath(import.meta.url));
const CLI = resolve(AQUI, "..", "cli", "index.js");
const MEMORIA = resolve(AQUI, "..", "claude-hooks", "agent-memory.js");

/** @type {string} */ let base;
/** @type {string} */ let proyecto;
before(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-clas-")));
  proyecto = join(base, "proyecto");
  mkdirSync(join(proyecto, ".claude"), { recursive: true });
  mkdirSync(join(proyecto, ".sdd"), { recursive: true });
  mkdirSync(join(proyecto, "src", "profundo"), { recursive: true });
  writeFileSync(join(proyecto, ".claude", "settings.json"), "{}");
  writeFileSync(join(proyecto, "src", "a.js"), "a");
  writeFileSync(join(proyecto, "src", "n.ipynb"), "{}");
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

function entornoLimpio(/** @type {Record<string,string>} */ extra = {}) {
  const env = { ...process.env, ...extra };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "CLAUDE_PROJECT_DIR", "FRAGUA_ANFITRION"]) {
    if (!(k in extra)) delete env[k];
  }
  return env;
}

/** Veredicto del guardián para el evento nativo de un anfitrión (basta que uno de los eventos traducidos bloquee). */
function veredicto(/** @type {string} */ anfitrion, /** @type {any} */ nativo) {
  const env = entornoLimpio({ CLAUDE_PROJECT_DIR: proyecto });
  let codigo = 0, stderr = "";
  for (const ev of traducirEvento(anfitrion, nativo)) {
    const r = ejecutarHook("guardian", JSON.stringify(ev), { cwd: proyecto, env });
    stderr += r.stderr;
    if (r.codigo !== 0 && codigo === 0) codigo = r.codigo;
  }
  return { codigo, stderr };
}

const critica = () => join(proyecto, ".claude", "settings.json");
const ordinaria = () => join(proyecto, "src", "a.js");

describe("CA-H01: edits[] en una herramienta desconocida se evalúa como MultiEdit", () => {
  test("Cursor MultiEdit hacia una ruta crítica se bloquea", () => {
    const ev = { hook_event_name: "preToolUse", tool_name: "MultiEdit", tool_input: { file_path: critica(), edits: [{ old_string: "{}", new_string: "{ }" }] } };
    assert.equal(veredicto("cursor", ev).codigo, 2);
  });
  test("control: el mismo MultiEdit hacia un archivo ordinario pasa", () => {
    const ev = { hook_event_name: "preToolUse", tool_name: "MultiEdit", tool_input: { file_path: ordinaria(), edits: [{ old_string: "a", new_string: "b" }] } };
    assert.equal(veredicto("cursor", ev).codigo, 0);
  });
  test("se traduce a MultiEdit conservando los edits", () => {
    const [e] = traducirEvento("cursor", { hook_event_name: "preToolUse", tool_name: "MultiEdit", tool_input: { file_path: ordinaria(), edits: [{ old_string: "a", new_string: "b" }] } });
    assert.equal(e.tool_name, "MultiEdit");
    assert.equal(Array.isArray(e.tool_input.edits), true);
  });
  test("un secreto dentro de edits[].new_string se bloquea en cualquier anfitrión con hook", () => {
    for (const a of ANFITRIONES_CON_HOOK) {
      const ev = { hook_event_name: "PreToolUse", tool_name: "multi_edit_x", tool_input: { file_path: ordinaria(), edits: [{ old_string: "a", new_string: "k=sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789" }] } };
      assert.equal(veredicto(a, ev).codigo, 2, a);
    }
  });
});

describe("CA-H02: notebook_path / new_source en una herramienta desconocida se evalúa como NotebookEdit", () => {
  test("opencode notebookedit hacia una ruta crítica se bloquea", () => {
    const ev = { tool_name: "notebookedit", tool_input: { notebook_path: critica(), new_source: "x = 1" } };
    assert.equal(veredicto("opencode", ev).codigo, 2);
  });
  test("control: hacia un cuaderno ordinario pasa", () => {
    const ev = { tool_name: "notebookedit", tool_input: { notebook_path: join(proyecto, "src", "n.ipynb"), new_source: "x = 1" } };
    assert.equal(veredicto("opencode", ev).codigo, 0);
  });
  test("un new_source con un secreto se bloquea", () => {
    const ev = { tool_name: "notebookedit", tool_input: { notebook_path: join(proyecto, "src", "n.ipynb"), new_source: ["a = 1", "k = 'sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789'"] } };
    assert.equal(veredicto("opencode", ev).codigo, 2);
  });
  test("se traduce a NotebookEdit", () => {
    const [e] = traducirEvento("opencode", { tool_name: "notebookedit", tool_input: { notebook_path: ordinaria(), new_source: "x" } });
    assert.equal(e.tool_name, "NotebookEdit");
  });
});

describe("CA-H03: url en una herramienta desconocida se evalúa como WebFetch", () => {
  const cases = ["http://169.254.169.254/latest/meta-data/", "file:///etc/passwd", "http://localhost:8080/admin", "http://127.0.0.1/x", "http://[::1]/x"];
  for (const u of cases) {
    test(`Windsurf browser hacia ${u} se bloquea`, () => {
      const ev = { hook_event_name: "PreToolUse", tool_name: "browser", tool_input: { url: u } };
      assert.equal(veredicto("windsurf", ev).codigo, 2);
    });
  }
  test("control: una URL pública ordinaria pasa", () => {
    const ev = { hook_event_name: "PreToolUse", tool_name: "browser", tool_input: { url: "https://example.com/docs" } };
    assert.equal(veredicto("windsurf", ev).codigo, 0);
  });
  test("se traduce a WebFetch", () => {
    const [e] = traducirEvento("windsurf", { hook_event_name: "PreToolUse", tool_name: "browser", tool_input: { url: "https://example.com" } });
    assert.equal(e.tool_name, "WebFetch");
  });
});

describe("CA-H04: lo que no cambia", () => {
  test("nombre conocido, orden, escritura, lectura y búsqueda conservan su clasificación", () => {
    assert.equal(traducirEvento("gemini", { tool_name: "write_file", tool_input: { file_path: "a", content: "b" } })[0].tool_name, "Write");
    assert.equal(traducirEvento("gemini", { tool_name: "run_shell_command", tool_input: { command: "ls" } })[0].tool_name, "Bash");
    assert.equal(traducirEvento("windsurf", { tool_name: "view_file", tool_input: { target_file: "a.js" } })[0].tool_name, "Read");
    assert.equal(traducirEvento("codex", { tool_name: "web_search", tool_input: { query: "x" } })[0].tool_name, "web_search");
    assert.equal(traducirEvento("gemini", { tool_name: "mcp_x_y", tool_input: {} })[0].tool_name, "mcp_x_y");
  });
  test("webfetch, que el hook ya reconoce, conserva su nombre", () => {
    assert.equal(traducirEvento("opencode", { tool_name: "webfetch", tool_input: { url: "x" } })[0].tool_name, "webfetch");
  });
  test("una orden con url (curl) sigue siendo Bash", () => {
    assert.equal(traducirEvento("gemini", { tool_name: "otra", tool_input: { command: "curl https://example.com", url: "https://example.com" } })[0].tool_name, "Bash");
  });
});

describe("CA-H05: los seis anfitriones coinciden", () => {
  test("mismo suceso, mismo veredicto", () => {
    for (const a of ANFITRIONES_CON_HOOK) {
      assert.equal(veredicto(a, { hook_event_name: "PreToolUse", tool_name: "herramienta_x", tool_input: { file_path: critica(), edits: [{ old_string: "a", new_string: "b" }] } }).codigo, 2, `edits en ${a}`);
      assert.equal(veredicto(a, { hook_event_name: "PreToolUse", tool_name: "herramienta_y", tool_input: { url: "http://169.254.169.254/" } }).codigo, 2, `url en ${a}`);
      assert.equal(veredicto(a, { hook_event_name: "PreToolUse", tool_name: "herramienta_z", tool_input: { notebook_path: critica(), new_source: "x" } }).codigo, 2, `cuaderno en ${a}`);
    }
  });
});

describe("CA-H06 y CA-H07: raíz neutra del proyecto", () => {
  test("FRAGUA_PROYECTO manda sobre CLAUDE_PROJECT_DIR", () => {
    assert.equal(E.raizDelProyecto({ FRAGUA_PROYECTO: "/a", CLAUDE_PROJECT_DIR: "/b" }), "/a");
  });
  test("sin FRAGUA_PROYECTO vale CLAUDE_PROJECT_DIR", () => {
    assert.equal(E.raizDelProyecto({ CLAUDE_PROJECT_DIR: "/b" }), "/b");
  });
  test("FORGE_PROYECTO (forma antigua) también vale", () => {
    assert.equal(E.raizDelProyecto({ FORGE_PROYECTO: "/c" }), "/c");
  });
  test("las dos formas de Fragua discrepan: se ignoran y vale CLAUDE_PROJECT_DIR", () => {
    assert.equal(E.raizDelProyecto({ FRAGUA_PROYECTO: "/a", FORGE_PROYECTO: "/z", CLAUDE_PROJECT_DIR: "/b" }), "/b");
    assert.equal(E.raizDelProyecto({ FRAGUA_PROYECTO: "/a", FORGE_PROYECTO: "/z" }), null);
  });
  test("sin ninguna variable devuelve null", () => {
    assert.equal(E.raizDelProyecto({}), null);
  });
  test("raizPorMarcas sube hasta el primer ancestro con .sdd, .fragua, .claude o .git", () => {
    assert.equal(realpathSync.native(/** @type {string} */ (E.raizPorMarcas(join(proyecto, "src", "profundo")))), proyecto);
  });
  test("raizPorMarcas sin marcas devuelve null", () => {
    const solo = mkdtempSync(join(base, "vacio-"));
    assert.equal(E.raizPorMarcas(solo, [".marca-que-no-existe-en-ningun-lado"]), null);
  });
  test("raizPorMarcas no toma como raíz la carpeta temporal del sistema ni la personal, aunque tengan una marca", () => {
    const marcas = [".marca-solo-de-esta-prueba"];
    const falsa = mkdtempSync(join(base, "tmp-falso-"));
    mkdirSync(join(falsa, "sub", "x"), { recursive: true });
    writeFileSync(join(falsa, marcas[0]), "");
    assert.equal(E.raizPorMarcas(join(falsa, "sub", "x"), marcas), falsa, "control: una carpeta cualquiera con la marca sí es raíz");
    const previas = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
    try {
      process.env.TEMP = process.env.TMP = process.env.TMPDIR = falsa;
      assert.equal(E.raizPorMarcas(join(falsa, "sub", "x"), marcas), null, "la carpeta temporal del sistema no cuenta");
    } finally {
      for (const [k, v] of Object.entries(previas)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    }
  });
  test("fragua guardian evaluar desde un subdirectorio mide desde la raíz del proyecto (nivel sandbox de la raíz: escribir fuera del proyecto se bloquea)", () => {
    mkdirSync(join(base, "fuera"), { recursive: true });
    writeFileSync(join(proyecto, ".sdd", "execution-level.json"), JSON.stringify({ nivel: "sandbox" }));
    try {
      const ev = { tool_name: "Write", tool_input: { file_path: join(base, "fuera", "a.txt"), content: "x" } };
      const correr = (/** @type {string} */ cwd) => spawnSync(process.execPath, [CLI, "guardian", "evaluar"], { cwd, input: JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: entornoLimpio() });
      assert.equal(correr(proyecto).status, 2, "control: desde la raíz ya se bloquea");
      const r = correr(join(proyecto, "src", "profundo"));
      assert.equal(r.status, 2, "desde un subdirectorio debe medir igual: " + r.stderr);
    } finally {
      rmSync(join(proyecto, ".sdd", "execution-level.json"), { force: true });
    }
  });
  test("control: desde el subdirectorio, una escritura ordinaria pasa", () => {
    const ev = { tool_name: "Write", tool_input: { file_path: "a.js", content: "x" } };
    const r = spawnSync(process.execPath, [CLI, "guardian", "evaluar"], { cwd: join(proyecto, "src", "profundo"), input: JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: entornoLimpio() });
    assert.equal(r.status, 0, r.stderr);
  });
});

describe("CA-H08: la memoria no escribe en ~/.claude cuando la llama otra herramienta", () => {
  /** @param {Record<string,string>} extra */
  function memoria(extra) {
    const casa = mkdtempSync(join(base, "casa-"));
    // Desde la spec 2026-12-04-guardian-cierre-de-seguridad (S-07) la memoria global solo se escribe en la carpeta que Claude Code ya
    // creó para el proyecto, y nunca se crea una. El control anterior comprobaba que aparecía `~/.claude/projects` con una carpeta
    // inventada (el nombre corto del proyecto), que era justo el defecto. Ahora la carpeta de la herramienta existe de antemano y se
    // mide lo mismo que antes: con Claude Code se propaga a ella; con otra herramienta, no.
    const suya = join(casa, ".claude", "projects", proyecto.replace(/[^A-Za-z0-9]/g, "-"));
    mkdirSync(suya, { recursive: true });
    const evento = { tool_name: "Write", tool_input: { file_path: join(proyecto, "src", "a.js"), content: "x" }, tool_response: "ok" };
    const env = entornoLimpio({ HOME: casa, USERPROFILE: casa, CLAUDE_PROJECT_DIR: proyecto, CLAUDE_AGENT_NAME: "tester", ...extra });
    // Desde la spec 2026-12-23-identidad-y-dependencias (CA-001-08) esa copia solo se escribe si se pide; aquí se pide en todos los casos
    const config = join(proyecto, ".sdd", "sdd.config.yaml");
    const antes = existsSync(config) ? readFileSync(config, "utf8") : null;
    mkdirSync(join(proyecto, ".sdd"), { recursive: true });
    writeFileSync(config, 'memoria:\n  backend: "markdown"\n');
    try {
      spawnSync(process.execPath, [MEMORIA], { cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env });
    } finally {
      if (antes === null) rmSync(config); else writeFileSync(config, antes);
    }
    return existsSync(join(suya, "memory"));
  }
  test("con FRAGUA_ANFITRION distinto de claude no se escribe en ~/.claude/projects", () => {
    assert.equal(memoria({ FRAGUA_ANFITRION: "gemini" }), false);
  });
  test("control: sin FRAGUA_ANFITRION (Claude Code) sigue propagando", () => {
    assert.equal(memoria({}), true);
  });
  test("control: FRAGUA_ANFITRION=claude sigue propagando", () => {
    assert.equal(memoria({ FRAGUA_ANFITRION: "claude" }), true);
  });
});
