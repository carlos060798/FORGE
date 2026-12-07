// @ts-check
/**
 * Tanda 3 (verificación de cierre 2026-12-05, V2-4): TODO lo que los hooks del guardián escriben dentro de `.sdd/` se confina al
 * proyecto. Un repositorio ajeno puede versionar una unión (o un enlace) hacia una carpeta de la persona, o un enlace duro hacia un
 * archivo suyo, y el hook escribiría a través de ella. Con unión o enlace en el camino, o con un archivo de más de un enlace, el hook
 * se salta la escritura (con un aviso en stderr donde el hook ya habla) y termina bien.
 *
 * Escribe: `agent-memory.js` (ledger, ADR y memoria compartida, mutaciones, notas `agente-*.md`, índice), `context-manager.js`
 * (presupuesto, ledger, resumen), `pre-tool-guard.js` (auditoría de agentes y cola de fallos) y `ast-indexer.js`. En Windows las uniones
 * de directorio no piden permisos; un enlace simbólico de archivo da EPERM sin privilegios y no se puede probar aquí (el caso de enlace
 * duro cubre lo mismo: un archivo con más de un enlace).
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const G = (/** @type {string} */ f) => fileURLToPath(new URL(`../guardian/${f}`, import.meta.url));
const ADR = '// ADR: {"decision":"usar x","context":"porque si"}\nexport const a = 1;\n';

/** @type {string} */ let base;
/** @type {string[]} */ const uniones = [];
before(() => { base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-conf-"))); });
after(() => {
  for (const u of uniones) { try { unlinkSync(u); } catch { try { rmSync(u, { recursive: false, force: true }); } catch { /* ya no está */ } } }
  rmSync(base, { recursive: true, force: true });
});

let n = 0;
/** Proyecto y carpeta «de fuera» */
function escenario() {
  const dir = join(base, `e${n++}`);
  const p = join(dir, "proyecto"); const fuera = join(dir, "fuera");
  mkdirSync(p, { recursive: true }); mkdirSync(fuera, { recursive: true });
  return { p, fuera };
}
/** @param {string} destino @param {string} enlace */
function union(destino, enlace) { mkdirSync(join(enlace, ".."), { recursive: true }); symlinkSync(destino, enlace, "junction"); uniones.push(enlace); }
/** Todo lo que hay bajo `dir`: ruta relativa y contenido (para ver que no cambió nada) */
function instantanea(/** @type {string} */ dir, prefijo = "") {
  /** @type {Record<string, string>} */ const s = {};
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const rel = `${prefijo}${e.name}`;
    if (e.isDirectory()) Object.assign(s, { [`${rel}/`]: "", ...instantanea(join(dir, e.name), `${rel}/`) });
    else s[rel] = readFileSync(join(dir, e.name), "utf8");
  }
  return s;
}
/** Lanza un script del guardián con un evento y devuelve la salida */
function lanzar(/** @type {string} */ script, /** @type {any} */ evento, /** @type {string} */ p, /** @type {string[]} */ args = []) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: p, FRAGUA_AGENTE: "tester" };
  for (const k of ["FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "CLAUDE_AGENT_NAME"]) delete env[k];
  return spawnSync(process.execPath, [G(script), ...args], { input: JSON.stringify(evento), cwd: p, env, encoding: "utf8", timeout: 30_000 });
}
/** Configura el backend de memoria del proyecto (sin crear `.sdd` si es una unión: se llama antes de poner enlaces) */
function backend(/** @type {string} */ p, /** @type {"markdown"|"sqlite"} */ b) {
  mkdirSync(join(p, ".sdd"), { recursive: true });
  writeFileSync(join(p, ".sdd", "sdd.config.yaml"), `memoria:\n  backend: ${b}\n`);
}
const sqliteDisponible = (() => { const [a, b] = process.versions.node.split(".").map(Number); return a > 22 || (a === 22 && b >= 5); })();
const escritura = (/** @type {string} */ p) => ({ tool_name: "Write", tool_input: { file_path: join(p, "src", "a.js"), content: ADR }, tool_response: { success: true } });

describe("agent-memory.js", () => {
  /** Carpetas de `.sdd` que el hook escribe, con un archivo normal dentro para que la unión no sea lo único que cambie */
  const CARPETAS = [".sdd", ".sdd/observabilidad", ".sdd/arquitectura", ".sdd/memoria", ".sdd/memoria/compartida"];
  for (const carpeta of CARPETAS) {
    test(`con ${carpeta} como unión hacia fuera: no escribe fuera y el hook termina bien`, () => {
      const { p, fuera } = escenario();
      if (carpeta !== ".sdd") backend(p, "markdown");
      if (carpeta.startsWith(".sdd/")) mkdirSync(join(p, ".sdd", ...(carpeta === ".sdd/memoria/compartida" ? ["memoria"] : [])), { recursive: true });
      union(fuera, join(p, ...carpeta.split("/")));
      const antes = instantanea(fuera);
      const r = lanzar("agent-memory.js", escritura(p), p);
      assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(instantanea(fuera), antes, `se escribió fuera por ${carpeta}: ${Object.keys(instantanea(fuera)).join(", ")}`);
      assert.match(r.stderr, /No se escribe/, "debe dejar constancia");
    });
  }

  const ARCHIVOS = [".sdd/observabilidad/consumo.jsonl", ".sdd/observabilidad/mutaciones.jsonl", ".sdd/arquitectura/ADRs.jsonl", ".sdd/memoria/agente-tester.md", ".sdd/memoria/compartida/decisiones-clave.md", ".sdd/memoria/indice.jsonl"];
  for (const archivo of ARCHIVOS) {
    test(`con ${archivo} como enlace duro a un archivo de fuera: la víctima no cambia`, () => {
      const { p, fuera } = escenario();
      backend(p, "markdown");
      const victima = join(fuera, "victima.txt");
      writeFileSync(victima, "mío\n");
      mkdirSync(join(p, ...archivo.split("/").slice(0, -1)), { recursive: true });
      linkSync(victima, join(p, ...archivo.split("/")));
      const r = lanzar("agent-memory.js", escritura(p), p);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(readFileSync(victima, "utf8"), "mío\n");
    });
  }

  test("lo normal sigue escribiendo todo (memoria en markdown)", () => {
    const { p } = escenario();
    backend(p, "markdown");
    const r = lanzar("agent-memory.js", escritura(p), p);
    assert.equal(r.status, 0, r.stderr);
    for (const f of [".sdd/observabilidad/consumo.jsonl", ".sdd/observabilidad/mutaciones.jsonl", ".sdd/arquitectura/ADRs.jsonl", ".sdd/memoria/agente-tester.md", ".sdd/memoria/compartida/decisiones-clave.md", ".sdd/memoria/indice.jsonl"]) {
      assert.ok(statSync(join(p, ...f.split("/"))).size > 0, f);
    }
  });
});

describe("agent-memory.js con la memoria en SQLite", () => {
  test("con memoria.db como enlace duro a un archivo de fuera: la víctima no cambia", (t) => {
    if (!sqliteDisponible) { t.skip("Node sin node:sqlite: no comprobado"); return; }
    const { p, fuera } = escenario();
    backend(p, "sqlite");
    const victima = join(fuera, "victima.db");
    // una base válida: si el hook escribiera a través del enlace, cambiaría
    const v = new (createRequire(import.meta.url)("node:sqlite").DatabaseSync)(victima); v.exec("CREATE TABLE t (x TEXT)"); v.close();
    const antes = readFileSync(victima);
    mkdirSync(join(p, ".sdd", "memoria"), { recursive: true });
    linkSync(victima, join(p, ".sdd", "memoria", "memoria.db"));
    const r = lanzar("agent-memory.js", escritura(p), p);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(readFileSync(victima).equals(antes), "la base de fuera cambió");
  });
  test("con .sdd/memoria como unión hacia fuera: no crea memoria.db fuera", (t) => {
    if (!sqliteDisponible) { t.skip("Node sin node:sqlite: no comprobado"); return; }
    const { p, fuera } = escenario();
    backend(p, "sqlite");
    union(fuera, join(p, ".sdd", "memoria"));
    const antes = instantanea(fuera);
    const r = lanzar("agent-memory.js", escritura(p), p);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(instantanea(fuera), antes);
  });
  test("lo normal sigue creando memoria.db", (t) => {
    if (!sqliteDisponible) { t.skip("Node sin node:sqlite: no comprobado"); return; }
    const { p } = escenario();
    backend(p, "sqlite");
    const r = lanzar("agent-memory.js", escritura(p), p);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(statSync(join(p, ".sdd", "memoria", "memoria.db")).size > 0);
  });
});

describe("context-manager.js", () => {
  const evento = { tool_name: "Read", tool_response: { usage: { input_tokens: 1000, output_tokens: 200 } } };
  test("con .sdd/observabilidad como unión hacia fuera: no escribe fuera y el hook termina bien", () => {
    const { p, fuera } = escenario();
    union(fuera, join(p, ".sdd", "observabilidad"));
    const antes = instantanea(fuera);
    const r = lanzar("context-manager.js", evento, p);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(instantanea(fuera), antes);
  });
  test("con budget-state.json como enlace duro a un archivo de fuera: la víctima no cambia", () => {
    const { p, fuera } = escenario();
    const victima = join(fuera, "v.json");
    writeFileSync(victima, "{}");
    mkdirSync(join(p, ".sdd", "observabilidad"), { recursive: true });
    linkSync(victima, join(p, ".sdd", "observabilidad", "budget-state.json"));
    const r = lanzar("context-manager.js", evento, p);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(victima, "utf8"), "{}");
  });
  test("lo normal sigue escribiendo el presupuesto y el ledger", () => {
    const { p } = escenario();
    const r = lanzar("context-manager.js", evento, p);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(statSync(join(p, ".sdd", "observabilidad", "budget-state.json")).size > 0);
    assert.ok(statSync(join(p, ".sdd", "observabilidad", "consumo.jsonl")).size > 0);
  });
});

describe("pre-tool-guard.js (auditoría y cola de fallos)", () => {
  const permitido = { tool_name: "Bash", tool_input: { command: "echo hola" } };
  const bloqueado = { tool_name: "Bash", tool_input: { command: "echo x > .claude/settings.json" } };
  test("con .sdd/observabilidad como unión hacia fuera: ni la auditoría ni la cola escriben fuera", () => {
    const { p, fuera } = escenario();
    union(fuera, join(p, ".sdd", "observabilidad"));
    const antes = instantanea(fuera);
    assert.equal(lanzar("pre-tool-guard.js", permitido, p).status, 0);
    assert.equal(lanzar("pre-tool-guard.js", bloqueado, p).status, 2);
    assert.deepEqual(instantanea(fuera), antes);
  });
  test("lo normal sigue auditando", () => {
    const { p } = escenario();
    assert.equal(lanzar("pre-tool-guard.js", permitido, p).status, 0);
    assert.ok(statSync(join(p, ".sdd", "observabilidad", "agent-tool-audit.jsonl")).size > 0);
  });
});

describe("ast-indexer.js", () => {
  test("con .sdd/arquitectura como unión hacia fuera: no escribe fuera", () => {
    const { p, fuera } = escenario();
    mkdirSync(join(p, "src"), { recursive: true });
    writeFileSync(join(p, "src", "a.js"), "export function a() { return 1; }\n");
    union(fuera, join(p, ".sdd", "arquitectura"));
    const antes = instantanea(fuera);
    const r = lanzar("ast-indexer.js", {}, p, ["src/a.js"]);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(instantanea(fuera), antes);
  });
  test("lo normal sigue indexando", () => {
    const { p } = escenario();
    mkdirSync(join(p, "src"), { recursive: true });
    writeFileSync(join(p, "src", "a.js"), "export function a() { return 1; }\n");
    const r = lanzar("ast-indexer.js", {}, p, ["src/a.js"]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(statSync(join(p, ".sdd", "arquitectura", "ast-index.jsonl")).size > 0);
  });
});
