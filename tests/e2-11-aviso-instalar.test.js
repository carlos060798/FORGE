// @ts-check
/** E2-11: `init` en una subcarpeta de un repositorio avisa y dice cuál es la raíz; en la raíz no dice nada. */
import "./helpers-sin-residuos.js";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { entornoLimpio } from "./helpers-referencia-instalacion.js";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-subcarpeta-")));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

/** @param {string} nombre @param {string} sub */
function init(nombre, sub) {
  const repo = join(base, nombre);
  const casa = join(base, `${nombre}-casa`);
  const cwd = join(repo, sub);
  mkdirSync(join(repo, ".git"), { recursive: true });
  mkdirSync(cwd, { recursive: true });
  mkdirSync(casa, { recursive: true });
  const r = spawnSync(process.execPath, [CLI, "init", "--integracion", "claude"], { cwd, input: "", encoding: "utf8", timeout: 240_000, env: entornoLimpio(casa) });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  return { repo, salida: r.stdout + r.stderr };
}

test("init en una subcarpeta avisa y dice la raíz", () => {
  const { repo, salida } = init("a", join("paquetes", "web"));
  assert.match(salida, /Estás en una subcarpeta del repositorio/);
  assert.ok(salida.includes(`abre ${repo} y repite allí`), salida);
});

test("init en la raíz no dice nada de subcarpetas", () => {
  assert.doesNotMatch(init("b", ".").salida, /subcarpeta del repositorio/);
});
