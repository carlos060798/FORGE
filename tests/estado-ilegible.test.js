// @ts-check
/**
 * P9 (E1-08, 130 N6, 200 §3): un `.sdd/estado.json` ilegible (JSON roto, escalar, lista o `null`) detiene todas las órdenes
 * que lo leen, con salida 1, y el archivo queda intacto byte a byte. Con marca de orden de bytes (BOM, la deja el Bloc de
 * notas o PowerShell 5.1) se lee bien. Todas leen por el mismo sitio: `leerEstadoProyecto` de core/state-store.js.
 * Ninguna prueba llama a un modelo: proveedor de pruebas y perfil temporal.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CLI } from "./instalacion-ayudas.js";
import { ErrorEstadoIlegible, FileSystemStateStore, leerEstadoProyecto } from "../core/state-store.js";

/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };

const FORMAS = /** @type {const} */ ({ roto: "{ no es json", nulo: "null", lista: "[1,2]", numero: "5", texto: "\"hola\"" });
const BOM = "﻿";

/** @param {string} contenido */
function proyectoCon(contenido) {
  const dir = temporal("fragua-estado-");
  mkdirSync(join(dir, ".sdd"), { recursive: true });
  writeFileSync(join(dir, ".sdd", "estado.json"), contenido);
  return dir;
}
function entorno() {
  const home = temporal("fragua-estado-h-");
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, FORGE_HOME: home, FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "", NO_COLOR: "1" };
  delete env.FORGE_LLM_PROVIDER;
  return env;
}
/** @param {string} cwd @param {string[]} args */
const fragua = (cwd, args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env: entorno(), encoding: "utf8", timeout: 60_000, input: "" });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
};

describe("lector único", () => {
  test("sin archivo: objeto vacío", () => {
    const dir = temporal("fragua-estado-");
    assert.deepEqual(leerEstadoProyecto(dir), {});
  });
  test("con BOM se lee igual que sin él", () => {
    const dir = proyectoCon(BOM + JSON.stringify({ pipeline_step: "spec" }));
    assert.equal(leerEstadoProyecto(dir).pipeline_step, "spec");
    assert.equal(new FileSystemStateStore(join(dir, ".sdd")).read().pipeline_step, "spec");
  });
  for (const [nombre, contenido] of Object.entries(FORMAS)) {
    test(`${nombre}: lanza ErrorEstadoIlegible, también el almacén, y escribir no lo pisa`, () => {
      const dir = proyectoCon(contenido);
      assert.throws(() => leerEstadoProyecto(dir), ErrorEstadoIlegible);
      const store = new FileSystemStateStore(join(dir, ".sdd"));
      assert.throws(() => store.read(), ErrorEstadoIlegible);
      assert.throws(() => store.write({ pipeline_step: "idea" }), ErrorEstadoIlegible);
      assert.equal(readFileSync(join(dir, ".sdd", "estado.json"), "utf8"), contenido);
    });
  }
});

describe("matriz de órdenes (salida 1, archivo intacto)", () => {
  const ORDENES = [["status"], ["step", "plan"], ["step", "idea", "--force", "--motivo", "restaurar el estado del proyecto"], ["reset", "--force"], ["state"], ["aprobar", "spec"], ["export"], []];
  for (const [nombre, contenido] of Object.entries({ roto: FORMAS.roto, nulo: FORMAS.nulo, lista: FORMAS.lista })) {
    for (const orden of ORDENES) {
      test(`${nombre} · fragua ${orden.join(" ")}`, () => {
        const dir = proyectoCon(contenido);
        const r = fragua(dir, orden);
        assert.equal(r.status, 1, r.salida);
        assert.match(r.salida, /estado\.json/, r.salida);
        assert.equal(readFileSync(join(dir, ".sdd", "estado.json"), "utf8"), contenido, "el archivo queda intacto");
      });
    }
  }

  test("con BOM: status y state lo leen bien", () => {
    const contenido = BOM + JSON.stringify({ pipeline_step: "spec", ultima_actualizacion: "2026-12-08" });
    const dir = proyectoCon(contenido);
    const s = fragua(dir, ["status", "--detalle"]);
    assert.equal(s.status, 0, s.salida);
    assert.match(s.salida, /Paso actual:\s+spec/);
    const e = fragua(dir, ["state"]);
    assert.equal(e.status, 0, e.salida);
    assert.match(e.salida, /"pipeline_step": "spec"/);
  });
});

describe("panel", () => {
  test("GET /estado con un estado ilegible: error 500, no un estado vacío, y el archivo intacto", async () => {
    const { spawn } = await import("node:child_process");
    const http = (await import("node:http")).default;
    const contenido = FORMAS.roto;
    const dir = proyectoCon(contenido);
    const proc = spawn(process.execPath, [join(CLI, "..", "..", "ui", "server.js"), "0"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    try {
      const puerto = await new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error("El servidor no arrancó")), 15000);
        let salida = "";
        proc.stdout?.on("data", (d) => { salida += String(d); const m = /localhost:(\d+)/.exec(salida); if (m) { clearTimeout(t); res(Number(m[1])); } });
        proc.on("exit", () => { clearTimeout(t); rej(new Error("El servidor terminó: " + salida)); });
      });
      const r = await /** @type {Promise<{ estado: number|undefined, texto: string }>} */ (new Promise((res, rej) => {
        const req = http.request({ host: "127.0.0.1", port: puerto, path: "/estado", method: "GET" }, (x) => {
          let texto = ""; x.setEncoding("utf8"); x.on("data", (d) => { texto += d; }); x.on("end", () => res({ estado: x.statusCode, texto }));
        });
        req.on("error", rej); req.end();
      }));
      assert.equal(r.estado, 500, r.texto);
      assert.match(JSON.parse(r.texto).error, /estado\.json/);
      assert.equal(readFileSync(join(dir, ".sdd", "estado.json"), "utf8"), contenido);
    } finally { proc.kill(); }
  });
});
