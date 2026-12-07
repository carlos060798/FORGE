// @ts-check
/**
 * La carpeta del guardián se llama `guardian/` (spec 2026-12-01-independencia-del-anfitrion, CA-004-03; decisión D2 del dueño,
 * 2026-12-01): la fuente no lleva el nombre de ninguna herramienta. La carpeta antigua (`claude-hooks/`) queda como compatibilidad
 * durante una versión MENOR: cada archivo es un reexport de una línea hacia `guardian/`, y los `.sh` delegan en los nuevos.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT } from "./helpers.js";

import { esRutaCriticaDelGuardian } from "../core/evidencia/guardian-reglas.js";
import { RUTAS_GUARDIAN } from "../core/instalacion/guardian-claude.js";

/** Nombre de la carpeta de compatibilidad, construido para que una sustitución masiva del nombre antiguo no rompa esta prueba. */
const COMPAT = ["claude", "hooks"].join("-");
const HOOKS_JS = ["pre-tool-guard.js", "agent-memory.js", "post-write-conventions.js", "context-manager.js", "ast-indexer.js", "ast-query.js", "query-memory.js", "model-registry.js", "guardian-anfitrion.js", "guardian-entrada.js"];
const SHARED = ["config.js", "entorno.js", "guardian-reglas.js", "protegidos.js", "hooks-anfitrion.js", "sello-guardian.js", "contrato.js"];
const correrHook = (/** @type {string} */ carpeta, /** @type {object} */ ev) => spawnSync(process.execPath, [join(ROOT, carpeta, "pre-tool-guard.js")], {
  input: JSON.stringify(ev), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT, FRAGUA_AGENTE: "", CLAUDE_AGENT_NAME: "" },
});

describe("guardian/ es la carpeta del guardián", () => {
  test("todos los hooks y los módulos compartidos viven en guardian/", () => {
    for (const f of HOOKS_JS) assert.ok(existsSync(join(ROOT, "guardian", f)), `falta guardian/${f}`);
    for (const f of SHARED) assert.ok(existsSync(join(ROOT, "guardian", "shared", f)), `falta guardian/shared/${f}`);
    assert.ok(existsSync(join(ROOT, "guardian", "package.json")), "guardian/package.json (type: module)");
    for (const f of ["pre-tool-guard.sh", "agent-memory.sh", "post-write-conventions.sh"]) assert.ok(existsSync(join(ROOT, "guardian", f)), f);
  });
  test("el guardián de guardian/ decide igual que siempre: 0 a lo benigno, 2 a lo peligroso", () => {
    assert.equal(correrHook("guardian", { tool_name: "Bash", tool_input: { command: "ls -la" } }).status, 0);
    assert.equal(correrHook("guardian", { tool_name: "Bash", tool_input: { command: "rm -rf .git" } }).status, 2);
  });
});

describe("la carpeta antigua es solo compatibilidad: reexports de una línea hacia guardian/", () => {
  test("cada .js de la carpeta antigua reexporta el de guardian/ y nada más", () => {
    for (const f of readdirSync(join(ROOT, COMPAT)).filter((f) => f.endsWith(".js"))) {
      const t = readFileSync(join(ROOT, COMPAT, f), "utf8").replace(/\r\n/g, "\n");
      const codigo = t.split("\n").filter((l) => l.trim() && !l.startsWith("//") && !l.startsWith("#!") && !l.startsWith("/*") && !l.startsWith(" *"));
      assert.deepEqual(codigo, [`export * from "../guardian/${f}";`], `${COMPAT}/${f} debe ser un reexport de una línea`);
    }
    for (const f of readdirSync(join(ROOT, COMPAT, "shared")).filter((f) => f.endsWith(".js"))) {
      const t = readFileSync(join(ROOT, COMPAT, "shared", f), "utf8").replace(/\r\n/g, "\n");
      const codigo = t.split("\n").filter((l) => l.trim() && !l.startsWith("//") && !l.startsWith("/*") && !l.startsWith(" *"));
      assert.deepEqual(codigo, [`export * from "../../guardian/shared/${f}";`], `${COMPAT}/shared/${f}`);
    }
  });
  test("el hook antiguo sigue funcionando por la ruta de compatibilidad (misma decisión)", () => {
    assert.equal(correrHook(COMPAT, { tool_name: "Bash", tool_input: { command: "ls -la" } }).status, 0);
    assert.equal(correrHook(COMPAT, { tool_name: "Bash", tool_input: { command: "rm -rf .git" } }).status, 2);
  });
});

describe("el resto del paquete apunta a guardian/", () => {
  test("package.json publica guardian/ y la carpeta antigua (compatibilidad)", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    assert.ok(pkg.files.includes("guardian/"));
    assert.ok(pkg.files.includes(`${COMPAT}/`));
  });
  test("el settings.json de este repositorio registra los hooks desde guardian/", () => {
    const t = readFileSync(join(ROOT, ".claude", "settings.json"), "utf8");
    assert.match(t, /\$\{CLAUDE_PROJECT_DIR\}\/guardian\/pre-tool-guard\.js/);
    assert.ok(!t.includes(`${COMPAT}/`), "settings.json ya no nombra la carpeta antigua");
  });
  test("las rutas del guardián y las rutas críticas conocen guardian/ y conservan la carpeta antigua", () => {
    assert.ok(RUTAS_GUARDIAN.includes("guardian/pre-tool-guard.js"));
    assert.ok(RUTAS_GUARDIAN.includes(`${COMPAT}/pre-tool-guard.js`));
    for (const r of ["guardian/pre-tool-guard.js", "guardian/shared/guardian-reglas.js", "guardian/package.json", `${COMPAT}/pre-tool-guard.js`]) assert.equal(esRutaCriticaDelGuardian(r), true, r);
    // Un proyecto de usuario puede tener su propia carpeta `guardian/`: solo los nombres del paquete son críticos
    for (const r of ["guardian/README.md", "guardian/mi-modulo.js", "src/guardian/x.js"]) assert.equal(esRutaCriticaDelGuardian(r), false, r);
  });
  test("la lista de archivos críticos de guardian/ coincide con el disco", () => {
    const enDisco = readdirSync(join(ROOT, "guardian")).filter((f) => f !== "shared").sort();
    for (const f of enDisco) assert.equal(esRutaCriticaDelGuardian(`guardian/${f}`), true, `guardian/${f} existe en el paquete y no es crítico: añádelo a ARCHIVOS_DEL_GUARDIAN`);
  });
  test("AGENTS.md y docs/hooks.md nombran guardian/ como carpeta vigente", () => {
    assert.match(readFileSync(join(ROOT, "AGENTS.md"), "utf8"), /`guardian\/`/);
    assert.match(readFileSync(join(ROOT, "docs", "hooks.md"), "utf8"), /directamente en `guardian\/`/);
  });
});
