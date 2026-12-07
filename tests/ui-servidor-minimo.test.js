// @ts-check
/**
 * ui/server.js — pruebas mínimas de arranque y de solo lectura (plan del estado del arte, fase 8).
 * El panel no tiene token: su frontera es loopback + Host + Origin (tests/ui-servidor-host.test.js). Aquí se comprueba
 * que arranca en un puerto libre, que entrega la página y que ninguna petición cambia nada en .sdd/.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SERVIDOR = join(ROOT, "ui", "server.js");

/** @param {number} puerto @param {string} metodo @param {string} ruta */
function pedir(puerto, metodo, ruta) {
  return /** @type {Promise<{ estado: number|undefined, texto: string }>} */ (new Promise((res, rej) => {
    const req = http.request({ host: "127.0.0.1", port: puerto, path: ruta, method: metodo }, (r) => {
      let texto = "";
      r.setEncoding("utf8");
      r.on("data", (d) => { texto += d; });
      r.on("end", () => res({ estado: r.statusCode, texto }));
    });
    req.on("error", rej);
    req.end();
  }));
}

/** Foto de una carpeta: rutas, tamaños y contenido. @param {string} dir */
function foto(dir) {
  /** @type {Record<string, string>} */
  const r = {};
  for (const n of readdirSync(dir, { recursive: true }).map(String).sort()) {
    const p = join(dir, n);
    r[n] = statSync(p).isDirectory() ? "<dir>" : readFileSync(p, "utf8");
  }
  return r;
}

describe("ui/server.js: arranque y solo lectura", () => {
  /** @type {import('node:child_process').ChildProcess} */
  let proc;
  let puerto = 0;
  let dir = "";

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "fragua-ui-min-"));
    mkdirSync(join(dir, ".sdd", "observabilidad"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify({ fase: "borrador" }));
    writeFileSync(join(dir, ".sdd", "events.jsonl"), JSON.stringify({ tipo: "inicio" }) + "\n");
    proc = spawn(process.execPath, [SERVIDOR, "0"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    puerto = await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error("El servidor no arrancó")), 15000);
      let salida = "";
      proc.stdout?.on("data", (d) => {
        salida += String(d);
        const m = /localhost:(\d+)/.exec(salida);
        if (m) { clearTimeout(t); res(Number(m[1])); }
      });
      proc.on("exit", () => { clearTimeout(t); rej(new Error("El servidor terminó antes de arrancar: " + salida)); });
    });
  });

  after(() => {
    proc?.kill();
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows puede tardar en soltar la carpeta */ }
  });

  test("arranca en un puerto libre y entrega la página y el estado", async () => {
    assert.ok(puerto > 0);
    const pagina = await pedir(puerto, "GET", "/");
    assert.equal(pagina.estado, 200);
    assert.match(pagina.texto, /<html/i);
    const estado = await pedir(puerto, "GET", "/estado");
    assert.equal(estado.estado, 200);
    assert.deepEqual(JSON.parse(estado.texto), { fase: "borrador" });
  });

  test("solo lectura: ningún método de escritura se admite ni cambia .sdd/", async () => {
    const antes = foto(join(dir, ".sdd"));
    for (const metodo of ["POST", "PUT", "PATCH", "DELETE"]) {
      for (const ruta of ["/estado", "/tareas", "/eventlog", "/agente/x"]) {
        const r = await pedir(puerto, metodo, ruta);
        assert.equal(r.estado, 405, `${metodo} ${ruta}`);
      }
    }
    for (const ruta of ["/estado", "/tareas", "/verificar", "/consumo", "/eventlog", "/actividad", "/agentes"]) await pedir(puerto, "GET", ruta);
    assert.deepEqual(foto(join(dir, ".sdd")), antes);
  });
});
