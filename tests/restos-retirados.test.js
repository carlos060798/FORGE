// @ts-check
/**
 * Spec 2026-12-05-aviso-de-restos-retirados (E-02): `fragua update` y `fragua doctor` listan lo retirado que sigue instalado,
 * y no borran ni cambian nada.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { ROOT } from "./helpers.js";

const CLI = join(ROOT, "cli", "index.js");
const AVISO = /Restos de una versión anterior/;

/** Lo que una instalación anterior a la limpieza dejaba en el proyecto, según la herramienta (comprobado instalando `1d63417`). */
const RESTOS = [
  ".claude/commands/sdd.optimizar-memoria.md",
  ".claude/skills/compresion-tokens/SKILL.md",
  ".agents/skills/compresion-tokens/SKILL.md",
  ".agents/skills/sdd-optimizar-memoria/SKILL.md",
  ".gemini/commands/sdd/optimizar-memoria.toml",
  ".sdd/plantillas/dependencias-mapa.md",
  ".sdd/plantillas/estructura-mapa.md",
  ".sdd/plantillas/index-especificaciones.md",
];
/** Cómo se nombra cada resto en el aviso: las capacidades, por su carpeta. */
const nombrado = (/** @type {string} */ r) => r.replace(/\/SKILL\.md$/, "");

function entorno() {
  const cwd = mkdtempSync(join(tmpdir(), "forge-restos-"));
  const home = mkdtempSync(join(tmpdir(), "forge-restos-home-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home, FORGE_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "sk-ant-prueba-0000000000" };
  delete env.CLAUDE_AGENT_NAME;
  const clave = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[clave] = [join(ROOT, "bin"), env[clave]].join(delimiter);
  const fragua = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", timeout: 100_000 });
    return { status: r.status, salida: `${r.stdout}${r.stderr}`.replaceAll("\\", "/") };
  };
  const limpiar = () => { for (const d of [cwd, home]) rmSync(d, { recursive: true, force: true }); };
  return { cwd, home, fragua, limpiar };
}

const sembrar = (/** @type {string} */ base, /** @type {readonly string[]} */ rutas) => {
  for (const r of rutas) { const p = join(base, ...r.split("/")); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `contenido propio de ${r}\n`); }
};
const intactos = (/** @type {string} */ base, /** @type {readonly string[]} */ rutas) => {
  for (const r of rutas) {
    const p = join(base, ...r.split("/"));
    assert.ok(existsSync(p), `se borró ${r}`);
    assert.equal(readFileSync(p, "utf8"), `contenido propio de ${r}\n`, `se cambió ${r}`);
  }
};

describe("restos retirados: se avisa y no se toca nada", () => {
  test("CA-001-01 a 05: update y doctor los listan, no borran y no cuentan como problema", () => {
    const e = entorno();
    try {
      assert.equal(e.fragua("init", "--integracion", "claude,codex,gemini").status, 0);
      const limpio = e.fragua("update");
      assert.equal(limpio.status, 0, limpio.salida);
      assert.doesNotMatch(limpio.salida, AVISO, "CA-001-05");
      const diagnosticoLimpio = e.fragua("doctor", "--estricto");
      assert.doesNotMatch(diagnosticoLimpio.salida, AVISO, "CA-001-05");

      sembrar(e.cwd, RESTOS);
      const u = e.fragua("update");
      assert.equal(u.status, 0, u.salida);
      assert.match(u.salida, AVISO);
      for (const r of RESTOS) assert.ok(u.salida.includes(nombrado(r)), `update no nombra ${r}:\n${u.salida}`);
      intactos(e.cwd, RESTOS);

      const d = e.fragua("doctor", "--estricto");
      assert.match(d.salida, AVISO);
      for (const r of RESTOS) assert.ok(d.salida.includes(nombrado(r)), `doctor no nombra ${r}:\n${d.salida}`);
      assert.equal(d.status, diagnosticoLimpio.status, "CA-001-04: el código de salida no cambia");
      const problemas = (/** @type {string} */ s) => /(\d+) problema\(s\) detectado/.exec(s)?.[1] ?? "0";
      assert.equal(problemas(d.salida), problemas(diagnosticoLimpio.salida), "CA-001-04");
      intactos(e.cwd, RESTOS);
    } finally { e.limpiar(); }
  });

  test("CA-001-06: update --global avisa de los de las carpetas personales y no los toca", () => {
    const e = entorno();
    try {
      assert.equal(e.fragua("init", "--global").status, 0);
      const personales = [".claude/commands/sdd.optimizar-memoria.md", ".claude/skills/compresion-tokens/SKILL.md"];
      sembrar(e.home, personales);
      const u = e.fragua("update", "--global");
      assert.equal(u.status, 0, u.salida);
      assert.match(u.salida, AVISO);
      for (const r of personales) assert.ok(u.salida.includes(nombrado(r)), `no nombra ${r}:\n${u.salida}`);
      intactos(e.home, personales);
    } finally { e.limpiar(); }
  });
});
