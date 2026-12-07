// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G19 (hallazgo N8b).
 * Política mínima para WebFetch: no se piden archivos locales (file://), el propio equipo (localhost, 127.*, [::1], 0.0.0.0)
 * ni los metadatos de la nube (169.254.169.254). WebSearch, Glob y las direcciones que reciben las herramientas MCP NO se evalúan: límite documentado.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HOOK = resolve(dirname(fileURLToPath(import.meta.url)), "..", "guardian", "pre-tool-guard.js");

/** @type {string} */ let proyecto;
before(() => { proyecto = mkdtempSync(join(tmpdir(), "fragua-wf-")); });
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

function correr(/** @type {any} */ evento) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN"]) delete env[k];
  const r = spawnSync(process.execPath, [HOOK], { cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}
const web = (/** @type {string} */ url, nombre = "WebFetch") => correr({ tool_name: nombre, tool_input: { url, prompt: "resume" } });

describe("WebFetch: lo que no se pide desde un agente (N8b)", () => {
  test("file:// en cualquier forma", () => {
    for (const u of ["file:///etc/passwd", "FILE:///C:/Users/x/.ssh/id_rsa", "file:/etc/passwd", "  file://servidor/recurso  "]) {
      const r = web(u);
      assert.equal(r.codigo, 2, `debía bloquear ${u}: ${r.stderr}`);
      assert.match(r.stderr, /WebFetch/);
    }
  });
  test("localhost y 127.* y 0.0.0.0 y [::1]", () => {
    for (const u of ["http://localhost:3000/", "http://LOCALHOST/x", "http://localhost./x", "https://app.localhost/x", "http://127.0.0.1/", "http://127.1.2.3:8080/a",
      "http://[::1]/", "http://[::1]:9000/x", "http://0.0.0.0:80/", "http://usuario:clave@localhost/", "localhost:3000/panel"]) {
      assert.equal(web(u).codigo, 2, `debía bloquear ${u}`);
    }
  });
  test("las formas que el navegador normaliza a 127.0.0.1 (decimal, hexadecimal, IPv4 dentro de IPv6)", () => {
    for (const u of ["http://2130706433/", "http://0x7f000001/", "http://[::ffff:127.0.0.1]/"]) assert.equal(web(u).codigo, 2, `debía bloquear ${u}`);
  });
  test("metadatos de la nube: 169.254.169.254 y el enlace local", () => {
    for (const u of ["http://169.254.169.254/latest/meta-data/", "http://169.254.169.254", "http://169.254.10.20/x"]) assert.equal(web(u).codigo, 2, `debía bloquear ${u}`);
  });
  test("el mensaje dice por qué, sin repetir credenciales de la URL", () => {
    const r = web("http://usuario:claveSecreta99@localhost/x");
    assert.equal(r.codigo, 2);
    assert.doesNotMatch(r.stderr, /claveSecreta99/);
  });
  test("la herramienta se reconoce sin distinguir mayúsculas y con el nombre de otros anfitriones (web_fetch)", () => {
    assert.equal(web("file:///etc/passwd", "webfetch").codigo, 2);
    assert.equal(web("file:///etc/passwd", " WEBFETCH ").codigo, 2);
    assert.equal(web("http://127.0.0.1/", "web_fetch").codigo, 2);
  });
  test("una URL no analizable se bloquea (falla cerrado)", () => {
    assert.equal(correr({ tool_name: "WebFetch", tool_input: { url: "http://" } }).codigo, 2);
    assert.equal(correr({ tool_name: "WebFetch", tool_input: { prompt: "x" } }).codigo, 2);
  });
});

describe("WebFetch: lo que sigue pasando", () => {
  test("una URL pública normal", () => {
    for (const u of ["https://example.com", "https://docs.anthropic.com/es/docs?q=1", "http://example.org:8080/a", "https://localhost-not.example.com/", "https://192.0.2.10/", "https://127example.com/"]) {
      const r = web(u);
      assert.equal(r.codigo, 0, `debía permitir ${u}: ${r.stderr}`);
    }
  });
  test("WebSearch, Glob y las direcciones que reciben las herramientas MCP no se evalúan (límite documentado, no garantía)", () => {
    assert.equal(correr({ tool_name: "WebSearch", tool_input: { query: "http://localhost:3000 file:///etc/passwd" } }).codigo, 0);
    assert.equal(correr({ tool_name: "mcp__fetch__fetch", tool_input: { url: "http://169.254.169.254/" } }).codigo, 0);
    assert.equal(correr({ tool_name: "Glob", tool_input: { pattern: "**/*.js" } }).codigo, 0);
  });
});
