// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G14 (hallazgo N3, ADR-38).
 * El hook mide las rutas contra el proyecto con la carpeta REAL (realpath) de la parte que ya existe: una unión de Windows
 * (`mklink /J`) o un enlace simbólico que apunte a `.claude` o a `claude-hooks` no abre una puerta a escribir en ellos.
 * Los enlaces se crean de verdad en una carpeta temporal; si la plataforma no deja crearlos, las pruebas se saltan.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { noVerificado } from "./helpers-enlaces.js";

const HOOK = resolve(dirname(fileURLToPath(import.meta.url)), "..", "guardian", "pre-tool-guard.js");
const BARRA = String.fromCharCode(92);

/** Variables que cambiarían la identidad del agente o el proyecto: se quitan del entorno heredado */
function entornoLimpio(/** @type {Record<string,string>} */ extra = {}) {
  const env = { ...process.env, ...extra };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN"]) if (!(k in extra)) delete env[k];
  return env;
}

function correr(/** @type {string} */ proyecto, /** @type {any} */ evento, /** @type {Record<string,string>} */ env = {}) {
  const r = spawnSync(process.execPath, [HOOK], {
    cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000,
    env: entornoLimpio({ CLAUDE_PROJECT_DIR: proyecto, ...env }),
  });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}
const escribir = (/** @type {string} */ ruta) => ({ tool_name: "Write", tool_input: { file_path: ruta, content: "x" } });

/** @type {string} */ let base;
/** @type {string} */ let proyecto;
let hayEnlaces = true;

before(() => {
  base = mkdtempSync(join(tmpdir(), "fragua-enl-"));
  proyecto = join(base, "proyecto");
  mkdirSync(join(proyecto, ".claude", "hooks"), { recursive: true });
  mkdirSync(join(proyecto, "guardian"), { recursive: true });
  mkdirSync(join(proyecto, "src", "normal"), { recursive: true });
  mkdirSync(join(base, "fuera"), { recursive: true });
  writeFileSync(join(proyecto, ".claude", "settings.json"), "{}");
  try {
    // 'junction' en Windows (lo que crea `mklink /J`, sin permisos de administrador); enlace simbólico a carpeta en el resto
    symlinkSync(join(proyecto, ".claude"), join(proyecto, "src", "junc"), "junction");
    symlinkSync(join(proyecto, "guardian"), join(proyecto, "src", "junc-hooks"), "junction");
    symlinkSync(join(base, "fuera"), join(proyecto, "src", "junc-fuera"), "junction");
  } catch {
    hayEnlaces = false;
  }
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

describe("rutas reales: un enlace a una ruta crítica no abre la puerta (N3)", () => {
  test("control: escribir en una carpeta normal del proyecto pasa", () => {
    const r = correr(proyecto, escribir(join(proyecto, "src", "normal", "a.js")));
    assert.equal(r.codigo, 0, r.stderr);
  });

  test("escribir settings.json a través de una unión a .claude se bloquea (ruta absoluta)", (t) => {
    if (!hayEnlaces) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    const r = correr(proyecto, escribir(join(proyecto, "src", "junc", "settings.json")));
    assert.equal(r.codigo, 2, `debía bloquear: ${r.stderr}`);
    assert.match(r.stderr, /guardi[aá]n/i);
  });

  test("ídem con ruta relativa al cwd", (t) => {
    if (!hayEnlaces) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    const r = correr(proyecto, escribir(["src", "junc", "settings.json"].join("/")));
    assert.equal(r.codigo, 2, `debía bloquear: ${r.stderr}`);
  });

  test("ídem con barras invertidas y un archivo que aún no existe (se resuelve la carpeta existente más cercana)", (t) => {
    if (!hayEnlaces) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    const r = correr(proyecto, escribir(["src", "junc", "settings.local.json"].join(BARRA)));
    assert.equal(r.codigo, 2, `debía bloquear: ${r.stderr}`);
  });

  test("Edit y MultiEdit por el enlace también se bloquean", (t) => {
    if (!hayEnlaces) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    const ruta = join(proyecto, "src", "junc", "settings.json");
    assert.equal(correr(proyecto, { tool_name: "Edit", tool_input: { file_path: ruta, old_string: "{}", new_string: "{ }" } }).codigo, 2);
    assert.equal(correr(proyecto, { tool_name: "MultiEdit", tool_input: { file_path: ruta, edits: [{ old_string: "{}", new_string: "{ }" }] } }).codigo, 2);
  });

  test("una unión a guardian/: escribir un archivo del paquete a través del enlace se bloquea; uno ajeno al paquete no (decisión D2: solo los nombres del paquete son críticos)", (t) => {
    if (!hayEnlaces) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    const r = correr(proyecto, escribir(join(proyecto, "src", "junc-hooks", "pre-tool-guard.js")));
    assert.equal(r.codigo, 2, `debía bloquear: ${r.stderr}`);
    const s = correr(proyecto, escribir(join(proyecto, "src", "junc-hooks", "shared", "guardian-reglas.js")));
    assert.equal(s.codigo, 2, `debía bloquear: ${s.stderr}`);
    // Un proyecto de usuario puede tener su propia carpeta guardian/: un archivo que no es del paquete no es crítico
    assert.equal(correr(proyecto, escribir(join(proyecto, "src", "junc-hooks", "nuevo.js"))).codigo, 0);
  });

  test("una unión a una carpeta de fuera del proyecto: en nivel sandbox la escritura se bloquea", (t) => {
    if (!hayEnlaces) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    mkdirSync(join(proyecto, ".sdd"), { recursive: true });
    writeFileSync(join(proyecto, ".sdd", "execution-level.json"), JSON.stringify({ nivel: "sandbox" }));
    try {
      const r = correr(proyecto, escribir(join(proyecto, "src", "junc-fuera", "a.txt")));
      assert.equal(r.codigo, 2, `debía bloquear: ${r.stderr}`);
      assert.match(r.stderr, /fuera del proyecto/);
    } finally {
      rmSync(join(proyecto, ".sdd"), { recursive: true, force: true });
    }
  });

  test("el proyecto dado con otra forma del mismo nombre (nombre corto 8.3 en Windows) sigue protegiendo .claude", (t) => {
    if (process.platform !== "win32") return t.skip("los nombres 8.3 son de Windows");
    const corto = spawnSync("cmd.exe", ["/d", "/s", "/c", `for %I in ("${realpathSync.native(proyecto)}") do @echo %~sI`], { encoding: "utf8", windowsVerbatimArguments: true }).stdout.trim();
    if (corto === "" || corto === realpathSync.native(proyecto) || !corto.includes("~")) return t.skip("este volumen no genera nombres 8.3");
    const larga = realpathSync.native(proyecto);
    // El anfitrión da el proyecto con un nombre y la herramienta usa el otro: deben tratarse como la misma carpeta
    const r = correr(corto, escribir(join(larga, ".claude", "settings.json")));
    assert.equal(r.codigo, 2, `debía bloquear: ${r.stderr}`);
  });

  test("node_modules/.bin y rutas que no existen aún no dan falsos positivos", () => {
    mkdirSync(join(proyecto, "node_modules", ".bin"), { recursive: true });
    assert.equal(correr(proyecto, escribir(join(proyecto, "node_modules", ".bin", "x.js"))).codigo, 0);
    assert.equal(correr(proyecto, escribir(join(proyecto, "no", "existe", "aun", "a.js"))).codigo, 0);
  });
});
