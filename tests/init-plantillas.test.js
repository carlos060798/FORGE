// @ts-check
/**
 * Spec 2026-12-05-plantillas-de-inicio-validas (E-07): `fragua init --template <nombre>` deja una configuración que
 * `fragua config validate` y `fragua doctor --estricto` aceptan. Se ejecuta la orden real con cada plantilla del paquete.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { ROOT } from "./helpers.js";
import { agentesActivos } from "../core/instalacion/perfiles.js";
import { modelosInvalidos } from "../core/instalacion/modelos-config.js";
import { NIVELES } from "../core/llm-providers/niveles.js";

const CLI = join(ROOT, "cli", "index.js");
const PLANTILLAS = readdirSync(join(ROOT, "presets", "templates"));

/** Proyecto y carpeta personal vacíos, con proveedor de pruebas y la orden `fragua` del paquete en el PATH. */
function entorno() {
  const cwd = mkdtempSync(join(tmpdir(), "forge-plantilla-"));
  const home = mkdtempSync(join(tmpdir(), "forge-plantilla-home-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home, FORGE_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "sk-ant-prueba-0000000000" };
  delete env.CLAUDE_AGENT_NAME;
  const clave = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[clave] = [join(ROOT, "bin"), env[clave]].join(delimiter);
  const fragua = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", timeout: 100_000 });
  const limpiar = () => { for (const d of [cwd, home]) rmSync(d, { recursive: true, force: true }); };
  return { cwd, env, fragua, limpiar };
}

const configDe = (/** @type {string} */ cwd) => readFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "utf8").replace(/\r\n/g, "\n");

/** `config validate` la da por válida y `doctor --estricto` no tiene más problema que, si falta, Docker. */
function comprobarOrdenes(/** @type {ReturnType<typeof entorno>} */ e) {
  const v = e.fragua("config", "validate");
  assert.equal(v.status, 0, v.stdout + v.stderr);
  assert.match(v.stdout, /sdd\.config\.yaml válido/, v.stdout);
  assert.doesNotMatch(v.stdout, /⚠/u, v.stdout);

  const d = e.fragua("doctor", "--estricto");
  const lineas = d.stdout.split("\n");
  assert.deepEqual(lineas.filter((l) => /sdd\.config\.yaml/.test(l) && /[⚠✗]/u.test(l)), [], d.stdout);
  // Docker es del equipo, no de la plantilla: solo si no está disponible se admite un problema, y que sea ese. (Un Docker lento
  // se avisa con ⚠ pero no cuenta como problema.)
  if (/Docker [\d.]+ disponible/.test(d.stdout)) return assert.equal(d.status, 0, d.stdout + d.stderr);
  assert.ok(lineas.some((l) => /docker/i.test(l) && /[⚠✗]/u.test(l)), d.stdout);
  assert.match(d.stdout, /\b1 problema\(s\) detectado/, d.stdout);
}

describe("init --template deja una configuración válida", () => {
  test("hay plantillas que comprobar", () => {
    assert.deepEqual([...PLANTILLAS].sort(), ["api-rest", "cli-tool", "saas-mvp"]);
  });

  test("CA-001-03: las plantillas piden niveles neutrales", () => {
    for (const nombre of PLANTILLAS) {
      const t = readFileSync(join(ROOT, "presets", "templates", nombre, "sdd.config.yaml"), "utf8").replace(/\r\n/g, "\n");
      assert.doesNotMatch(t, /claude-|gpt-|gemini-/i, nombre);
      assert.deepEqual(modelosInvalidos(t), [], nombre);
      const pedidos = [...t.matchAll(/^ {4}modelo:\s*(\S+)/gm)].map((m) => m[1]);
      assert.ok(pedidos.length > 0, `${nombre}: no pide ningún nivel`);
      for (const p of pedidos) assert.ok(/** @type {readonly string[]} */ (NIVELES).includes(p), `${nombre}: ${p}`);
    }
  });

  for (const nombre of PLANTILLAS) {
    for (const perfil of ["esencial", "completo"]) {
      test(`CA-001-01, 02 y 04: ${nombre} con el perfil ${perfil}`, () => {
        const e = entorno();
        try {
          execFileSync(process.execPath, [CLI, "init", "--template", nombre, "--perfil", perfil], { cwd: e.cwd, env: e.env, stdio: "pipe", timeout: 100_000 });
          comprobarOrdenes(e);

          const config = configDe(e.cwd);
          const plantilla = readFileSync(join(ROOT, "presets", "templates", nombre, "sdd.config.yaml"), "utf8").replace(/\r\n/g, "\n");
          const nombreProyecto = /^ {2}nombre:\s*(.+)$/m.exec(plantilla)?.[1] ?? "";
          assert.ok(config.includes(nombreProyecto), "falta el nombre del proyecto de la plantilla");
          assert.match(config, /^motor:/m, "se perdió lo del perfil");
          for (const agente of agentesActivos(plantilla)) {
            assert.ok(agentesActivos(config).includes(agente), `${agente} no quedó activo`);
            assert.ok(existsSync(join(e.cwd, ".claude", "agents", `${agente}.md`)), `${agente} no quedó instalado`);
            const nivel = new RegExp(`^ {2}${agente}:\\n {4}activo: true\\n {4}modelo: (\\w+)`, "m");
            assert.equal(nivel.exec(config)?.[1], nivel.exec(plantilla)?.[1], `nivel de ${agente}`);
          }
          assert.equal([...config.matchAll(/^agentes:/gm)].length, 1, "sección de agentes repetida");
          assert.equal([...config.matchAll(/^memoria:/gm)].length, 1, "sección de memoria repetida");
        } finally { e.limpiar(); }
      });
    }
  }

  test("CA-001-05: con configuración propia, se conserva lo que la plantilla no define", () => {
    const e = entorno();
    try {
      assert.equal(e.fragua("init").status, 0);
      const ruta = join(e.cwd, ".sdd", "sdd.config.yaml");
      writeFileSync(ruta, readFileSync(ruta, "utf8").replace(/max_iteraciones: \d+/, "max_iteraciones: 7") + "\nmio:\n  clave: propia\n");
      const r = e.fragua("init", "--template", "cli-tool");
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const config = configDe(e.cwd);
      assert.match(config, /max_iteraciones: 7/);
      assert.match(config, /^mio:\n {2}clave: propia$/m);
      assert.match(config, /Mi CLI Tool/);
      comprobarOrdenes(e);
    } finally { e.limpiar(); }
  });
});
