// @ts-check
/**
 * J-14 (plan Fragua 2.0): el tiempo hasta el primer verde sale de los registros locales, o se dice «sin medir».
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "medir-primer-verde.mjs");

/** Un proyecto con los registros dados. @param {object[]} eventos @param {object[]} [gasto] */
function proyecto(eventos, gasto) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "fragua-medir-")));
  mkdirSync(join(dir, ".sdd"), { recursive: true });
  writeFileSync(join(dir, ".sdd", "events.jsonl"), `${eventos.map((e) => JSON.stringify(e)).join("\n")}\n{a medias`);
  if (gasto) {
    mkdirSync(join(dir, ".sdd", "motor", "run-1"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "motor", "run-1", "gasto.jsonl"), gasto.map((g) => JSON.stringify(g)).join("\n"));
  }
  return dir;
}
const evento = (/** @type {string} */ type, /** @type {string} */ ts, payload = {}) => ({ type, ts, payload });
const medir = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [GUION, ...args], { encoding: "utf8", timeout: 60_000 });

const REGISTRO = [
  evento("task_started", "2026-01-10T10:00:00.000Z"),
  evento("ciclo:rojo", "2026-01-10T10:01:00.000Z", { resultado: "fallan" }),
  evento("ciclo:ejecucion", "2026-01-10T10:02:00.000Z", { categoria: "fail", exitCode: 1 }),
  evento("ciclo:ejecucion", "2026-01-10T10:03:30.000Z", { categoria: "pass", exitCode: 0 }),
  evento("ciclo:ejecucion", "2026-01-10T10:09:00.000Z", { categoria: "pass", exitCode: 0 }),
];

describe("J-14: tiempo hasta el primer verde", () => {
  test("mide desde el primer registro hasta el primer verde, y dice fecha, sistema y lo que no incluye", () => {
    const r = medir("--cwd", proyecto(REGISTRO, [{ inputTokens: 900, outputTokens: 100 }]));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Tiempo hasta el primer verde: 3 min 30 s/);
    assert.match(r.stdout, /Primer verde: 2026-01-10T10:03:30\.000Z/);
    assert.match(r.stdout, /Sistema: .+ · Node v\d+/);
    assert.match(r.stdout, /No incluye/);
    assert.doesNotMatch(r.stdout, /proveedor de pruebas/);
  });

  test("con --desde mide desde ese momento; un momento posterior al verde se rechaza", () => {
    const dir = proyecto(REGISTRO);
    const r = medir("--cwd", dir, "--desde", "2026-01-10T09:00:00Z");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /1 h 3 min 30 s/);
    assert.equal(medir("--cwd", dir, "--desde", "2026-01-11T00:00:00Z").status, 2);
    assert.equal(medir("--cwd", dir, "--desde", "ayer").status, 2);
  });

  test("sin ningún verde registrado dice «sin medir», sin cifra", () => {
    for (const dir of [proyecto(REGISTRO.slice(0, 3)), realpathSync(mkdtempSync(join(tmpdir(), "fragua-medir-vacio-")))]) {
      const r = medir("--cwd", dir);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout, /sin medir/);
      assert.doesNotMatch(r.stdout, /\d+ (min|s)\b/);
    }
  });

  test("sin consumo anotado avisa de que puede ser el proveedor de pruebas", () => {
    const r = medir("--cwd", proyecto(REGISTRO, [{ inputTokens: 0, outputTokens: 0 }]));
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /proveedor de pruebas/);
  });

  test("la portada dice «sin medir», o da la cifra con fecha y sistema", () => {
    for (const [doc, patron] of /** @type {[string, RegExp][]} */ ([
      ["README.md", /Tiempo hasta el primer verde[^\n]*(sin medir|\d{4}-\d{2}-\d{2}[^\n]*(Windows|Linux))/i],
      ["README.en.md", /Time to first green[^\n]*(not measured|\d{4}-\d{2}-\d{2}[^\n]*(Windows|Linux))/i],
    ])) {
      const t = readFileSync(join(RAIZ, doc), "utf8");
      assert.match(t, patron, doc);
      assert.match(t, /medir-primer-verde\.mjs/, doc);
    }
  });
});
