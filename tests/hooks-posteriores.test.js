// @ts-check
/**
 * Spec 2026-12-03-hooks-y-guardian-neutrales (borrador), requisito 004: los hooks posteriores (`context-manager` y
 * `post-write-conventions`, hasta ahora solo de Claude Code) en el contrato neutral, con los modos `--contexto` y `--convenciones`
 * de `entrada.js` junto a `--memoria`. Fuera de Claude Code nunca bloquean (un 2 posterior reemplaza el resultado de la herramienta
 * en Gemini y en Codex). Directorios temporales reales; sin modelos ni claves. Nada se ha probado en las herramientas reales.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import * as hooks from "../core/instalacion/hooks-anfitrion.js";
import { instalarGuardianAutonomo, archivosDelGuardian } from "../core/instalacion/guardian-autonomo.js";
import { PERFILES, CLAVES_HERRAMIENTA } from "../core/enrutador/perfiles.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SECRETO = "sk-" + "a1B2c3D4e5F6g7H8i9J0k1L2"; // se arma en tiempo de ejecución para no dejar una clave en el archivo
const CODIGO_CON_SECRETO = `export const clave = "${SECRETO}";\nexport const x = 1;\n`;

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-post-")); });
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

let n = 0;
function proyecto(/** @type {string} */ host = "codex") {
  const dir = join(base, `p${++n}`);
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", version: "1.0.0" }));
  instalarGuardianAutonomo({ proyecto: dir, anfitriones: [host], memoria: true, version: "9.9.9" });
  return dir;
}
function entrada(/** @type {string} */ dir, /** @type {string[]} */ args, /** @type {unknown} */ ev) {
  const e = { ...process.env };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "CLAUDE_PROJECT_DIR"]) delete e[k];
  const r = spawnSync(process.execPath, [join(dir, ".fragua", "guardian", "entrada.js"), ...args], { cwd: dir, input: typeof ev === "string" ? ev : JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: e });
  return { codigo: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}
const jsonDe = (/** @type {string} */ t) => { try { return JSON.parse(t); } catch { return null; } };

/** Evento posterior de escritura de `src/app.js` en la forma de cada herramienta (según su documentación, sin probar en real) */
const POSTERIOR_ESCRITURA = {
  codex: (/** @type {string} */ c) => ({ hook_event_name: "PostToolUse", tool_name: "apply_patch", tool_input: { command: `*** Begin Patch\n*** Add File: src/app.js\n+${c.replace(/\n/g, "\n+")}\n*** End Patch` }, tool_response: "ok" }),
  gemini: (c) => ({ hook_event_name: "AfterTool", tool_name: "write_file", tool_input: { file_path: "src/app.js", content: c }, tool_response: { llmContent: "ok" } }),
  antigravity: (c) => ({ toolCall: { id: "1", name: "write_file", args: { Path: "src/app.js", Content: c } }, stepIdx: 4, error: "", hookEventName: "PostToolUse" }),
  claude: (c) => ({ tool_name: "Write", tool_input: { file_path: "src/app.js", content: c }, tool_response: { filePath: "src/app.js" } }),
};

describe("CA-004-01/02: --convenciones", () => {
  for (const host of ["codex", "gemini", "antigravity"]) {
    test(`${host}: un secreto en el código avisa y sale con 0 (nunca 2)`, () => {
      const dir = proyecto(host);
      writeFileSync(join(dir, "src", "app.js"), CODIGO_CON_SECRETO);
      const r = entrada(dir, ["--anfitrion", host, "--convenciones"], POSTERIOR_ESCRITURA[/** @type {keyof typeof POSTERIOR_ESCRITURA} */ (host)](CODIGO_CON_SECRETO));
      assert.equal(r.codigo, 0, r.stderr);
      assert.match(r.stderr, /OpenAI key|secreto|clave/i, "el aviso va por stderr");
      if (host === "antigravity") {
        assert.deepEqual(jsonDe(r.stdout.trim()), {}, "PostToolUse de Antigravity espera {}");
      } else {
        const j = jsonDe(r.stdout.trim());
        assert.ok(j, `stdout debe ser JSON: «${r.stdout}»`);
        assert.equal(j.hookSpecificOutput.hookEventName, host === "gemini" ? "AfterTool" : "PostToolUse");
        assert.match(j.hookSpecificOutput.additionalContext, /OpenAI key|secreto|clave/i);
      }
    });
    test(`${host}: un archivo limpio es silencioso`, () => {
      const dir = proyecto(host);
      const limpio = "export const x = 1;\nexport const y = 2;\n";
      writeFileSync(join(dir, "src", "app.js"), limpio);
      const r = entrada(dir, ["--anfitrion", host, "--convenciones"], POSTERIOR_ESCRITURA[/** @type {keyof typeof POSTERIOR_ESCRITURA} */ (host)](limpio));
      assert.equal(r.codigo, 0, r.stderr);
      assert.equal(r.stderr.trim(), "");
    });
  }

  test("una herramienta que no escribe (una orden) no se valida", () => {
    const dir = proyecto("codex");
    const r = entrada(dir, ["--anfitrion", "codex", "--convenciones"], { hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: "ls" }, tool_response: "x" });
    assert.equal(r.codigo, 0);
    assert.equal(r.stderr.trim(), "");
  });

  test("CA-004-01: con la copia dañada o un evento ilegible, avisa y sale con 0 (en todo anfitrión)", () => {
    for (const host of ["codex", "gemini", "antigravity"]) {
      for (const modo of ["--memoria", "--contexto", "--convenciones"]) {
        const dir = proyecto(host);
        const ilegible = entrada(dir, ["--anfitrion", host, modo], "no es json");
        assert.equal(ilegible.codigo, 0, `${host} ${modo} evento ilegible: ${ilegible.stderr}`);
        rmSync(join(dir, ".fragua", "guardian", "shared", "config.js"));
        const danada = entrada(dir, ["--anfitrion", host, modo], POSTERIOR_ESCRITURA[/** @type {keyof typeof POSTERIOR_ESCRITURA} */ (host)]("x"));
        assert.equal(danada.codigo, 0, `${host} ${modo} copia dañada: ${danada.stderr}`);
        assert.match(danada.stderr, /fragua update|incompleto|modificado/i, `${host} ${modo}: avisa`);
      }
    }
  });
});

describe("CA-004-03: --contexto", () => {
  const grande = "x".repeat(60_000);
  test("gemini: un resultado grande avisa por stderr y sale con 0", () => {
    const dir = proyecto("gemini");
    const r = entrada(dir, ["--anfitrion", "gemini", "--contexto"], { hook_event_name: "AfterTool", tool_name: "read_file", tool_input: { file_path: "README.md" }, tool_response: { llmContent: grande } });
    assert.equal(r.codigo, 0, r.stderr);
    assert.match(r.stderr, /tool-result grande/);
  });
  test("codex: un resultado pequeño es silencioso; sin uso de tokens no escribe consumo", () => {
    const dir = proyecto("codex");
    const r = entrada(dir, ["--anfitrion", "codex", "--contexto"], { hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: "ls" }, tool_response: "ok" });
    assert.equal(r.codigo, 0);
    assert.equal(r.stderr.trim(), "");
    assert.ok(!existsSync(join(dir, ".sdd", "observabilidad", "budget-state.json")));
  });
  test("con el presupuesto agotado fuera de Claude Code avisa y sale con 0 (un 2 ocultaría el resultado)", () => {
    const dir = proyecto("gemini");
    mkdirSync(join(dir, ".sdd", "observabilidad"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "observabilidad", "budget-state.json"), JSON.stringify({ tokens_input: 0, tokens_output: 0, costo_usd: 5, llamadas: 1 }));
    const r = entrada(dir, ["--anfitrion", "gemini", "--contexto"], { hook_event_name: "AfterTool", tool_name: "run_shell_command", tool_input: { command: "ls" }, tool_response: { llmContent: "ok", usage: { input_tokens: 10, output_tokens: 10 } } });
    assert.equal(r.codigo, 0, r.stderr);
    assert.match(r.stderr, /Presupuesto de sesión agotado/);
  });
});

describe("CA-004-04: los scripts leen v1 y v2 con el mismo resultado (el camino de Claude no cambia)", () => {
  /** Ejecuta un script del guardián del paquete con el evento tal cual */
  function script(/** @type {string} */ nombre, /** @type {string} */ cwd, /** @type {unknown} */ ev) {
    const e = { ...process.env };
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME"]) delete e[k];
    const r = spawnSync(process.execPath, [join(RAIZ, "guardian", nombre)], { cwd, input: JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: e });
    return { codigo: r.status, stderr: r.stderr ?? "" };
  }

  test("post-write-conventions: v1 (Write) y v2 (escribir) dan 2 ante un secreto; un archivo limpio, 0", () => {
    const dir = proyecto();
    writeFileSync(join(dir, "src", "app.js"), CODIGO_CON_SECRETO);
    const v1 = script("post-write-conventions.js", dir, { tool_name: "Write", tool_input: { file_path: "src/app.js", content: CODIGO_CON_SECRETO } });
    const v2 = script("post-write-conventions.js", dir, { formato: 2, herramienta: "escribir", entrada: { file_path: "src/app.js", content: CODIGO_CON_SECRETO } });
    assert.equal(v1.codigo, 2, "Claude Code: exit 2 ante un secreto (no cambia)");
    assert.equal(v2.codigo, 2, "el script devuelve 2; es entrada.js quien lo convierte en 0 fuera de Claude");
    assert.match(v2.stderr, /OpenAI key/);
    const ed = script("post-write-conventions.js", dir, { formato: 2, herramienta: "editar", modo: "multiple", entrada: { file_path: "src/app.js" } });
    assert.equal(ed.codigo, 2);
    const nb = script("post-write-conventions.js", dir, { formato: 2, herramienta: "editar", modo: "cuaderno", entrada: { file_path: "src/app.js" } });
    assert.equal(nb.codigo, 0, "un cuaderno no se valida (como antes: NotebookEdit no estaba en la lista)");
    const lee = script("post-write-conventions.js", dir, { formato: 2, herramienta: "leer", entrada: { file_path: "src/app.js" } });
    assert.equal(lee.codigo, 0);
  });

  test("context-manager: v1 y v2 acumulan el mismo consumo con un modelo conocido; el sin precio usa el más caro", () => {
    const uso = { input_tokens: 1000, output_tokens: 500 };
    const a = proyecto(), b = proyecto(), c = proyecto();
    script("context-manager.js", a, { tool_name: "Task", model: "claude-sonnet-5-5", tool_response: { usage: uso } });
    script("context-manager.js", b, { formato: 2, herramienta: "delegar", entrada: {}, respuesta: { usage: uso }, modelo: "claude-sonnet-5-5" });
    script("context-manager.js", c, { tool_name: "Task", model: "modelo-que-no-existe", tool_response: { usage: uso } });
    const costo = (/** @type {string} */ d) => JSON.parse(readFileSync(join(d, ".sdd", "observabilidad", "budget-state.json"), "utf8")).costo_usd;
    assert.ok(Math.abs(costo(a) - (1000 * 2e-6 + 500 * 10e-6)) < 1e-12, `v1: ${costo(a)}`);
    assert.ok(Math.abs(costo(b) - costo(a)) < 1e-12, `v2: ${costo(b)}`);
    assert.ok(costo(c) > costo(a), "un modelo sin precio no se valora como Sonnet: va al precio más caro conocido");
  });
});

describe("CA-004-05/06: plantillas, perfil y copia", () => {
  const ORDEN = (/** @type {string} */ a) => hooks.ordenAutonoma(a);

  test("el perfil declara los posteriores de cada herramienta (vacío donde no hay evento posterior)", () => {
    for (const clave of CLAVES_HERRAMIENTA) {
      const h = PERFILES[clave].hooks;
      if (h === null) continue;
      assert.ok(Array.isArray(h.posteriores), `${clave}: falta hooks.posteriores`);
      if (h.eventoDespues === null) assert.deepEqual(h.posteriores, [], `${clave}: sin evento posterior no hay posteriores`);
      else assert.ok(h.posteriores.length > 0, `${clave}: tiene evento posterior y no declara qué registra`);
      for (const p of h.posteriores) assert.ok(["memoria", "contexto", "convenciones"].includes(p), `${clave}: ${p}`);
    }
    assert.deepEqual([...PERFILES.claude.hooks.posteriores].sort(), ["contexto", "convenciones", "memoria"]);
    assert.deepEqual([...PERFILES.antigravity.hooks.posteriores].sort(), ["convenciones", "memoria"]);
    assert.deepEqual([...PERFILES.cursor.hooks.posteriores].sort(), ["convenciones", "memoria"]);
    assert.deepEqual([...PERFILES.opencode.hooks.posteriores].sort(), ["contexto", "convenciones", "memoria"]);
    assert.equal(PERFILES.opencode.hooks.eventoDespues, "execute.after");
  });

  test("las plantillas registran exactamente los modos que el perfil declara, en su evento posterior", () => {
    for (const a of hooks.ANFITRIONES_CON_HOOK) {
      if (a === "opencode") continue;
      const texto = hooks.PLANTILLAS_HOOKS[a].contenido(ORDEN(a));
      const modos = ["memoria", "contexto", "convenciones"].filter((m) => texto.includes(`--${m}`));
      assert.deepEqual(modos.sort(), [...PERFILES[a].hooks.posteriores].sort(), `${a}: ${texto.slice(0, 80)}`);
      const o = JSON.parse(texto);
      const evento = PERFILES[a].hooks.eventoDespues;
      assert.ok(JSON.stringify(o).includes(`"${evento}"`), `${a}: falta el evento ${evento}`);
    }
    assert.ok(!hooks.PLANTILLAS_HOOKS.opencode.contenido(ORDEN("opencode")).includes("--contexto"));
  });

  test("ordenDeModo deriva la orden del modo de la autónoma (sin el envoltorio) y de la legada", () => {
    assert.equal(hooks.ordenDeModo(ORDEN("codex"), "contexto"), `${ORDEN("codex")} --contexto`);
    assert.equal(hooks.ordenDeModo(`${ORDEN("codex")} || exit 2`, "convenciones"), `${ORDEN("codex")} --convenciones`);
    assert.equal(hooks.ordenDeModo(hooks.ordenLegada("gemini"), "memoria"), "fragua memoria registrar --anfitrion gemini");
    // `contexto` y `convenciones` solo existen en la copia autónoma (la CLI `fragua` no los expone): con la orden legada no hay orden
    assert.equal(hooks.ordenDeModo(hooks.ordenLegada("gemini"), "contexto"), null);
    assert.equal(hooks.ordenDeModo(hooks.ordenLegada("gemini"), "convenciones"), null);
  });

  test("con la orden legada las plantillas solo registran la memoria (como antes)", () => {
    for (const a of ["codex", "gemini", "copilot", "windsurf", "cursor"]) {
      const t = hooks.PLANTILLAS_HOOKS[a].contenido(hooks.ordenLegada(a));
      assert.ok(!t.includes("--contexto") && !t.includes("--convenciones"), a);
      assert.match(t, /memoria registrar/, a);
    }
  });

  test("CA-004-06: la copia autónoma incluye los dos scripts, shared/precios-guardian.js y el sello los cubre", () => {
    const destinos = archivosDelGuardian().map((x) => x.destino);
    for (const f of ["context-manager.js", "post-write-conventions.js", "shared/precios-guardian.js"]) assert.ok(destinos.includes(f), `falta ${f}`);
    const dir = proyecto();
    const sello = JSON.parse(readFileSync(join(dir, ".fragua", "guardian", "SELLO.json"), "utf8"));
    const claves = Object.keys(sello.archivos ?? sello.hashes ?? {});
    for (const f of ["context-manager.js", "post-write-conventions.js"]) assert.ok(claves.includes(f), `el sello no cubre ${f}`);
  });

  test("CA-007-02: init para Claude Code deja shared/precios-guardian.js en .claude/hooks/ y context-manager.js funciona allí; no copia lo solo del autónomo", () => {
    const dir = join(base, "claude-init");
    mkdirSync(dir, { recursive: true });
    const init = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "init"], { cwd: dir, encoding: "utf8", timeout: 120_000 });
    assert.equal(init.status, 0, init.stdout + init.stderr);
    assert.ok(existsSync(join(dir, ".claude", "hooks", "shared", "precios-guardian.js")));
    assert.ok(!existsSync(join(dir, ".claude", "hooks", "shared", "hooks-anfitrion.js")), "lo solo del autónomo no va a .claude/hooks/");
    const e = { ...process.env };
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME"]) delete e[k];
    const r = spawnSync(process.execPath, [join(dir, ".claude", "hooks", "context-manager.js")], { cwd: dir, input: JSON.stringify({ tool_name: "Task", model: "claude-sonnet-5-5", tool_response: { usage: { input_tokens: 100, output_tokens: 100 } } }), encoding: "utf8", timeout: 60_000, env: e });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dir, ".sdd", "observabilidad", "budget-state.json")), "context-manager acumuló consumo");
  });

  test("el aviso de los modos posteriores en Antigravity y Cursor declara lo que no hay (contexto)", () => {
    for (const a of ["antigravity", "cursor"]) {
      const h = hooks.hookAutonomo(a);
      assert.match(h.nota, /contexto/i, `${a}: la nota debe decir por qué no hay hook de contexto`);
    }
  });
});
