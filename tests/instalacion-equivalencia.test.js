// @ts-check
/**
 * Spec 2026-10-13-instalacion-agnostica, F1.2 / CA-002-01: la «foto» del árbol que producen
 * `forge init` y `forge update` SIN opciones. Se tomó ANTES de tocar `cli/index.js` y debe seguir
 * idéntica salvo por una decisión explícita: desde ADR-24 (2026-11-09) sin opciones se instalan los comandos
 * del perfil esencial, y `--perfil completo` los 39.
 *
 * Desde la spec 2026-12-04-perfil-esencial-solo-lo-que-usa (C-06) el esencial trae además solo los agentes y las skills de su
 * perfil (decisión explícita: antes llegaban los 14 agentes y las 31 skills); `--perfil completo` sigue trayendo todo.
 *
 * La foto es de rutas (no de contenidos): los contenidos de commands/, agents/, skills/ y
 * guardian/ se comparan con su origen en el plugin, para que añadir un comando no rompa la foto.
 */

import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { forge, ROOT } from "./instalacion-ayudas.js";
import { PERFILES, AGENTES_DE_RUTA, COMANDOS_DE_RUTA, SKILLS_DE_RUTA } from "../core/instalacion/perfiles.js";
import { SOLO_DEL_AUTONOMO, SOLO_DEL_PLUGIN } from "../core/instalacion/guardian-autonomo.js";

/** Rutas estables fuera de las cuatro carpetas copiadas del plugin (foto tomada antes del cambio). */
const FOTO_ESTABLE = [
  ".claude/settings.json",
  ".claudeignore",
  // Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2: el servidor MCP se declara por defecto (salvo --sin-hooks)
  ".mcp.json",
  ".sdd/hooks/README.md",
  ".sdd/sdd.config.yaml",
  "AGENTS.md",
  "CLAUDE.md",
  "package.json",
];

const temporal = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));


function proyecto() {
  const d = temporal("forge-eq-");
  writeFileSync(join(d, "package.json"), JSON.stringify({ name: "demo", scripts: { test: "node --test" } }));
  return d;
}

/** Todas las rutas de archivo bajo `dir`, relativas y con `/`. */
function arbol(dir, base = dir) {
  /** @type {string[]} */ const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...arbol(p, base)); else out.push(relative(base, p).replaceAll("\\", "/"));
  }
  return out.sort();
}

/** @param {boolean} completo  con el perfil completo van los 39 comandos; si no, los del perfil esencial (ADR-24) y las piezas de la ruta guiada */
function esperadoDeClaude(completo) {
  const lista = [];
  const esencial = new Set([.../** @type {readonly string[]} */ (PERFILES.esencial.comandos), ...COMANDOS_DE_RUTA.guiado].map((c) => `${c}.md`));
  for (const f of readdirSync(join(ROOT, "commands"))) if (f.endsWith(".md") && (completo || esencial.has(f))) lista.push(`.claude/commands/${f}`);
  const agentes = new Set([.../** @type {readonly string[]} */ (PERFILES.esencial.agentes), ...AGENTES_DE_RUTA.guiado].map((a) => `${a}.md`));
  const skills = new Set([.../** @type {readonly string[]} */ (PERFILES.esencial.skills), ...SKILLS_DE_RUTA.guiado]);
  for (const f of readdirSync(join(ROOT, "agents"))) if (f.endsWith(".md") && (completo || agentes.has(f))) lista.push(`.claude/agents/${f}`);
  for (const e of readdirSync(join(ROOT, "skills"), { withFileTypes: true })) {
    if (!completo && !skills.has(e.name.replace(/\.md$/, ""))) continue;
    if (e.isFile() && e.name.endsWith(".md")) lista.push(`.claude/skills/${e.name}`);
    else if (e.isDirectory()) for (const r of arbol(join(ROOT, "skills", e.name))) lista.push(`.claude/skills/${e.name}/${r}`);
  }
  // Los archivos de guardian/ que son solo de la copia autónoma de las otras herramientas (`.fragua/guardian`, spec
  // 2026-11-29-guardian-autonomo) NO van a `.claude/hooks/`: la foto de Claude Code no cambia (CA-A11).
  for (const e of readdirSync(join(ROOT, "guardian"), { withFileTypes: true })) {
    if (e.isDirectory()) { for (const r of arbol(join(ROOT, "guardian", e.name))) if (!SOLO_DEL_AUTONOMO.includes(`${e.name}/${r}`)) lista.push(`.claude/hooks/${e.name}/${r}`); }
    else if (SOLO_DEL_AUTONOMO.includes(e.name) || SOLO_DEL_PLUGIN.includes(e.name)) continue;
    else if (/\.(js|sh)$/.test(e.name) || e.name === "package.json") lista.push(`.claude/hooks/${e.name}`); // package.json: "type": "module" de los hooks
  }
  return lista;
}

describe("CA-002-01 — forge init/update sin opciones: el árbol no cambia", () => {
  for (const args of [[], ["--integracion", "claude"], ["--perfil", "esencial"], ["--integracion", "claude", "--perfil", "completo"]]) {
    const completo = args.includes("completo");
    test(`init + update ${JSON.stringify(args)} producen el árbol de la foto`, () => {
      const home = temporal("forge-eq-home-"), cwd = proyecto();
      const r1 = forge(cwd, home, "init", ...args);
      assert.equal(r1.status, 0, r1.salida);
      const r2 = forge(cwd, home, "update", ...args);
      assert.equal(r2.status, 0, r2.salida);

      const todas = arbol(cwd);
      const claude = todas.filter((r) => /^\.claude\/(commands|agents|skills|hooks)\//.test(r));
      assert.deepEqual(claude, esperadoDeClaude(completo).sort(), "las cuatro carpetas de .claude coinciden con el plugin (comandos según el perfil)");
      const estables = todas.filter((r) => !/^\.claude\/(commands|agents|skills|hooks)\//.test(r) && !r.startsWith(".sdd/docs/") && !r.startsWith(".sdd/plantillas/"));
      assert.deepEqual(estables, FOTO_ESTABLE);
      // contenido: los comandos copiados son los generados para Claude Code, resueltos para un proyecto (sin la variable del plugin)
      for (const f of readdirSync(join(ROOT, "commands")).filter((x) => x.endsWith(".md"))) {
        if (!existsSync(join(cwd, ".claude", "commands", f))) continue; // fuera del perfil
        const delPlugin = readFileSync(join(ROOT, "anfitriones", "claude", "commands", f), "utf8").replace(/\r\n/g, "\n");
        assert.equal(readFileSync(join(cwd, ".claude", "commands", f), "utf8"), delPlugin.replaceAll("${CLAUDE_PLUGIN_ROOT}", "$(fragua ruta-paquete)"), f);
      }
      // sin opciones no hay carpetas de otras herramientas
      for (const otra of [".agents", ".github", ".cursor", ".gemini", ".devin", ".opencode", ".kiro"]) assert.ok(!existsSync(join(cwd, otra)), otra);
    });
  }
});
