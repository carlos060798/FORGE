// @ts-check
/**
 * Spec 2026-12-05-copia-ilegible-es-infraestructura (hallazgo E-03 de la segunda auditoría): si el entorno aislado no puede
 * leer la copia de trabajo (EIO en rutas profundas con Docker Desktop), el resultado es infraestructura, no «las pruebas no pasan».
 * Sin Docker: se guionizan las respuestas de la CLI. Con FORGE_TEST_DOCKER=1: una copia en una ruta profunda contra Docker de verdad.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { DockerCli } from "../core/sandbox/docker-cli.js";
import { SandboxRunner, CODIGO_SONDA_ILEGIBLE } from "../core/sandbox/sandbox-runner.js";
import { clasificar } from "../core/ciclo/router.js";

const RUNTIMES = JSON.stringify({ runc: { path: "runc" } });
const esSonda = (/** @type {string[]} */ a) => a[0] === "run" && a.some((x) => /-sonda$/.test(x));

/** @param {{ pruebas: number, sonda?: number|null }} guion */
function ejecutorFalso(guion) {
  /** @type {string[][]} */
  const llamadas = [];
  const base = { code: 0, stdout: "", stderr: "", timedOut: false };
  /** @type {import("../core/sandbox/docker-cli.js").Ejecutor} */
  const ejecutar = async (args) => {
    llamadas.push(args);
    if (args[0] === "version") return { ...base, stdout: "29.0.0\n" };
    if (args[0] === "info") return { ...base, stdout: RUNTIMES + "\n" };
    if (args[0] === "image") return { ...base, code: 1 };
    if (esSonda(args)) return guion.sonda === null ? { ...base, code: null, error: new Error("no arranca") } : { ...base, code: guion.sonda ?? 0 };
    if (args[0] === "run") return { ...base, code: guion.pruebas, stderr: "Error: EIO: i/o error, open '/deps/work/package.json'" };
    return base;
  };
  return { ejecutar, llamadas };
}

function proyecto() {
  const cwd = mkdtempSync(join(tmpdir(), "forge-eio-"));
  writeFileSync(join(cwd, "package.json"), '{"scripts":{"test":"node --test"}}');
  return cwd;
}
/** @param {ReturnType<typeof ejecutorFalso>} f @param {string} cwd */
const correr = (f, cwd) => new SandboxRunner({ runId: "r1", dirMotor: join(cwd, ".sdd", "motor", "r1"), lenguaje: "javascript", testCmd: "npm test", cli: new DockerCli(f) }).test(cwd);

describe("E-03: copia de trabajo ilegible dentro del aislamiento", () => {
  test("CA-001: pruebas que fallan y sonda que no lee → infraestructura con la causa", async () => {
    const cwd = proyecto();
    const r = await correr(ejecutorFalso({ pruebas: 251, sonda: CODIGO_SONDA_ILEGIBLE }), cwd);
    assert.equal(r.infraError, true);
    assert.equal(r.ok, false);
    assert.match(r.stderr, /ruta .*profunda/i);
    assert.equal(clasificar(r, { hayPruebas: true, pruebasIntactas: true }), "infra_error");
    rmSync(cwd, { recursive: true, force: true });
  });
  test("CA-002: pruebas que fallan y sonda que lee → fallo de pruebas sin cambios", async () => {
    const cwd = proyecto();
    const r = await correr(ejecutorFalso({ pruebas: 1, sonda: 0 }), cwd);
    assert.equal(r.infraError, false);
    assert.equal(r.exitCode, 1);
    assert.equal(clasificar(r, { hayPruebas: true, pruebasIntactas: true }), "fail");
    rmSync(cwd, { recursive: true, force: true });
  });
  test("CA-003: pruebas que pasan → sin sonda", async () => {
    const cwd = proyecto();
    const f = ejecutorFalso({ pruebas: 0 });
    const r = await correr(f, cwd);
    assert.equal(r.ok, true);
    assert.equal(f.llamadas.filter(esSonda).length, 0);
    rmSync(cwd, { recursive: true, force: true });
  });
  test("CA-003: tras una sonda buena no se repite en la sesión (la mutación hace fallar las pruebas muchas veces)", async () => {
    const cwd = proyecto();
    const f = ejecutorFalso({ pruebas: 1, sonda: 0 });
    const sr = new SandboxRunner({ runId: "r1", dirMotor: join(cwd, ".sdd", "motor", "r1"), lenguaje: "javascript", testCmd: "npm test", cli: new DockerCli(f) });
    await sr.test(cwd); await sr.test(cwd); await sr.test(cwd);
    assert.equal(f.llamadas.filter(esSonda).length, 1);
    rmSync(cwd, { recursive: true, force: true });
  });
  test("CA-004: la sonda corre con el mismo aislamiento, sin escribir", async () => {
    const cwd = proyecto();
    const f = ejecutorFalso({ pruebas: 1, sonda: 0 });
    await correr(f, cwd);
    const sonda = f.llamadas.find(esSonda);
    const pruebas = f.llamadas.find((a) => a[0] === "run" && !esSonda(a));
    assert.ok(sonda && pruebas);
    const valor = (/** @type {string[]} */ a, /** @type {string} */ k) => a[a.indexOf(k) + 1];
    for (const k of ["--network", "--user", "--cap-drop", "--security-opt", "--memory", "--pids-limit", "--cpus", "--ipc"]) assert.equal(valor(sonda, k), valor(pruebas, k), k);
    assert.ok(sonda.includes("--read-only"));
    assert.notEqual(valor(sonda, "--user").split(":")[0], "0");
    const montaje = sonda.find((x) => x.startsWith("type=bind,")) ?? "";
    assert.match(montaje, /,readonly$/);
    assert.equal(montaje.replace(/,readonly$/, ""), pruebas.find((x) => x.startsWith("type=bind,")));
    rmSync(cwd, { recursive: true, force: true });
  });
  test("CA-005: sonda que no arranca u otro código → se conserva el resultado de las pruebas", async () => {
    for (const sonda of [null, 127, 1]) {
      const cwd = proyecto();
      const r = await correr(ejecutorFalso({ pruebas: 1, sonda }), cwd);
      assert.equal(r.infraError, false, String(sonda));
      assert.equal(r.exitCode, 1);
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});

const conDocker = process.env.FORGE_TEST_DOCKER === "1" && (await new DockerCli().disponible()).ok;
describe("E-03 con Docker real", { skip: conDocker ? false : "sin FORGE_TEST_DOCKER=1 o sin Docker" }, () => {
  test("una ruta de 18 carpetas da infraestructura, no fallo de pruebas", { timeout: 600_000 }, async () => {
    const raiz = mkdtempSync(join(tmpdir(), "fe-"));
    let cwd = raiz;
    for (let i = 0; i < 18; i++) cwd = join(cwd, "p" + i);
    mkdirSync(cwd, { recursive: true });
    writeFileSync(join(cwd, "package.json"), '{"name":"x","scripts":{"test":"node -e \\"process.exit(0)\\""}}');
    const runner = new SandboxRunner({ runId: "eio", dirMotor: join(cwd, ".sdd", "motor", "eio"), lenguaje: "javascript", testCmd: "npm test" });
    try {
      const r = await runner.test(cwd);
      // Si este equipo no reproduce el EIO, pasa (ok); si lo reproduce, debe ser infraestructura, nunca un fallo de pruebas
      assert.ok(r.ok || r.infraError, `ni ok ni infraestructura: código ${r.exitCode}\n${r.stderr.slice(0, 500)}`);
      if (r.infraError) assert.match(r.stderr, /profunda|Docker/i);
      console.log(`# docker real: ok=${r.ok} infraError=${r.infraError} codigo=${r.exitCode}`);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
  test("control: en una ruta corta, unas pruebas que fallan siguen siendo un fallo de pruebas", { timeout: 600_000 }, async () => {
    const cwd = mkdtempSync(join(tmpdir(), "fe-"));
    writeFileSync(join(cwd, "package.json"), '{"name":"x","scripts":{"test":"node -e \\"process.exit(1)\\""}}');
    try {
      const r = await new SandboxRunner({ runId: "eio2", dirMotor: join(cwd, ".sdd", "motor", "eio2"), lenguaje: "javascript", testCmd: "npm test" }).test(cwd);
      assert.equal(r.infraError, false, r.stderr.slice(0, 500));
      assert.equal(r.ok, false);
      assert.equal(clasificar(r, { hayPruebas: true, pruebasIntactas: true }), "fail");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
