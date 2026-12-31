// @ts-check
/**
 * Spec 2026-12-29-abrir-y-avisar-antes, HU-002: Docker Desktop en Windows no deja leer una carpeta montada a más de 16 niveles.
 * La copia de trabajo se monta desde un sitio con pocos niveles y, además, se comprueba que se lee antes de llamar a un modelo.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { NIVELES_DE_MONTAJE, carpetaDeCopias, carpetaTemporalDeCopias, niveles } from "../core/sandbox/carpeta-de-copias.js";
import { comprobarLecturaDeDocker } from "../core/sandbox/lectura.js";
import { barrerCopiasDeSesiones } from "../core/ciclo/restos.js";
import { DockerCli } from "../core/sandbox/docker-cli.js";
import { CODIGO_SONDA_ILEGIBLE, SandboxRunner } from "../core/sandbox/sandbox-runner.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = { code: 0, stdout: "", stderr: "", timedOut: false };
/** @param {(args: string[]) => Partial<import("../core/sandbox/docker-cli.js").ResultadoProceso>} responder */
function docker(responder) {
  /** @type {string[][]} */ const llamadas = [];
  return { llamadas, cli: new DockerCli({ ejecutar: async (args) => { llamadas.push(args); return { ...base, ...responder(args) }; } }) };
}
const montaje = (/** @type {string[]} */ a) => /source=(.*),target=/.exec(a[a.indexOf("--mount") + 1])?.[1] ?? "";
function proyecto() {
  const cwd = mkdtempSync(join(tmpdir(), "lee-"));
  writeFileSync(join(cwd, "package.json"), '{"name":"x","scripts":{"test":"node --test"}}');
  return cwd;
}

describe("dónde se hace la copia", () => {
  test("cuenta niveles, no caracteres", () => {
    assert.equal(niveles("C:\\a\\b\\c", "win32"), 3);
    assert.equal(niveles("C:\\" + "x".repeat(200) + "\\b", "win32"), 2);
    assert.equal(niveles("/a/b", "linux"), 2);
  });
  test("en Windows, justo en el límite se queda en el proyecto; un nivel más, en la carpeta temporal", () => {
    // .sdd/motor/<sesión>/staging/<copia> son cinco niveles
    const motor = (/** @type {number} */ n) => ["C:", ...Array(n).fill("a"), ".sdd", "motor", "r1"].join("\\");
    const o = { plataforma: "win32", temporal: "C:\\Users\\ana\\AppData\\Local\\Temp" };
    assert.equal(carpetaDeCopias(motor(NIVELES_DE_MONTAJE - 5), o), motor(NIVELES_DE_MONTAJE - 5) + "\\staging");
    const fuera = carpetaDeCopias(motor(NIVELES_DE_MONTAJE - 4), o);
    assert.ok(fuera.startsWith(o.temporal + "\\fragua-copias-"), fuera);
    assert.ok(niveles(fuera, "win32") + 1 <= NIVELES_DE_MONTAJE);
  });
  test("en Linux y macOS no cambia nunca", () => {
    const motor = "/" + Array(30).fill("a").join("/") + "/.sdd/motor/r1";
    for (const plataforma of ["linux", "darwin"]) assert.equal(carpetaDeCopias(motor, { plataforma, temporal: "/tmp" }), motor + "/staging");
  });
  test("si la carpeta temporal tampoco sirve, se queda en el proyecto (y la comprobación lo dirá)", () => {
    const motor = ["C:", ...Array(20).fill("a"), ".sdd", "motor", "r1"].join("\\");
    assert.equal(carpetaDeCopias(motor, { plataforma: "win32", temporal: ["C:", ...Array(15).fill("t")].join("\\") }), motor + "\\staging");
  });
  test("lo que una sesión cortada dejó en la carpeta temporal se barre, y no lo de otro proyecto", () => {
    const [mio, ajeno] = [proyecto(), proyecto()];
    const copia = (/** @type {string} */ p) => { const d = join(carpetaTemporalDeCopias(p), "run-1", "c1"); mkdirSync(d, { recursive: true }); writeFileSync(join(d, "a.js"), "x"); return d; };
    const [a, b] = [copia(mio), copia(ajeno)];
    assert.deepEqual(barrerCopiasDeSesiones(mio), []);
    assert.ok(!existsSync(a));
    assert.ok(existsSync(b));
    barrerCopiasDeSesiones(ajeno);
    assert.ok(!existsSync(carpetaTemporalDeCopias(ajeno)), "no queda ni la carpeta vacía");
  });
});

describe("comprobar que Docker lee la carpeta", () => {
  test("se lee: ok, con el mismo aislamiento, de solo lectura y sin dejar nada", async () => {
    const cwd = proyecto();
    const d = docker(() => ({}));
    assert.deepEqual(await comprobarLecturaDeDocker({ cwd, lenguaje: "javascript", cli: d.cli }), { ok: true, texto: "" });
    const run = d.llamadas.find((a) => a[0] === "run") ?? [];
    for (const x of ["--read-only", "none", "ALL", "no-new-privileges"]) assert.ok(run.includes(x), x);
    assert.match(run[run.indexOf("--mount") + 1], /,target=\/deps\/work,readonly$/, "donde mira la sonda");
    assert.ok(!existsSync(montaje(run)));
    assert.deepEqual(readdirSync(cwd), ["package.json"]);
  });
  test("no se lee: lo dice, con la causa y adónde mover el proyecto", async () => {
    const r = await comprobarLecturaDeDocker({ cwd: proyecto(), lenguaje: "javascript", cli: docker((a) => (a[0] === "run" ? { code: CODIGO_SONDA_ILEGIBLE } : {})).cli });
    assert.equal(r.ok, false);
    assert.match(r.texto, /Docker no puede leer la carpeta[\s\S]*[Mm]ueve el proyecto/);
  });
  test("Docker no crea el contenedor o no contesta: tampoco se sigue", async () => {
    for (const [falla, texto] of /** @type {const} */ ([[{ code: 125, stderr: "Mounts denied: no compartida" }, /Mounts denied/], [{ code: null, timedOut: true }, /no contestó/]])) {
      const r = await comprobarLecturaDeDocker({ cwd: proyecto(), lenguaje: "javascript", cli: docker((a) => (a[0] === "run" ? falla : {})).cli });
      assert.equal(r.ok, false);
      assert.match(r.texto, texto);
    }
  });
  test("si las dependencias no se pueden preparar, lo dice antes de tocar Docker, en lugar de romperse", async () => {
    const cwd = proyecto();
    writeFileSync(join(cwd, "pnpm-workspace.yaml"), "packages: [p/*]\n");
    mkdirSync(join(cwd, "p", "a"), { recursive: true });
    writeFileSync(join(cwd, "p", "a", "package.json"), '{"name":"a"}');
    const d = docker(() => ({}));
    const r = await comprobarLecturaDeDocker({ cwd, lenguaje: "javascript", cli: d.cli });
    assert.equal(r.ok, false);
    assert.match(r.texto, /No se pueden preparar las dependencias.*pnpm-lock\.yaml[\s\S]*Qué hacer: /);
    assert.ok(!d.llamadas.some((a) => a[0] === "run"));
  });
  test("sin imagen: doctor no descarga y dice que no lo comprobó; run la descarga, y si no puede se detiene", async () => {
    const sin = docker((a) => (a[0] === "image" ? { code: 1 } : {}));
    const r = await comprobarLecturaDeDocker({ cwd: proyecto(), lenguaje: "javascript", cli: sin.cli });
    assert.equal(r.ok, null);
    assert.ok(!sin.llamadas.some((a) => a[0] === "pull" || a[0] === "run"));
    const baja = docker((a) => (a[0] === "image" ? { code: 1 } : {}));
    assert.equal((await comprobarLecturaDeDocker({ cwd: proyecto(), lenguaje: "javascript", cli: baja.cli, descargar: true })).ok, true);
    const falla = await comprobarLecturaDeDocker({ cwd: proyecto(), lenguaje: "javascript", descargar: true, cli: docker((a) => (a[0] === "image" || a[0] === "pull" ? { code: 1, stderr: "sin red" } : {})).cli });
    assert.equal(falla.ok, false);
    assert.match(falla.texto, /sin red/);
  });
});

describe("run se detiene antes de llamar al modelo", () => {
  test("con la carpeta ilegible: salida 4, cero llamadas y la etapa sin tocar", () => {
    const cwd = proyecto();
    mkdirSync(join(cwd, ".sdd"));
    writeFileSync(join(cwd, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "code" }));
    writeFileSync(join(cwd, "tareas.json"), JSON.stringify([{ id: "T1", titulo: "Sumar", descripcion: "suma", agente: "desarrollador-backend", archivos_afectados: ["suma.js"] }]));
    const registro = join(cwd, "docker.jsonl");
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FORGE_|FRAGUA_|ANTHROPIC_|OPENAI_|GEMINI_|NODE_TEST_CONTEXT)/.test(k)));
    const r = spawnSync(process.execPath, [join(RAIZ, "tests", "fixtures", "forge-docker-falso.mjs"), "run", "--tasks", "tareas.json", "--proveedor", "stub", "--force"], {
      cwd, encoding: "utf8", timeout: 120_000, env: { ...env, FRAGUA_LLM_PROVIDER: "stub", FALSO_ILEGIBLE: "1", FALSO_REGISTRO: registro, FORGE_HOME: join(cwd, "home") },
    });
    assert.equal(r.status, 4, r.stdout + r.stderr);
    assert.match(r.stderr, /Docker no puede leer la carpeta/);
    assert.match(r.stderr, /No se llamó a ningún modelo/);
    const ordenes = readFileSync(registro, "utf8").trim().split("\n").map((l) => JSON.parse(l).orden);
    assert.ok(ordenes.includes("sonda") && !ordenes.includes("run"), ordenes.join());
    const eventos = existsSync(join(cwd, ".sdd", "events.jsonl")) ? readFileSync(join(cwd, ".sdd", "events.jsonl"), "utf8") : "";
    assert.doesNotMatch(eventos, /task_started|llm/);
  });
});

const conDocker = process.env.FORGE_TEST_DOCKER === "1" && (await new DockerCli().disponible()).ok;
describe("con Docker real", { skip: conDocker ? false : "sin FORGE_TEST_DOCKER=1 o sin Docker" }, () => {
  test("un proyecto a 20 niveles se comprueba y sus pruebas corren", { timeout: 600_000 }, async () => {
    let cwd = mkdtempSync(join(tmpdir(), "fe-"));
    while (niveles(cwd) < 20) cwd = join(cwd, "p");
    mkdirSync(join(cwd, "src", "a", "b"), { recursive: true });
    writeFileSync(join(cwd, "src", "a", "b", "x.js"), "module.exports = 1;");
    writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: "x", scripts: { test: "node -e \"process.exit(require('./src/a/b/x.js') === 1 ? 0 : 1)\"" } }));
    assert.deepEqual(await comprobarLecturaDeDocker({ cwd, lenguaje: "javascript", cli: new DockerCli() }), { ok: true, texto: "" });
    const r = await new SandboxRunner({ runId: "hondo", dirMotor: join(cwd, ".sdd", "motor", "hondo"), lenguaje: "javascript", testCmd: "npm test" }).test(cwd);
    assert.ok(r.ok, r.stderr.slice(0, 500));
    assert.ok(!existsSync(carpetaTemporalDeCopias(cwd)), "la copia se borra");
  });
});
