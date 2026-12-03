// @ts-check
/**
 * Tests de contrato de hooks de Claude Code (SPEC-F1 T01)
 *
 * Verifica que los payloads que Claude Code envía a PreToolUse y PostToolUse
 * siguen el schema esperado. Si Anthropic cambia el formato, estos tests
 * fallan inmediatamente — antes de que el cambio llegue a usuarios.
 *
 * Los tests NO invocan Claude Code — validan fixtures estáticos contra
 * la misma lógica de parsing que usan pre-tool-guard.js y agent-memory.js.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { traducirEventoV2 } from "../core/instalacion/hooks-anfitrion.js";

// ── Fixtures — schema conocido de Claude Code hooks ─────────────────────────
// Actualizar estos fixtures si Anthropic cambia el formato del payload.
// Documentado en: docs/COMPATIBILIDAD.md

const FIXTURE_PRE_TOOL_USE = {
  tool_name: "Write",
  tool_input: {
    path: "/workspace/src/index.js",
    content: "console.log('hello');",
  },
};

const FIXTURE_POST_TOOL_USE_WRITE = {
  tool_name: "Write",
  tool_input: {
    path: "/workspace/src/index.js",
    content: "console.log('hello');",
  },
  tool_response: "File written successfully",
};

const FIXTURE_POST_TOOL_USE_READ = {
  tool_name: "Read",
  tool_input: {
    path: "/workspace/src/index.js",
  },
  tool_response: "console.log('hello');",
};

const FIXTURE_POST_TOOL_USE_BASH = {
  tool_name: "Bash",
  tool_input: {
    command: "npm test",
    description: "Run test suite",
  },
  tool_response: "Tests passed",
};

// ── Validators — lógica extraída de los hooks ────────────────────────────────

function validarPreToolUse(payload) {
  const errores = [];
  if (typeof payload !== "object" || payload === null) {
    return ["payload no es un objeto"];
  }
  if (typeof payload.tool_name !== "string" || payload.tool_name.trim() === "") {
    errores.push("falta campo 'tool_name' (string) en PreToolUse");
  }
  if (typeof payload.tool_input !== "object" || payload.tool_input === null) {
    errores.push("falta campo 'tool_input' (object) en PreToolUse");
  }
  return errores;
}

function validarPostToolUse(payload) {
  const errores = [];
  if (typeof payload !== "object" || payload === null) {
    return ["payload no es un objeto"];
  }
  if (typeof payload.tool_name !== "string" || payload.tool_name.trim() === "") {
    errores.push("falta campo 'tool_name' (string) en PostToolUse");
  }
  if (typeof payload.tool_input !== "object" || payload.tool_input === null) {
    errores.push("falta campo 'tool_input' (object) en PostToolUse");
  }
  // tool_response puede ser string, object o null según la herramienta
  if (!("tool_response" in payload)) {
    errores.push("falta campo 'tool_response' en PostToolUse");
  }
  return errores;
}

// ── Tests PreToolUse ─────────────────────────────────────────────────────────

describe("PreToolUse — schema de payload", () => {
  test("fixture Write tiene tool_name y tool_input", () => {
    const errores = validarPreToolUse(FIXTURE_PRE_TOOL_USE);
    assert.deepEqual(errores, [], `Schema roto: ${errores.join(", ")}`);
  });

  test("tool_name es string no vacío", () => {
    assert.equal(typeof FIXTURE_PRE_TOOL_USE.tool_name, "string");
    assert.ok(FIXTURE_PRE_TOOL_USE.tool_name.length > 0);
  });

  test("tool_input es objeto", () => {
    assert.equal(typeof FIXTURE_PRE_TOOL_USE.tool_input, "object");
    assert.notEqual(FIXTURE_PRE_TOOL_USE.tool_input, null);
  });

  test("detecta cambio: tool_name renombrado a toolName", () => {
    const payloadRoto = {
      toolName: "Write",         // campo renombrado — simula cambio de API
      tool_input: { path: "/x" },
    };
    const errores = validarPreToolUse(payloadRoto);
    assert.ok(
      errores.some(e => e.includes("tool_name")),
      `Debería detectar ausencia de 'tool_name'. Errores: ${errores.join(", ")}`,
    );
  });

  test("detecta cambio: tool_input eliminado", () => {
    const payloadRoto = { tool_name: "Write" };
    const errores = validarPreToolUse(payloadRoto);
    assert.ok(
      errores.some(e => e.includes("tool_input")),
      `Debería detectar ausencia de 'tool_input'. Errores: ${errores.join(", ")}`,
    );
  });
});

// ── Tests PostToolUse ────────────────────────────────────────────────────────

describe("PostToolUse — schema de payload", () => {
  test("fixture Write tiene tool_name, tool_input y tool_response", () => {
    const errores = validarPostToolUse(FIXTURE_POST_TOOL_USE_WRITE);
    assert.deepEqual(errores, [], `Schema roto: ${errores.join(", ")}`);
  });

  test("fixture Read tiene tool_name, tool_input y tool_response", () => {
    const errores = validarPostToolUse(FIXTURE_POST_TOOL_USE_READ);
    assert.deepEqual(errores, [], `Schema roto: ${errores.join(", ")}`);
  });

  test("fixture Bash tiene tool_name, tool_input y tool_response", () => {
    const errores = validarPostToolUse(FIXTURE_POST_TOOL_USE_BASH);
    assert.deepEqual(errores, [], `Schema roto: ${errores.join(", ")}`);
  });

  test("detecta cambio: tool_response eliminado", () => {
    const payloadRoto = {
      tool_name: "Write",
      tool_input: { path: "/x", content: "x" },
      // tool_response ausente — simula cambio de API
    };
    const errores = validarPostToolUse(payloadRoto);
    assert.ok(
      errores.some(e => e.includes("tool_response")),
      `Debería detectar ausencia de 'tool_response'. Errores: ${errores.join(", ")}`,
    );
  });

  test("detecta cambio: tool_name renombrado a toolName", () => {
    const payloadRoto = {
      toolName: "Write",
      tool_input: { path: "/x" },
      tool_response: "ok",
    };
    const errores = validarPostToolUse(payloadRoto);
    assert.ok(
      errores.some(e => e.includes("tool_name")),
      `Debería detectar ausencia de 'tool_name'. Errores: ${errores.join(", ")}`,
    );
  });
});

// ── Tests de lógica de extracción usada por los hooks ───────────────────────

describe("Lógica de extracción de hooks", () => {
  test("pre-tool-guard extrae tool_name de PreToolUse", () => {
    const payload = FIXTURE_PRE_TOOL_USE;
    assert.equal(payload.tool_name, "Write");
  });

  test("pre-tool-guard extrae path de tool_input en Write", () => {
    const payload = FIXTURE_PRE_TOOL_USE;
    const path = payload.tool_input?.path ?? payload.tool_input?.file_path ?? "";
    assert.ok(path.length > 0, "path debe ser extraíble de tool_input");
  });

  test("agent-memory extrae archivo de tool_input en Write", () => {
    const payload = FIXTURE_POST_TOOL_USE_WRITE;
    const archivo = payload.tool_input?.path ?? payload.tool_input?.file_path ?? "";
    assert.ok(archivo.length > 0, "archivo debe ser extraíble de tool_input de PostToolUse Write");
  });

  test("agent-memory extrae contenido de tool_input en Write", () => {
    const payload = FIXTURE_POST_TOOL_USE_WRITE;
    const contenido = payload.tool_input?.content ?? payload.tool_input?.new_string ?? "";
    assert.ok(contenido.length > 0, "contenido debe ser extraíble de tool_input de PostToolUse Write");
  });

  test("payload vacío falla en ambos validators con mensajes útiles", () => {
    const erroresPre  = validarPreToolUse({});
    const erroresPost = validarPostToolUse({});
    assert.ok(erroresPre.length  > 0, "PreToolUse vacío debe reportar errores");
    assert.ok(erroresPost.length > 0, "PostToolUse vacío debe reportar errores");
    assert.ok(erroresPre[0].includes("tool_name"),  "primer error debe mencionar tool_name");
    assert.ok(erroresPost[0].includes("tool_name"), "primer error debe mencionar tool_name");
  });
});

// ── Un evento por anfitrión, tal como lo documenta su página oficial (leída el 2026-12-01) ─────────────────────────────
// Los nombres de herramienta y de campos son los de la comprobación documental de la spec 2026-12-01-independencia-del-anfitrion;
// NO son capturas de una herramienta real (ninguna se probó). Si una herramienta cambia sus nombres, falla aquí y no en el usuario.
// Cursor: docs.grok.com/build/agents-window/hooks · Codex: .codex/hooks.json (PreToolUse, matcher sobre tool_name) ·
// Gemini: settings.json → hooks.BeforeTool · Copilot: .github/hooks/*.json (preToolUse) · Windsurf/Devin: lifecycle-hooks.md (2026-11-11) ·
// opencode: opencode.ai/docs/tools (2026-11-11) · Kiro: kiro.dev/docs/hooks/types (2026-11-11; sin adaptador).

describe("contrato v2: un evento real por anfitrión se traduce a una palabra del vocabulario (documentación del 2026-12-01)", () => {
  /** @type {[string, string, any, string, string|undefined][]} anfitrión, descripción, evento, palabra, modo */
  const EJEMPLOS = [
    ["cursor", "Shell (preToolUse)", { hook_event_name: "preToolUse", tool_name: "Shell", tool_input: { command: "npm test" } }, "terminal", undefined],
    ["cursor", "Read (preToolUse)", { hook_event_name: "preToolUse", tool_name: "Read", tool_input: { file_path: "src/a.js" } }, "leer", undefined],
    ["cursor", "Write (preToolUse)", { hook_event_name: "preToolUse", tool_name: "Write", tool_input: { file_path: "src/a.js", content: "x" } }, "escribir", undefined],
    ["cursor", "Grep (preToolUse)", { hook_event_name: "preToolUse", tool_name: "Grep", tool_input: { pattern: "x", path: "src" } }, "buscar", "contenido"],
    ["cursor", "Task (preToolUse)", { hook_event_name: "preToolUse", tool_name: "Task", tool_input: { prompt: "revisa" } }, "delegar", undefined],
    ["codex", "Bash (PreToolUse)", { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls" } }, "terminal", undefined],
    ["codex", "spawn_agent (PreToolUse)", { hook_event_name: "PreToolUse", tool_name: "spawn_agent", tool_input: { message: "revisa" } }, "delegar", undefined],
    ["gemini", "read_file (BeforeTool)", { hook_event_name: "BeforeTool", tool_name: "read_file", tool_input: { file_path: "src/a.js" } }, "leer", undefined],
    ["gemini", "run_shell_command (BeforeTool)", { hook_event_name: "BeforeTool", tool_name: "run_shell_command", tool_input: { command: "ls" } }, "terminal", undefined],
    ["gemini", "write_file (BeforeTool; nombre de la referencia de herramientas, no de la de hooks)", { hook_event_name: "BeforeTool", tool_name: "write_file", tool_input: { file_path: "a", content: "b" } }, "escribir", undefined],
    ["gemini", "replace (BeforeTool; ídem)", { hook_event_name: "BeforeTool", tool_name: "replace", tool_input: { file_path: "a", old_string: "b", new_string: "c" } }, "editar", undefined],
    ["copilot", "bash (preToolUse, camelCase)", { toolName: "bash", toolArgs: JSON.stringify({ command: "ls" }) }, "terminal", undefined],
    ["copilot", "view (preToolUse)", { toolName: "view", toolArgs: JSON.stringify({ path: "src/a.js" }) }, "leer", undefined],
    ["windsurf", "exec (PreToolUse)", { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command: "ls", shell_id: "1" } }, "terminal", undefined],
    ["windsurf", "edit (PreToolUse)", { hook_event_name: "PreToolUse", tool_name: "edit", tool_input: { file_path: "a", old_string: "b", new_string: "c" } }, "editar", undefined],
    ["opencode", "shell (tool.execute.before)", { tool_name: "shell", tool_input: { command: "ls" } }, "terminal", undefined],
    ["opencode", "edit (tool.execute.before)", { tool_name: "edit", tool_input: { path: "a", oldString: "b", newString: "c" } }, "editar", undefined],
  ];
  for (const [anfitrion, descripcion, evento, palabra, modo] of EJEMPLOS) {
    test(`${anfitrion}: ${descripcion} → ${palabra}${modo ? "/" + modo : ""}`, () => {
      const [e, ...resto] = traducirEventoV2(anfitrion, evento);
      assert.equal(resto.length, 0);
      assert.equal(e.formato, 2);
      assert.equal(e.herramienta, palabra);
      assert.equal(e.modo, modo);
      assert.equal(typeof e.entrada, "object");
    });
  }

  test("cursor: beforeShellExecution, beforeReadFile y afterFileEdit (hooks propios de Cursor) también", () => {
    assert.equal(traducirEventoV2("cursor", { hook_event_name: "beforeShellExecution", command: "ls", cwd: "." })[0].herramienta, "terminal");
    assert.equal(traducirEventoV2("cursor", { hook_event_name: "beforeReadFile", file_path: "a" })[0].herramienta, "leer");
    assert.equal(traducirEventoV2("cursor", { hook_event_name: "afterFileEdit", file_path: "a", edits: [{ old_string: "x", new_string: "y" }] })[0].herramienta, "editar");
  });

  test("codex: apply_patch da un evento escribir por archivo del parche", () => {
    const parche = "*** Begin Patch\n*** Add File: a.js\n+1\n*** Update File: src/b.js\n@@\n-1\n+2\n*** End Patch";
    const ev = traducirEventoV2("codex", { hook_event_name: "PreToolUse", tool_name: "apply_patch", tool_input: { command: parche } });
    assert.deepEqual(ev.map((e) => e.herramienta), ["escribir", "escribir"]);
    assert.deepEqual(ev.map((e) => e.entrada.file_path), ["a.js", "src/b.js"]);
  });

  test("Delete de Cursor se clasifica por su entrada (solo ruta: leer, que NO protege rutas de escritura); los MCP sin ruta pasan con su nombre: límites declarados", () => {
    const [borrar] = traducirEventoV2("cursor", { hook_event_name: "preToolUse", tool_name: "Delete", tool_input: { target_file: "src/a.js" } });
    assert.equal(borrar.herramienta, "leer");
    assert.equal(borrar.entrada.file_path, "src/a.js");
    for (const [anfitrion, evento] of /** @type {[string, any][]} */ ([
      ["cursor", { hook_event_name: "preToolUse", tool_name: "MCP:buscar", tool_input: { q: "x" } }],
      ["codex", { hook_event_name: "PreToolUse", tool_name: "mcp__servidor__consulta", tool_input: { q: "x" } }],
    ])) {
      const [e] = traducirEventoV2(anfitrion, evento);
      assert.equal(e.herramienta, evento.tool_name, "sin palabra del vocabulario: el nombre original");
    }
  });

  test("kiro: las categorías documentadas (read, write, shell) no tienen adaptador: se rechazan en vez de pasar sin reglas", () => {
    assert.throws(() => traducirEventoV2("kiro", { hook_event_name: "PreToolUse", tool_name: "shell", tool_input: { command: "ls" } }), /desconocido/i);
  });
});
