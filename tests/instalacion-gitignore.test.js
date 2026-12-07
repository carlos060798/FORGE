// @ts-check
/**
 * Spec 2026-12-06-quitar-fragua-del-proyecto, apartado 3.1: `fragua init` deja fuera del control de versiones los archivos
 * locales de cada persona, sin tocar lo que ella escribió. Carpetas temporales con un repositorio real; ejecuta el CLI.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");

/** Locales: no se versionan. */
const LOCALES = [
  ".sdd/aprobaciones.jsonl", ".sdd/events.jsonl", ".sdd/motor/sesion.json", ".sdd/memoria/indice.jsonl",
  ".sdd/memoria/memoria.db", ".sdd/memoria/memoria.db-wal", ".sdd/memoria/memoria.db-shm", ".sdd/memoria/memoria.db-journal",
  ".sdd/observabilidad/consumo.jsonl", ".sdd/indice/trozos.json",
];
/** Compartidos: se versionan. */
const COMPARTIDOS = [
  ".sdd/especificaciones/2026-01-01-x/spec.md", ".sdd/sdd.config.yaml", ".sdd/memoria/constitucion.md", ".sdd/arquitectura/ADR-1-x.md", ".sdd/INDICE.md", "AGENTS.md",
];

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-gi-")); });
after(() => { rmSync(base, { recursive: true, force: true }); });

/** Proyecto nuevo con repositorio. @param {string} nombre @param {string} [gitignore] */
function proyecto(nombre, gitignore) {
  const p = join(base, nombre);
  mkdirSync(p, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: p });
  if (gitignore !== undefined) writeFileSync(join(p, ".gitignore"), gitignore);
  return p;
}
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const casa = join(base, "casa");
  mkdirSync(casa, { recursive: true });
  return spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, "estado") } });
}
const ignorado = (/** @type {string} */ cwd, /** @type {string} */ ruta) => spawnSync("git", ["check-ignore", "-q", "--no-index", ruta], { cwd }).status === 0;
const leerGi = (/** @type {string} */ cwd) => readFileSync(join(cwd, ".gitignore"), "utf8");

describe("init y el archivo de exclusiones", () => {
  test("CA-001-01 y CA-001-04: reconoce como ignorados los archivos locales y no ignora lo compartido", () => {
    const p = proyecto("a");
    const r = fragua(p, ["init", "--integracion", "claude"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    for (const f of LOCALES) assert.ok(ignorado(p, f), `debería ignorarse: ${f}`);
    for (const f of COMPARTIDOS) assert.ok(!ignorado(p, f), `no debería ignorarse: ${f}`);
  });

  test("CA-001-02: instalar de nuevo no cambia el archivo", () => {
    const p = proyecto("b");
    fragua(p, ["init", "--integracion", "claude"]);
    const antes = readFileSync(join(p, ".gitignore"));
    const r = fragua(p, ["init", "--integracion", "claude"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.ok(readFileSync(join(p, ".gitignore")).equals(antes), "la segunda instalación cambió .gitignore");
  });

  test("CA-001-03: lo que la persona escribió queda tal cual, sin duplicados", () => {
    const suyo = "node_modules/\n# mío\n.sdd/aprobaciones.jsonl\n*.log\n";
    const p = proyecto("c", suyo);
    fragua(p, ["init", "--integracion", "claude"]);
    const texto = leerGi(p);
    assert.ok(texto.startsWith(suyo), "las líneas de la persona cambiaron de sitio o de contenido");
    assert.equal(texto.split("\n").filter((l) => l.trim() === ".sdd/aprobaciones.jsonl").length, 1, "la línea ya escrita se duplicó");
    for (const f of LOCALES) assert.ok(ignorado(p, f), `debería ignorarse: ${f}`);
    // y una segunda vez, igual
    const antes = readFileSync(join(p, ".gitignore"));
    fragua(p, ["init", "--integracion", "claude"]);
    assert.ok(readFileSync(join(p, ".gitignore")).equals(antes));
  });

  test("CA-001-03: un archivo de exclusiones sin salto de línea final no se pega a la primera línea añadida", () => {
    const p = proyecto("d", "node_modules/");
    fragua(p, ["init", "--integracion", "claude"]);
    const lineas = leerGi(p).split("\n");
    assert.equal(lineas[0], "node_modules/");
    assert.ok(ignorado(p, "node_modules/x.js"));
    assert.ok(ignorado(p, ".sdd/aprobaciones.jsonl"));
  });

  test("CA-001-05: las líneas añadidas van bajo un encabezado reconocible y el fin de línea CRLF se conserva", () => {
    const p = proyecto("e", "dist/\r\n");
    fragua(p, ["init", "--integracion", "claude"]);
    const texto = leerGi(p);
    assert.match(texto, /^# Fragua: archivos locales de cada persona/m);
    assert.ok(!/[^\r]\n/.test(texto), "mezcla fines de línea: hay un LF suelto en un archivo CRLF");
    assert.ok(ignorado(p, ".sdd/memoria/memoria.db"));
  });

  test("CA-001-06: instalar para la carpeta personal no crea el archivo de exclusiones del proyecto", () => {
    const p = proyecto("f");
    fragua(p, ["init", "--global", "--integracion", "claude"]);
    assert.ok(!existsSync(join(p, ".gitignore")));
  });
});
