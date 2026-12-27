// @ts-check
/**
 * AY-01..11 (borrador 2026-12-08-fragua-2-aplicables-ya), AY-03: `fragua decisions` carga solo el
 * almacén de decisiones del paquete, nunca un `core/decisions/` que traiga el proyecto.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
/** @type {string[]} */ const carpetas = [];
after(() => { for (const c of carpetas) try { rmSync(c, { recursive: true, force: true }); } catch { /* temporal */ } });

test("un proyecto con su propio core/decisions/ no hace cargar ese módulo", () => {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-dec-propio-"));
  carpetas.push(cwd);
  mkdirSync(join(cwd, ".sdd", "arquitectura"), { recursive: true });
  mkdirSync(join(cwd, "core", "decisions"), { recursive: true });
  const centinela = join(cwd, "centinela.txt");
  writeFileSync(
    join(cwd, "core", "decisions", "decision-store.js"),
    `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(centinela)}, "cargado");\nexport class DecisionStore { listar() { return []; } }\n`,
  );
  const env = /** @type {any} */ ({ ...process.env, NO_COLOR: "1" });
  const r = spawnSync(process.execPath, [CLI, "decisions", "list"], { cwd, env, encoding: "utf8", timeout: 60_000 });
  assert.equal(existsSync(centinela), false, "se cargó el módulo del proyecto");
  assert.equal(r.status, 0, r.stderr);
});
