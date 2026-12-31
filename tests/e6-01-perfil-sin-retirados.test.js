// @ts-check
/**
 * E6-01: una instalación nueva no trae nada retirado, y las tareas antiguas que nombran un agente retirado siguen
 * funcionando: el motor las atiende con su sustituto.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

import { createAgentRegistry } from "../core/agent-registry.js";
import { ALIAS_RETIRADOS } from "../core/instalacion/catalogo.js";
import { ROOT } from "./helpers.js";

/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const temporal = () => { const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e601-"))); creadas.push(d); return d; };

/** @param {string} dir @returns {string[]} */
const archivos = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === ".git" ? [] : archivos(join(dir, e.name))) : [join(dir, e.name)]));

describe("E6-01: instalación nueva", () => {
  /** @type {string[]} */ let instalados = [];
  let cwd = "";
  before(() => {
    cwd = temporal();
    const casa = temporal();
    const env = { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, ".fragua") };
    const r = spawnSync(process.execPath, [join(ROOT, "cli", "index.js"), "init", "--integracion", "claude"], { cwd, env, encoding: "utf8", timeout: 180_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    instalados = [join(cwd, ".claude", "commands"), join(cwd, ".claude", "agents"), join(cwd, ".claude", "skills")].flatMap(archivos);
  }, { timeout: 200_000 });

  test("ningún comando, agente ni skill retirado", () => {
    assert.ok(instalados.length > 10);
    for (const a of ALIAS_RETIRADOS) {
      const sobra = instalados.filter((f) => (a.tipo === "skill" ? f.split(/[\\/]/).includes(a.nombre) : basename(f) === `${a.nombre}.md`));
      assert.deepEqual(sobra, [], a.nombre);
    }
  });

  test("ni la configuración ni los textos instalados nombran un agente retirado", () => {
    const nombres = ALIAS_RETIRADOS.filter((a) => a.tipo === "agente").map((a) => a.nombre);
    const con = [join(cwd, ".sdd", "sdd.config.yaml"), ...instalados]
      .filter((f) => nombres.some((n) => readFileSync(f, "utf8").includes(n)));
    assert.deepEqual(con, []);
  });

  test("ningún preset ni plantilla activa un agente retirado", () => {
    const presets = archivos(join(ROOT, "presets")).filter((f) => /\.ya?ml$/.test(f));
    assert.ok(presets.length >= 3);
    for (const a of ALIAS_RETIRADOS.filter((x) => x.tipo === "agente")) {
      assert.deepEqual(presets.filter((f) => new RegExp(`^ {2}${a.nombre}:\\n(?: {4}.*\\n)*? {4}activo:\\s*true`, "m").test(readFileSync(f, "utf8").replace(/\r\n/g, "\n"))), [], a.nombre);
    }
  });
});

describe("E6-01: tareas antiguas", () => {
  const registro = createAgentRegistry(ROOT);
  test("el nombre retirado se atiende con las instrucciones del sustituto y conserva su nombre", () => {
    for (const a of ALIAS_RETIRADOS.filter((x) => x.tipo === "agente")) {
      const def = registro.getOrThrow(a.nombre);
      const nuevo = registro.getOrThrow(String(a.sustituto.archivo));
      assert.equal(def.name, a.nombre);
      assert.equal(def.systemPrompt, nuevo.systemPrompt);
      assert.deepEqual(def.tools, nuevo.tools);
      assert.equal(registro.get(a.nombre)?.systemPrompt, nuevo.systemPrompt);
    }
  });
  test("un nombre desconocido sigue sin existir", () => {
    assert.equal(registro.get("no-existe"), undefined);
    assert.throws(() => registro.getOrThrow("no-existe"), /Agente no encontrado/);
  });
});
