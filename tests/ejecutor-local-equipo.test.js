// @ts-check
/**
 * Spec 2026-12-04-pasos-con-guardas-y-ejecutor-local (002 y 003): las pruebas en el equipo encuentran lo instalado y no
 * dejan procesos en marcha. Sin Docker: se usa el ejecutor local sobre proyectos temporales que escribe esta prueba.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as ejecutor from "../core/sandbox/runner-local.js";
import { eliminarCopia } from "../core/sandbox/staging.js";
import { validarRuta } from "../core/ciclo/protocolo-archivos.js";
import { noVerificado } from "./helpers-enlaces.js";

const { RunnerLocal } = ejecutor;
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WINDOWS = process.platform === "win32";
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-ejecutor-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const dir = join(base, `p${++n}`);
  mkdirSync(join(dir, ".sdd"), { recursive: true });
  for (const [ruta, texto] of Object.entries({ "package.json": '{"name":"p","type":"commonjs"}', ...archivos })) {
    mkdirSync(dirname(join(dir, ruta)), { recursive: true });
    writeFileSync(join(dir, ruta), texto);
  }
  return dir;
}

/** Un programa del proyecto que escribe `texto`: `.cmd` en Windows, guion de shell en POSIX. */
function programa(/** @type {string} */ dir, /** @type {string} */ ruta, /** @type {string} */ texto) {
  const destino = join(dir, WINDOWS ? `${ruta}.cmd` : ruta);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, WINDOWS ? `@echo ${texto}\r\n` : `#!/bin/sh\necho ${texto}\n`);
  if (!WINDOWS) chmodSync(destino, 0o755);
}

const opciones = (/** @type {string} */ dir, /** @type {string} */ testCmd, timeoutMs = 60_000) => ({ runId: "r", dirMotor: join(dir, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd, timeoutMs });
const correr = (/** @type {string} */ dir, /** @type {string} */ testCmd) => new RunnerLocal(opciones(dir, testCmd)).test(dir);

describe("002: lo instalado en el proyecto se encuentra", () => {
  test("CA-002-01 y CA-002-04: dependencias en subcarpetas; la limpieza no toca las del proyecto", async () => {
    const dir = proyecto({
      "paquetes/a/node_modules/dep/index.js": "module.exports = 42;\n",
      "paquetes/a/prueba.js": "process.exit(require('dep') === 42 ? 0 : 1);\n",
    });
    const r = await correr(dir, "node paquetes/a/prueba.js");
    assert.equal(r.exitCode, 0, r.stderr);
    assert.equal(readFileSync(join(dir, "paquetes", "a", "node_modules", "dep", "index.js"), "utf8"), "module.exports = 42;\n");
  });

  test("CA-002-04: borrar una copia con enlaces no borra su destino", () => {
    const dir = proyecto({ "fuera/dato.txt": "x" });
    const copia = join(dir, "copia");
    mkdirSync(join(copia, "sub"), { recursive: true });
    symlinkSync(join(dir, "fuera"), join(copia, "sub", "enlace"), WINDOWS ? "junction" : "dir");
    assert.equal(eliminarCopia(copia), true);
    assert.equal(readFileSync(join(dir, "fuera", "dato.txt"), "utf8"), "x");
  });

  test("CA-002-04: la salida de un modelo sigue sin poder escribir en carpetas vetadas ni fuera", () => {
    const dir = proyecto({});
    for (const ruta of ["paquetes/a/node_modules/x.js", ".venv/../.git/config", ".git/config", ".sdd/estado.json", ".env", "../fuera.js"]) {
      assert.equal(validarRuta(dir, ruta).ok, false, ruta);
    }
  });

  test("CA-002-02: el entorno propio de dependencias de la carpeta del proyecto se usa", async () => {
    const dir = proyecto({
      ".venv/pyvenv.cfg": "home = /no/importa\n",
      ".venv/marca.txt": "x",
      "prueba.js": "const fs = require('fs'); const path = require('path'); const v = process.env.VIRTUAL_ENV;\nprocess.exit(fs.existsSync('.venv/marca.txt') && v && fs.existsSync(path.join(v, 'marca.txt')) ? 0 : 1);\n",
    });
    programa(dir, `.venv/${WINDOWS ? "Scripts" : "bin"}/herramienta-del-entorno`, "desde-el-entorno");
    const r = await correr(dir, "herramienta-del-entorno");
    assert.equal(r.exitCode, 0, r.stderr);
    assert.match(r.stdout, /desde-el-entorno/);
    const marca = await correr(dir, "node prueba.js");
    assert.equal(marca.exitCode, 0, marca.stderr);
    const porRuta = await correr(dir, WINDOWS ? ".venv\\Scripts\\herramienta-del-entorno" : ".venv/bin/herramienta-del-entorno");
    assert.equal(porRuta.exitCode, 0, porRuta.stderr);
    assert.ok(existsSync(join(dir, ".venv", "marca.txt")));
  });

  test("CA-002-02: una carpeta que solo se llama como un entorno no se usa", async () => {
    const dir = proyecto({ "venv/marca.txt": "x", "prueba.js": "process.exit(require('fs').existsSync('venv') ? 1 : 0);\n" });
    const r = await correr(dir, "node prueba.js");
    assert.equal(r.exitCode, 0, r.stderr);
  });

  test("CA-002-03: programas con puntos en el nombre, también al principio", async () => {
    const dir = proyecto({});
    programa(dir, "node_modules/.bin/correr.todo", "uno");
    programa(dir, "pasar.pruebas", "dos");
    programa(dir, ".probar.todo", "tres");
    for (const [orden, texto] of [["correr.todo", "uno"], ["./pasar.pruebas", "dos"], ["./.probar.todo", "tres"]]) {
      const r = await correr(dir, orden);
      assert.equal(r.exitCode, 0, `${orden}: ${r.stderr}`);
      assert.match(r.stdout, new RegExp(texto));
    }
  });
});

// ── Procesos ──────────────────────────────────────────────────────────────────

/** El proceso que queda trabajando: anota la hora en un archivo mientras viva (como mucho 40 s). */
const NIETO = "const fs = require('fs'); const f = process.argv[2]; fs.writeFileSync(f + '.pid', String(process.pid)); setInterval(() => fs.writeFileSync(f, String(Date.now())), 100); setTimeout(() => process.exit(0), 40000);\n";
/** La prueba: lanza al nieto separado de sí misma y se queda esperando. */
const PRUEBA = "const { spawn } = require('child_process'); const path = require('path');\nspawn(process.execPath, [path.join(__dirname, 'nieto.js'), process.argv[2]], { stdio: 'ignore', detached: true }).unref();\nsetTimeout(() => {}, 40000);\n";

/** Proyecto cuya orden de pruebas es un intermediario del sistema (como los lanzadores de paquetes) que llama a la prueba. */
function conNieto() {
  const dir = proyecto({ "nieto.js": NIETO, "prueba.js": PRUEBA });
  const marca = `${dir}.marca`;
  const barras = marca.split("\\").join("/");
  const lanzador = join(dir, WINDOWS ? "lanzar.cmd" : "lanzar");
  writeFileSync(lanzador, WINDOWS ? `@node "%~dp0prueba.js" "${barras}"\r\n` : `#!/bin/sh\nnode "$(dirname "$0")/prueba.js" "${barras}"\n`);
  if (!WINDOWS) chmodSync(lanzador, 0o755);
  return { dir, marca };
}

const dormir = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const leer = (/** @type {string} */ f) => { try { return readFileSync(f, "utf8"); } catch { return null; } };

async function esperarLatido(/** @type {string} */ marca) {
  for (let i = 0; i < 600; i++) { if (leer(marca) !== null) return; await dormir(100); }
  throw new Error("el proceso de la prueba no llegó a arrancar");
}

/** ¿Sigue anotando la hora? Si sigue, se mata para no dejarlo suelto. */
async function sigueVivo(/** @type {string} */ marca) {
  await dormir(1200);
  const a = leer(marca);
  await dormir(700);
  const vivo = leer(marca) !== a;
  if (vivo) { try { process.kill(Number(leer(`${marca}.pid`)), "SIGKILL"); } catch { /* acaba de morir */ } }
  return vivo;
}

/**
 * Un proceso aparte que corre las pruebas con el ejecutor local y, cuando el nieto ya trabaja, hace `accion`.
 * En Windows no se puede mandar una interrupción de consola desde otro proceso: el propio proceso emite la señal.
 */
function arnes(/** @type {{ dir: string, marca: string }} */ p, /** @type {"salida"|"interrupcion"|"interrupcion-atendida"} */ accion) {
  const guion = `${p.dir}.arnes.mjs`;
  writeFileSync(guion, [
    `import { RunnerLocal } from ${JSON.stringify(pathToFileURL(join(RAIZ, "core", "sandbox", "runner-local.js")).href)};`,
    "import { existsSync } from 'node:fs';",
    accion === "interrupcion-atendida" ? "process.on('SIGINT', () => console.log('atendida'));" : "",
    `const promesa = new RunnerLocal(${JSON.stringify(opciones(p.dir, WINDOWS ? ".\\lanzar" : "./lanzar", 30_000))}).test(${JSON.stringify(p.dir)});`,
    `const reloj = setInterval(() => { if (!existsSync(${JSON.stringify(p.marca)})) return; clearInterval(reloj);`,
    accion === "salida" ? "process.exit(7);" : "if (process.platform === 'win32') process.emit('SIGINT', 'SIGINT'); else process.kill(process.pid, 'SIGINT');",
    "}, 100);",
    "const r = await promesa; console.log(JSON.stringify({ infra: r.infraError, ok: r.ok, agotado: r.timedOut }));",
  ].join("\n"));
  const { NODE_TEST_CONTEXT: _o, ...env } = process.env;
  const proc = spawn(process.execPath, [guion], { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let salida = "";
  proc.stdout.on("data", (d) => { salida += d; });
  proc.stderr.on("data", (d) => { salida += d; });
  const reloj = setTimeout(() => proc.kill("SIGKILL"), 60_000);
  const fin = new Promise((r) => proc.on("close", (codigo, senal) => { clearTimeout(reloj); r({ codigo, senal, salida }); }));
  return /** @type {Promise<{ codigo: number|null, senal: string|null, salida: string }>} */ (fin);
}

describe("003: no queda nada en marcha", () => {
  test("CA-003-01: al agotar el tiempo se cierra todo lo que lanzó la prueba", async () => {
    const p = conNieto();
    const r = await new RunnerLocal(opciones(p.dir, WINDOWS ? ".\\lanzar" : "./lanzar", 8000)).test(p.dir);
    assert.equal(r.timedOut, true, r.stderr);
    assert.notEqual(leer(p.marca), null, "el nieto llegó a arrancar");
    assert.equal(await sigueVivo(p.marca), false);
  });

  test("CA-003-02: si el programa termina mientras la prueba corre, no queda nada", async () => {
    const p = conNieto();
    const fin = arnes(p, "salida");
    await esperarLatido(p.marca);
    assert.equal((await fin).codigo, 7);
    assert.equal(await sigueVivo(p.marca), false);
  });

  test("CA-003-02: al interrumpir se cierra todo y el programa termina", async () => {
    const p = conNieto();
    const fin = arnes(p, "interrupcion");
    await esperarLatido(p.marca);
    const r = await fin;
    assert.notEqual(r.codigo, 0, r.salida);
    assert.doesNotMatch(r.salida, /"agotado":true/, "no se esperó al tiempo máximo");
    assert.equal(await sigueVivo(p.marca), false);
  });

  test("CA-003-02: si otro atiende la interrupción, la prueba cortada no cuenta ni como roja ni como verde", async () => {
    const p = conNieto();
    const fin = arnes(p, "interrupcion-atendida");
    await esperarLatido(p.marca);
    const r = await fin;
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /"infra":true,"ok":false,"agotado":false/);
    assert.equal(await sigueVivo(p.marca), false);
  });

  // Spec 2026-12-05-linux-en-verde: lo que solo se puede comprobar donde hay grupos de procesos y señales entre procesos
  const SOLO_POSIX = "en Windows no hay grupos que cerrar sin el padre ni forma de mandar la interrupción desde otro proceso";

  test("linux-en-verde CA-003-01: tras un final normal, lo que la prueba dejó en su grupo se cierra", async (t) => {
    if (WINDOWS) return noVerificado(t, SOLO_POSIX);
    const p = conNieto();
    writeFileSync(join(p.dir, "prueba.js"), [
      "const { spawn } = require('child_process'); const fs = require('fs'); const path = require('path');",
      "spawn(process.execPath, [path.join(__dirname, 'nieto.js'), process.argv[2]], { stdio: 'ignore' }).unref();",
      "setInterval(() => { if (fs.existsSync(process.argv[2])) process.exit(0); }, 50);",
    ].join(" "));
    const r = await new RunnerLocal(opciones(p.dir, "./lanzar", 30_000)).test(p.dir);
    assert.equal(r.ok, true, r.stderr);
    assert.equal(await sigueVivo(p.marca), false);
  });

  test("linux-en-verde CA-003-02: una interrupción que llega desde otro programa lo cierra todo", async (t) => {
    if (WINDOWS) return noVerificado(t, SOLO_POSIX);
    const p = conNieto();
    const guion = `${p.dir}.externa.mjs`;
    writeFileSync(guion, [
      `import { RunnerLocal } from ${JSON.stringify(pathToFileURL(join(RAIZ, "core", "sandbox", "runner-local.js")).href)};`,
      `await new RunnerLocal(${JSON.stringify(opciones(p.dir, "./lanzar", 30_000))}).test(${JSON.stringify(p.dir)});`,
    ].join(" "));
    const { NODE_TEST_CONTEXT: _o, ...env } = process.env;
    const proc = spawn(process.execPath, [guion], { env, stdio: "ignore" });
    const reloj = setTimeout(() => proc.kill("SIGKILL"), 60_000);
    const fin = new Promise((r) => proc.on("close", (_c, senal) => { clearTimeout(reloj); r(senal); }));
    await esperarLatido(p.marca);
    proc.kill("SIGTERM");
    assert.equal(await fin, "SIGTERM", "el programa termina por la señal que recibió");
    assert.equal(await sigueVivo(p.marca), false);
  });

  test("CA-003-02: en POSIX se localizan también los descendientes que cambiaron de grupo", () => {
    const tabla = [[10, 1], [11, 10], [12, 11], [13, 1], [14, 12], [10, 14]];
    assert.deepEqual([.../** @type {any} */ (ejecutor).descendientes(/** @type {[number, number][]} */ (tabla), 10)].sort(), [11, 12, 14]);
  });
});
