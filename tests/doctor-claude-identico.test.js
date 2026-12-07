// @ts-check
/**
 * Red de seguridad de la spec 2026-12-06-herramienta-solo-como-dato (paso 7): lo que `fragua doctor` dice de Claude Code no cambia
 * mientras sus comprobaciones dejan de nombrarlo a mano y leen su perfil.
 *
 * Ejecuta `fragua doctor` de verdad en proyectos temporales ya instalados, con una carpeta personal falsa y sin red, y compara con
 * una referencia guardada antes de tocar `doctor`. Solo se guardan los apartados que hablan de la herramienta (la instalación, los
 * hooks y su registro, las instrucciones, la identidad del agente, los servidores MCP y la versión): los demás dependen de la máquina
 * (Docker, Node). Con una orden `claude` falsa en el PATH se ejercitan las tres versiones que distingue el guardián.
 *
 * Regenerar (solo si el cambio es intencionado y está explicado en el commit):
 *   FRAGUA_ACTUALIZAR_REFERENCIA=1 node --test tests/doctor-claude-identico.test.js
 * El texto depende del sistema (rutas, avisos de Windows): la referencia lo guarda por plataforma y se salta, diciéndolo, donde falte.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { entornoLimpio, normalizar } from "./helpers-referencia-instalacion.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const REFERENCIA = join(ROOT, "tests", "fixtures", "doctor-claude", "referencia.json");
const ACTUALIZAR = process.env.FRAGUA_ACTUALIZAR_REFERENCIA === "1";
const PLATAFORMA = process.platform === "win32" ? "win32" : "posix";

/** Los apartados de `doctor` que hablan de la herramienta (por el título del bloque «❯ …»). */
const APARTADOS = /^(Instalación en el proyecto actual|Auditoría de instrucciones|Herramienta:|Verificando hooks|Verificando CLAUDE\.md|Verificando variable de identidad|Verificando servidores integrados)/;
/** Líneas sueltas de la cabecera que hablan de la herramienta. */
const CABECERA = /orden de terminal/;

const REGISTRO_ANTERIOR = { hooks: { PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "node .claude/hooks/pre-tool-guard.js", timeout: 30 }] }] } };

/** @param {string} dir @param {string} version */
function ordenFalsa(dir, version) {
  mkdirSync(dir, { recursive: true });
  if (process.platform === "win32") writeFileSync(join(dir, "claude.cmd"), `@echo off\r\necho ${version} (Claude Code)\r\n`);
  else { writeFileSync(join(dir, "claude"), `#!/bin/sh\necho "${version} (Claude Code)"\n`); chmodSync(join(dir, "claude"), 0o755); }
}

/**
 * @typedef {{ nombre: string, base: "claude"|"global"|"codex"|"vacio", prepara?: (proyecto: string, casa: string, aparte: string) => void, entorno?: Record<string, string>, version?: string }} Escenario
 * @type {Escenario[]}
 */
const ESCENARIOS = [
  { nombre: "instalado", base: "claude" },
  { nombre: "instalado-dentro-de-claude-code", base: "claude", entorno: { CLAUDECODE: "1", CLAUDE_AGENT_NAME: "arquitecto", CLAUDE_SESSION_ID: "s1" } },
  { nombre: "registro-anterior-del-guardian", base: "claude", prepara: (p) => writeFileSync(join(p, ".claude", "settings.json"), JSON.stringify(REGISTRO_ANTERIOR, null, 2)) },
  { nombre: "settings-malformado", base: "claude", prepara: (p) => writeFileSync(join(p, ".claude", "settings.json"), "{ no es json") },
  { nombre: "sin-settings-ni-hooks-propios", base: "claude", prepara: (p) => { rmSync(join(p, ".claude", "settings.json")); rmSync(join(p, ".claude", "hooks", "agent-memory.js")); } },
  { nombre: "sin-claude-md", base: "claude", prepara: (p) => rmSync(join(p, "CLAUDE.md")) },
  { nombre: "claude-md-viejo", base: "claude", prepara: (p) => writeFileSync(join(p, "CLAUDE.md"), "# Mío\n\n## Fragua\n\n<!-- forge-version: 0.0.1 -->\n") },
  { nombre: "instrucciones-de-la-carpeta-grandes", base: "claude", prepara: (p) => writeFileSync(join(p, ".claude", "CLAUDE.md"), "x".repeat(3600)) },
  { nombre: "instrucciones-de-la-carpeta-pequenas", base: "claude", prepara: (p) => writeFileSync(join(p, ".claude", "CLAUDE.md"), "x".repeat(100)) },
  { nombre: "sin-comandos-en-el-proyecto", base: "claude", prepara: (p) => rmSync(join(p, ".claude", "commands"), { recursive: true }) },
  {
    nombre: "mcp-en-las-rutas-antiguas", base: "claude",
    prepara: (p, casa) => {
      writeFileSync(join(p, "mcp.json"), JSON.stringify({ mcpServers: { vercel: { command: "x" } } }));
      mkdirSync(join(casa, ".claude"), { recursive: true });
      writeFileSync(join(casa, ".claude", "mcp.json"), JSON.stringify({ mcpServers: { github: { command: "x" } } }));
    },
  },
  { nombre: "solo-registro-global", base: "global", prepara: (p) => rmSync(join(p, ".claude", "settings.json")) },
  { nombre: "version-anterior-a-la-del-registro", base: "claude", version: "2.1.100" },
  { nombre: "version-anterior-a-la-que-bloquea-ante-fallos", base: "claude", version: "2.1.200" },
  { nombre: "version-suficiente", base: "claude", version: "2.1.300" },
  { nombre: "otra-herramienta-instalada", base: "codex" },
  { nombre: "sin-instalar", base: "vacio" },
];

/** @type {string} */ let raiz;
/** @type {Record<string, string>} */ const bases = {};

/** @param {string[]} args @param {string} cwd @param {string} casa @param {Record<string, string>} [extra] @param {string|null} [delante] */
function fragua(args, cwd, casa, extra = {}, delante = null) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd, env: { ...entornoLimpio(casa, delante), ...extra }, encoding: "utf8", timeout: 180_000 });
}

before(() => {
  raiz = mkdtempSync(join(tmpdir(), "fragua-doctor-"));
  const nuevo = (/** @type {string} */ n) => { const d = join(raiz, n); mkdirSync(join(d, "proyecto"), { recursive: true }); mkdirSync(join(d, "casa"), { recursive: true }); return d; };
  for (const [nombre, args, global] of /** @type {[string, string[], boolean][]} */ ([
    ["claude", ["init", "--integracion", "claude"], false], ["codex", ["init", "--integracion", "codex"], false],
  ])) {
    const d = nuevo(`base-${nombre}`);
    assert.equal(fragua(args, join(d, "proyecto"), join(d, "casa")).status, 0, `init de ${nombre}`);
    bases[nombre] = d;
    void global;
  }
  // Instalación en la carpeta personal Y en el proyecto: la casa de la base «global» tiene la configuración personal
  const g = nuevo("base-global");
  cpSync(join(bases.claude, "proyecto"), join(g, "proyecto"), { recursive: true });
  assert.equal(fragua(["init", "--global", "--integracion", "claude"], join(g, "proyecto"), join(g, "casa")).status, 0, "init --global");
  bases.global = g;
  bases.vacio = nuevo("base-vacio");
});
after(() => { rmSync(raiz, { recursive: true, force: true }); });

/** Los bloques de la salida que interesan, con sus líneas. @param {string} texto */
function apartados(texto) {
  const lineas = texto.split("\n");
  /** @type {string[]} */ const r = [];
  let dentro = false;
  for (const l of lineas) {
    if (/^❯ /.test(l)) { dentro = APARTADOS.test(l.slice(2)); if (dentro) r.push(l); continue; }
    if (dentro && l.trim() !== "" && !/^⚠ +\d+ problema/.test(l)) r.push(l);
    else if (CABECERA.test(l)) r.push(l);
    else if (dentro && l.trim() === "") dentro = false;
  }
  return r.join("\n");
}

/** @type {Map<string, string>} */ const resultados = new Map();
/** @param {Escenario} esc */
function ejecuta(esc) {
  const previo = resultados.get(esc.nombre);
  if (previo !== undefined) return previo;
  const d = mkdtempSync(join(raiz, `${esc.nombre}-`));
  const proyecto = join(d, "proyecto"), casa = join(d, "casa"), aparte = join(d, "aparte");
  cpSync(join(bases[esc.base], "proyecto"), proyecto, { recursive: true });
  cpSync(join(bases[esc.base], "casa"), casa, { recursive: true });
  esc.prepara?.(proyecto, casa, aparte);
  if (esc.version) ordenFalsa(aparte, esc.version);
  const r = fragua(["doctor"], proyecto, casa, esc.entorno ?? {}, esc.version ? aparte : null);
  const salida = normalizar(`${apartados(r.stdout ?? "")}\n--- stderr ---\n${r.stderr ?? ""}`, proyecto, casa);
  resultados.set(esc.nombre, salida);
  return salida;
}

/** @returns {any} */
const leer = () => (existsSync(REFERENCIA) ? JSON.parse(readFileSync(REFERENCIA, "utf8")) : { escenarios: {} });

describe("fragua doctor dice lo mismo de Claude Code (referencia guardada antes de tocar doctor)", () => {
  if (ACTUALIZAR) {
    test("regenera la referencia (FRAGUA_ACTUALIZAR_REFERENCIA=1)", () => {
      const ref = leer();
      ref._nota = "Referencia de tests/doctor-claude-identico.test.js. No se edita a mano: se regenera con FRAGUA_ACTUALIZAR_REFERENCIA=1 y la diferencia se explica en el commit.";
      ref.escenarios ??= {};
      for (const esc of ESCENARIOS) ref.escenarios[esc.nombre] = { ...(ref.escenarios[esc.nombre] ?? {}), [PLATAFORMA]: ejecuta(esc) };
      mkdirSync(dirname(REFERENCIA), { recursive: true });
      writeFileSync(REFERENCIA, JSON.stringify(ref, null, 2) + "\n");
    });
    return;
  }
  const ref = leer();
  for (const esc of ESCENARIOS) {
    const esperado = ref.escenarios?.[esc.nombre]?.[PLATAFORMA];
    test(esc.nombre, { skip: esperado ? false : `todavía no hay referencia de «${esc.nombre}» para ${PLATAFORMA}: no verificado aquí` }, () => {
      assert.equal(ejecuta(esc), esperado);
    });
  }
});
