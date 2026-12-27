// @ts-check
/**
 * CA-001-01 (E1-08): las órdenes de lectura no callan un `estado.json` ilegible: lo dicen y salen con 1.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(fileURLToPath(new URL("..", import.meta.url)), "cli", "index.js");
/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

function carpeta() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-ilegible-")));
  creadas.push(d);
  return d;
}

/** @param {string|null} estado @param {string[]} args */
function orden(estado, ...args) {
  const d = carpeta();
  if (estado !== null) { mkdirSync(join(d, ".sdd")); writeFileSync(join(d, ".sdd", "estado.json"), estado); }
  return spawnSync(process.execPath, [CLI, ...args], { cwd: d, encoding: "utf8", input: "", timeout: 60_000, env: { ...process.env, FRAGUA_HOME: carpeta() } });
}

describe("CA-001-01: un estado ilegible se dice y la orden sale con 1", () => {
  for (const args of [["medidas"], ["medidas", "--json"], ["verificar", "--comprobar-aprobaciones"], ["verificar", "--comprobar-aprobaciones", "--json"]]) {
    test(args.join(" "), () => {
      const r = orden("{ roto", ...args);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout + r.stderr, /estado\.json no se puede leer/);
      if (args.includes("--json")) assert.equal(JSON.parse(r.stdout).ok, false);
    });

    test(`${args.join(" ")}: sin estado.json sigue saliendo con 0`, () => {
      const r = orden(null, ...args);
      assert.equal(r.status, 0, r.stdout + r.stderr);
    });
  }
});
