/**
 * AY-09 — Los reintentos se deciden por el estado del error (o el código de red), no por una palabra
 * del mensaje. Ningún caso llama a un proveedor real: el `fetch` se inyecta.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { esReintentable } from "../core/agent-registry.js";
import { OllamaProvider } from "../core/llm-providers/ollama-provider.js";

describe("AY-09: reintento por estado", () => {
  test("«demasiadas peticiones» sin la palabra en el texto se reintenta", () => {
    const err = Object.assign(new Error("Too Many Requests"), { status: 429 });
    assert.equal(esReintentable(err), true);
  });

  test("5xx de servidor se reintenta; 400 y 401 no", () => {
    for (const s of [500, 502, 503, 504, 529]) assert.equal(esReintentable(Object.assign(new Error("x"), { status: s })), true, String(s));
    for (const s of [400, 401, 403, 404]) assert.equal(esReintentable(Object.assign(new Error("x"), { status: s })), false, String(s));
  });

  test("un mensaje que menciona 429 o «rate limit» sin estado no se reintenta", () => {
    assert.equal(esReintentable(new Error("el documento habla de 429 y rate limit")), false);
    assert.equal(esReintentable(Object.assign(new Error("rate limit 503"), { status: 400 })), false);
  });

  test("errores de red se conservan por su código (también en `cause`)", () => {
    assert.equal(esReintentable(Object.assign(new Error("socket"), { code: "ECONNRESET" })), true);
    const fetchFallido = new TypeError("fetch failed", { cause: Object.assign(new Error("x"), { code: "ENOTFOUND" }) });
    assert.equal(esReintentable(fetchFallido), true);
    assert.equal(esReintentable(Object.assign(new Error("x"), { code: "ENOENT" })), false);
  });

  test("Ollama pone el estado en el error", async () => {
    const p = new OllamaProvider({ baseUrl: "http://127.0.0.1:1", model: "m" });
    const llamar = globalThis.fetch;
    globalThis.fetch = async () => new Response("ocupado", { status: 503 });
    try {
      await assert.rejects(p.complete({ systemPrompt: "s", userPrompt: "u", maxTokens: 5 }), (e) => e.status === 503);
    } finally {
      globalThis.fetch = llamar;
    }
  });
});
