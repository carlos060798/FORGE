// @ts-check
/**
 * Spec 2026-11-29-guardian-autonomo (borrador; ADR-39 en propuesta), tarea T10, CA-A10 y decisión D4 (PROPUESTA pendiente del
 * dueño): cuando las fuentes de identidad del agente discrepan (FRAGUA_AGENTE, FORGE_AGENTE, CLAUDE_AGENT_NAME, `--agente`),
 * se aplica la más restrictiva: si CUALQUIERA nombra a un agente de solo lectura, rigen sus guardas.
 *
 * Qué regla vigente cambia: antes, ante FRAGUA_AGENTE y FORGE_AGENTE distintas no había identidad (guardas desactivadas), y si
 * FRAGUA_AGENTE traía otro nombre, mandaba sobre CLAUDE_AGENT_NAME aunque este fuera de solo lectura. `agenteActivo()` NO cambia
 * (lo usan el registro de actor y la memoria); cambia solo la decisión de «¿rigen las guardas de solo lectura?» del guardián.
 * Si el dueño rechaza D4, se revierte el commit de esta tarea.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HOOK = join(RAIZ, "guardian", "pre-tool-guard.js");
const VARIABLES = ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN"];

/** @type {string} */ let proyecto;
before(() => {
  proyecto = mkdtempSync(join(tmpdir(), "fragua-id-"));
  mkdirSync(join(proyecto, "src"), { recursive: true });
  writeFileSync(join(proyecto, "package.json"), "{}");
});
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Corre el hook con solo las variables de identidad indicadas */
function hook(/** @type {any} */ evento, /** @type {Record<string,string>} */ identidad = {}) {
  const env = /** @type {Record<string,string|undefined>} */ ({ ...process.env, CLAUDE_PROJECT_DIR: proyecto });
  for (const v of VARIABLES) delete env[v];
  Object.assign(env, identidad);
  const r = spawnSync(process.execPath, [HOOK], { cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: /** @type {any} */ (env) });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}
const instalar = { tool_name: "Bash", tool_input: { command: "npm install left-pad" } };
const escribir = { tool_name: "Write", tool_input: { file_path: join("src", "a.js"), content: "x" } };

describe("T10, D4 (propuesta): ante discrepancia de identidades rige la más restrictiva", () => {
  test("control: sin identidad, npm install pasa (las guardas por agente están desactivadas)", () => {
    assert.equal(hook(instalar).codigo, 0);
  });

  test("control: un solo agente de solo lectura bloquea npm install, y un agente que escribe no", () => {
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "revisor" }).codigo, 2);
    assert.equal(hook(instalar, { CLAUDE_AGENT_NAME: "revisor" }).codigo, 2);
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "implementador" }).codigo, 0);
  });

  test("FRAGUA_AGENTE y FORGE_AGENTE distintas, una de ellas de solo lectura: rigen las guardas (antes quedaban desactivadas)", () => {
    const r = hook(instalar, { FRAGUA_AGENTE: "revisor", FORGE_AGENTE: "implementador" });
    assert.equal(r.codigo, 2, r.stderr);
    const r2 = hook(instalar, { FRAGUA_AGENTE: "implementador", FORGE_AGENTE: "revisor" });
    assert.equal(r2.codigo, 2, r2.stderr);
  });

  test("FRAGUA_AGENTE con otro nombre ya no esconde a CLAUDE_AGENT_NAME de solo lectura", () => {
    const r = hook(escribir, { FRAGUA_AGENTE: "implementador", CLAUDE_AGENT_NAME: "revisor" });
    assert.equal(r.codigo, 2, r.stderr);
    assert.match(r.stderr, /solo puede leer/);
    const r2 = hook(instalar, { FRAGUA_AGENTE: "implementador", CLAUDE_AGENT_NAME: "revisor" });
    assert.equal(r2.codigo, 2, r2.stderr);
  });

  test("con otra capitalización o prefijo plugin: sigue siendo el mismo agente de solo lectura", () => {
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "plugin:revisor", FORGE_AGENTE: "implementador" }).codigo, 2);
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "Revisor", CLAUDE_AGENT_NAME: "implementador" }).codigo, 2);
  });

  test("dos identidades que escriben y discrepan no se endurecen: no hay nada que restringir", () => {
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "implementador", FORGE_AGENTE: "tester" }).codigo, 0);
    assert.equal(hook(escribir, { FRAGUA_AGENTE: "implementador", CLAUDE_AGENT_NAME: "tester" }).codigo, 0);
  });

  test("la misma identidad en las tres fuentes se comporta como una sola", () => {
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "revisor", FORGE_AGENTE: "revisor", CLAUDE_AGENT_NAME: "revisor" }).codigo, 2);
  });

  test("no debilita nada: un agente de solo lectura sigue bloqueado aunque otra fuente venga vacía", () => {
    assert.equal(hook(instalar, { FRAGUA_AGENTE: "", CLAUDE_AGENT_NAME: "revisor" }).codigo, 2);
  });
});

describe("AG-01: sin identidad, el aviso nombra las tres vías", () => {
  test("al escribir sin identidad avisa de FRAGUA_AGENTE, CLAUDE_AGENT_NAME y --agente", () => {
    const r = hook(escribir);
    assert.equal(r.codigo, 0, r.stderr);
    assert.match(r.stderr, /FRAGUA_AGENTE/);
    assert.match(r.stderr, /CLAUDE_AGENT_NAME/);
    assert.match(r.stderr, /--agente/);
  });
});

describe("la misma regla por el punto de entrada autónomo (--agente)", () => {
  test("--agente revisor con FRAGUA_AGENTE=implementador en el entorno aplica las guardas de solo lectura (ya no se bloquea todo por discrepar)", async () => {
    const { instalarGuardianAutonomo } = await import("../core/instalacion/guardian-autonomo.js");
    const p = mkdtempSync(join(tmpdir(), "fragua-id-aut-"));
    try {
      writeFileSync(join(p, "package.json"), "{}");
      instalarGuardianAutonomo({ proyecto: p, anfitriones: ["codex"], memoria: false, version: "9.9.9" });
      const entrada = join(p, ".fragua", "guardian", "entrada.js");
      const correr = (/** @type {string} */ orden) => {
        const env = /** @type {any} */ ({ ...process.env, FRAGUA_AGENTE: "implementador" });
        delete env.FORGE_AGENTE; delete env.CLAUDE_AGENT_NAME;
        const r = spawnSync(process.execPath, [entrada, "--anfitrion", "codex", "--agente", "revisor"], { cwd: p, input: JSON.stringify({ tool_name: "Bash", tool_input: { command: orden } }), encoding: "utf8", env, timeout: 60_000 });
        return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
      };
      assert.equal(correr("echo hola").codigo, 0, "lo benigno pasa: la discrepancia no bloquea todo");
      const r = correr("npm install left-pad");
      assert.equal(r.codigo, 2, r.stderr);
      assert.match(r.stderr, /solo puede leer|solo lectura/i);
    } finally { rmSync(p, { recursive: true, force: true }); }
  });

  // Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2: identidad neutral sin perder ninguna declarada
  const correrAutonomo = async (/** @type {string[]} */ extra, /** @type {Record<string,string>} */ identidad, /** @type {string} */ orden) => {
    const { instalarGuardianAutonomo } = await import("../core/instalacion/guardian-autonomo.js");
    const p = mkdtempSync(join(tmpdir(), "fragua-id-neutral-"));
    try {
      writeFileSync(join(p, "package.json"), "{}");
      instalarGuardianAutonomo({ proyecto: p, anfitriones: ["codex"], memoria: false, version: "9.9.9" });
      const entrada = join(p, ".fragua", "guardian", "entrada.js");
      const env = /** @type {any} */ ({ ...process.env });
      for (const v of VARIABLES) delete env[v];
      Object.assign(env, identidad);
      const r = spawnSync(process.execPath, [entrada, "--anfitrion", "codex", ...extra], { cwd: p, input: JSON.stringify({ tool_name: "Bash", tool_input: { command: orden } }), encoding: "utf8", env, timeout: 60_000 });
      return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
    } finally { rmSync(p, { recursive: true, force: true }); }
  };

  test("--agente que escribe no pisa un CLAUDE_AGENT_NAME de solo lectura (antes se sobrescribía y la guarda se perdía)", async () => {
    const r = await correrAutonomo(["--agente", "implementador"], { CLAUDE_AGENT_NAME: "revisor" }, "npm install left-pad");
    assert.equal(r.codigo, 2, r.stderr);
  });

  test("--agente que escribe no pisa un FRAGUA_AGENTE de solo lectura", async () => {
    const r = await correrAutonomo(["--agente", "implementador"], { FRAGUA_AGENTE: "revisor" }, "npm install left-pad");
    assert.equal(r.codigo, 2, r.stderr);
  });

  test("--agente de solo lectura sin otra identidad en el entorno bloquea (entra como identidad neutral)", async () => {
    const r = await correrAutonomo(["--agente", "revisor"], {}, "npm install left-pad");
    assert.equal(r.codigo, 2, r.stderr);
    assert.equal((await correrAutonomo(["--agente", "implementador"], {}, "npm install left-pad")).codigo, 0);
  });
});

describe("identidad neutral: agenteActivo e identidadesDelAgente", () => {
  test("FRAGUA_AGENTE manda sobre CLAUDE_AGENT_NAME en agenteActivo, y las dos cuentan para la regla restrictiva", async () => {
    const { agenteActivo, identidadesDelAgente } = await import("../guardian/shared/entorno.js");
    assert.equal(agenteActivo({ FRAGUA_AGENTE: "a", CLAUDE_AGENT_NAME: "b" }), "a");
    assert.deepEqual(identidadesDelAgente({ FRAGUA_AGENTE: "a", CLAUDE_AGENT_NAME: "b", FRAGUA_AGENTE_ARGUMENTO: "c" }), ["a", "b", "c"]);
  });
});
