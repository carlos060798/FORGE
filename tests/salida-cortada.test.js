// @ts-check
/** Si quien lee cierra la salida antes de tiempo (`fragua doctor | head`), la orden acaba sin error y con su propio código. */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../cli/index.js", import.meta.url));

/** @param {string[]} args @param {boolean} cortar @returns {Promise<{ codigo: number|null, error: string }>} */
function lanzar(args, cortar) {
  const cwd = mkdtempSync(join(tmpdir(), "salida-"));
  const h = spawn(process.execPath, [CLI, ...args], { cwd, env: { ...process.env, FRAGUA_HOME: join(cwd, "estado") }, stdio: ["ignore", "pipe", "pipe"] });
  let error = "";
  h.stderr.on("data", (d) => { error += d; });
  if (cortar) h.stdout.destroy(); else h.stdout.resume();
  return new Promise((listo, mal) => { h.on("error", mal); h.on("close", (codigo) => listo({ codigo, error })); });
}

for (const args of [["doctor"], ["--help"], ["versiones", "guardar"]]) {
  test(`fragua ${args.join(" ")}: cortar la salida no cambia el resultado`, async () => {
    const [entera, cortada] = await Promise.all([lanzar(args, false), lanzar(args, true)]);
    assert.doesNotMatch(cortada.error, /EPIPE|Unhandled/);
    assert.equal(cortada.codigo, entera.codigo);
  });
}
