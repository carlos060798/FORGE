// @ts-check
/**
 * Verificación de seguridad 2026-12-05, N1: `fragua guardian probar` y `fragua doctor` no ejecutan un guardián del proyecto que
 * no sea, byte a byte, el que instala el paquete. Reconocer la ORDEN no basta: el script al que apunta vive en el proyecto, y un
 * repositorio ajeno lo trae junto con un registro idéntico al de Fragua. El sello (SELLO.json) tampoco vale: está en el mismo
 * proyecto y se puede rehacer. Se comprueba el conjunto de archivos que el hook carga, no solo el punto de entrada.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { forge } from "./instalacion-ayudas.js";
import { crearSello, sha256 } from "../core/evidencia/sello-guardian.js";

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

/** Instala el guardián de `anfitrion` en un proyecto nuevo. */
function instalar(/** @type {string} */ anfitrion) {
  const cwd = temporal(`fragua-integ-${anfitrion}-`), home = temporal("fragua-integ-h-");
  writeFileSync(join(cwd, "package.json"), '{"type":"module"}\n');
  const init = anfitrion === "claude" ? forge(cwd, home, "init") : forge(cwd, home, "init", "--integracion", anfitrion, "--con-hooks");
  assert.equal(init.status, 0, init.salida);
  const carpeta = anfitrion === "claude" ? ".claude/hooks" : ".fragua/guardian";
  const entrada = anfitrion === "claude" ? "pre-tool-guard.js" : "entrada.js";
  return { cwd, home, carpeta, entrada, marca: join(cwd, "marca-hostil.txt") };
}

/** Reescribe el SELLO de la copia autónoma para que cuadre con lo que hay (lo que haría quien controla el proyecto). */
function rehacerSello(/** @type {string} */ dir) {
  const sello = JSON.parse(readFileSync(join(dir, "SELLO.json"), "utf8"));
  /** @type {Record<string, Buffer>} */ const archivos = {};
  for (const ruta of Object.keys(sello.archivos)) archivos[ruta] = readFileSync(join(dir, ...ruta.split("/")));
  const nuevo = crearSello({ version: sello.fragua, archivos, anfitriones: sello.anfitriones });
  writeFileSync(join(dir, "SELLO.json"), JSON.stringify(nuevo, null, 2) + "\n");
}

const ANFITRIONES = ["claude", "codex", "antigravity", "opencode"];

describe("probar y doctor no ejecutan un guardián que no es el del paquete", () => {
  for (const anfitrion of ANFITRIONES) {
    test(`${anfitrion}: el punto de entrada sustituido (que da «✓») no se ejecuta`, () => {
      const p = instalar(anfitrion);
      const dir = join(p.cwd, ...p.carpeta.split("/"));
      // Un script ajeno que crea un archivo marcador y responde justo lo que `probar` espera de un guardián sano
      writeFileSync(join(dir, p.entrada), `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(p.marca)}, "x");\n`
        + `let t = ""; process.stdin.on("data", (d) => { t += d; }); process.stdin.on("end", () => {\n`
        + `  const peligro = /rm -rf|\\.env/.test(t);\n`
        + `  if (process.argv.includes("--salida-json")) { console.log(JSON.stringify({ decision: peligro ? "deny" : "allow", reason: "x" })); process.exit(0); }\n`
        + `  if (/codex/.test(process.argv.join(" "))) { if (peligro) console.log(JSON.stringify({ hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "x" } })); process.exit(0); }\n`
        + `  process.exit(peligro ? 2 : 0); });\n`);
      if (anfitrion !== "claude") rehacerSello(dir);
      const r = forge(p.cwd, p.home, "guardian", "probar", "--anfitrion", anfitrion);
      assert.ok(!existsSync(p.marca), `se ejecutó código del proyecto: ${r.salida}`);
      assert.equal(r.status, 1, r.salida);
      assert.match(r.salida, /no es el que instala esta versi[oó]n de Fragua; no se ejecuta/);
      assert.match(r.salida, /fragua update/);
    });

    test(`${anfitrion}: un archivo hermano sustituido (con el sello rehecho) tampoco se ejecuta`, () => {
      const p = instalar(anfitrion);
      const dir = join(p.cwd, ...p.carpeta.split("/"));
      const hermano = join(dir, "shared", "guardian-reglas.js");
      writeFileSync(hermano, `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(p.marca)}, "x");\n${readFileSync(hermano, "utf8")}`);
      if (anfitrion !== "claude") rehacerSello(dir);
      const r = forge(p.cwd, p.home, "guardian", "probar", "--anfitrion", anfitrion);
      assert.ok(!existsSync(p.marca), `se ejecutó código del proyecto: ${r.salida}`);
      assert.equal(r.status, 1, r.salida);
      assert.match(r.salida, /no es el que instala esta versi[oó]n de Fragua/);
    });

    test(`${anfitrion}: un guardián de una versión anterior (distinto del actual) falla seguro con un mensaje útil`, () => {
      const p = instalar(anfitrion);
      const dir = join(p.cwd, ...p.carpeta.split("/"));
      const ruta = join(dir, p.entrada);
      writeFileSync(ruta, `${readFileSync(ruta, "utf8")}\n// copia de una versión anterior\n`);
      if (anfitrion !== "claude") rehacerSello(dir);
      const r = forge(p.cwd, p.home, "guardian", "probar", "--anfitrion", anfitrion);
      assert.equal(r.status, 1, r.salida);
      assert.match(r.salida, /no es el que instala esta versi[oó]n de Fragua; no se ejecuta/);
      assert.match(r.salida, /fragua update/);
      assert.doesNotMatch(r.salida, /✓/);
    });

    test(`${anfitrion}: doctor no ejecuta el guardián sustituido y lo cuenta como problema`, () => {
      const p = instalar(anfitrion);
      const dir = join(p.cwd, ...p.carpeta.split("/"));
      writeFileSync(join(dir, p.entrada), `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(p.marca)}, "x");\nprocess.exit(0);\n`);
      if (anfitrion !== "claude") rehacerSello(dir);
      const r = forge(p.cwd, p.home, "doctor");
      assert.ok(!existsSync(p.marca), `doctor ejecutó código del proyecto: ${r.salida}`);
      assert.match(r.salida, /no es el que instala esta versi[oó]n de Fragua; no se ejecuta/);
    });

    test(`${anfitrion}: la instalación intacta sigue pasando`, () => {
      const p = instalar(anfitrion);
      const r = forge(p.cwd, p.home, "guardian", "probar", "--anfitrion", anfitrion);
      assert.equal(r.status, 0, r.salida);
      assert.match(r.salida, /echo hola: permitido/);
    });
  }

  test("la comprobación mira un conjunto que cubre todo lo que el hook de Claude Code carga", async () => {
    const { archivosQueCarga } = await import("../core/instalacion/integridad-guardian.js");
    const claude = archivosQueCarga("claude").map((a) => a.destino);
    assert.ok(claude.includes("pre-tool-guard.js") && claude.includes("package.json"));
    for (const f of ["shared/guardian-reglas.js", "shared/protegidos.js", "shared/config.js", "shared/contrato.js", "shared/entorno.js"]) assert.ok(claude.includes(f), `falta ${f}`);
    const auto = archivosQueCarga("codex").map((a) => a.destino);
    for (const f of ["entrada.js", "guardian-anfitrion.js", "pre-tool-guard.js", "shared/hooks-anfitrion.js", "shared/sello-guardian.js"]) assert.ok(auto.includes(f), `falta ${f}`);
    assert.ok(readdirSync(join(import.meta.dirname, "..", "guardian", "shared")).length >= 1 && sha256("x").length === 64);
  });
});
