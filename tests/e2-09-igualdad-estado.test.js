// @ts-check
/**
 * E2-06, E2-07 y E2-09: la terminal, el panel y la herramienta MCP `estado` devuelven el mismo objeto.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { validar } from "../core/contrato/validar.js";
import { estadoCambio } from "../core/estado-local.js";
import { aprobarSpecDePrueba, usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const ESQUEMA = JSON.parse(readFileSync(join(ROOT, "docs", "contrato", "estado-cambio.schema.json"), "utf8"));

/** @type {string[]} */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** @param {Record<string, any>|null} estado @param {{ spec?: string|null, config?: string, sdd?: boolean }} [o] */
function proyecto(estado, o = {}) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-cambio-")));
  creadas.push(d);
  if (o.sdd === false) return d;
  mkdirSync(join(d, ".sdd", "especificaciones", "s1"), { recursive: true });
  if (estado !== null) writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify(estado));
  if (o.spec) writeFileSync(join(d, ".sdd", "especificaciones", "s1", "spec.md"), o.spec);
  if (o.config) writeFileSync(join(d, ".sdd", "sdd.config.yaml"), o.config);
  return d;
}
/** El objeto, validado contra el contrato. @param {string} cwd */
async function cambio(cwd) {
  const e = await estadoCambio(cwd);
  assert.deepEqual(validar(ESQUEMA, JSON.parse(JSON.stringify(e))), [], JSON.stringify(e));
  return e;
}
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 180_000, env: { ...process.env, NO_COLOR: "1", FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "" } });
  return { codigo: r.status, salida: r.stdout ?? "", todo: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}
const SPEC = "---\nid: s1\n---\n\n# spec\n\nSumar dos números.\n";

// ─── Igualdad entre terminal, panel y MCP ────────────────────────────────────

/** @param {string} dir */
async function delPanel(dir) {
  const proc = spawn(process.execPath, [join(ROOT, "ui", "server.js"), "0"], { cwd: dir, env: process.env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  try {
    const puerto = await new Promise((res, rej) => {
      let salida = "";
      const t = setTimeout(() => rej(new Error("El panel no arrancó: " + salida)), 60_000);
      const mirar = (/** @type {Buffer} */ d) => {
        salida += String(d);
        const m = /Dashboard en http:\/\/localhost:(\d+)/.exec(salida);
        if (m) { clearTimeout(t); res(Number(m[1])); }
      };
      proc.stdout.on("data", mirar);
      proc.stderr.on("data", mirar);
    });
    return await new Promise((res, rej) => {
      http.get({ host: "127.0.0.1", port: /** @type {number} */ (puerto), path: "/cambio" }, (r) => {
        let texto = "";
        r.setEncoding("utf8");
        r.on("data", (d) => { texto += d; });
        r.on("end", () => { try { res(JSON.parse(texto)); } catch { rej(new Error(texto)); } });
      }).on("error", rej);
    });
  } finally {
    if (proc.exitCode === null && proc.signalCode === null) await new Promise((r) => { proc.once("exit", r); proc.kill(); });
  }
}

/** @param {string} dir */
async function delMcp(dir) {
  const { herramientasDelPerfil } = await import("../core/mcp/servidor.js");
  const h = herramientasDelPerfil({ cwd: dir, perfil: "completo" }).find((x) => x.name === "estado");
  assert.ok(h, "no hay herramienta estado");
  const r = await h.ejecutar({});
  assert.deepEqual(JSON.parse(r.texto), r.estructurado);
  return r.estructurado;
}

describe("E2-06: terminal, panel y MCP devuelven el mismo objeto", () => {
  test("en todos los proyectos de prueba", async () => {
    const aprobado = proyecto({ pipeline_step: "plan", spec_activa: "s1", spec_aprobado: true }, { spec: SPEC });
    aprobarSpecDePrueba(aprobado);
    const roto = proyecto(null);
    writeFileSync(join(roto, ".sdd", "estado.json"), "{roto");
    for (const d of [proyecto(null, { sdd: false }), proyecto(null), aprobado, roto]) {
      const referencia = JSON.parse(JSON.stringify(await cambio(d)));
      const terminal = fragua(d, ["status", "--json"]);
      assert.deepEqual(JSON.parse(terminal.salida), referencia, terminal.todo);
      assert.equal(terminal.codigo, referencia.lectura === "ilegible" ? 1 : 0);
      assert.deepEqual(await delPanel(d), referencia, "panel");
      assert.deepEqual(await delMcp(d), referencia, "mcp");
    }
  });
});
