// @ts-check
/**
 * Tests de integración — instalación completa de FORGE (SPEC-004)
 *
 * Qué verifica:
 *  1. CLI arranca y reporta la versión correcta
 *  2. ui/server.js existe y tiene la estructura mínima
 *  3. model-registry.js resuelve providers correctamente
 *  4. presets/ existen y tienen los campos clave
 *  5. package.json incluye ui/ en files[]
 *  6. forge doctor no explota (smoke test del proceso)
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execSync } from "node:child_process";
import { PAQUETE } from "../core/nombres.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

// Convierte una ruta absoluta a URL file:// para import dinámico en Windows
function toFileUrl(absPath) {
  return pathToFileURL(absPath).href;
}

// ─── CLI ──────────────────────────────────────────────────────────────────────

describe("CLI — forge --version", () => {
  test("reporta versión 5.0.0-beta.1", () => {
    const out = execSync(`node ${join(ROOT, "cli", "index.js")} --version`, { encoding: "utf8" }).trim();
    assert.equal(out, "5.0.0-beta.1");
  });

  test("--help menciona 'forge ui'", () => {
    const out = execSync(`node ${join(ROOT, "cli", "index.js")} --help`, { encoding: "utf8" });
    assert.ok(/(forge|fragua) ui/.test(out), "la orden ui no aparece en --help");
  });

  test("--help menciona '--preset'", () => {
    const out = execSync(`node ${join(ROOT, "cli", "index.js")} --help`, { encoding: "utf8" });
    assert.ok(out.includes("--preset") || out.includes("preset"), "--preset no aparece en --help");
  });
});

// ─── Dashboard UI ─────────────────────────────────────────────────────────────

describe("ui/ — archivos del dashboard", () => {
  const UI = join(ROOT, "ui");

  test("ui/server.js existe", () => {
    assert.ok(existsSync(join(UI, "server.js")), "ui/server.js no existe");
  });

  test("ui/index.html existe", () => {
    assert.ok(existsSync(join(UI, "index.html")), "ui/index.html no existe");
  });

  test("ui/src/pipeline.js existe", () => {
    assert.ok(existsSync(join(UI, "src", "pipeline.js")), "ui/src/pipeline.js no existe");
  });

  test("ui/src/tasks.js existe", () => {
    assert.ok(existsSync(join(UI, "src", "tasks.js")), "ui/src/tasks.js no existe");
  });

  test("ui/src/verify.js existe", () => {
    assert.ok(existsSync(join(UI, "src", "verify.js")), "ui/src/verify.js no existe");
  });

  test("ui/server.js exporta startServer", () => {
    const src = readFileSync(join(UI, "server.js"), "utf8");
    assert.ok(src.includes("export function startServer"), "startServer no exportado");
  });

  test("ui/server.js solo escucha en 127.0.0.1 (loopback)", () => {
    const src = readFileSync(join(UI, "server.js"), "utf8");
    assert.ok(src.includes("127.0.0.1"), "servidor no vinculado a loopback");
    assert.ok(!src.includes('"0.0.0.0"'), "servidor vinculado a 0.0.0.0 — inseguro");
  });
});

// ─── model-registry ───────────────────────────────────────────────────────────
// Spec 2026-12-03-hooks-y-guardian-neutrales (R005): el registro del guardián solo da un nivel neutral a la observabilidad; no
// nombra proveedores ni prefiere a Anthropic (antes: «anthropic siempre disponible», «agentes críticos siempre resuelven a anthropic»).

describe("guardian/model-registry.js", () => {
  const registryPath = join(ROOT, "guardian", "model-registry.js");

  test("archivo existe", () => {
    assert.ok(existsSync(registryPath));
  });

  test("exporta resolveForAgent, agentToTier y NIVELES (y ya no resolveProvider, resolveModel ni getAvailableProviders)", async () => {
    const mod = await import(toFileUrl(registryPath));
    assert.ok(typeof mod.resolveForAgent === "function");
    assert.ok(typeof mod.agentToTier === "function");
    assert.deepEqual([...mod.NIVELES], ["alto", "medio", "economico"]);
    for (const quitada of ["resolveProvider", "resolveModel", "getAvailableProviders"]) assert.equal(mod[quitada], undefined, quitada);
  });

  test("los agentes críticos piden el nivel alto, sin proveedor", async () => {
    const { resolveForAgent } = await import(toFileUrl(registryPath));
    for (const agente of ["arquitecto", "critico", "revisor", "seguridad", "asesor-datos"]) {
      assert.deepEqual(resolveForAgent(agente), { provider: null, tier: "alto" }, agente);
    }
  });

  test("resolveForAgent devuelve provider (null) y tier neutral", async () => {
    const { resolveForAgent } = await import(toFileUrl(registryPath));
    const result = resolveForAgent("tester");
    assert.equal(result.provider, null, "el guardián no sabe qué proveedor llama al modelo");
    assert.equal(result.tier, "medio");
  });

  test("el resultado no depende de las claves del entorno", async () => {
    const guardadas = { openai: process.env.OPENAI_API_KEY, google: process.env.GOOGLE_API_KEY, gemini: process.env.GEMINI_API_KEY };
    try {
      const { resolveForAgent } = await import(toFileUrl(registryPath));
      const sin = resolveForAgent("tester");
      process.env.OPENAI_API_KEY = "x"; process.env.GEMINI_API_KEY = "y";
      assert.deepEqual(resolveForAgent("tester"), sin);
    } finally {
      for (const [k, v] of [["OPENAI_API_KEY", guardadas.openai], ["GOOGLE_API_KEY", guardadas.google], ["GEMINI_API_KEY", guardadas.gemini]]) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    }
  });
});

// ─── Presets ─────────────────────────────────────────────────────────────────

describe("presets/ — configuraciones", () => {
  const PRESETS_DIR = join(ROOT, "presets");
  const PRESETS     = ["lean", "startup", "enterprise"];

  for (const name of PRESETS) {
    test(`${name}.yaml existe`, () => {
      assert.ok(existsSync(join(PRESETS_DIR, `${name}.yaml`)),
        `presets/${name}.yaml no existe`);
    });

    test(`${name}.yaml contiene 'agentes:'`, () => {
      const content = readFileSync(join(PRESETS_DIR, `${name}.yaml`), "utf8");
      assert.ok(content.includes("agentes:"),
        `presets/${name}.yaml no tiene sección agentes:`);
    });
  }
});

// ─── package.json ─────────────────────────────────────────────────────────────

describe("package.json — manifiesto del paquete", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

  test("name es el del paquete (core/nombres.js)", () => {
    assert.equal(pkg.name, PAQUETE);
  });

  test("version es 5.0.0-beta.1", () => {
    assert.equal(pkg.version, "5.0.0-beta.1");
  });

  test("bin incluye 'fragua' (nombre nuevo) y apunta al mismo CLI que 'forge'", () => {
    assert.ok(pkg.bin?.fragua, "bin.fragua no definido");
    assert.equal(pkg.bin.fragua, pkg.bin.forge);
  });

  test("bin incluye 'forge'", () => {
    assert.ok(pkg.bin?.forge, "bin.forge no definido");
  });

  test("bin incluye 'sdd-es' (compatibilidad)", () => {
    assert.ok(pkg.bin?.["sdd-es"], "bin.sdd-es no definido");
  });

  test("files[] incluye ui/", () => {
    assert.ok(pkg.files?.includes("ui/"),
      "ui/ no está en package.json#files — no se publicará el dashboard");
  });

  test("files[] incluye guardian/", () => {
    assert.ok(pkg.files?.includes("guardian/"),
      "guardian/ no está en package.json#files");
  });

  test("engines.node >= 20", () => {
    assert.ok(pkg.engines?.node?.includes("20"),
      "engines.node no especifica >= 20");
  });
});
