// @ts-check
/**
 * Aviso del equipo de producto (2026-12-04): `leerConfigLlm` dejaba el comentario de final de línea pegado al valor
 * (`model: medio   # nivel` llegaba como «medio   # nivel»).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { leerConfigLlm } from "../core/llm-providers/index.js";

function conConfig(/** @type {string} */ yaml) {
  const d = mkdtempSync(join(tmpdir(), "fragua-llm-"));
  try {
    mkdirSync(join(d, ".sdd"));
    writeFileSync(join(d, ".sdd", "sdd.config.yaml"), yaml);
    return leerConfigLlm(d);
  } finally { rmSync(d, { recursive: true, force: true }); }
}

test("el comentario de final de línea no forma parte del valor", () => {
  const c = conConfig("llm:\n  provider: openai   # el de la empresa\n  model: medio # nivel neutral\r\n  cache: false\t# sin caché\n");
  assert.deepEqual(c, { provider: "openai", model: "medio", cache: "false" });
});

test("una almohadilla dentro de comillas o pegada al texto se conserva", () => {
  const c = conConfig("llm:\n  model: \"mi#modelo\"  # comentario\n  base_url: 'http://h/a#b'\n  otro: a#b\n");
  assert.deepEqual(c, { model: "mi#modelo", base_url: "http://h/a#b", otro: "a#b" });
});

test("una clave cuyo valor es solo un comentario no se define", () => {
  const c = conConfig("llm:\n  model: # pendiente de elegir\n  provider: ollama\n");
  assert.deepEqual(c, { provider: "ollama" });
});
