// @ts-check
/**
 * Spec 2026-12-02-contrato-guardian-v2 (R004 de 2026-12-01-independencia-del-anfitrion): el guardián decide por un vocabulario
 * de Fragua (`leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar`) y cada herramienta, Claude Code incluido, es
 * una tabla de nombres. El evento v1 se sigue aceptando con el mismo veredicto.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { VOCABULARIO, eventoDelContrato } from "../guardian/shared/contrato.js";
import { NOMBRES, NOMBRES_SIN_ADAPTADOR, nombresNativos, traducirEvento, traducirEventoV2 } from "../core/instalacion/hooks-anfitrion.js";
import { evaluarEvento } from "../guardian/guardian-anfitrion.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIR_GUARDIAN = join(RAIZ, "guardian");
const HOOK = join(DIR_GUARDIAN, "pre-tool-guard.js");
const MEMORIA = join(DIR_GUARDIAN, "agent-memory.js");

/** @type {string} */ let proyecto;
before(() => { proyecto = mkdtempSync(join(tmpdir(), "fragua-c2-")); });
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

/** @param {any} evento @param {Record<string,string>} [extra] */
function correr(evento, extra = {}) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, ...extra };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN"]) if (!(k in extra)) delete env[k];
  const r = spawnSync(process.execPath, [HOOK], { cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}
/** @param {string} herramienta @param {Record<string, any>} entrada @param {string} [modo] */
const v2 = (herramienta, entrada, modo) => ({ formato: 2, herramienta, ...(modo ? { modo } : {}), entrada });
/** @param {string} nombre @param {Record<string, any>} entrada */
const v1 = (nombre, entrada) => ({ tool_name: nombre, tool_input: entrada });

describe("R001: el guardián entiende el vocabulario", () => {
  /** [descripción, evento v1, evento v2, código esperado] */
  const MATRIZ = [
    ["terminal: rm -rf / bloquea", v1("Bash", { command: "rm -rf /" }), v2("terminal", { command: "rm -rf /" }), 2],
    ["terminal: ls permite", v1("Bash", { command: "ls" }), v2("terminal", { command: "ls" }), 0],
    ["terminal (powershell): rm -rf / bloquea", v1("PowerShell", { command: "rm -rf /" }), v2("terminal", { command: "rm -rf /" }, "powershell"), 2],
    ["escribir: el registro del guardián bloquea", v1("Write", { file_path: ".claude/settings.json", content: "{}" }), v2("escribir", { file_path: ".claude/settings.json", content: "{}" }), 2],
    ["escribir: un archivo corriente permite", v1("Write", { file_path: "src/a.js", content: "x" }), v2("escribir", { file_path: "src/a.js", content: "x" }), 0],
    ["escribir: un secreto en el contenido bloquea", v1("Write", { file_path: "src/a.js", content: 'password="hunter2hunter2"' }), v2("escribir", { file_path: "src/a.js", content: 'password="hunter2hunter2"' }), 2],
    ["editar: el registro del guardián bloquea", v1("Edit", { file_path: ".claude/settings.json", old_string: "a", new_string: "b" }), v2("editar", { file_path: ".claude/settings.json", old_string: "a", new_string: "b" }), 2],
    ["editar: archivo inexistente bloquea", v1("Edit", { file_path: "src/no-existe.js", old_string: "a", new_string: "b" }), v2("editar", { file_path: "src/no-existe.js", old_string: "a", new_string: "b" }), 2],
    ["editar (múltiple): archivo inexistente bloquea", v1("MultiEdit", { file_path: "src/no-existe.js", edits: [{ old_string: "a", new_string: "b" }] }), v2("editar", { file_path: "src/no-existe.js", edits: [{ old_string: "a", new_string: "b" }] }, "multiple"), 2],
    ["editar (cuaderno): no exige que exista (como NotebookEdit)", v1("NotebookEdit", { notebook_path: "src/n.ipynb", new_source: "x = 1" }), v2("editar", { notebook_path: "src/n.ipynb", new_source: "x = 1" }, "cuaderno"), 0],
    ["leer: .env bloquea", v1("Read", { file_path: ".env" }), v2("leer", { file_path: ".env" }), 2],
    ["leer: un archivo corriente permite", v1("Read", { file_path: "README.md" }), v2("leer", { file_path: "README.md" }), 0],
    ["buscar (contenido): ruta .env bloquea", v1("Grep", { pattern: "x", path: ".env" }), v2("buscar", { pattern: "x", path: ".env" }, "contenido"), 2],
    ["buscar (contenido): glob de secretos bloquea", v1("Grep", { pattern: "x", glob: ".env*" }), v2("buscar", { pattern: "x", glob: ".env*" }, "contenido"), 2],
    ["buscar (contenido): un patrón que nombra credenciales no es una ruta", v1("Grep", { pattern: ".ssh", path: "src" }), v2("buscar", { pattern: ".ssh", path: "src" }, "contenido"), 0],
    ["buscar (sin modo) se evalúa como contenido", v1("Grep", { pattern: ".ssh", path: "src" }), v2("buscar", { pattern: ".ssh", path: "src" }), 0],
    ["buscar (nombre): un patrón que lista credenciales bloquea", v1("Glob", { pattern: "**/.ssh/*" }), v2("buscar", { pattern: "**/.ssh/*" }, "nombre"), 2],
    ["buscar (nombre): un patrón corriente permite", v1("Glob", { pattern: "**/*.js" }), v2("buscar", { pattern: "**/*.js" }, "nombre"), 0],
    ["web: file:// bloquea", v1("WebFetch", { url: "file:///etc/passwd" }), v2("web", { url: "file:///etc/passwd" }), 2],
    ["web: una dirección pública permite", v1("WebFetch", { url: "https://example.com/" }), v2("web", { url: "https://example.com/" }), 0],
    ["delegar: no hay regla que aplicar", v1("Agent", { prompt: "haz algo" }), v2("delegar", { prompt: "haz algo" }), 0],
  ];
  for (const [descripcion, ev1, ev2, esperado] of MATRIZ) {
    test(`CA-001-01 ${descripcion}`, () => {
      const a = correr(ev1);
      assert.equal(a.codigo, esperado, `v1 debía dar ${esperado}: ${a.stderr}`);
      const b = correr(ev2);
      assert.equal(b.codigo, esperado, `v2 debía dar ${esperado}: ${b.stderr}`);
    });
  }

  test("CA-001-01 un agente de solo lectura no escribe con ninguno de los dos formatos", () => {
    const agente = { FRAGUA_AGENTE: "revisor" };
    assert.equal(correr(v1("Write", { file_path: "src/a.js", content: "x" }), agente).codigo, 2);
    assert.equal(correr(v2("escribir", { file_path: "src/a.js", content: "x" }), agente).codigo, 2);
    assert.equal(correr(v2("editar", { file_path: "src/a.js", old_string: "a", new_string: "b" }), agente).codigo, 2);
  });

  test("CA-001-02 el v1 declarado (formato 1) y el v1 sin formato dan el mismo veredicto y los mismos mensajes", () => {
    assert.equal(correr({ formato: 1, ...v1("Bash", { command: "rm -rf /" }) }).codigo, 2);
    const sin = correr({});
    assert.equal(sin.codigo, 2);
    assert.match(sin.stderr, /evento sin herramienta: bloqueado/);
    assert.equal(correr(v1(" bash ", { command: "rm -rf /" })).codigo, 2, "el nombre v1 no distingue mayúsculas ni espacios");
    assert.equal(correr(v1("WebSearch", {})).codigo, 0, "una herramienta v1 que no se conoce pasa");
  });

  test("CA-001-03 formato desconocido, v2 sin herramienta y nombre v1 dentro de un evento v2 se bloquean con un motivo", () => {
    const f3 = correr({ formato: 3, herramienta: "terminal", entrada: { command: "ls" } });
    assert.equal(f3.codigo, 2);
    assert.match(f3.stderr, /formato/);
    for (const herramienta of [undefined, "", "   ", 7, null]) {
      const r = correr({ formato: 2, herramienta, entrada: { command: "ls" } });
      assert.equal(r.codigo, 2, JSON.stringify(herramienta));
      assert.match(r.stderr, /evento sin herramienta: bloqueado/);
    }
    const viejo = correr(v2("Bash", { command: "rm -rf /" }));
    assert.equal(viejo.codigo, 2);
    assert.match(viejo.stderr, /terminal/, "dice qué palabra del vocabulario usar");
    assert.equal(correr(v2("volar", { command: "ls" })).codigo, 0, "una herramienta v2 desconocida pasa, como una v1 desconocida");
  });
});

describe("R002: una tabla por anfitrión, Claude Code incluido", () => {
  const SEPARAR = (/** @type {string} */ v) => { const [h, m] = v.split("/"); return { herramienta: h, modo: m }; };

  test("CA-002-01 NOMBRES tiene claude y los seis anfitriones; todo valor es una palabra del vocabulario", () => {
    assert.deepEqual(VOCABULARIO, ["leer", "escribir", "editar", "buscar", "terminal", "web", "delegar"]);
    for (const a of ["claude", "cursor", "copilot", "gemini", "codex", "windsurf", "opencode"]) {
      assert.ok(NOMBRES[a], `falta la tabla de ${a}`);
      for (const [nativo, valor] of Object.entries(NOMBRES[a])) assert.ok(VOCABULARIO.includes(SEPARAR(valor).herramienta), `${a}.${nativo} → ${valor}`);
    }
  });

  test("CA-002-01 la tabla inversa devuelve los nombres nativos de cada palabra", () => {
    assert.deepEqual(nombresNativos("cursor", "terminal"), ["Shell"]);
    assert.deepEqual(nombresNativos("gemini", "leer").sort(), ["read_file", "read_many_files"]);
    assert.deepEqual(nombresNativos("claude", "buscar/nombre"), ["Glob"]);
    assert.ok(nombresNativos("claude", "editar").includes("MultiEdit"));
    assert.deepEqual(nombresNativos("codex", "delegar"), ["spawn_agent"]);
    assert.deepEqual(nombresNativos("cursor", "web"), [], "una palabra sin nombre nativo da una lista vacía");
    assert.throws(() => nombresNativos("kiro", "terminal"), /desconocido/i);
  });

  test("CA-002-03 la tabla claude y la lectura del evento v1 del guardián coinciden (sin deriva)", () => {
    for (const [nativo, valor] of Object.entries(NOMBRES.claude)) {
      const esperado = SEPARAR(valor);
      const r = eventoDelContrato({ tool_name: nativo, tool_input: {} });
      assert.equal(r.ok, true, nativo);
      if (r.ok) {
        assert.equal(r.herramienta, esperado.herramienta, nativo);
        assert.equal(r.modo, esperado.modo, nativo);
        assert.equal(r.nativa, nativo, "el nombre que se muestra en mensajes y registros no cambia");
      }
    }
  });

  test("CA-002-04 Kiro consta como tabla sin adaptador y traducirEventoV2 falla cerrado", () => {
    assert.deepEqual(NOMBRES_SIN_ADAPTADOR.kiro, { read: "leer", write: "escribir", shell: "terminal", web: "web" });
    assert.throws(() => traducirEventoV2("kiro", { tool_name: "shell", tool_input: { command: "ls" } }), /desconocido/i);
    assert.throws(() => traducirEventoV2("inexistente", {}), /desconocido/i);
  });

  test("traducirEventoV2 produce el evento v2 y traducirEvento (v1) conserva su salida", () => {
    assert.deepEqual(traducirEventoV2("cursor", { hook_event_name: "beforeShellExecution", command: "ls", cwd: "." }), [{ formato: 2, herramienta: "terminal", entrada: { command: "ls" } }]);
    assert.deepEqual(traducirEvento("cursor", { hook_event_name: "beforeShellExecution", command: "ls", cwd: "." }), [{ tool_name: "Bash", tool_input: { command: "ls" } }]);
    const [e] = traducirEventoV2("cursor", { hook_event_name: "postToolUse", tool_name: "Write", tool_input: { file_path: "a", content: "b" }, tool_output: "ok" });
    assert.equal(e.respuesta, "ok");
  });
});

describe("eventoDelContrato", () => {
  test("lee el v1 y el v2 y no deja pasar lo que no entiende", () => {
    assert.deepEqual(eventoDelContrato({ tool_name: " bash ", tool_input: { command: "ls" } }), { ok: true, formato: 1, herramienta: "terminal", modo: undefined, nativa: "Bash", entrada: { command: "ls" }, respuesta: undefined });
    const g = eventoDelContrato({ formato: 2, herramienta: "buscar", modo: "nombre", entrada: { pattern: "*" } });
    assert.equal(g.ok && g.herramienta, "buscar");
    assert.equal(g.ok && g.modo, "nombre");
    assert.equal(g.ok && g.nativa, "buscar");
    const w = eventoDelContrato({ tool_name: "web_fetch", tool_input: { url: "https://a" } });
    assert.equal(w.ok && w.herramienta, "web", "web_fetch de otros anfitriones es la palabra web (como ya hacía el hook)");
    assert.equal(eventoDelContrato(null).ok, false);
    assert.equal(eventoDelContrato({ formato: 9, herramienta: "terminal", entrada: {} }).ok, false);
    assert.equal(eventoDelContrato({ formato: 2, entrada: {} }).ok, false);
    const desconocida = eventoDelContrato({ tool_name: "mcp__x__y", tool_input: {} });
    assert.equal(desconocida.ok && desconocida.herramienta, null, "sin palabra: no hay regla que aplicar");
  });
});

describe("R003: las reglas no nombran productos", () => {
  /** Quita comentarios para mirar solo el código. @param {string} t */
  const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").split(/\r?\n/).map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");
  const PRODUCTO = "Write|Edit|MultiEdit|NotebookEdit|NotebookRead|Read|Grep|Glob|Bash|PowerShell|WebFetch";

  test("CA-003-01 guardian-reglas.js y pre-tool-guard.js no comparan nombres de herramienta de un producto", () => {
    const literal = new RegExp(`["'\`](?:${PRODUCTO})["'\`]`);
    for (const f of ["core/evidencia/guardian-reglas.js", "guardian/pre-tool-guard.js"]) {
      const codigo = sinComentarios(readFileSync(join(RAIZ, f), "utf8"));
      const m = literal.exec(codigo);
      assert.equal(m, null, `${f} nombra la herramienta ${m?.[0]} en su código`);
    }
  });

  test("CA-003-02 agent-memory registra la escritura de un evento v2 igual que la del v1", () => {
    /** @param {any} evento */
    const registrar = (evento) => {
      const dir = mkdtempSync(join(tmpdir(), "fragua-c2m-"));
      try {
        mkdirSync(join(dir, ".sdd"), { recursive: true });
        const r = spawnSync(process.execPath, [MEMORIA], { input: JSON.stringify(evento), encoding: "utf8", cwd: dir, timeout: 60_000, env: { ...process.env, CLAUDE_AGENT_NAME: "arquitecto" } });
        const ledger = join(dir, ".sdd", "observabilidad", "consumo.jsonl");
        return { codigo: r.status, lineas: existsSync(ledger) ? readFileSync(ledger, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [] };
      } finally { rmSync(dir, { recursive: true, force: true }); }
    };
    const a = registrar(v1("Write", { file_path: "src/a.js", content: "export const a = 1;" }));
    const b = registrar(v2("escribir", { file_path: "src/a.js", content: "export const a = 1;" }));
    const c = registrar(v2("editar", { file_path: "src/a.js", new_string: "export const a = 2;" }));
    assert.equal(a.lineas.length, 1);
    assert.equal(b.codigo, 0);
    assert.equal(b.lineas.length, 1, "el v2 escribir queda en el registro");
    assert.equal(b.lineas[0].archivo, a.lineas[0].archivo);
    assert.equal(b.lineas[0].bytes, a.lineas[0].bytes);
    assert.equal(c.lineas.length, 1, "el v2 editar también");
    assert.equal(registrar(v2("leer", { file_path: "src/a.js" })).lineas.length, 0, "leer no es una escritura");
    assert.equal(registrar(v2("terminal", { command: "ls" })).lineas.length, 0);
  });

  test("CA-003-03 evaluarEvento mantiene los veredictos de los anfitriones con el guardián recibiendo v2", () => {
    const evalua = (/** @type {string} */ anfitrion, /** @type {any} */ evento) => evaluarEvento({ cual: "guardian", anfitrion, entrada: JSON.stringify(evento), dirScripts: DIR_GUARDIAN, cwd: proyecto, env: { ...process.env, CLAUDE_PROJECT_DIR: proyecto, FRAGUA_AGENTE: "", FORGE_AGENTE: "", CLAUDE_AGENT_NAME: "" } }).codigo;
    assert.equal(evalua("cursor", { hook_event_name: "beforeShellExecution", command: "rm -rf /" }), 2);
    assert.equal(evalua("cursor", { hook_event_name: "beforeShellExecution", command: "ls" }), 0);
    assert.equal(evalua("gemini", { tool_name: "write_file", tool_input: { file_path: ".claude/settings.json", content: "{}" } }), 2);
    assert.equal(evalua("codex", { tool_name: "Bash", tool_input: { command: "rm -rf /" } }), 2);
    assert.equal(evalua("codex", { tool_name: "apply_patch", tool_input: { command: "*** Begin Patch\n*** Add File: .claude/settings.json\n+x\n*** End Patch" } }), 2);
    assert.equal(evalua("windsurf", { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command: "rm -rf /" } }), 2);
    assert.equal(evalua("opencode", { tool_name: "read", tool_input: { path: ".env" } }), 2);
    assert.equal(evalua("copilot", { toolName: "view", toolArgs: JSON.stringify({ path: ".env" }) }), 2);
    assert.equal(evalua("claude", v1("Bash", { command: "rm -rf /" })), 2, "un evento nativo de Claude Code entra tal cual y el guardián lo lee como v1");
  });
});

describe("R004: documentación del contrato", () => {
  test("CA-004-01 el contrato está en la versión 2 con vocabulario, formato, modo y compatibilidad con v1", () => {
    const t = readFileSync(join(RAIZ, "docs", "contrato", "evento-herramienta.md"), "utf8");
    assert.match(t, /Versión del contrato: 2/);
    for (const palabra of VOCABULARIO) assert.ok(t.includes(`\`${palabra}\``), `el contrato no define \`${palabra}\``);
    assert.match(t, /"formato": 2/);
    assert.match(t, /`modo`/);
    assert.match(t, /versión 1 sigue/i);
    assert.match(t, /nombresNativos|tabla inversa/i);
  });
});
