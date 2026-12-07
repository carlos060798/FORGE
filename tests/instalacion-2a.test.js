// @ts-check
/**
 * Spec 2026-11-29-instalacion-y-primer-paso-2a: CA-I01, I04, I06, I08, I09 (de extremo a extremo, con `init`/`update` reales)
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CODIGO_SALIDA_INSTALACION_INCOMPLETA } from "../cli/comandos/instalar.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

/** @param {string} cwd @param {string[]} args */
const fragua = (cwd, args) => spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), ...args], { cwd, encoding: "utf8", timeout: 120_000 });

/** @param {(dir: string) => void} f */
function conProyecto(f) {
  const dir = mkdtempSync(join(tmpdir(), "inst-2a-"));
  try { f(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

const ordenes = (/** @type {any} */ s, /** @type {string} */ ev) =>
  (s.hooks?.[ev] ?? []).flatMap((/** @type {any} */ g) => (g.hooks ?? []).map((/** @type {any} */ h) => [h.command, ...(h.args ?? [])].join(" ")));

describe("init con settings.json previo", () => {
  test("CA-I01: un settings.json válido se fusiona: el guardián queda registrado, lo de la persona se conserva y init sale con 0", () => {
    conProyecto((dir) => {
      mkdirSync(join(dir, ".claude"));
      const previo = { permissions: { allow: ["Bash(ls)"] }, model: "x" };
      writeFileSync(join(dir, ".claude", "settings.json"), JSON.stringify(previo));
      const r = fragua(dir, ["init"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      const s = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
      assert.deepEqual(s.permissions, previo.permissions);
      assert.equal(s.model, "x");
      assert.equal(ordenes(s, "PreToolUse").filter((/** @type {string} */ c) => c.includes("pre-tool-guard")).length, 1);
      // Idempotente: una segunda instalación deja el mismo archivo
      const antes = readFileSync(join(dir, ".claude", "settings.json"), "utf8");
      assert.equal(fragua(dir, ["init"]).status, 0);
      assert.equal(readFileSync(join(dir, ".claude", "settings.json"), "utf8"), antes);
    });
  });

  test("CA-I04/I06: un settings.json ilegible no se toca, init dice INSTALACIÓN INCOMPLETA, no dice «instalado» y sale con el código propio", () => {
    conProyecto((dir) => {
      mkdirSync(join(dir, ".claude"));
      const roto = '{ "hooks": { ';
      writeFileSync(join(dir, ".claude", "settings.json"), roto);
      const r = fragua(dir, ["init"]);
      assert.equal(readFileSync(join(dir, ".claude", "settings.json"), "utf8"), roto);
      assert.equal(r.status, CODIGO_SALIDA_INSTALACION_INCOMPLETA, r.stdout + r.stderr);
      assert.notEqual(CODIGO_SALIDA_INSTALACION_INCOMPLETA, 0);
      assert.match(r.stdout + r.stderr, /INSTALACIÓN INCOMPLETA: el guardián no quedó registrado/);
      assert.doesNotMatch(r.stdout, /Fragua instalado/);
    });
  });

  test("CA-I06: una instalación normal sigue diciendo «instalado» y sale con 0", () => {
    conProyecto((dir) => {
      const r = fragua(dir, ["init"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /Fragua instalado/);
      assert.doesNotMatch(r.stdout, /INSTALACIÓN INCOMPLETA/);
    });
  });
});

describe("update y perfil", () => {
  test("CA-I08: un comando propio de la persona no vuelve «completa» la instalación esencial", () => {
    conProyecto((dir) => {
      assert.equal(fragua(dir, ["init"]).status, 0);
      writeFileSync(join(dir, ".claude", "commands", "mio.md"), "# mío\n");
      const r = fragua(dir, ["update"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(!existsSync(join(dir, ".claude", "commands", "sdd.adr.md")), "no debe pasar a perfil completo");
      assert.ok(existsSync(join(dir, ".claude", "commands", "mio.md")), "el comando de la persona se conserva");
    });
  });

  test("CA-I08: con un comando del catálogo fuera del esencial sigue deduciéndose «completo»", () => {
    conProyecto((dir) => {
      assert.equal(fragua(dir, ["init"]).status, 0);
      writeFileSync(join(dir, ".claude", "commands", "sdd.adr.md"), "viejo\n");
      assert.equal(fragua(dir, ["update"]).status, 0);
      assert.notEqual(readFileSync(join(dir, ".claude", "commands", "sdd.adr.md"), "utf8"), "viejo\n");
    });
  });

  test("CA-I09: la integración y el perfil guardados se leen con fin de línea CRLF", () => {
    conProyecto((dir) => {
      assert.equal(fragua(dir, ["init", "--perfil", "completo"]).status, 0);
      const cfg = join(dir, ".sdd", "sdd.config.yaml");
      writeFileSync(cfg, readFileSync(cfg, "utf8").replace(/\r?\n/g, "\r\n"));
      // Sin comandos presentes no hay nada que deducir: solo la configuración guardada puede decir «completo»
      rmSync(join(dir, ".claude", "commands"), { recursive: true, force: true });
      mkdirSync(join(dir, ".claude", "commands"));
      const r = fragua(dir, ["update"]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(existsSync(join(dir, ".claude", "commands", "sdd.adr.md")), "debe respetar el perfil completo guardado");
    });
  });
});
