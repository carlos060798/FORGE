// @ts-check
/**
 * Spec 2026-12-03-hooks-y-guardian-neutrales (borrador), requisitos 001 y 002: el adaptador de salida por semántica de bloqueo y el
 * hook de Antigravity. Antigravity registra y IGNORA un código de salida distinto de 0 (según el spike; la página de hooks leída el
 * 2026-12-03 no menciona el código): para bloquear hay que imprimir `{"decision":"deny","reason":"…"}` y salir con 0.
 * Eventos de la forma documentada en https://antigravity.google/docs/hooks. Nada de esto se ha probado en Antigravity real.
 * Directorios temporales reales, sin modelos ni claves.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import * as hooks from "../core/instalacion/hooks-anfitrion.js";
import { instalarGuardianAutonomo } from "../core/instalacion/guardian-autonomo.js";
import { PERFILES } from "../core/enrutador/perfiles.js";
import { esRutaCriticaDelGuardian } from "../core/evidencia/guardian-reglas.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");

/** Evento PreToolUse con la forma documentada */
const pre = (/** @type {string} */ nombre, /** @type {Record<string, any>} */ args, /** @type {string} */ cwd = "/proyecto") => ({
  toolCall: { id: "toolu_01", name: nombre, args }, stepIdx: 3, hookEventName: "PreToolUse", cwd, workspacePaths: [cwd],
});

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-agy-")); });
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

let contador = 0;
/** Proyecto temporal con la copia autónoma instalada para Antigravity */
function proyecto() {
  const dir = join(base, `p${++contador}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", version: "1.0.0" }));
  instalarGuardianAutonomo({ proyecto: dir, anfitriones: ["antigravity"], memoria: true, version: "9.9.9" });
  return dir;
}

/** Ejecuta `.fragua/guardian/entrada.js` como lo haría la herramienta: desde la raíz, con la entrada por stdin */
function correr(/** @type {string} */ dir, /** @type {string[]} */ args, /** @type {unknown} */ entrada, /** @type {Record<string,string|undefined>} */ env = {}) {
  const e = { ...process.env, ...env };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "CLAUDE_PROJECT_DIR"]) delete e[k];
  const r = spawnSync(process.execPath, [join(dir, ".fragua", "guardian", "entrada.js"), ...args], {
    cwd: dir, input: typeof entrada === "string" ? entrada : JSON.stringify(entrada), encoding: "utf8", timeout: 60_000, env: e,
  });
  return { codigo: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** @param {string} texto */
function jsonDe(texto) { try { return JSON.parse(texto); } catch { return null; } }

/** Comprueba la forma de un bloqueo de Antigravity: JSON `deny` con motivo por stdout y código 0 */
function esDeny(/** @type {{ codigo: number|null, stdout: string, stderr: string }} */ r, /** @type {string} */ que) {
  assert.equal(r.codigo, 0, `${que}: el código debe ser 0 (Antigravity ignora un código distinto de 0) y fue ${r.codigo}; stderr: ${r.stderr.slice(0, 200)}`);
  const j = jsonDe(r.stdout.trim());
  assert.ok(j, `${que}: la salida estándar debe ser JSON y fue «${r.stdout.slice(0, 200)}»`);
  assert.equal(j.decision, "deny", `${que}: decision`);
  assert.equal(typeof j.reason, "string", `${que}: reason`);
  assert.ok(j.reason.length > 5, `${que}: reason vacío`);
}

describe("R001: el adaptador de salida se declara una vez, en el perfil", () => {
  test("CA-001-01: BLOQUEO_POR_ANFITRION cubre claude y los anfitriones con hook, y coincide con perfil.hooks.bloqueo", () => {
    assert.ok(hooks.BLOQUEO_POR_ANFITRION, "falta BLOQUEO_POR_ANFITRION");
    for (const a of ["claude", ...hooks.ANFITRIONES_CON_HOOK]) {
      assert.equal(hooks.BLOQUEO_POR_ANFITRION[a], PERFILES[a].hooks?.bloqueo, `${a}: la semántica de bloqueo no coincide con el perfil`);
    }
    assert.deepEqual(Object.keys(hooks.BLOQUEO_POR_ANFITRION).sort(), ["claude", ...hooks.ANFITRIONES_CON_HOOK].sort(), "sobran o faltan anfitriones");
    assert.deepEqual(hooks.anfitrionesConBloqueo("json-deny"), ["antigravity"]);
  });

  test("CA-001-02: json-deny: un bloqueo sale como JSON deny y código 0; un permiso, allow; lo posterior, {}", () => {
    const b = hooks.adaptarSalida({ anfitrion: "antigravity", cual: "guardian", codigo: 2, stderr: "FORGE detuvo esta acción: no se lee .env\n" });
    assert.equal(b.codigo, 0);
    assert.deepEqual(jsonDe(b.stdout), { decision: "deny", reason: "FORGE detuvo esta acción: no se lee .env" });
    assert.match(b.stderr, /no se lee \.env/, "el motivo también va por stderr (registro)");
    const p = hooks.adaptarSalida({ anfitrion: "antigravity", cual: "guardian", codigo: 0, stderr: "" });
    assert.equal(p.codigo, 0);
    assert.equal(jsonDe(p.stdout).decision, "allow");
    for (const cual of ["memoria", "contexto", "convenciones"]) {
      const m = hooks.adaptarSalida({ anfitrion: "antigravity", cual, codigo: 2, stderr: "aviso\n" });
      assert.equal(m.codigo, 0, cual);
      assert.deepEqual(jsonDe(m.stdout), {}, cual);
    }
  });

  test("CA-001-02: un bloqueo sin motivo lleva un motivo por defecto (reason nunca vacío)", () => {
    const b = hooks.adaptarSalida({ anfitrion: "antigravity", cual: "guardian", codigo: 1, stderr: "" });
    assert.equal(b.codigo, 0);
    assert.ok(jsonDe(b.stdout).reason.length > 5);
  });

  test("CA-001-03: las demás semánticas conservan el código y el stderr; lo posterior nunca devuelve un código distinto de 0", () => {
    for (const a of ["claude", "codex", "gemini", "cursor", "windsurf", "copilot", "opencode"]) {
      const r = hooks.adaptarSalida({ anfitrion: a, cual: "guardian", codigo: 2, stderr: "x\n" });
      assert.deepEqual(r, { codigo: 2, stdout: "", stderr: "x\n" }, a);
      const ok = hooks.adaptarSalida({ anfitrion: a, cual: "guardian", codigo: 0, stderr: "" });
      assert.equal(ok.codigo, 0, a);
      for (const cual of ["memoria", "contexto", "convenciones"]) assert.equal(hooks.adaptarSalida({ anfitrion: a, cual, codigo: 2, stderr: "x" }).codigo, 0, `${a}/${cual}`);
    }
  });

  test("un anfitrión desconocido lanza (no se adapta una salida a ciegas)", () => {
    assert.throws(() => hooks.adaptarSalida({ anfitrion: "nada", cual: "guardian", codigo: 2, stderr: "" }), /desconocido/);
  });
});

describe("R001/R002: entrada.js con eventos de Antigravity (bloqueo = JSON deny y código 0)", () => {
  /** @type {string} */ let dir;
  before(() => { dir = proyecto(); });

  test("CA-001-04: cat .env, rm -rf / y escribir .env se bloquean con JSON deny y código 0", () => {
    esDeny(correr(dir, ["--anfitrion", "antigravity"], pre("run_command", { CommandLine: "cat .env" }, dir)), "cat .env");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], pre("run_command", { CommandLine: "rm -rf /" }, dir)), "rm -rf /");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], pre("write_file", { Path: ".env", Content: "A=1\n", Overwrite: true }, dir)), "write_file .env");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], pre("edit_file", { Path: ".env", Target: "A=1", Replacement: "A=2" }, dir)), "edit_file .env");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], pre("read_file", { Path: ".env" }, dir)), "read_file .env");
  });

  test("CA-001-04: una lectura y una orden permitidas salen con código 0 y decision allow", () => {
    for (const ev of [pre("read_file", { Path: "src/app.js" }, dir), pre("run_command", { CommandLine: "ls -la" }, dir), pre("write_file", { Path: "src/app.js", Content: "x" }, dir)]) {
      const r = correr(dir, ["--anfitrion", "antigravity"], ev);
      assert.equal(r.codigo, 0, r.stderr);
      assert.equal(jsonDe(r.stdout.trim())?.decision, "allow", r.stdout);
    }
  });

  test("CA-001-05: evento mal formado, vacío, sin herramienta, argumento desconocido: JSON deny y código 0", () => {
    esDeny(correr(dir, ["--anfitrion", "antigravity"], "esto no es json"), "texto no JSON");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], ""), "entrada vacía");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], { hookEventName: "PreToolUse", cwd: dir }), "sin toolCall");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], { toolCall: { args: {} } }), "sin toolCall.name ni argumentos");
    esDeny(correr(dir, ["--anfitrion", "antigravity"], { toolCall: { args: { CommandLine: "rm -rf /" } } }), "sin toolCall.name, con una orden destructiva");
    esDeny(correr(dir, ["--anfitrion", "antigravity", "--raro"], pre("run_command", { CommandLine: "ls" }, dir)), "argumento desconocido");
    esDeny(correr(dir, ["--anfitrion", "antigravity", "--agente"], pre("run_command", { CommandLine: "ls" }, dir)), "--agente sin nombre");
  });

  test("CA-001-05: un anfitrión desconocido en entrada.js sigue bloqueando (con 2) y nunca deja pasar", () => {
    const r = correr(dir, ["--anfitrion", "inexistente"], pre("run_command", { CommandLine: "ls" }, dir));
    assert.equal(r.codigo, 2);
  });

  /** Una copia dañada de cada manera: el bloqueo de Antigravity sigue siendo JSON deny con código 0 */
  const DANOS = /** @type {[string, (d: string) => void][]} */ ([
    ["un módulo de shared/ borrado", (d) => rmSync(join(d, ".fragua", "guardian", "shared", "config.js"))],
    ["un módulo alterado (el sello no coincide)", (d) => writeFileSync(join(d, ".fragua", "guardian", "shared", "entorno.js"), readFileSync(join(d, ".fragua", "guardian", "shared", "entorno.js"), "utf8") + "\n// alterado\n")],
    ["el sello ilegible", (d) => writeFileSync(join(d, ".fragua", "guardian", "SELLO.json"), "{ no es json")],
    ["pre-tool-guard.js borrado", (d) => rmSync(join(d, ".fragua", "guardian", "pre-tool-guard.js"))],
    ["el módulo del sello borrado (no se puede ni verificar)", (d) => rmSync(join(d, ".fragua", "guardian", "shared", "sello-guardian.js"))],
    ["el adaptador de salida (hooks-anfitrion.js) borrado: solo queda el mínimo de emergencia de entrada.js", (d) => rmSync(join(d, ".fragua", "guardian", "shared", "hooks-anfitrion.js"))],
    ["guardian-anfitrion.js con un error de sintaxis", (d) => writeFileSync(join(d, ".fragua", "guardian", "guardian-anfitrion.js"), "export const x = ;\n")],
  ]);
  for (const [nombre, dano] of DANOS) {
    test(`CA-001-05: copia dañada (${nombre}) → JSON deny y código 0`, () => {
      const d = proyecto();
      dano(d);
      const r = correr(d, ["--anfitrion", "antigravity"], pre("run_command", { CommandLine: "ls" }, d));
      esDeny(r, nombre);
      assert.match(JSON.parse(r.stdout.trim()).reason, /fragua update|Fragua detuvo/);
    });
  }

  test("CA-001-05: un anfitrión de código 2 con la copia dañada sigue saliendo con 2 (no cambia)", () => {
    const d = proyecto();
    rmSync(join(d, ".fragua", "guardian", "shared", "config.js"));
    const r = correr(d, ["--anfitrion", "codex"], { tool_name: "Bash", tool_input: { command: "ls" } });
    assert.equal(r.codigo, 2);
    assert.equal(r.stdout.trim(), "");
  });

  test("CA-001-06: la constante de emergencia de entrada.js coincide con el perfil", () => {
    const fuente = readFileSync(join(RAIZ, "guardian", "guardian-entrada.js"), "utf8");
    const m = /const\s+ANFITRIONES_JSON_DENY\s*=\s*\[([^\]]*)\]/.exec(fuente);
    assert.ok(m, "entrada.js debe declarar ANFITRIONES_JSON_DENY");
    const declarados = [...m[1].matchAll(/["']([\w-]+)["']/g)].map((x) => x[1]);
    assert.deepEqual(declarados.sort(), hooks.anfitrionesConBloqueo("json-deny").sort());
  });

  test("CA-001-07: fragua guardian evaluar --anfitrion antigravity da la misma salida que entrada.js", () => {
    const e = { ...process.env, CLAUDE_PROJECT_DIR: dir };
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME"]) delete e[k];
    const corre = (/** @type {unknown} */ ev) => spawnSync(process.execPath, [CLI, "guardian", "evaluar", "--anfitrion", "antigravity"], { cwd: dir, input: JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: e });
    const b = corre(pre("run_command", { CommandLine: "cat .env" }, dir));
    esDeny({ codigo: b.status, stdout: b.stdout, stderr: b.stderr }, "cli: cat .env");
    const p = corre(pre("run_command", { CommandLine: "ls" }, dir));
    assert.equal(p.status, 0);
    assert.equal(jsonDe(p.stdout.trim())?.decision, "allow");
  });
});

describe("R002: traducción, plantilla, perfil y notas de Antigravity", () => {
  test("CA-002-01: los nombres y argumentos documentados se traducen al vocabulario neutral", () => {
    const t = (/** @type {string} */ n, /** @type {any} */ a) => hooks.traducirEventoV2("antigravity", pre(n, a));
    assert.deepEqual(t("run_command", { CommandLine: "npm test" }), [{ formato: 2, herramienta: "terminal", entrada: { CommandLine: "npm test", command: "npm test" } }]);
    const w = t("write_file", { Path: "src/a.js", Content: "hola" })[0];
    assert.equal(w.herramienta, "escribir");
    assert.equal(w.entrada.file_path, "src/a.js");
    assert.equal(w.entrada.content, "hola");
    const e = t("edit_file", { Path: "src/a.js", Target: "x", Replacement: "y" })[0];
    assert.equal(e.herramienta, "editar");
    assert.equal(e.entrada.file_path, "src/a.js");
    assert.equal(e.entrada.content, "y", "el texto nuevo entra como contenido, para las reglas de secretos");
    const r = t("read_file", { Path: "src/a.js", StartLine: 1 })[0];
    assert.equal(r.herramienta, "leer");
    assert.equal(r.entrada.file_path, "src/a.js");
    assert.equal(t("search_web", { query: "node" })[0].herramienta, "web");
    assert.equal(t("invoke_subagent", { Subagents: [{ Prompt: "hola", Role: "x" }] })[0].herramienta, "delegar");
  });

  test("CA-002-01: una herramienta desconocida sin orden ni ruta pasa sin regla; con una orden o una ruta se clasifica; sin toolCall.name se bloquea", () => {
    const d = hooks.traducirEventoV2("antigravity", pre("call_mcp_tool", { ServerName: "s", ToolName: "t", Arguments: {} }))[0];
    assert.equal(d.herramienta, "call_mcp_tool");
    const c = hooks.traducirEventoV2("antigravity", pre("herramienta_nueva", { CommandLine: "rm -rf /" }))[0];
    assert.equal(c.herramienta, "terminal");
    assert.equal(c.entrada.command, "rm -rf /");
    const sin = hooks.traducirEventoV2("antigravity", { toolCall: { args: {} } })[0];
    assert.equal(sin.herramienta, "", "sin nombre queda vacío y el guardián lo bloquea («sin herramienta»)");
  });

  test("CA-002-01: el contenido de PostToolUse (sin salida de la herramienta, con `error`) se traduce igual", () => {
    const ev = { toolCall: { id: "1", name: "write_file", args: { Path: "src/a.js", Content: "x" } }, stepIdx: 5, error: "", hookEventName: "PostToolUse" };
    const [i] = hooks.traducirEventoV2("antigravity", ev);
    assert.equal(i.herramienta, "escribir");
    assert.equal(i.respuesta, undefined);
  });

  test("CA-002-02: antigravity está en las listas y la plantilla tiene la forma documentada", () => {
    assert.ok(hooks.ANFITRIONES_CON_HOOK.includes("antigravity"));
    assert.ok(hooks.ANFITRIONES_CON_MEMORIA.includes("antigravity"));
    assert.ok(hooks.ANFITRIONES_FALLAN_ABIERTO.includes("antigravity"));
    assert.ok(Object.hasOwn(hooks.NOMBRES, "antigravity"));
    const p = hooks.PLANTILLAS_HOOKS.antigravity;
    assert.equal(p.ruta, ".agents/hooks.json");
    assert.equal(p.ruta, PERFILES.antigravity.hooks?.archivo);
    const o = JSON.parse(p.contenido('node ".fragua/guardian/entrada.js" --anfitrion antigravity'));
    const nombres = Object.keys(o);
    assert.equal(nombres.length, 1, "el primer nivel es el nombre del hook");
    const h = o[nombres[0]];
    assert.equal(h.enabled, true);
    const pre0 = h.PreToolUse[0];
    assert.equal(pre0.matcher, "*");
    assert.equal(pre0.hooks[0].type, "command");
    assert.match(pre0.hooks[0].command, /entrada\.js" --anfitrion antigravity$/);
    assert.equal(pre0.hooks[0].timeout, 30);
    assert.ok(Array.isArray(h.PostToolUse), "evento posterior");
    for (const g of h.PostToolUse) for (const x of g.hooks) assert.equal(x.type, "command");
  });

  test("CA-002-03: .agents/hooks.json es una ruta crítica del guardián", () => {
    assert.equal(esRutaCriticaDelGuardian(".agents/hooks.json"), true);
  // Cambiado a propósito por la spec 2026-12-02-guardian-correcciones-de-auditoria (H02): las skills de .agents ya están protegidas, como las de .claude
    assert.equal(esRutaCriticaDelGuardian(".agents/skills/forge/SKILL.md"), true);
    assert.equal(esRutaCriticaDelGuardian(".agents/rules/x.md"), false, "las reglas de .agents siguen siendo editables");
  });

  test("CA-002-04: la nota autónoma dice que falla abierto, que el bloqueo es por JSON, que el envoltorio no aplica y qué no está confirmado", () => {
    const h = hooks.hookAutonomo("antigravity");
    assert.equal(h.ruta, ".agents/hooks.json");
    assert.equal(h.orden, hooks.ordenAutonoma("antigravity"));
    assert.match(h.orden, /\.fragua\/guardian\/entrada\.js.* --anfitrion antigravity$/);
    assert.match(h.nota, /ABIERTO/);
    assert.match(h.nota, /deny/);
    assert.match(h.nota, /exit 2|código 2/i);
    assert.match(h.nota, /sin confirmar/i);
    assert.match(h.nota, /directorio de trabajo/);
    assert.match(hooks.PLANTILLAS_HOOKS.antigravity.nota, /ABIERTO/);
  });

  test("CA-002-05: el envoltorio `|| exit 2` no se admite en Antigravity (un código distinto de 0 se ignora)", () => {
    assert.throws(() => hooks.ordenAutonoma("antigravity", { envoltorio: true }), /envoltorio/);
    assert.equal(hooks.ordenAutonoma("codex", { anclaje: "relativo", envoltorio: true }), 'node ".fragua/guardian/entrada.js" --anfitrion codex || exit 2');
  });

  test("el perfil declara falla abierto y json-deny", () => {
    assert.equal(PERFILES.antigravity.hooks?.bloqueo, "json-deny");
    assert.equal(PERFILES.antigravity.hooks?.fallaAbierto, true);
  });

  test("la copia autónoma instalada trae el adaptador y todo lo que entrada.js necesita", () => {
    const d = proyecto();
    for (const f of ["entrada.js", "guardian-anfitrion.js", "shared/hooks-anfitrion.js", "shared/sello-guardian.js", "SELLO.json"]) assert.ok(existsSync(join(d, ".fragua", "guardian", ...f.split("/"))), f);
    assert.match(readFileSync(join(d, ".fragua", "guardian", "shared", "hooks-anfitrion.js"), "utf8"), /adaptarSalida/);
  });
});
