// @ts-check
/**
 * Spec 2026-12-04-instalacion-que-bloquea-de-verdad, HU del panel: lo que la instalación y el diagnóstico dicen del panel
 * es lo que `fragua ui` abre de verdad, y la página no pide nada que el paquete no traiga.
 * Todo en carpetas temporales, con HOME falso, sin red, sin modelo y sin Docker (DOCKER_HOST apunta a un puerto cerrado).
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { CLI, ROOT } from "./instalacion-ayudas.js";

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

function entorno() {
  const home = temporal("fragua-casa-");
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: join(home, "local"), DOCKER_HOST: "tcp://127.0.0.1:1", NO_COLOR: "1" };
  for (const k of ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OLLAMA_BASE_URL", "FRAGUA_UI_PORT", "FORGE_UI_PORT", "CLAUDE_PROJECT_DIR"]) delete env[k];
  return env;
}

/** @param {string} cwd @param {NodeJS.ProcessEnv} env @param {...string} args */
function fragua(cwd, env, ...args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", input: "", timeout: 180_000 });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

describe("CA-007: el panel que se instala y el que se anuncia son el mismo", () => {
  test("CA-007-01: `init --ui` no copia nada al proyecto y dice cómo se abre el panel", () => {
    const cwd = temporal("fragua-panel-"), env = entorno();
    const r = fragua(cwd, env, "init", "--ui");
    assert.equal(r.status, 0, r.salida);
    assert.ok(!existsSync(join(cwd, ".forge-ui")), "sigue dejando una copia del panel que nadie ejecuta");
    assert.match(r.salida, /--ui[^\n]*no copia/i, r.salida);
    assert.match(r.salida, /fragua ui/);
    assert.doesNotMatch(r.salida, /Dashboard instalado/);
  });

  test("CA-007-02: una copia anterior ni se borra ni se cambia, y no se anuncia como el panel", () => {
    const cwd = temporal("fragua-panel-"), env = entorno();
    mkdirSync(join(cwd, ".forge-ui"));
    writeFileSync(join(cwd, ".forge-ui", "server.js"), "// copia que dejó una versión anterior\n");
    writeFileSync(join(cwd, ".forge-ui", "mio.txt"), "algo de la persona\n");
    const i = fragua(cwd, env, "init", "--ui");
    assert.equal(i.status, 0, i.salida);
    const d = fragua(cwd, env, "doctor");
    for (const salida of [i.salida, d.salida]) assert.match(salida, /\.forge-ui[^\n]*no se usa/, salida);
    assert.doesNotMatch(d.salida, /instalado en \.forge-ui/i);
    assert.deepEqual(readdirSync(join(cwd, ".forge-ui")).sort(), ["mio.txt", "server.js"]);
    assert.equal(readFileSync(join(cwd, ".forge-ui", "server.js"), "utf8"), "// copia que dejó una versión anterior\n");
  });

  test("CA-007-02: sin copia, el diagnóstico no habla de ella ni pide instalar el panel", () => {
    const cwd = temporal("fragua-panel-"), env = entorno();
    assert.equal(fragua(cwd, env, "init").status, 0);
    const d = fragua(cwd, env, "doctor");
    assert.doesNotMatch(d.salida, /\.forge-ui|init --ui/, d.salida);
    assert.match(d.salida, /fragua ui/);
  });

  test("CA-007-03: la página solo pide cosas que el paquete trae, y el panel las entrega todas", async () => {
    // Una copia con la forma del paquete instalado: sin el sitio de documentación, que el paquete no lleva
    const paquete = temporal("fragua-paquete-");
    cpSync(join(ROOT, "ui"), join(paquete, "ui"), { recursive: true });
    cpSync(join(ROOT, "guardian"), join(paquete, "guardian"), { recursive: true });
    // El panel lee la sesión del ciclo con el propio motor (spec 2026-12-05-panel-marca-y-guiado): core/ viaja entero
    cpSync(join(ROOT, "core"), join(paquete, "core"), { recursive: true });
    cpSync(join(ROOT, "package.json"), join(paquete, "package.json"));
    // El paquete instalado trae sus dependencias declaradas; se copian (no se enlazan: borrar el temporal no debe seguirlas)
    for (const d of Object.keys(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).dependencies)) {
      cpSync(join(ROOT, "node_modules", d), join(paquete, "node_modules", d), { recursive: true, dereference: true });
    }

    const pagina = readFileSync(join(paquete, "ui", "index.html"), "utf8");
    const rutas = new Set([...pagina.matchAll(/\b(?:src|href)="(\/[^"]*)"/g)].map((m) => m[1]));
    for (const nombre of readdirSync(join(paquete, "ui", "src"))) {
      const codigo = readFileSync(join(paquete, "ui", "src", nombre), "utf8");
      for (const m of codigo.matchAll(/(?:\bfrom\s+|\bimport\(|\bfetch\(|new EventSource\()["'](\/[^"']*)["']/g)) rutas.add(m[1]);
    }
    assert.ok(rutas.size > 5, [...rutas].join(" "));

    const proyecto = temporal("fragua-panel-proy-");
    mkdirSync(join(proyecto, ".sdd"));
    const arranque = `const { startServer } = await import(${JSON.stringify(pathToFileURL(join(paquete, "ui", "server.js")).href)}); startServer(0);`;
    const proc = spawn(process.execPath, ["--input-type=module", "-e", arranque], { cwd: proyecto, env: entorno(), stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    try {
      const puerto = await new Promise((res, rej) => {
        let salida = "";
        const t = setTimeout(() => rej(new Error("El panel no arrancó: " + salida)), 30_000);
        proc.stdout.on("data", (d) => { salida += String(d); const m = /http:\/\/localhost:(\d+)/.exec(salida); if (m) { clearTimeout(t); res(Number(m[1])); } });
        proc.stderr.on("data", (d) => { salida += String(d); });
        proc.on("close", () => { clearTimeout(t); rej(new Error("El panel terminó antes de arrancar: " + salida)); });
      });
      const rotas = [];
      for (const ruta of rutas) {
        const estado = await new Promise((res, rej) => {
          const q = http.get({ host: "127.0.0.1", port: puerto, path: ruta }, (r) => { r.destroy(); res(r.statusCode); });
          q.on("error", rej);
          q.setTimeout(10_000, () => q.destroy(new Error("sin respuesta: " + ruta)));
        });
        if (estado !== 200) rotas.push(`${ruta} -> ${estado}`);
      }
      assert.deepEqual(rotas, []);
      // Sin un icono declarado, el navegador pide /favicon.ico por su cuenta, y no existe
      assert.match(pagina, /<link rel="icon" href="data:/);
    } finally {
      await new Promise((res) => { if (proc.exitCode !== null) return res(undefined); proc.once("exit", () => res(undefined)); proc.kill(); });
    }
  });
});
