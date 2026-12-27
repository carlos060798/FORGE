// @ts-check
/**
 * B6 — skills conformes al estándar y sin scripts de Claude Code (spec 2026-12-02-skills-conformes).
 * Sin Docker ni red; HOME falso para no tocar el ~/.claude de quien corre las pruebas.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { SKILLS_SOLO_CLAUDE, notaDeAnfitrion } from "../core/instalacion/adaptar-anfitrion.js";
import { validarSkill } from "../core/instalacion/skills-de-comandos.js";
import { ClaudeCodeAdapter } from "../core/adapters/claude-code-adapter.js";
import { CLI, ROOT, forge } from "./instalacion-ayudas.js";

const temporal = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const proyecto = () => { const d = temporal("forge-b6-"); writeFileSync(join(d, "package.json"), JSON.stringify({ name: "demo", scripts: { test: "node --test" } })); return d; };
// Eran cinco: `compresion-tokens` se retiró (spec 2026-12-04-limpieza-del-repositorio)
const CUATRO = ["indexar-proyecto", "cache-audit", "effort-router", "sdd-crear-agente"];
const leerSkill = (n) => readFileSync(join(ROOT, "skills", n, "SKILL.md"), "utf8");
const carpetas = readdirSync(join(ROOT, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);

/** Ejecuta `fragua <args>` con el directorio de trabajo `cwd` (sin HOME falso: estos subcomandos no escriben fuera del proyecto). */
function fragua(cwd, ...args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, FORGE_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "" } });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

describe("R001: fuentes conformes", () => {
  test("CA-001-01: ninguna skill lleva comas en allowed-tools y todas pasan la validación estricta del estándar", () => {
    assert.ok(carpetas.length >= 30, `skills encontradas: ${carpetas.length}`);
    for (const n of carpetas) {
      const md = leerSkill(n);
      // `vercel-deploy` la inicia solo la persona: lleva una clave de Claude Code, que lee `skills/` tal cual
      const camposPropios = n === "vercel-deploy" ? ["disable-model-invocation"] : [];
      assert.deepEqual(validarSkill(n, md, { estricto: true, camposPropios }), [], n);
      assert.doesNotMatch(md.split(/\n---\n/)[0], /^allowed-tools:.*,/m, `${n}: allowed-tools con comas`);
    }
  });
});

describe("R002: ninguna skill excluida por el anfitrión", () => {
  test("CA-002-01: SKILLS_SOLO_CLAUDE está vacía y Cursor recibe también las que lo estuvieron", () => {
    assert.deepEqual([...SKILLS_SOLO_CLAUDE], []);
    const cwd = proyecto(), home = temporal("forge-b6-h-");
    const r = forge(cwd, home, "init", "--integracion", "cursor", "--perfil", "completo");
    assert.equal(r.status, 0, r.salida);
    for (const n of CUATRO) assert.ok(existsSync(join(cwd, ".cursor", "skills", n, "SKILL.md")), `falta ${n} en .cursor/skills`);
  });
  test("CA-002-02: no mencionan scripts por ruta de Claude Code y usan la CLI fragua", () => {
    for (const n of CUATRO.filter((x) => x !== "sdd-crear-agente")) assert.doesNotMatch(leerSkill(n), /node guardian\/|claude-hooks|\.claude\/hooks/, n);
    const crear = readFileSync(join(ROOT, "commands", "sdd.crear-agente.md"), "utf8");
    assert.doesNotMatch(crear, /node guardian\/|claude-hooks|\.claude\/hooks/);
    assert.match(leerSkill("indexar-proyecto"), /fragua indice indexar/);
    assert.match(leerSkill("indexar-proyecto"), /fragua indice consultar/);
    assert.match(crear, /fragua memoria consultar/);
  });
  test("CA-002-03: effort-router declara su compatibilidad y la nota de anfitrión ya no excluye skills", () => {
    assert.match(leerSkill("effort-router"), /^compatibility: .*Claude Code/m);
    assert.doesNotMatch(notaDeAnfitrion("/"), /no se instalan\. Tampoco se instalan las skills|Tampoco se instalan las skills/);
  });
  test("CA-002-03b: instalada fuera de Claude Code, effort-router conserva su compatibility sin que la adaptación la vuelva «tu herramienta de código»", () => {
    const cwd = proyecto(), home = temporal("forge-b6-h-");
    const r = forge(cwd, home, "init", "--integracion", "cursor", "--perfil", "completo");
    assert.equal(r.status, 0, r.salida);
    const md = readFileSync(join(cwd, ".cursor", "skills", "effort-router", "SKILL.md"), "utf8");
    assert.match(md, /^compatibility: "Diseñada para Claude Code:/m);
    assert.doesNotMatch(md, /^allowed-tools:/m);
    assert.deepEqual(validarSkill("effort-router", md, { estricto: true }), []);
  });
  test("CA-002-04: sdd.crear-agente usa la cabecera neutral y regenera los agentes de los anfitriones", () => {
    const crear = readFileSync(join(ROOT, "commands", "sdd.crear-agente.md"), "utf8");
    assert.match(crear, /^nivel: /m);
    assert.match(crear, /^herramientas: /m);
    assert.match(crear, /^solo_lectura: /m);
    assert.doesNotMatch(crear, /Registrar en plugin\.json|Edita `\.claude-plugin\/plugin\.json`/);
    assert.match(crear, /generar-anfitriones\.mjs/);
    assert.doesNotMatch(crear, /^model: /m);
  });
});

describe("R003: puerta neutral a los scripts", () => {
  test("CA-003-01: fragua indice indexar escribe el índice del proyecto actual y consultar lo lee", () => {
    const cwd = proyecto();
    mkdirSync(join(cwd, "src"));
    writeFileSync(join(cwd, "src", "auth.js"), "export function login(u) { return u; }\n");
    const a = fragua(cwd, "indice", "indexar");
    assert.equal(a.status, 0, a.salida);
    assert.ok(existsSync(join(cwd, ".sdd", "arquitectura", "ast-index.jsonl")), "índice escrito");
    const c = fragua(cwd, "indice", "consultar", "--buscar", "login");
    assert.equal(c.status, 0, c.salida);
    assert.match(c.salida, /login/);
  });
  test("CA-003-02: fragua memoria consultar lee el índice de memoria del proyecto actual", () => {
    const cwd = proyecto();
    mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
    writeFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl"), JSON.stringify({ agente: "arquitecto", resumen: "decidí usar colas", ts: "2026-12-01T00:00:00Z" }) + "\n");
    const r = fragua(cwd, "memoria", "consultar", "--agente", "arquitecto", "--ultimas", "5");
    assert.equal(r.status, 0, r.salida);
    assert.match(r.salida, /colas/);
  });
  test("CA-003-03: un subcomando desconocido sale con 1 y dice el uso; registrar sigue en pie", () => {
    const cwd = proyecto();
    const a = fragua(cwd, "indice", "borrar");
    assert.equal(a.status, 1);
    assert.match(a.salida, /Uso: fragua indice/);
    const m = fragua(cwd, "memoria", "borrar");
    assert.equal(m.status, 1);
    assert.match(m.salida, /fragua memoria registrar/);
    assert.match(m.salida, /consultar/);
  });
});

describe("R004: adaptador de Claude Code por integración instalada", () => {
  const sinEntorno = (fn) => {
    const g = { a: process.env.CLAUDE_AGENT_NAME, b: process.env.CLAUDE_SESSION_ID };
    delete process.env.CLAUDE_AGENT_NAME; delete process.env.CLAUDE_SESSION_ID;
    try { return fn(); } finally { if (g.a !== undefined) process.env.CLAUDE_AGENT_NAME = g.a; if (g.b !== undefined) process.env.CLAUDE_SESSION_ID = g.b; }
  };
  const conConfig = (yaml, settings = false) => {
    const d = temporal("forge-b6-ad-");
    mkdirSync(join(d, ".sdd"));
    if (yaml !== null) writeFileSync(join(d, ".sdd", "sdd.config.yaml"), yaml);
    if (settings) { mkdirSync(join(d, ".claude")); writeFileSync(join(d, ".claude", "settings.json"), "{}"); }
    return d;
  };
  test("CA-004-01: con integracion claude guardada, disponible aunque no exista settings.json", () => {
    const d = conConfig('instalacion:\n  integracion: "claude"\n  perfil: "esencial"\n');
    assert.equal(sinEntorno(() => new ClaudeCodeAdapter().disponible(d)), true);
  });
  test("CA-004-01b: también con fin de línea CRLF", () => {
    const d = conConfig('instalacion:\r\n  integracion: "claude"\r\n');
    assert.equal(sinEntorno(() => new ClaudeCodeAdapter().disponible(d)), true);
  });
  test("CA-004-02: con otra integración no está disponible aunque exista settings.json; dentro de Claude Code sí", () => {
    const d = conConfig('instalacion:\n  integracion: "cursor"\n', true);
    assert.equal(sinEntorno(() => new ClaudeCodeAdapter().disponible(d)), false);
    process.env.CLAUDE_SESSION_ID = "s1";
    try { assert.equal(new ClaudeCodeAdapter().disponible(d), true); } finally { delete process.env.CLAUDE_SESSION_ID; }
  });
  test("CA-004-03: sin sección instalacion se conserva el comportamiento anterior", () => {
    assert.equal(sinEntorno(() => new ClaudeCodeAdapter().disponible(conConfig("modelos:\n  a: b\n", true))), true);
    assert.equal(sinEntorno(() => new ClaudeCodeAdapter().disponible(conConfig(null, false))), false);
  });
});
