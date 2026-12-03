// @ts-check
/**
 * Spec 2026-12-02-skills-y-comandos-que-no-danan, R003 (hallazgo H10): la configuración que recibe cada proyecto no propone
 * proveedor y habla de niveles, y un proyecto recién instalado sin proveedor no ejecuta nada.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { leerSeccion } from "../core/ciclo/config.js";
import { NIVELES } from "../core/llm-providers/niveles.js";
import { CLI, ROOT, forge } from "./instalacion-ayudas.js";
import { temporal } from "./ayudas/guiones-falsos.js";

const EJEMPLO = readFileSync(join(ROOT, "configuracion-ejemplo", "sdd.config.yaml"), "utf8").replace(/\r\n/g, "\n");
const PROVEEDOR = /anthropic|claude|openai|gpt|gemini|ollama/i;

describe("R003: configuración de ejemplo sin proveedor por defecto", () => {
  test("CA-003-01: ningún comentario presenta un proveedor como valor por defecto o recomendado", () => {
    const malas = EJEMPLO.split("\n").filter((l) => /\bdefault\b|por defecto\)|recomendad|recomendaci[oó]n/i.test(l) && PROVEEDOR.test(l));
    assert.deepEqual(malas, []);
    assert.doesNotMatch(EJEMPLO, /[—-]\s*default\b|\(default\b/i);
    assert.doesNotMatch(EJEMPLO, /Recomendación de /);
  });

  test("CA-003-01: no fija proveedor y asigna los modelos por nivel", () => {
    const llm = leerSeccion(EJEMPLO, "llm");
    assert.equal(llm.provider, undefined);
    assert.ok(/** @type {readonly string[]} */ (NIVELES).includes(llm.model), `llm.model: ${llm.model}`);
    const modelos = [...EJEMPLO.matchAll(/^\s*modelo:\s*([\w.-]+)/gm)].map((m) => m[1]);
    assert.ok(modelos.length >= 14, String(modelos.length));
    assert.deepEqual(modelos.filter((m) => !/** @type {readonly string[]} */ (NIVELES).includes(m)), []);
    assert.deepEqual(EJEMPLO.split("\n").filter((l) => /Recomendado:\s*(opus|sonnet|haiku)/i.test(l)), []);
  });

  test("las claves que lee el motor siguen donde estaban", () => {
    assert.equal(leerSeccion(EJEMPLO, "motor").modo, "ciclo");
    assert.equal(leerSeccion(EJEMPLO, "sandbox").timeout_s, "120");
    assert.equal(leerSeccion(EJEMPLO, "presupuesto").tope_usd, "2.00");
    assert.equal(leerSeccion(EJEMPLO, "llm").cache, "true");
    assert.match(EJEMPLO, /^agentes:/m);
  });

  test("CA-003-02: un proyecto recién instalado, sin proveedor, sale con 12 y no ejecuta tareas", () => {
    const cwd = temporal("fragua-sinprov-"), home = temporal("fragua-sinprov-h-");
    assert.equal(forge(cwd, home, "init").status, 0);
    const tareas = join(cwd, "tareas.json");
    writeFileSync(tareas, JSON.stringify([{ id: "T1", descripcion: "x", agente: "tester" }]));
    const env = { ...process.env, HOME: home, USERPROFILE: home };
    for (const k of Object.keys(env)) if (/_API_KEY$|LLM_PROVIDER$|^OLLAMA_|BASE_URL$/.test(k)) delete env[k];
    const r = spawnSync(process.execPath, [CLI, "run", "--tasks", tareas], { cwd, env, encoding: "utf8", timeout: 120_000 });
    assert.equal(r.status, 12, `${r.stdout}${r.stderr}`);
  });

  test("CA-003-03: el registro de agentes no anuncia un proveedor de reserva", () => {
    const cabecera = readFileSync(join(ROOT, "core", "agent-registry.js"), "utf8").split("*/")[0];
    assert.doesNotMatch(cabecera, /fallback:\s*\w/i);
    assert.match(cabecera, /se detiene/i);
  });
});
