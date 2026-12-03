// @ts-check
/**
 * Spec 2026-11-30-windows-primero (ADR-43, propuesta): defectos propios de Windows hallados en la auditoría.
 *  - Requisito 001: `config set` y `config show <sección>` con finales de línea CRLF y en una ruta con espacios y eñe.
 *  - Requisito 002: el consejo para definir una variable es el de la plataforma (PowerShell/setx en Windows).
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const CLI = join(AQUI, "..", "cli", "index.js");
const CR = String.fromCharCode(13);
const LF = String.fromCharCode(10);

const YAML = [
  "# configuración de prueba",
  "idioma: español",
  "",
  "presupuesto:",
  "  tope_usd: 2.00                # al alcanzarlo no se inicia ninguna llamada más",
  "  umbral_degradacion_usd: 1.50",
  "",
  "memoria:",
  "  umbral_bytes: 51200",
  "",
];

const temporales = /** @type {string[]} */ ([]);
after(() => { for (const t of temporales) { try { rmSync(t, { recursive: true, force: true }); } catch { /* temporal */ } } });

/** Proyecto en una carpeta con espacio y eñe, con el yaml con el final de línea indicado */
function proyecto(/** @type {string} */ eol) {
  const base = mkdtempSync(join(tmpdir(), "prueba ñandú "));
  temporales.push(base);
  mkdirSync(join(base, ".sdd"), { recursive: true });
  writeFileSync(join(base, ".sdd", "sdd.config.yaml"), YAML.join(eol), "utf8");
  return base;
}

const correr = (/** @type {string} */ cwd, /** @type {string[]} */ args, /** @type {Record<string,string|undefined>} */ env = {}) =>
  spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 60_000, env: { ...process.env, ...env } });

describe("config con finales de línea de Windows (W-01)", () => {
  test("CA-001-01 y 05: config set de una clave de dos niveles con CRLF, en una ruta con espacio y eñe", () => {
    const p = proyecto(CR + LF);
    const r = correr(p, ["config", "set", "presupuesto.tope_usd", "1"]);
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    const txt = readFileSync(join(p, ".sdd", "sdd.config.yaml"), "utf8");
    assert.match(txt, /^ {2}tope_usd: 1 *(#[^\r\n]*)?\r?$/m, txt);
    assert.doesNotMatch(txt, /tope_usd: 2\.00/);
  });

  test("CA-001-02: el archivo conserva CRLF en todas sus líneas y solo cambia esa línea", () => {
    const p = proyecto(CR + LF);
    correr(p, ["config", "set", "presupuesto.umbral_degradacion_usd", "0.5"]);
    const txt = readFileSync(join(p, ".sdd", "sdd.config.yaml"), "utf8");
    assert.match(txt, /umbral_degradacion_usd: 0\.5/, "el valor debe haber cambiado (sin esto la prueba pasaría con el archivo intacto)");
    const sinCrlf = txt.split(CR + LF).join("");
    assert.equal(sinCrlf.includes(LF), false, "no debe quedar ningún LF suelto");
    assert.equal(sinCrlf.includes(CR), false, "no debe quedar ningún CR suelto");
    const antes = YAML.map((l) => l.replace(/umbral_degradacion_usd: .*/, "X"));
    const despues = txt.split(CR + LF).map((l) => l.replace(/umbral_degradacion_usd: .*/, "X"));
    assert.deepEqual(despues, antes);
  });

  test("CA-001-03: con LF el archivo sigue siendo LF", () => {
    const p = proyecto(LF);
    const r = correr(p, ["config", "set", "presupuesto.tope_usd", "1"]);
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
    const txt = readFileSync(join(p, ".sdd", "sdd.config.yaml"), "utf8");
    assert.equal(txt.includes(CR), false);
    assert.match(txt, /^ {2}tope_usd: 1/m);
  });

  test("CA-001-04: config show <sección> no imprime retornos de carro sobrantes", () => {
    const p = proyecto(CR + LF);
    const r = correr(p, ["config", "show", "presupuesto"]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.includes(CR), false, "la salida no debe llevar CR");
    assert.match(r.stdout, /tope_usd: 2\.00/);
  });
});

describe("el consejo para definir una variable es el de la plataforma (W-02)", () => {
  test("CA-002-01: la función devuelve PowerShell y setx en Windows y export en el resto", async () => {
    const { comandoParaDefinirVariable } = await import("../cli/comandos/comun.js");
    const w = comandoParaDefinirVariable("ANTHROPIC_API_KEY", "win32");
    assert.match(w, /\$env:ANTHROPIC_API_KEY=/);
    assert.match(w, /setx ANTHROPIC_API_KEY/);
    assert.doesNotMatch(w, /\bexport\b/);
    assert.equal(comandoParaDefinirVariable("ANTHROPIC_API_KEY", "linux"), "export ANTHROPIC_API_KEY=...");
    assert.equal(comandoParaDefinirVariable("ANTHROPIC_API_KEY", "darwin"), "export ANTHROPIC_API_KEY=...");
  });

  test("CA-002-02: doctor con proveedor elegido y sin clave da el consejo de la plataforma", () => {
    const base = mkdtempSync(join(tmpdir(), "prueba doctor ñ "));
    temporales.push(base);
    writeFileSync(join(base, "package.json"), '{"name":"demo","version":"1.0.0"}');
    // El proveedor hay que elegirlo (ya no se supone Anthropic); el consejo de la variable solo tiene sentido con uno elegido
    const sinClaves = { ANTHROPIC_API_KEY: undefined, OPENAI_API_KEY: undefined, GEMINI_API_KEY: undefined, GOOGLE_API_KEY: undefined, FORGE_LLM_PROVIDER: "anthropic", FRAGUA_LLM_PROVIDER: undefined, LLM_PROVIDER: undefined };
    const env = Object.fromEntries(Object.entries({ ...process.env, ...sinClaves }).filter(([, v]) => v !== undefined));
    const i = spawnSync(process.execPath, [CLI, "init"], { cwd: base, encoding: "utf8", timeout: 120_000, env });
    assert.equal(i.status, 0, `${i.stdout}${i.stderr}`);
    const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd: base, encoding: "utf8", timeout: 120_000, env });
    const linea = (r.stdout + r.stderr).split(/\r?\n/).find((l) => l.includes("Solución:") && l.includes("ANTHROPIC_API_KEY"));
    assert.ok(linea, `no hay línea de solución:\n${r.stdout}`);
    if (process.platform === "win32") {
      assert.match(linea, /setx|\$env:/);
      assert.doesNotMatch(linea, /\bexport\b/);
    } else {
      assert.match(linea, /export ANTHROPIC_API_KEY=/);
    }
  });
});
