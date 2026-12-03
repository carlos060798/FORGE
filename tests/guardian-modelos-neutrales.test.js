// @ts-check
/**
 * Spec 2026-12-03-hooks-y-guardian-neutrales (borrador), requisitos 005 y 006: ni el guardián ni el motor prefieren en silencio a un
 * proveedor de modelos. Niveles neutrales en el registro del guardián, precios derivados de `core/precios.js`, `session-budget`
 * sin proveedor preferido y orden de credenciales declarado. Sin modelos ni claves (proveedor `stub` o ninguno).
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { tablaPorToken, precioMasCaro } from "../core/precios.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");
/** Sin comentarios (línea y bloque), para buscar solo en el código */
const sinComentarios = (/** @type {string} */ t) => t.replace(/\/\*[\s\S]*?\*\//g, "").split(/\r?\n/).map((l) => l.replace(/(^|\s)\/\/.*$/, "$1")).join("\n");

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-mod-")); });
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

describe("R005: model-registry sin proveedor preferido (CA-005-01, CA-005-06)", () => {
  test("no nombra proveedores ni identificadores de modelo ni conserva la preferencia por Anthropic", () => {
    const t = sinComentarios(leer("guardian/model-registry.js"));
    assert.doesNotMatch(t, /anthropic|openai|google|gemini|claude|gpt|opus|sonnet|haiku/i);
    assert.doesNotMatch(leer("guardian/model-registry.js"), /ANTHROPIC_ONLY_AGENTS|garantizado/i);
  });

  test("resolveForAgent devuelve niveles neutrales y provider null", async () => {
    const m = await import(pathToFileURL(join(RAIZ, "guardian", "model-registry.js")).href);
    for (const [agente, nivel] of [["arquitecto", "alto"], ["revisor", "alto"], ["seguridad", "alto"], ["documentador", "medio"], ["tester", "medio"], ["main", "medio"], [null, "medio"], [undefined, "medio"]]) {
      const r = m.resolveForAgent(agente);
      assert.equal(r.tier, nivel, String(agente));
      assert.equal(r.provider, null, String(agente));
    }
    assert.deepEqual([...m.NIVELES], ["alto", "medio", "economico"]);
    for (const quitada of ["resolveProvider", "resolveModel", "getAvailableProviders"]) assert.equal(m[quitada], undefined, `${quitada} ya no existe`);
  });

  test("el nivel de cada agente es el `nivel:` de su definición en agents/*.md", async () => {
    const m = await import(pathToFileURL(join(RAIZ, "guardian", "model-registry.js")).href);
    const agentes = readdirSync(join(RAIZ, "agents")).filter((f) => f.endsWith(".md"));
    assert.ok(agentes.length > 0);
    for (const f of agentes) {
      const nivel = /^nivel:\s*(\w+)\s*$/m.exec(readFileSync(join(RAIZ, "agents", f), "utf8"))?.[1];
      assert.ok(nivel, `${f} no declara nivel`);
      assert.equal(m.resolveForAgent(f.replace(/\.md$/, "")).tier, nivel, f);
    }
  });

  test("CA-005-06: solo agent-memory.js importa model-registry.js (observabilidad); ningún módulo de core/ ni de cli/ lo usa", () => {
    /** @type {string[]} */ const usan = [];
    const recorrer = (/** @type {string} */ dir) => {
      for (const e of readdirSync(dir)) {
        if (e === "node_modules" || e === ".git" || e === "tests") continue;
        const p = join(dir, e);
        if (statSync(p).isDirectory()) recorrer(p);
        else if (/\.(m?js|cjs)$/.test(e) && /model-registry/.test(sinComentarios(readFileSync(p, "utf8")))) usan.push(relative(RAIZ, p).split("\\").join("/"));
      }
    };
    for (const d of ["core", "cli", "guardian", "claude-hooks", "scripts", "ui"]) recorrer(join(RAIZ, d));
    const permitidos = new Set(["guardian/agent-memory.js", "guardian/model-registry.js", "claude-hooks/model-registry.js", "core/evidencia/guardian-reglas.js"]);
    assert.deepEqual(usan.filter((u) => !permitidos.has(u)), [], "otro módulo usa model-registry.js");
  });

  test("el registro de consumo escribe effort_level neutral y provider null", () => {
    const dir = join(base, "mem");
    mkdirSync(join(dir, "src"), { recursive: true });
    const env = { ...process.env, CLAUDE_AGENT_NAME: "arquitecto" };
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE"]) delete env[k];
    const r = spawnSync(process.execPath, [join(RAIZ, "guardian", "agent-memory.js")], { cwd: dir, input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: "src/a.js", content: "export const a = 1;\n" } }), encoding: "utf8", timeout: 60_000, env });
    assert.equal(r.status, 0, r.stderr);
    const linea = JSON.parse(readFileSync(join(dir, ".sdd", "observabilidad", "consumo.jsonl"), "utf8").trim().split("\n")[0]);
    assert.equal(linea.provider, null);
    assert.equal(linea.effort_level, "alto");
  });

  test("CA-005-07: ui/server.js no inventa un proveedor", () => {
    assert.doesNotMatch(sinComentarios(leer("ui/server.js")), /provider:\s*e\.provider\s*\|\|\s*["']anthropic["']/);
  });
});

describe("R005: precios del guardián derivados de core/precios.js (CA-005-02 a CA-005-04)", () => {
  test("context-manager.js no lleva identificadores de modelo ni precios escritos a mano", () => {
    const t = sinComentarios(leer("guardian/context-manager.js"));
    assert.doesNotMatch(t, /claude-|gpt-|gemini-|PRECIOS_POR_MODELO\s*=\s*\{/);
    assert.doesNotMatch(t, /\/\s*1_000_000/);
    assert.match(t, /precios-guardian\.js/);
  });

  test("la tabla neutral coincide con core/precios.js, en los dos sentidos y en entrada y salida", async () => {
    const g = await import(pathToFileURL(join(RAIZ, "guardian", "shared", "precios-guardian.js")).href);
    /** @type {Record<string, { input: number, output: number }>} */ const esperada = {};
    for (const tabla of Object.values(tablaPorToken())) for (const [id, p] of Object.entries(tabla)) {
      const previo = esperada[id];
      esperada[id] = previo ? { input: Math.max(previo.input, p.input), output: Math.max(previo.output, p.output) } : p;
    }
    assert.deepEqual(Object.keys(g.PRECIOS_POR_MODELO).sort(), Object.keys(esperada).sort());
    for (const [id, p] of Object.entries(esperada)) {
      assert.ok(Math.abs(g.PRECIOS_POR_MODELO[id].input - p.input) < 1e-15, `${id} entrada`);
      assert.ok(Math.abs(g.PRECIOS_POR_MODELO[id].output - p.output) < 1e-15, `${id} salida`);
    }
    assert.deepEqual(g.PRECIO_DESCONOCIDO, precioMasCaro());
    assert.equal(typeof g.precioDe, "function");
    assert.deepEqual(g.precioDe("modelo-que-no-existe"), precioMasCaro());
    assert.deepEqual(g.precioDe(undefined), precioMasCaro());
  });

  test("el archivo de la tabla no importa nada (se copia a .claude/hooks/shared/ y .fragua/guardian/shared/, que no tienen core/)", () => {
    assert.doesNotMatch(sinComentarios(leer("guardian/shared/precios-guardian.js")), /\bimport\b|\brequire\(/);
  });

  test("scripts/generar-precios-guardian.mjs --verificar reproduce el archivo", () => {
    const r = spawnSync(process.execPath, [join(RAIZ, "scripts", "generar-precios-guardian.mjs"), "--verificar"], { cwd: RAIZ, encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
});

describe("R005: session-budget sin proveedor preferido (CA-005-05)", () => {
  test("precioParaModelo toma el más caro cuando el modelo está en varias tablas, sin orden de preferencia", async () => {
    const { precioParaModelo } = await import("../core/session-budget.js");
    const a = { input: 1e-6, output: 5e-6 }, b = { input: 3e-6, output: 4e-6 };
    const dos = (/** @type {string} */ primero) => (primero === "a"
      ? { anthropic: { m: a }, openai: { m: b } }
      : { openai: { m: b }, anthropic: { m: a } });
    for (const orden of ["a", "b"]) {
      const p = precioParaModelo("m", dos(orden));
      assert.deepEqual(p, { input: 3e-6, output: 5e-6 }, `el orden de las tablas (${orden}) no debe decidir`);
    }
    assert.deepEqual(precioParaModelo("m", { gemini: { m: a } }), a, "si está en una sola, esa");
    assert.deepEqual(precioParaModelo("m", { anthropic: {}, openai: { m: b } }), b, "una tabla de Anthropic sin el modelo no se prefiere");
  });

  test("un modelo en ninguna tabla va al más caro conocido", async () => {
    const { precioParaModelo } = await import("../core/session-budget.js");
    assert.deepEqual(precioParaModelo("no-existe"), precioMasCaro());
  });

  test("no menciona a Anthropic como preferido en el código", () => {
    assert.doesNotMatch(sinComentarios(leer("core/session-budget.js")), /PRECIOS_POR_PROVEEDOR\.anthropic/);
  });
});

describe("R006: el orden de credenciales se declara y se avisa (CA-006-01 a CA-006-04)", () => {
  const SIN_CREDENCIALES = { ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", OPENAI_API_KEY: "", OLLAMA_BASE_URL: "", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", FORGE_LLM_PROVIDER: "", FRAGUA_LLM_PROVIDER: "", FORGE_LLM_HOSTS: "" };

  test("CA-006-01: ORDEN_DE_CREDENCIALES está congelada y reproduce el orden de proveedorPorCredenciales", async () => {
    const m = await import("../core/llm-providers/index.js");
    assert.ok(Object.isFrozen(m.ORDEN_DE_CREDENCIALES));
    assert.deepEqual(m.ORDEN_DE_CREDENCIALES.map((/** @type {any} */ x) => x.proveedor), ["anthropic", "openai", "ollama", "gemini"]);
    // el orden declarado es el que decide: con todas las credenciales sale la primera, y al ir quitando salen las siguientes
    const todas = { ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o", OLLAMA_BASE_URL: "http://127.0.0.1:11434", GEMINI_API_KEY: "g" };
    /** @type {Record<string, string|undefined>} */ const env = { ...todas };
    for (const esperado of ["anthropic", "openai", "ollama", "gemini"]) {
      assert.equal(m.proveedorPorCredenciales(env), esperado);
      const primera = m.ORDEN_DE_CREDENCIALES.find((/** @type {any} */ x) => x.proveedor === esperado);
      for (const v of primera.variables) delete env[v];
    }
    assert.equal(m.proveedorPorCredenciales(env), null);
    assert.deepEqual(m.credencialesPresentes(todas), ["anthropic", "openai", "ollama", "gemini"]);
    assert.deepEqual(m.credencialesPresentes({ OPENAI_API_KEY: "o" }), ["openai"]);
  });

  /** Entorno de un proceso hijo: sin credenciales ni proveedor fijado, salvo lo que se pida (una variable vacía haría chocar FRAGUA_* con FORGE_*) */
  const entornoCon = (/** @type {Record<string,string>} */ extra) => {
    const e = { ...process.env, ...SIN_CREDENCIALES, ...extra };
    for (const k of ["FORGE_LLM_PROVIDER", "FRAGUA_LLM_PROVIDER"]) if (e[k] === "") delete e[k];
    return e;
  };

  /** Ejecuta `crearProvider` en un proceso aparte y devuelve lo que escribió por stderr */
  function crear(/** @type {Record<string,string>} */ env, /** @type {string|null} */ yamlLlm = null) {
    const cwd = mkdtempSync(join(base, "c-"));
    mkdirSync(join(cwd, ".sdd"), { recursive: true });
    if (yamlLlm !== null) writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), yamlLlm);
    const modulo = pathToFileURL(join(RAIZ, "core", "llm-providers", "index.js")).href;
    const codigo = `const m = await import(${JSON.stringify(modulo)}); const p = m.crearProvider({ cwd: ${JSON.stringify(cwd)} }); m.crearProvider({ cwd: ${JSON.stringify(cwd)} }); console.log(p.nombre);`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", codigo], { cwd, encoding: "utf8", timeout: 60_000, env: entornoCon(env) });
    return { codigo: r.status, stdout: r.stdout.trim(), stderr: r.stderr };
  }

  test("CA-006-02: con una sola credencial no cambia nada y no escribe nada por stderr", () => {
    const r = crear({ OPENAI_API_KEY: "o" });
    assert.equal(r.codigo, 0, r.stderr);
    assert.equal(r.stdout, "openai");
    assert.equal(r.stderr.trim(), "");
  });

  test("CA-006-03: con varias credenciales y sin proveedor fijado avisa una vez, nombrando el elegido, las vistas y cómo fijarlo", () => {
    const r = crear({ ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o" });
    assert.equal(r.codigo, 0, r.stderr);
    assert.equal(r.stdout, "anthropic", "el resultado no cambia (declarar y avisar, no romper)");
    const avisos = r.stderr.split("\n").filter((l) => /credenciales/i.test(l));
    assert.equal(avisos.length, 1, `un solo aviso por proceso:\n${r.stderr}`);
    assert.match(r.stderr, /anthropic/);
    assert.match(r.stderr, /openai/);
    assert.match(r.stderr, /FORGE_LLM_PROVIDER|FRAGUA_LLM_PROVIDER/);
    assert.match(r.stderr, /llm\.provider/);
  });

  test("CA-006-03: con el proveedor fijado (entorno o sdd.config.yaml) no avisa", () => {
    const delEntorno = crear({ ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o", FRAGUA_LLM_PROVIDER: "openai" });
    assert.equal(delEntorno.stdout, "openai");
    assert.equal(delEntorno.stderr.trim(), "");
    const delArchivo = crear({ ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o" }, "llm:\n  provider: openai\n");
    assert.equal(delArchivo.stdout, "openai");
    assert.equal(delArchivo.stderr.trim(), "");
  });

  test("CA-006-04: fragua doctor muestra el orden y avisa cuando hay varias credenciales sin proveedor fijado", () => {
    const cwd = mkdtempSync(join(base, "d-"));
    mkdirSync(join(cwd, ".sdd"), { recursive: true });
    writeFileSync(join(cwd, "package.json"), '{"name":"d","version":"1.0.0"}');
    const salida = (/** @type {Record<string,string>} */ env) => { const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "doctor"], { cwd, encoding: "utf8", timeout: 120_000, env: entornoCon(env) }); return r.stdout; };
    const varias = salida({ ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o" });
    assert.match(varias, /Orden de credenciales: anthropic > openai > ollama > gemini/);
    assert.match(varias, /varias credenciales/i);
    const una = salida({ OPENAI_API_KEY: "o" });
    assert.match(una, /Orden de credenciales: anthropic > openai > ollama > gemini/);
    assert.doesNotMatch(una, /varias credenciales/i);
    const fijado = salida({ ANTHROPIC_API_KEY: "a", OPENAI_API_KEY: "o", FRAGUA_LLM_PROVIDER: "openai" });
    assert.doesNotMatch(fijado, /varias credenciales/i);
  });
});
