// @ts-check
/** CA-I01: `--help` por subcomando muestra su ayuda y no instala ni arranca nada. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "../cli/index.js");

describe("--help por subcomando (CA-I01)", () => {
  for (const sub of ["init", "update", "verificar", "ui"]) {
    for (const bandera of ["--help", "-h"]) {
      test(`${sub} ${bandera} muestra «Uso» y no toca el directorio`, () => {
        const dir = mkdtempSync(join(tmpdir(), "fragua-ayuda-"));
        try {
          const r = spawnSync(process.execPath, [CLI, sub, bandera], {
            cwd: dir, encoding: "utf8", timeout: 30_000,
            env: { ...process.env, ANTHROPIC_API_KEY: "", FORGE_LLM_PROVIDER: "stub" },
          });
          assert.equal(r.status, 0, r.stderr);
          assert.match(r.stdout, /Uso/);
          assert.match(r.stdout, new RegExp(sub));
          assert.deepEqual(readdirSync(dir), [], "no debe crear .claude ni .sdd ni nada");
        } finally { rmSync(dir, { recursive: true, force: true }); }
      });
    }
  }
});
