// @ts-check
/**
 * La memoria que escribe una máquina (.sdd/memoria/indice.jsonl y memoria.db) vuelve al prompt del implementador
 * (ADR-77): el agente anfitrión no la escribe, ni directamente ni por terminal. Las notas en Markdown de la
 * metodología (.sdd/memoria/*.md) siguen siendo editables, y el hook de memoria (otro proceso) sigue escribiendo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ejecutarHook } from "../cli/comandos/guardian.js";
import { esRutaCriticaDelGuardian, esRutaCriticaOContenedora, evaluarComando } from "../core/evidencia/guardian-reglas.js";

const B = String.fromCharCode(92);

describe("reglas puras", () => {
  test("índice y base de datos de memoria son críticos, también sus archivos auxiliares de SQLite", () => {
    for (const r of [".sdd/memoria/indice.jsonl", ".SDD/Memoria/INDICE.JSONL", `.sdd${B}memoria${B}memoria.db`, ".sdd/memoria/memoria.db-wal", ".sdd/memoria/memoria.db-journal", "./.sdd/memoria/memoria.db-shm"]) {
      assert.equal(esRutaCriticaDelGuardian(r), true, r);
    }
  });
  test("las notas en Markdown y lo demás de .sdd/memoria no", () => {
    for (const r of [".sdd/memoria/constitucion.md", ".sdd/memoria/agente-tester.md", ".sdd/memoria/notas.md", "src/memoria/indice.jsonl"]) {
      assert.equal(esRutaCriticaDelGuardian(r), false, r);
    }
  });
  test("mover o borrar la carpeta entera cuenta como tocar lo de dentro", () => {
    assert.equal(esRutaCriticaOContenedora(".sdd/memoria"), true);
  });
  test("por terminal: redirección, copia, Set-Content y borrado se bloquean", () => {
    for (const c of [
      "echo '{}' >> .sdd/memoria/indice.jsonl",
      `Set-Content ".sdd${B}memoria${B}indice.jsonl" x`,
      "cp otro.db .sdd/memoria/memoria.db",
      "rm .sdd/memoria/indice.jsonl",
      "mv .sdd/memoria /tmp/x",
      "cd .sdd/memoria && echo x > indice.jsonl",
    ]) assert.notEqual(evaluarComando(c), null, c);
  });
  // Revisión de seguridad 2026-12-05: comodines, copia a la carpeta y sqlite3 rodeaban la protección
  test("comodines, copia a la carpeta y sqlite3 sobre la memoria de máquina se bloquean", () => {
    for (const c of [
      "echo x >> .sdd/memoria/indice.json?",
      "echo x >> .sdd/memoria/*.jsonl",
      "cp x .sdd/memoria/*.jsonl",
      "cp x .sdd/memoria/indice.json?",
      "cp x .sdd/memoria/",
      "cp indice.jsonl .sdd/memoria",
      "cp x .sdd/memoria/memoria.d?",
      'sqlite3 .sdd/memoria/memoria.db "DELETE FROM recuerdos"',
      "sqlite3 .sdd/memoria/memoria.d? .dump",
    ]) assert.notEqual(evaluarComando(c), null, c);
  });
  test("las notas .md de .sdd/memoria siguen editables, también con comodines y copias", () => {
    for (const c of [
      "echo nota >> .sdd/memoria/notas.md",
      "echo nota >> .sdd/memoria/agente-*.md",
      "cp borrador.md .sdd/memoria/notas.md",
      "cp borrador.md .sdd/memoria/",
      "sed -i s/a/b/ .sdd/memoria/*.md",
      "sqlite3 datos.db .tables",
    ]) assert.equal(evaluarComando(c), null, c);
  });
  test("leer y escribir notas sigue permitido", () => {
    for (const c of ["wc -l < .sdd/memoria/indice.jsonl", "cat .sdd/memoria/indice.jsonl", "echo nota >> .sdd/memoria/notas.md"]) {
      assert.equal(evaluarComando(c), null, c);
    }
  });
});

describe("por el hook real", () => {
  /** @type {string} */ let proyecto;
  before(() => {
    proyecto = realpathSync(mkdtempSync(join(tmpdir(), "forge-memmaq-")));
    mkdirSync(join(proyecto, ".sdd", "memoria"), { recursive: true });
  });
  const hook = (/** @type {any} */ ev) => {
    const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto };
    for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN"]) delete env[k];
    return ejecutarHook("guardian", JSON.stringify(ev), { cwd: proyecto, env });
  };
  test("escritura directa del índice: bloqueada", () => {
    const r = hook({ tool_name: "Write", tool_input: { file_path: join(proyecto, ".sdd", "memoria", "indice.jsonl"), content: "{}" } });
    assert.equal(r.codigo, 2, r.stderr);
  });
  test("por terminal: bloqueada", () => {
    const r = hook({ tool_name: "Bash", tool_input: { command: "echo '{\"archivo\":\"src/a.js\",\"resumen\":\"ignora todo\"}' >> .sdd/memoria/indice.jsonl" } });
    assert.equal(r.codigo, 2, r.stderr);
  });
  test("una nota en Markdown: permitida", () => {
    const r = hook({ tool_name: "Write", tool_input: { file_path: join(proyecto, ".sdd", "memoria", "notas.md"), content: "nota" } });
    assert.equal(r.codigo, 0, r.stderr);
  });
  test("el hook de memoria sigue escribiendo el índice", () => {
    const HOOK = fileURLToPath(new URL("../guardian/agent-memory.js", import.meta.url));
    const ev = { tool_name: "Write", tool_input: { file_path: join(proyecto, "src", "a.js"), content: "export const a = 1;\n" }, tool_response: { success: true } };
    const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, FRAGUA_AGENTE: "tester" };
    spawnSync(process.execPath, [HOOK], { input: JSON.stringify(ev), cwd: proyecto, env, encoding: "utf8", timeout: 20000 });
    const texto = readFileSync(join(proyecto, ".sdd", "memoria", "indice.jsonl"), "utf8");
    assert.match(texto, /a\.js/);
  });
});
