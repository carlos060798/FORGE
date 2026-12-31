// @ts-check
/** Spec 2026-12-28-beta4-tanda-3, CA-001-04 a 07 (M14, decisión D3). Proveedor y programa falsos: no gasta nada. */

import "./helpers-sin-residuos.js";
import { test, describe, mock } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { LlmAgentAdapter } from "../core/agent-registry.js";
import { SuscripcionClaudeProvider } from "../core/llm-providers/index.js";
import { consumoDeHoy } from "../core/llm-providers/consumo-suscripcion.js";
import { permitirSuscripcion } from "../core/llm-providers/permiso-suscripcion.js";

const tmp = () => mkdtempSync(join(tmpdir(), "tiempo-"));
const DEF = (/** @type {any} */ extra = {}) => /** @type {any} */ ({ name: "x", systemPrompt: "s", model: "sonnet", ...extra });

/** @param {boolean} suscripcion @param {(p: any) => Promise<any>} [responder] */
function proveedor(suscripcion, responder) {
  const llamadas = /** @type {any[]} */ ([]);
  const colgado = (/** @type {any} */ p) => new Promise((_, no) => p.signal.addEventListener("abort", () => no(new Error("abortada"))));
  return { llamadas, p: /** @type {any} */ ({ nombre: suscripcion ? "suscripcion-claude" : "anthropic", esSuscripcion: suscripcion, resolveModelId: () => "m",
    complete: (/** @type {any} */ p) => { llamadas.push(p); return (responder ?? colgado)(p); } }) };
}

const conConfig = (/** @type {string} */ yaml) => { const d = tmp(); mkdirSync(join(d, ".sdd")); writeFileSync(join(d, ".sdd", "sdd.config.yaml"), yaml); return d; };

describe("CA-001-04 — 600 s por defecto con suscripción", () => {
  test("600 s; con clave, 120 s; y llm.timeout_s manda", () => {
    const de = (/** @type {boolean} */ s, /** @type {string} */ cwd) => new LlmAgentAdapter(DEF(), undefined, undefined, cwd, proveedor(s).p).globalTimeoutMs;
    assert.equal(de(true, tmp()), 600_000);
    assert.equal(de(false, tmp()), 120_000);
    assert.equal(de(true, conConfig("llm:\n  timeout_s: 90\n")), 90_000);
  });

  test("una llamada que tarda 200 s termina", async () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      const { p, llamadas } = proveedor(true, (peticion) => new Promise((ok, no) => {
        setTimeout(() => ok({ output: "listo" }), 200_000);
        peticion.signal.addEventListener("abort", () => no(new Error("abortada")));
      }));
      const r = new LlmAgentAdapter(DEF(), undefined, undefined, tmp(), p).execute({ userPrompt: "u" });
      mock.timers.tick(200_000);
      assert.equal((await r).ok, true);
      assert.equal(llamadas[0].tiempoMs, 600_000, "el programa sabe cuánto se le espera");
    } finally { mock.timers.reset(); }
  });
});

describe("CA-001-05 y CA-001-07 — sin reintento y con el ajuste en el error", () => {
  test("con suscripción, un solo intento", async () => {
    const { p, llamadas } = proveedor(true);
    const r = await new LlmAgentAdapter(DEF({ timeout_ms: 30 }), undefined, undefined, tmp(), p).execute({ userPrompt: "u" });
    assert.equal(llamadas.length, 1);
    assert.equal(r.intentosCancelados, 1);
    assert.match(String(r.error), /llm\.timeout_s/);
  });

  test("con clave se sigue reintentando una vez, y el error también nombra el ajuste", async () => {
    const { p, llamadas } = proveedor(false);
    const r = await new LlmAgentAdapter(DEF({ timeout_ms: 30 }), "k", undefined, tmp(), p).execute({ userPrompt: "u" });
    assert.equal(llamadas.length, 2);
    assert.match(String(r.error), /llm\.timeout_s/);
  });
});

describe("CA-001-06 — lo cortado cuenta en el tope del día", () => {
  const preparar = (/** @type {string} */ guion, /** @type {any} */ o = {}) => {
    const cwd = tmp();
    const casa = tmp();
    const fuera = tmp();
    const ruta = join(fuera, "programa.mjs");
    writeFileSync(ruta, guion);
    const env = { ...process.env, FRAGUA_HOME: casa, FRAGUA_CLAUDE_BIN: ruta };
    permitirSuscripcion(cwd, "suscripcion-claude", env);
    return { cwd, env, p: new SuscripcionClaudeProvider({ cwd, env, ...o }) };
  };
  const COLGADO = "setInterval(() => {}, 1000);\n";
  const peticion = { model: "medio", systemPrompt: "s".repeat(300), userPrompt: "u".repeat(300) };

  test("cancelada por quien llama: una llamada y los tokens estimados de lo enviado", async () => {
    const { p, cwd, env } = preparar(COLGADO);
    await assert.rejects(p.complete({ ...peticion, signal: AbortSignal.timeout(400) }));
    const c = consumoDeHoy(cwd, env);
    assert.equal(c.llamadas, 1);
    assert.equal(c.tokens, 200);
  });

  test("cortada por el tiempo propio del programa: igual, y el error nombra el ajuste", async () => {
    const { p, cwd, env } = preparar(COLGADO, { tiempoMaxMs: 300 });
    await assert.rejects(p.complete(peticion), /llm\.timeout_s/);
    assert.equal(consumoDeHoy(cwd, env).tokens, 200);
  });

  test("el tiempo que pide quien llama alarga el corte propio", async () => {
    const { p } = preparar("setTimeout(() => process.stdout.write(JSON.stringify({ result: 'listo' })), 900);\n", { tiempoMaxMs: 300 });
    assert.equal((await p.complete({ ...peticion, tiempoMs: 20_000 })).output, "listo");
  });
});
