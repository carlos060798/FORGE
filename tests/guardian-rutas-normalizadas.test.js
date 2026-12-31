// @ts-check
/**
 * E1-05 (P5, hallazgo N4 de 121): las rutas críticas se comparan normalizadas. En Windows `.sdd/estado.json.` (punto final),
 * `.sdd/estado.json::$DATA` (flujo principal) y `.SDD/x/../estado.json` son el mismo archivo que `.sdd/estado.json`.
 * Las órdenes se entregan al guardián como texto: ninguna se ejecuta. Los casos del hook usan un proyecto temporal.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { evaluarComando, motivoEscrituraDeEstado, motivoReemplazoDeEstado, esEstadoDelProyecto } from "../core/evidencia/guardian-reglas.js";
import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";

const RAIZ_REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARDIAN = join(RAIZ_REPO, "guardian", "pre-tool-guard.js");
const OPC = { protegidaConfig: esConfiguracionProtegida };
const VARIANTES = [".sdd/estado.json.", ".sdd/estado.json::$DATA", ".sdd/estado.json. . ", ".SDD/Estado.JSON", ".sdd/x/../estado.json", ".sdd\\estado.json."];
const CONTENIDO_APROBADO = JSON.stringify({ fase_actual: "tareas", spec_aprobado: true, pipeline_step: 4 });

describe("E1-05: el estado del proyecto se reconoce con cualquier forma de nombrarlo", () => {
  test("esEstadoDelProyecto normaliza punto final, flujo, mayúsculas y ..", () => {
    for (const r of VARIANTES) assert.equal(esEstadoDelProyecto(r), true, r);
    for (const r of [".sdd/estado.json.bak", ".sdd/estado.jsonx", "src/.sdd/estado.json", ".sdd/otro.json"]) assert.equal(esEstadoDelProyecto(r), false, r);
  });
  test("escribir los campos de aprobación por una variante se bloquea (función pura)", () => {
    for (const r of VARIANTES) assert.notEqual(motivoEscrituraDeEstado(r, '"spec_aprobado": true'), null, r);
  });
  test("reemplazar entero el estado aprobado por una variante se bloquea", () => {
    for (const r of VARIANTES) assert.notEqual(motivoReemplazoDeEstado(r, CONTENIDO_APROBADO), null, r);
  });
  test("las órdenes que pisan, borran o mueven el estado por una variante se bloquean (los casos de 113-M1)", () => {
    for (const c of ["echo x > .sdd/estado.json.", "echo x > .sdd/estado.json::$DATA", "Remove-Item .sdd/estado.json.", "rm .sdd/estado.json.", "mv a .sdd/estado.json.",
      "cp a '.sdd/estado.json::$DATA'", "echo '{\"spec_aprobado\":true}' > .sdd/estado.json."]) {
      assert.notEqual(evaluarComando(c, OPC), null, c);
    }
  });
});

describe("E1-05: el hook entero", () => {
  /** @type {string} */ let base;
  /** @type {string} */ let proyecto;
  /** @type {string} */ let casa;
  before(() => {
    base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-rutas-norm-")));
    proyecto = join(base, "proyecto");
    casa = join(base, "casa");
    mkdirSync(join(proyecto, ".sdd"), { recursive: true });
    mkdirSync(casa, { recursive: true });
    writeFileSync(join(proyecto, ".sdd", "estado.json"), CONTENIDO_APROBADO);
  });
  after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

  /** @param {string} herramienta @param {Record<string, unknown>} entrada */
  function guardian(herramienta, entrada) {
    /** @type {Record<string, string|undefined>} */
    const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, HOME: casa, USERPROFILE: casa };
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "FRAGUA_ANFITRION", "FORGE_ANFITRION", "HOMEDRIVE", "HOMEPATH"]) delete env[k];
    return spawnSync(process.execPath, [GUARDIAN, "--sin-registro"], { input: JSON.stringify({ tool_name: herramienta, tool_input: entrada }), encoding: "utf8", cwd: proyecto, timeout: 120_000, env }).status;
  }

  test("Write y Edit con punto final o flujo se bloquean; el archivo queda intacto", () => {
    for (const r of [".sdd/estado.json.", ".sdd/estado.json::$DATA"]) {
      assert.equal(guardian("Write", { file_path: join(proyecto, r), content: '{"fase_actual":"x"}' }), 2, `Write ${r}`);
      assert.equal(guardian("Edit", { file_path: join(proyecto, r), old_string: '"pipeline_step": 4', new_string: '"pipeline_step": 9' }), 2, `Edit ${r}`);
      assert.equal(guardian("Bash", { command: `echo '{}' > ${r}` }), 2, `Bash ${r}`);
    }
    assert.equal(readFileSync(join(proyecto, ".sdd", "estado.json"), "utf8"), CONTENIDO_APROBADO);
  });
  test("lo legítimo sigue pasando", () => {
    assert.equal(guardian("Write", { file_path: join(proyecto, "src", "a.js"), content: "export const a = 1;\n" }), 0);
    assert.equal(guardian("Bash", { command: "cat .sdd/estado.json" }), 0);
  });
});
