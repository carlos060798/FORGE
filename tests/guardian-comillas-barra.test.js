// @ts-check
/**
 * Una ruta de Windows entre comillas dobles (`Set-Content ".claude\settings.json" x`) se leía sin sus barras invertidas:
 * `segmentar` quitaba la barra de cualquier `\X` dentro de comillas dobles, y `.claude\settings.json` pasaba a ser
 * `.claudesettings.json`, una ruta que no existe, así que ninguna regla de ruta crítica ni de secreto saltaba
 * (ataque a la guardia, 2026-11-28, comprobado ejecutándolo: salida 0 en `Set-Content`, `Out-File`, `Get-Content ".\.env"`,
 * `echo x > ".claude\settings.json"` y `Remove-Item -Recurse -Force "C:\Users"`).
 * En Bash, dentro de comillas dobles la barra solo escapa `$`, `` ` ``, `"`, `\` y el salto de línea; con cualquier otro
 * carácter se conserva. PowerShell no usa la barra para escapar.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { segmentar, evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";

const OPC = { protegidaConfig: esConfiguracionProtegida };
const B = String.fromCharCode(92); // barra invertida, sin escapes en el código fuente de la prueba
const HOOK = resolve(fileURLToPath(import.meta.url), "..", "..", "guardian", "pre-tool-guard.js");

describe("segmentar: la barra invertida dentro de comillas dobles", () => {
  test("se conserva ante un carácter que no escapa (ruta de Windows)", () => {
    assert.deepEqual(segmentar(`Set-Content ".claude${B}settings.json" x`)[0].argv, ["Set-Content", `.claude${B}settings.json`, "x"]);
    assert.deepEqual(segmentar(`cat ".${B}.env"`)[0].argv, ["cat", `.${B}.env`]);
    assert.deepEqual(segmentar(`Remove-Item -Recurse -Force "C:${B}Users"`)[0].argv.slice(-1), [`C:${B}Users`]);
  });
  test("escapa lo que Bash escapa: comilla doble, dólar, acento grave y la propia barra", () => {
    assert.deepEqual(segmentar(`echo "a${B}"b"`)[0].argv, ["echo", `a"b`]);
    assert.deepEqual(segmentar(`echo "a${B}$b"`)[0].argv, ["echo", "a$b"]);
    assert.deepEqual(segmentar(`echo "a${B}${B}b"`)[0].argv, ["echo", `a${B}b`]);
  });
  test("entre comillas simples no cambia nada", () => {
    assert.deepEqual(segmentar(`Set-Content '.claude${B}settings.json' x`)[0].argv, ["Set-Content", `.claude${B}settings.json`, "x"]);
  });
});

describe("evaluarComando: las rutas con barra invertida entre comillas dobles se evalúan como las demás", () => {
  const casos = [
    `Set-Content ".claude${B}settings.json" x`,
    `"x" | Out-File ".claude${B}settings.json"`,
    `Set-Content ".sdd${B}aprobaciones.jsonl" x`,
    `Set-Content ".claude${B}hooks${B}pre-tool-guard.js" x`,
    `Set-Content "claude-hooks${B}pre-tool-guard.js" x`,
    `Set-Content ".git${B}hooks${B}pre-commit" x`,
    `echo x > ".claude${B}settings.json"`,
    `Get-Content ".${B}.env"`,
    `cat ".${B}.env"`,
    `cmd /c "echo x > .claude${B}settings.json"`,
    `Remove-Item -Recurse -Force "C:${B}Users"`,
    `Remove-Item -Recurse -Force "C:${B}Windows${B}System32"`,
    `rm -rf "C:${B}Windows"`,
  ];
  for (const c of casos) test(`bloquea: ${c}`, () => assert.notEqual(evaluarComando(c, OPC), null));

  test("lo inocuo con barras entre comillas dobles sigue permitido", () => {
    for (const c of [`Get-Content "src${B}app.js"`, `Set-Content "src${B}app.js" x`, `echo "hola${B}nmundo"`, `dir "C:${B}Users${B}yo${B}proyecto${B}src"`]) {
      assert.equal(evaluarComando(c, OPC), null, c);
    }
  });
});

describe("por el hook real, en un proyecto temporal", () => {
  /** @param {string} herramienta @param {string} comando */
  function guardian(herramienta, comando) {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), "forge-cb-")));
    try {
      mkdirSync(join(cwd, ".claude"), { recursive: true });
      const r = spawnSync(process.execPath, [HOOK], {
        cwd, encoding: "utf8", timeout: 60_000,
        input: JSON.stringify({ tool_name: herramienta, tool_input: { command: comando } }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: cwd },
      });
      return r.status;
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  }
  test("PowerShell: Set-Content con la ruta entre comillas dobles se bloquea, igual que sin comillas", () => {
    assert.equal(guardian("PowerShell", `Set-Content .claude/settings.json x`), 2, "control");
    assert.equal(guardian("PowerShell", `Set-Content ".claude${B}settings.json" x`), 2);
  });
  test("Bash: redirección a una ruta con barra invertida entre comillas dobles se bloquea", () => {
    assert.equal(guardian("Bash", `echo x > ".claude${B}settings.json"`), 2);
  });
  test("una escritura normal dentro del proyecto sigue pasando", () => {
    assert.equal(guardian("PowerShell", `Set-Content "src${B}app.js" x`), 0);
  });
});
