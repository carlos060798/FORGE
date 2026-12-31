// @ts-check
/**
 * Spec 2026-12-04-la-orden-fragua-disponible (brecha C-07): la orden `fragua` sin instalar nada global, y un diagnóstico que
 * dice en lenguaje llano qué hacer cuando no se encuentra. Nada de esto prueba una herramienta de código real.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";

import { fraguaEnPath, lanzadorDelProyecto } from "../core/instalacion/orden-fragua.js";
import { CLI, ROOT } from "./instalacion-ayudas.js";

/** Carpetas temporales de este archivo: se borran al terminar. */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };
const version = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

/** Entorno con el PATH que se diga (más las variables del sistema que Windows exige) y un perfil de usuario temporal. */
function entorno(path) {
  const home = temporal("fragua-orden-h-");
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "" };
  for (const k of Object.keys(env)) if (k.toUpperCase() === "PATH") delete env[k];
  delete env.FORGE_HOME; delete env.FORGE_LLM_PROVIDER;
  env.PATH = path;
  return env;
}
const sinFragua = () => entorno(dirname(process.execPath));
const conFragua = () => entorno([join(ROOT, "bin"), dirname(process.execPath)].join(delimiter));
const ejecutar = (cwd, env, args, cli = CLI) => {
  const r = spawnSync(process.execPath, [cli, ...args], { cwd, env, encoding: "utf8", timeout: 150_000 });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
};

/** Copia el paquete dentro de `node_modules/fragua` de un proyecto, como quedaría instalado solo en él. */
function paqueteLocal(proyecto) {
  const destino = join(proyecto, "node_modules", "fragua");
  mkdirSync(destino, { recursive: true });
  for (const n of ["package.json", "cli", "core", "guardian", "utils", "commands", "agents", "skills", "skills-generadas", "anfitriones", "plantillas", "presets", "configuracion-ejemplo", "docs", ".claude-plugin"]) {
    cpSync(join(ROOT, n), join(destino, n), { recursive: true });
  }
  return join(destino, "cli", "index.js");
}

describe("CA-001: el complemento trae la orden", () => {
  const guion = join(ROOT, "bin", "fragua");

  test("CA-001-01: bin/fragua es un guion de la terminal, con fin de línea de Unix y marcado como ejecutable", () => {
    const t = readFileSync(guion, "utf8");
    assert.match(t, /^#!\/bin\/sh\n/);
    assert.ok(!t.includes("\r"), "con fin de línea de Windows el guion no arranca");
    assert.match(readFileSync(join(ROOT, ".gitattributes"), "utf8"), /^bin\/fragua\s+text\s+eol=lf$/m);
    const git = spawnSync("git", ["ls-files", "-s", "bin/fragua"], { cwd: ROOT, encoding: "utf8" });
    if (git.status === 0 && git.stdout) assert.match(git.stdout, /^100755 /);
  });

  test("CA-001-01: el guion arranca la CLI del propio paquete desde cualquier carpeta", (t) => {
    if (spawnSync("sh", ["-c", "true"]).status !== 0) return t.skip("no hay sh en este equipo");
    const r = spawnSync("sh", [guion.replaceAll("\\", "/"), "--version"], { cwd: temporal("fragua-orden-"), encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), version);
  });

  test("CA-001-01: en Windows, bin/fragua.cmd arranca la CLI", (t) => {
    if (process.platform !== "win32") return t.skip("solo Windows");
    const r = spawnSync("cmd.exe", ["/d", "/c", join(ROOT, "bin", "fragua.cmd"), "--version"], { cwd: temporal("fragua-orden-"), encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), version);
  });

  test("la detección mira el PATH que se le dé", () => {
    assert.equal(fraguaEnPath(sinFragua()), false);
    assert.equal(fraguaEnPath(conFragua()), true);
  });
});

describe("CA-002: el diagnóstico y la instalación lo dicen", () => {
  test("CA-002-01: sin la orden, init y doctor dicen qué pasa, qué falla y qué hacer sin instalar nada global", () => {
    const cwd = temporal("fragua-orden-"), env = sinFragua();
    const i = ejecutar(cwd, env, ["init"]);
    assert.equal(i.status, 0, i.salida);
    // La pantalla corta lo dice con otras palabras; el diagnóstico conserva el detalle (spec 2026-12-29-una-sola-puerta-de-entrada)
    assert.match(i.salida, /no encuentra la orden «fragua»[^\n]*\n\s+Qué hacer:[^\n]*npm install/);
    const d = ejecutar(cwd, env, ["doctor"]);
    const trozo = /La orden «fragua» no se encuentra[^\n]*\n\s+Qué hacer:[^\n]*/.exec(d.salida)?.[0] ?? "";
    assert.match(trozo, /\d+ órdenes y skills instaladas/);
    assert.match(trozo, /npm install --save-dev/);
    assert.match(trozo, /node "[^"]*cli\/index\.js"/);
    assert.match(trozo, /npm install -g fragua@beta/);
    assert.doesNotMatch(trozo, /no está publicado/);
  });

  test("CA-002-01: un servidor MCP declarado con esa orden se nombra", () => {
    const cwd = temporal("fragua-orden-"), env = sinFragua();
    assert.equal(ejecutar(cwd, env, ["init", "--con-mcp"]).status, 0);
    assert.match(ejecutar(cwd, env, ["doctor"]).salida, /La orden «fragua» no se encuentra[^\n]*\.mcp\.json/);
  });

  test("CA-002-02: con la orden en el PATH no hay aviso", () => {
    const cwd = temporal("fragua-orden-"), env = conFragua();
    const i = ejecutar(cwd, env, ["init"]);
    assert.equal(i.status, 0, i.salida);
    assert.doesNotMatch(i.salida, /La orden «fragua» no se encuentra/);
    const d = ejecutar(cwd, env, ["doctor"]).salida;
    assert.doesNotMatch(d, /La orden «fragua» no se encuentra/);
    assert.match(d, /La orden «fragua» está disponible/);
  });
});

describe("CA-003: el servidor MCP sin instalación global", () => {
  test("CA-003-01: instalado solo en el proyecto, se declara con una ruta relativa que no depende del PATH", () => {
    const cwd = temporal("fragua-orden-"), env = sinFragua();
    const cli = paqueteLocal(cwd);
    const r = ejecutar(cwd, env, ["init", "--con-mcp"], cli);
    assert.equal(r.status, 0, r.salida);
    const s = JSON.parse(readFileSync(join(cwd, ".mcp.json"), "utf8")).mcpServers.fragua;
    assert.equal(s.command, "node");
    assert.equal(s.args[0], "node_modules/fragua/cli/index.js");
    assert.ok(!JSON.stringify(s).includes(cwd.replaceAll("\\", "/")) && !JSON.stringify(s).includes(cwd), "sin rutas de la máquina");
    const d = ejecutar(cwd, env, ["doctor"], cli).salida;
    assert.match(d, /La orden «fragua» no se encuentra[^\n]*\n\s+Qué hacer:[^\n]*npx --no-install fragua/);
    assert.doesNotMatch(d, /La orden «fragua» no se encuentra[^\n]*\.mcp\.json/);
  });

  test("CA-003-02: un node_modules/fragua del proyecto que no es el que se está ejecutando no se declara", () => {
    const cwd = temporal("fragua-orden-");
    mkdirSync(join(cwd, "node_modules", "fragua", "cli"), { recursive: true });
    writeFileSync(join(cwd, "node_modules", "fragua", "cli", "index.js"), "// ajeno\n");
    assert.equal(lanzadorDelProyecto(cwd, ROOT), null);
    assert.equal(ejecutar(cwd, sinFragua(), ["init", "--con-mcp"]).status, 0);
    assert.equal(JSON.parse(readFileSync(join(cwd, ".mcp.json"), "utf8")).mcpServers.fragua.command, "fragua");
    assert.ok(existsSync(join(cwd, ".sdd")));
  });
});
