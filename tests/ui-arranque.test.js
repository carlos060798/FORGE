// @ts-check
/**
 * Borrador 2026-12-08-fragua-2-aplicables-ya, AY-10: `fragua ui` valida el puerto, escucha solo en la
 * dirección local, anuncia la dirección cuando ya escucha (con el puerto real) y avisa si no puede abrir
 * el navegador. Se arranca la orden real sobre un proyecto temporal.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
/** @type {string[]} */ const carpetas = [];
after(() => { for (const c of carpetas) try { rmSync(c, { recursive: true, force: true }); } catch { /* temporal */ } });

function entorno(/** @type {Record<string,string>} */ extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "fragua-ui-arranque-"));
  carpetas.push(dir);
  mkdirSync(join(dir, ".sdd"), { recursive: true });
  const env = /** @type {any} */ ({ ...process.env, HOME: dir, USERPROFILE: dir, NO_COLOR: "1", ...extra });
  delete env.FRAGUA_UI_PORT;
  delete env.FORGE_UI_PORT;
  return { dir, env };
}

for (const malo of ["abc", "3.5", "70000", "-1"]) {
  test(`un puerto no válido (${malo}) sale con 1 y un mensaje, sin arrancar`, () => {
    const { dir, env } = entorno();
    const r = spawnSync(process.execPath, [CLI, "ui", `--port=${malo}`, "--no-open"], { cwd: dir, env, encoding: "utf8", timeout: 15_000 });
    const salida = `${r.stdout}\n${r.stderr}`;
    assert.equal(r.status, 1, salida);
    assert.match(salida, /puerto/i);
    assert.doesNotMatch(salida, /\[fragua ui\] Dashboard en/);
    assert.doesNotMatch(salida, /at .*\.js:\d+/);
  });
}

/** Arranca `fragua ui` y espera hasta que la salida cumpla `listo`. */
function arrancar(/** @type {string[]} */ args, /** @type {RegExp} */ listo, /** @type {Record<string,string>} */ extra = {}) {
  const { dir, env } = entorno(extra);
  const proc = spawn(process.execPath, [CLI, "ui", ...args], { cwd: dir, env });
  return new Promise((res, rej) => {
    let salida = "";
    const fin = (/** @type {Error|null} */ e) => { clearTimeout(t); proc.kill(); e ? rej(e) : res(salida); };
    const t = setTimeout(() => fin(new Error("no apareció lo esperado: " + salida)), 20_000);
    const leer = (/** @type {Buffer} */ d) => { salida += String(d); if (listo.test(salida)) fin(null); };
    proc.stdout.on("data", leer);
    proc.stderr.on("data", leer);
    proc.on("close", () => fin(new Error("terminó antes: " + salida)));
  });
}

test("con --port 0 anuncia la dirección local con el puerto real, después de escuchar", async () => {
  const salida = await arrancar(["--port", "0", "--no-open"], /Panel abierto en http:\/\/127\.0\.0\.1:\d+/);
  const m = /Panel abierto en http:\/\/127\.0\.0\.1:(\d+)/.exec(salida);
  assert.ok(m && Number(m[1]) > 0, salida);
  assert.ok(salida.indexOf("[fragua ui] Dashboard en") < salida.indexOf("Panel abierto en"), "anunció antes de escuchar");
});

test("si no puede abrir el navegador, avisa y deja la dirección", async () => {
  // En Windows el programa que lo abre se toma de la carpeta del sistema, no del PATH: sin las dos no lo encuentra. Node no
  // arranca con una carpeta del sistema falsa, así que se cambia ya dentro del proceso
  const vacia = mkdtempSync(join(tmpdir(), "fragua-ui-sin-path-"));
  carpetas.push(vacia);
  const salida = await arrancar(["--port", "0"], /No se pudo abrir el navegador/, { PATH: vacia, Path: vacia, NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(`process.env.SystemRoot=${JSON.stringify(vacia)}`)}` });
  assert.match(salida, /http:\/\/127\.0\.0\.1:\d+/);
});
