// @ts-check
/**
 * Los hooks instalados en `.claude/hooks/` usan `import` (ESM). En un proyecto con `"type": "commonjs"` (lo que escribe
 * `npm init -y` en npm 11) Node los trata como CommonJS y fallan con «Cannot use import statement outside a module»; el
 * guardián falla cerrado y bloquea todo. Hallazgo del crítico de reproducibilidad del 2026-11-28, verificado a mano.
 * `init` deja un `package.json` con `"type": "module"` dentro de `.claude/hooks/`, que pasa a ser el más cercano.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { forge } from "./instalacion-ayudas.js";

const temporal = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

/** @param {string} cwd @param {object} evento */
function guardian(cwd, evento) {
  const r = spawnSync(process.execPath, [join(cwd, ".claude", "hooks", "pre-tool-guard.js")], {
    cwd, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000,
    env: { ...process.env, CLAUDE_PROJECT_DIR: cwd },
  });
  return { codigo: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

describe("hooks instalados en un proyecto con package.json", () => {
  for (const tipo of ["commonjs", "module", null]) {
    test(`type ${tipo ?? "sin campo"}: el guardián se ejecuta, deja pasar lo inocuo y bloquea lo peligroso`, () => {
      const cwd = temporal("forge-hcjs-"); const home = temporal("forge-hcjs-h-");
      try {
        writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: "p", version: "1.0.0", ...(tipo ? { type: tipo } : {}) }));
        const r = forge(cwd, home, "init");
        assert.equal(r.status, 0, r.salida);
        const ok = guardian(cwd, { tool_name: "Write", tool_input: { file_path: "src/a.js", content: "x" } });
        assert.equal(ok.codigo, 0, `lo inocuo debe pasar: ${ok.salida}`);
        assert.doesNotMatch(ok.salida, /Cannot use import statement/);
        const mal = guardian(cwd, { tool_name: "Bash", tool_input: { command: "rm -rf /" } });
        assert.equal(mal.codigo, 2, `lo peligroso debe bloquearse: ${mal.salida}`);
      } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
    });
  }
  test("el package.json de los hooks es de tipo módulo y no toca el del proyecto", () => {
    const cwd = temporal("forge-hcjs-"); const home = temporal("forge-hcjs-h-");
    try {
      const propio = JSON.stringify({ name: "p", type: "commonjs" });
      writeFileSync(join(cwd, "package.json"), propio);
      assert.equal(forge(cwd, home, "init").status, 0);
      assert.deepEqual(JSON.parse(readFileSync(join(cwd, ".claude", "hooks", "package.json"), "utf8")).type, "module");
      assert.equal(readFileSync(join(cwd, "package.json"), "utf8"), propio, "el package.json del proyecto no cambia");
    } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
  });
  test("otra herramienta (codex) no recibe ese archivo: no instala hooks de Claude Code", () => {
    const cwd = temporal("forge-hcjs-"); const home = temporal("forge-hcjs-h-");
    try {
      assert.equal(forge(cwd, home, "init", "--integracion", "codex").status, 0);
      assert.ok(!existsSync(join(cwd, ".claude", "hooks", "package.json")));
    } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
  });
});
