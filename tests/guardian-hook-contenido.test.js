// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G17, CA-G18, CA-G20 (hallazgos N6, N8, N2, en el hook).
 *  - N6: los secretos, los ADR y .sdd/estado.json se miran también en `edits[].new_string` (MultiEdit) y `new_source` (NotebookEdit),
 *    con los patrones de la fuente única (core/evidencia/guardian-reglas.js).
 *  - N8: no se LEEN credenciales de nube, npm, red ni claves SSH; sí se pueden ESCRIBIR (un .npmrc de proyecto es editable).
 *  - N2: un comando que supera el máximo se bloquea y el mensaje lo explica.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HOOK = resolve(dirname(fileURLToPath(import.meta.url)), "..", "guardian", "pre-tool-guard.js");

/** @type {string} */ let proyecto;
before(() => {
  proyecto = mkdtempSync(join(tmpdir(), "fragua-cont-"));
  mkdirSync(join(proyecto, ".sdd", "arquitectura"), { recursive: true });
  mkdirSync(join(proyecto, "src"), { recursive: true });
  writeFileSync(join(proyecto, "src", "a.js"), "const a = 1;\n");
  writeFileSync(join(proyecto, ".sdd", "arquitectura", "ADR-99-prueba.md"), "# ADR-99\n\n> Estado: aceptada\n\n## Patrones prohibidos\n\n- `terminoprohibidoxyz`\n");
});
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

function correr(/** @type {any} */ evento) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN"]) delete env[k];
  const r = spawnSync(process.execPath, [HOOK], { cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}

// Valores construidos en ejecución: no son credenciales reales y no disparan los guardias del repositorio al escribir este archivo
const CLAVE_ANTHROPIC = ["sk", "ant", "A".repeat(30)].join("-");
const CLAVE_CON_GUION = ["sk", "proj", "B".repeat(30)].join("-");
const PEM = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");

describe("secretos en MultiEdit y NotebookEdit (N6)", () => {
  test("MultiEdit con un secreto en edits[].new_string se bloquea", () => {
    const r = correr({ tool_name: "MultiEdit", tool_input: { file_path: join(proyecto, "src", "a.js"), edits: [{ old_string: "1", new_string: "2" }, { old_string: "const", new_string: `const k = "${CLAVE_ANTHROPIC}"; const` }] } });
    assert.equal(r.codigo, 2, r.stderr);
    assert.match(r.stderr, /contraseña o clave secreta/);
    assert.doesNotMatch(r.stderr, new RegExp(CLAVE_ANTHROPIC), "nunca se imprime el valor del secreto");
  });
  test("NotebookEdit con un secreto en new_source se bloquea", () => {
    const r = correr({ tool_name: "NotebookEdit", tool_input: { notebook_path: join(proyecto, "n.ipynb"), new_source: `clave = "${CLAVE_ANTHROPIC}"` } });
    assert.equal(r.codigo, 2, r.stderr);
  });
  test("Write con los patrones nuevos de la fuente única (sk- con guion, clave privada, password en JSON)", () => {
    for (const contenido of [`k="${CLAVE_CON_GUION}"`, PEM, '{"password": "hunter2hunter2"}']) {
      assert.equal(correr({ tool_name: "Write", tool_input: { file_path: join(proyecto, "src", "b.js"), content: contenido } }).codigo, 2, contenido.slice(0, 20));
    }
  });
  test("un edit sin secretos pasa", () => {
    assert.equal(correr({ tool_name: "MultiEdit", tool_input: { file_path: join(proyecto, "src", "a.js"), edits: [{ old_string: "1", new_string: "2" }] } }).codigo, 0);
    assert.equal(correr({ tool_name: "NotebookEdit", tool_input: { notebook_path: join(proyecto, "n.ipynb"), new_source: "print(1)" } }).codigo, 0);
  });
});

describe("ADR y estado.json en MultiEdit y NotebookEdit (N6)", () => {
  test("un término prohibido por un ADR dentro de edits[].new_string o new_source se bloquea", () => {
    const m = correr({ tool_name: "MultiEdit", tool_input: { file_path: join(proyecto, "src", "a.js"), edits: [{ old_string: "1", new_string: "usa terminoprohibidoxyz aquí" }] } });
    assert.equal(m.codigo, 2, m.stderr);
    assert.match(m.stderr, /Violación de ADR/);
    const n = correr({ tool_name: "NotebookEdit", tool_input: { notebook_path: join(proyecto, "n.ipynb"), new_source: "terminoprohibidoxyz()" } });
    assert.equal(n.codigo, 2, n.stderr);
  });
  test("escribir spec_aprobado en .sdd/estado.json con new_source o edits[].new_string se bloquea", () => {
    const e = join(proyecto, ".sdd", "estado.json");
    assert.equal(correr({ tool_name: "NotebookEdit", tool_input: { notebook_path: e, new_source: '{"spec_aprobado": true}' } }).codigo, 2);
    assert.equal(correr({ tool_name: "MultiEdit", tool_input: { file_path: e, edits: [{ old_string: "x", new_string: '"spec_aprobado": true' }] } }).codigo, 2);
  });
});

describe("lectura de credenciales (N8)", () => {
  const casos = [".aws/credentials", ".npmrc", ".netrc", "id_rsa", ".ssh/config", "claves/.ssh/id_ed25519"];
  test("Read no lee credenciales", () => {
    for (const c of casos) {
      const r = correr({ tool_name: "Read", tool_input: { file_path: join(proyecto, c) } });
      assert.equal(r.codigo, 2, `Read ${c}: ${r.stderr}`);
    }
  });
  test("Grep sobre ellas se bloquea (por path) y Glob que las nombra, también", () => {
    assert.equal(correr({ tool_name: "Grep", tool_input: { pattern: "token", path: join(proyecto, ".npmrc") } }).codigo, 2);
    assert.equal(correr({ tool_name: "Glob", tool_input: { pattern: "**/.ssh/*" } }).codigo, 2);
  });
  test("una clave pública y un archivo normal se leen", () => {
    assert.equal(correr({ tool_name: "Read", tool_input: { file_path: join(proyecto, "id_rsa.pub") } }).codigo, 0);
    assert.equal(correr({ tool_name: "Read", tool_input: { file_path: join(proyecto, "src", "a.js") } }).codigo, 0);
    assert.equal(correr({ tool_name: "Glob", tool_input: { pattern: "src/**/*.js" } }).codigo, 0);
  });
  test("escribir un .npmrc del proyecto sigue permitido (solo la lectura es sensible)", () => {
    const r = correr({ tool_name: "Write", tool_input: { file_path: join(proyecto, ".npmrc"), content: "registry=https://registry.npmjs.org/\n" } });
    assert.equal(r.codigo, 0, r.stderr);
  });
});

describe("comando demasiado largo (N2)", () => {
  test("un comando de más de 100000 caracteres se bloquea y el mensaje dice por qué", () => {
    const r = correr({ tool_name: "Bash", tool_input: { command: "echo " + "x".repeat(120000) + " ; rm -rf .claude" } });
    assert.equal(r.codigo, 2, r.stderr);
    assert.match(r.stderr, /demasiado largo/);
  });
  test("un git commit con un mensaje de 50000 caracteres pasa", () => {
    const r = correr({ tool_name: "Bash", tool_input: { command: `git commit -m "${"y".repeat(50000)}"` } });
    assert.equal(r.codigo, 0, r.stderr.slice(0, 300));
  });
});

describe("un shared/ instalado antes del endurecimiento falla cerrado", () => {
  test("si a la copia de guardian-reglas.js le falta una función nueva, el hook bloquea y pide actualizar", async () => {
    const { cpSync, readFileSync } = await import("node:fs");
    const raiz = resolve(dirname(HOOK), "..");
    const copia = mkdtempSync(join(tmpdir(), "fragua-viejo-"));
    try {
      cpSync(join(raiz, "guardian"), join(copia, "guardian"), { recursive: true });
      // La copia que `init` deja en el proyecto es el archivo fuente: aquí se le quita una función para simular una anterior
      const fuente = readFileSync(join(raiz, "core", "evidencia", "guardian-reglas.js"), "utf8").replace("export function esLecturaSensible(", "function esLecturaSensibleQuitada(");
      writeFileSync(join(copia, "guardian", "shared", "guardian-reglas.js"), fuente);
      // Como `init`: protegidos.js también es copia de la fuente, no una reexportación a core/
      writeFileSync(join(copia, "guardian", "shared", "protegidos.js"), readFileSync(join(raiz, "core", "evidencia", "protegidos.js"), "utf8"));
      const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto };
      const r = spawnSync(process.execPath, [join(copia, "guardian", "pre-tool-guard.js")], { cwd: proyecto, input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" } }), encoding: "utf8", env, timeout: 60_000 });
      assert.equal(r.status, 2, r.stderr);
      assert.match(r.stderr, /fragua update/);
    } finally {
      rmSync(copia, { recursive: true, force: true });
    }
  });
});
