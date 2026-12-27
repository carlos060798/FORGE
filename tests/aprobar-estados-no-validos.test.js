// @ts-check
/**
 * Borrador 2026-12-08-fragua-2-aplicables-ya, AY-02: `fragua aprobar` sale con 1 y deja el archivo
 * intacto cuando no hay nada válido que aprobar, y el aviso no invita a borrar el estado.
 * No llega nunca a pedir el código: todas las ramas terminan antes del terminal.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
/** @type {string[]} */ const carpetas = [];
after(() => { for (const c of carpetas) try { rmSync(c, { recursive: true, force: true }); } catch { /* temporal */ } });

function proyecto(/** @type {string|null} */ estado) {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-aprobar-"));
  carpetas.push(cwd);
  mkdirSync(join(cwd, ".sdd", "especificaciones"), { recursive: true });
  if (estado !== null) writeFileSync(join(cwd, ".sdd", "estado.json"), estado);
  return cwd;
}

function aprobar(/** @type {string} */ cwd, /** @type {string[]} */ args) {
  const env = /** @type {any} */ ({ ...process.env, NO_COLOR: "1" });
  const r = spawnSync(process.execPath, [CLI, "aprobar", ...args], { cwd, env, encoding: "utf8", timeout: 60_000, input: "" });
  return { status: r.status, salida: `${r.stdout}\n${r.stderr}` };
}

for (const [nombre, contenido] of [["un valor suelto", "5"], ["una lista", "[]"], ["nulo", "null"], ["un JSON roto", "{ no"]]) {
  test(`un estado que es ${nombre}: salida 1, archivo intacto y sin invitar a borrarlo`, () => {
    const cwd = proyecto(contenido);
    const r = aprobar(cwd, ["spec"]);
    assert.equal(r.status, 1, r.salida);
    assert.equal(readFileSync(join(cwd, ".sdd", "estado.json"), "utf8"), contenido);
    assert.match(r.salida, /estado\.json/);
    assert.doesNotMatch(r.salida, /b[oó]rralo/i);
    assert.doesNotMatch(r.salida, /TypeError|at .*\.js:\d+/);
  });
}

test("sin objetivo: salida 1", () => {
  assert.equal(aprobar(proyecto(null), []).status, 1);
});

test("delegación con una ruta no válida: salida 1", () => {
  assert.equal(aprobar(proyecto(null), ["delegacion", "../fuera.md"]).status, 1);
});

test("sin estado.json: salida 1 y no se crea", () => {
  const cwd = proyecto(null);
  assert.equal(aprobar(cwd, ["spec"]).status, 1);
  assert.throws(() => readFileSync(join(cwd, ".sdd", "estado.json")));
});
