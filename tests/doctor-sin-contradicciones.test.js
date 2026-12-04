// @ts-check
/**
 * Spec 2026-12-06-diagnostico-sin-contradicciones: lo que ve en `doctor` quien acaba de instalar.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { CLI } from "./instalacion-ayudas.js";

const SIN_PROVEEDOR = ["FRAGUA_LLM_PROVIDER", "FORGE_LLM_PROVIDER", "ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OLLAMA_BASE_URL", "FORGE_HOME"];

function entorno() {
  const home = mkdtempSync(join(tmpdir(), "fragua-diag-h-"));
  /** @type {NodeJS.ProcessEnv} */ const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, DOCKER_HOST: "tcp://127.0.0.1:1" };
  for (const v of SIN_PROVEEDOR) delete env[v];
  return env;
}
const ejecutar = (/** @type {string} */ cwd, /** @type {string[]} */ args, env = entorno()) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", input: "", timeout: 150_000 });
  return (r.stdout ?? "") + (r.stderr ?? "");
};
const proyecto = () => mkdtempSync(join(tmpdir(), "fragua-diag-"));

describe("doctor recién instalado", () => {
  let salida = "";
  before(() => {
    const cwd = proyecto(), env = entorno();
    ejecutar(cwd, ["init"], env);
    salida = ejecutar(cwd, ["doctor"], env);
  });

  test("CA-001-01: sin proveedor, un único aviso y ninguna marca de correcto sobre él", () => {
    const avisos = salida.split("\n").filter((l) => /⚠/.test(l) && /proveedor/i.test(l));
    assert.equal(avisos.length, 1, avisos.join("\n"));
    assert.match(avisos[0], /Ningún proveedor configurado/);
    assert.doesNotMatch(salida, /Proveedor\s*:/);
    assert.doesNotMatch(salida, /no usa clave en el entorno/);
  });

  test("CA-001-02: el aviso no mezcla idiomas", () => {
    assert.doesNotMatch(salida, /No model provider|Pick one|does not pick a provider/);
  });

  test("CA-001-03: no dice que falte el archivo de instrucciones que la instalación creó", () => {
    assert.doesNotMatch(salida, /CLAUDE\.md[^\n]*no encontrado/i);
    assert.doesNotMatch(salida, /CLAUDE\.md[^\n]*no existe/i);
    assert.match(salida, /CLAUDE\.md: ✅ sección/);
  });

  test("CA-001-04: sin modo declarado no lista los requisitos del siguiente, y dice cómo pedirlos", () => {
    assert.match(salida, /Modo: personal/);
    assert.doesNotMatch(salida, /\[falta\]|\[existe\]/);
    assert.match(salida, /fragua doctor --siguiente-modo/);
  });
});

describe("la lista y el archivo opcional siguen a mano", () => {
  const conConfig = (/** @type {string} */ yaml) => {
    const cwd = proyecto();
    mkdirSync(join(cwd, ".sdd"));
    writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), yaml);
    return cwd;
  };

  test("CA-001-05: pidiéndola, se muestra", () => {
    assert.match(ejecutar(conConfig("agentes: {}\n"), ["doctor", "--siguiente-modo"]), /Para pasar a «MVP serio»[\s\S]*\[falta\]/);
  });

  test("CA-001-05: con el modo declarado, se muestra sin pedirla", () => {
    assert.match(ejecutar(conConfig("modo:\n  riesgo: personal\n"), ["doctor"]), /Para pasar a «MVP serio»[\s\S]*\[falta\]/);
  });

  test("CA-001-03: el archivo opcional se audita con su ruta cuando existe", () => {
    const cwd = conConfig("agentes: {}\n");
    mkdirSync(join(cwd, ".claude"));
    writeFileSync(join(cwd, ".claude", "CLAUDE.md"), "x".repeat(10));
    assert.match(ejecutar(cwd, ["doctor"]), /\.claude\/CLAUDE\.md: 10 chars/);
  });
});
