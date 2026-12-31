// @ts-check
/**
 * Spec 2026-12-06-mensajes-de-configuracion-claros: un proveedor desconocido se rechaza al escribirlo, y los mensajes sin Docker y
 * sin proveedor dicen en una línea qué hacer. Una prueba por mensaje.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crearProvider, ErrorProveedorDesconocido, ErrorProveedorNoConfigurado, PROVEEDORES_VALIDOS } from "../core/llm-providers/index.js";
import { crearResultado, textoDelResultado } from "../core/verificar/resultado.js";
import { servidoresMcpDeFragua } from "../core/instalacion/orden-fragua.js";
import { PERFILES } from "../core/enrutador/perfiles.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const YAML = "agentes:\n  a: 1\ncomportamiento:\n  b: 1\nrutas:\n  c: 1\nmemoria:\n  umbral_bytes: 100\nllm:\n  provider: anthropic\n";

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-msg-")); });
after(() => { rmSync(base, { recursive: true, force: true }); });

/** @param {string} nombre @param {string} [yaml] */
function proyecto(nombre, yaml = YAML) {
  const p = join(base, nombre);
  mkdirSync(join(p, ".sdd"), { recursive: true });
  writeFileSync(join(p, ".sdd", "sdd.config.yaml"), yaml);
  return p;
}
/** @param {string} cwd @param {string[]} args */
const fragua = (cwd, args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 60_000, env: { ...process.env, HOME: base, USERPROFILE: base } });

describe("config set y config validate con el proveedor", () => {
  test("CA-001-01: un proveedor desconocido se rechaza, no cambia el archivo y el mensaje lista los válidos", () => {
    const p = proyecto("a");
    const r = fragua(p, ["config", "set", "llm.provider", "chatgpt"]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    const texto = r.stdout + r.stderr;
    assert.match(texto, /chatgpt/);
    for (const v of ["anthropic", "openai", "ollama", "gemini", "stub"]) assert.match(texto, new RegExp(v));
    assert.equal(readFileSync(join(p, ".sdd", "sdd.config.yaml"), "utf8"), YAML);
  });

  test("CA-001-01: un proveedor válido, un alias y una URL de Ollama se aceptan", () => {
    for (const [i, v] of ["ollama", "claude", "http://localhost:11434"].entries()) {
      const p = proyecto(`b${i}`);
      const r = fragua(p, ["config", "set", "llm.provider", v]);
      assert.equal(r.status, 0, `${v}: ${r.stdout}${r.stderr}`);
      assert.match(readFileSync(join(p, ".sdd", "sdd.config.yaml"), "utf8"), new RegExp(`provider: ${v.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}`));
    }
  });

  test("CA-001-02: config validate marca como no válido un proveedor desconocido que ya está en el archivo", () => {
    const p = proyecto("c", YAML.replace("provider: anthropic", "provider: chatgpt"));
    const r = fragua(p, ["config", "validate"]);
    const texto = r.stdout + r.stderr;
    assert.match(texto, /chatgpt/);
    assert.match(texto, /Hay errores/);
    assert.doesNotMatch(texto, /válido ✓/);
  });

  test("la lista de proveedores válidos coincide con los que acepta crearProvider", () => {
    const cwd = proyecto("d");
    for (const nombre of PROVEEDORES_VALIDOS) {
      try { crearProvider({ cwd, config: { provider: nombre } }); } catch (e) { assert.ok(!(e instanceof ErrorProveedorDesconocido), `${nombre} figura como válido pero crearProvider lo rechaza`); }
    }
    assert.throws(() => crearProvider({ cwd, config: { provider: "chatgpt" } }), ErrorProveedorDesconocido);
  });
});

describe("mensajes cortos", () => {
  test("CA-001-04: sin proveedor configurado, el mensaje es corto, en español y dice qué hacer", () => {
    const m = new ErrorProveedorNoConfigurado().message;
    assert.ok(m.length <= 330, `demasiado largo (${m.length})`);
    assert.doesNotMatch(m, /No model provider|Pick one|\/ /);
    assert.match(m, /fragua config set llm\.provider/);
    assert.match(m, /ANTHROPIC_API_KEY/);
    assert.equal(m.split("\n").length, 2, "causa en una línea y qué hacer en otra");
    assert.match(m.split("\n")[1], /^Qué hacer: /);
  });

  test("CA-001-03: sin Docker, la verificación dice la causa y qué hacer, sin el error crudo del sistema", () => {
    const r = crearResultado({ veredicto: "infraestructura", motivo: "Docker no está disponible: spawn docker ENOENT", comando: "npm test" });
    const t = textoDelResultado(r);
    assert.doesNotMatch(t, /ENOENT/);
    assert.match(t, /^Motivo: Docker no está disponible: no está instalado\.$/m);
    assert.match(t, /^Qué hacer: .*Docker Desktop.*fragua verificar/m);
    // los datos guardados conservan el motivo original
    assert.equal(r.motivo, "Docker no está disponible: spawn docker ENOENT");
  });

  test("CA-001-03: Docker instalado pero parado dice que lo arranque", () => {
    const r = crearResultado({ veredicto: "infraestructura", motivo: "Docker no está disponible: error during connect: open //./pipe/dockerDesktopLinuxEngine", comando: "npm test" });
    assert.match(textoDelResultado(r), /^Qué hacer: arranca Docker/m);
    assert.match(textoDelResultado(/** @type {any} */ ({ ...r, garantias: [] })), /repite fragua comprobar\.$/m, "quien usó comprobar repite comprobar");
  });
});

describe("doctor y el servidor MCP en Windows", () => {
  /** @param {string} nombre @param {any} mcp */
  function conMcp(nombre, mcp) {
    const p = join(base, nombre);
    mkdirSync(p, { recursive: true });
    writeFileSync(join(p, ".mcp.json"), JSON.stringify({ mcpServers: { fragua: mcp } }));
    return p;
  }
  const claude = [PERFILES.claude];

  test("CA-001-05: la orden «fragua» se resuelve si hay un fragua.cmd en el PATH de Windows, y se dice con cuál", () => {
    const bin = join(base, "bin-cmd");
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "fragua.cmd"), "@echo off\n");
    const [s] = servidoresMcpDeFragua(conMcp("m1", { type: "stdio", command: "fragua", args: ["mcp"] }), claude, { env: { PATH: bin }, plataforma: "win32" });
    assert.equal(s.archivo, ".mcp.json");
    assert.equal(s.resuelve, true);
    assert.match(String(s.como), /fragua\.cmd$/);
  });

  test("CA-001-05: sin la orden en el PATH no se resuelve", () => {
    const [s] = servidoresMcpDeFragua(conMcp("m2", { type: "stdio", command: "fragua", args: ["mcp"] }), claude, { env: { PATH: join(base, "vacio") }, plataforma: "win32" });
    assert.equal(s.resuelve, false);
    assert.equal(s.como, null);
  });

  test("CA-001-05: «node» con una ruta del proyecto se resuelve solo si el archivo existe", () => {
    const bin = join(base, "bin-node");
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "node.exe"), "");
    const sin = conMcp("m3", { command: "node", args: ["node_modules/fragua/cli/index.js", "mcp"] });
    assert.equal(servidoresMcpDeFragua(sin, claude, { env: { PATH: bin }, plataforma: "win32" })[0].resuelve, false);
    mkdirSync(join(sin, "node_modules", "fragua", "cli"), { recursive: true });
    writeFileSync(join(sin, "node_modules", "fragua", "cli", "index.js"), "");
    assert.equal(servidoresMcpDeFragua(sin, claude, { env: { PATH: bin }, plataforma: "win32" })[0].resuelve, true);
  });

  test("CA-001-05: doctor avisa con qué hacer cuando el servidor declarado no se resuelve", () => {
    const p = conMcp("m4", { type: "stdio", command: "fragua-que-no-existe", args: ["mcp"] });
    mkdirSync(join(p, ".sdd"), { recursive: true });
    writeFileSync(join(p, ".sdd", "sdd.config.yaml"), YAML);
    const r = fragua(p, ["doctor"]);
    assert.match(r.stdout + r.stderr, /MCP: la orden «fragua-que-no-existe» del servidor declarado en \.mcp\.json no se encuentra/);
  });
});
