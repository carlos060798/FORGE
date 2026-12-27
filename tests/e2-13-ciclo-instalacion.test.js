// @ts-check
/**
 * E2-13: instalar el PAQUETE (`npm pack` extraído, sin instalar nada de la red), quitarlo y repetir, sin tocar la
 * configuración ajena ni de la persona ni del proyecto. Las dependencias del paquete se enlazan desde este repositorio.
 */
import "./helpers-sin-residuos.js";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { entornoLimpio } from "./helpers-referencia-instalacion.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-ciclo-")));
const enlace = join(base, "package", "node_modules");
// El enlace se quita antes de borrar: el borrado nunca debe alcanzar las dependencias del repositorio
after(() => { try { unlinkSync(enlace); } catch { /* no se llegó a crear */ } rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** Todos los archivos de una carpeta con su contenido. @returns {Record<string, string>} */
function foto(/** @type {string} */ raiz, /** @type {string[]} */ fuera = []) {
  /** @type {Record<string, string>} */ const r = {};
  const ver = (/** @type {string} */ rel) => {
    for (const n of readdirSync(join(raiz, rel))) {
      const hijo = rel ? `${rel}/${n}` : n;
      if (fuera.includes(hijo)) continue;
      if (lstatSync(join(raiz, hijo)).isDirectory()) ver(hijo); else r[hijo] = readFileSync(join(raiz, hijo), "utf8");
    }
  };
  ver("");
  return r;
}
function poner(/** @type {string} */ raiz, /** @type {Record<string, string>} */ archivos) {
  for (const [rel, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, rel)), { recursive: true });
    writeFileSync(join(raiz, rel), texto);
  }
}

test("instalar el paquete, desinstalar y repetir no toca nada ajeno", { timeout: 600_000 }, () => {
  const junto = dirname(process.execPath);
  const npm = [process.env.npm_execpath, join(junto, "node_modules", "npm", "bin", "npm-cli.js"), join(junto, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")]
    .find((c) => c && c.endsWith(".js") && existsSync(c));
  assert.ok(npm, "no se encontró npm junto a Node");
  const p = spawnSync(process.execPath, [npm, "pack", "--ignore-scripts", "--json", "--pack-destination", base], { cwd: RAIZ, encoding: "utf8", timeout: 180_000, maxBuffer: 32 * 1048576 });
  assert.equal(p.status, 0, p.stderr);
  const t = spawnSync("tar", ["-xzf", JSON.parse(p.stdout)[0].filename.replace(/^@/, "").replace("/", "-")], { cwd: base, encoding: "utf8" });
  assert.equal(t.status, 0, t.stderr);
  symlinkSync(join(RAIZ, "node_modules"), enlace, "junction");

  const casa = join(base, "casa");
  const proyecto = join(base, "proyecto");
  const ajenoPersonal = {
    ".claude/settings.json": '{ "model": "mio", "permissions": { "allow": ["Bash(ls)"] } }\n',
    ".codex/config.toml": 'model = "mio"\n',
    ".gemini/settings.json": '{ "theme": "mio" }\n',
  };
  const ajenoDelProyecto = {
    "CLAUDE.md": "# Mis reglas\n\nNo tocar.\n",
    "AGENTS.md": "# Mis agentes\n",
    ".claude/settings.json": `${JSON.stringify({ model: "mio", hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo mio" }] }] } }, null, 2)}\n`,
    ".claude/commands/mio.md": "mi orden\n",
    ".claude/skills/mia/SKILL.md": "---\nname: mia\ndescription: mia\n---\n",
    "src/app.js": "export const x = 1;\n",
  };
  poner(casa, ajenoPersonal);
  poner(proyecto, ajenoDelProyecto);

  const cli = join(base, "package", "cli", "index.js");
  const fragua = (/** @type {string[]} */ args, cwd = proyecto) => {
    // E1-12: confirmar el borrado exige una persona en un terminal; se inyecta sobre el módulo del PAQUETE desempaquetado
    const orden = args[0] === "desinstalar" ? [join(RAIZ, "tests", "ayudas", "desinstalar-con-persona.mjs"), join(base, "package", "cli", "comandos", "desinstalar.js")] : [cli, ...args];
    const r = spawnSync(process.execPath, orden, { cwd, input: "", encoding: "utf8", timeout: 240_000, env: entornoLimpio(casa) });
    assert.equal(r.status, 0, `fragua ${args.join(" ")}\n${r.stdout}\n${r.stderr}`);
    return r.stdout;
  };
  const personal = () => Object.fromEntries(Object.keys(ajenoPersonal).map((f) => [f, readFileSync(join(casa, f), "utf8")]));
  /** @type {string[][]} */ const instalados = [];

  // La línea que importa el AGENTS.md propio se queda (no se sabe quién la puso) y la orden lo dice
  const propio = { ...ajenoDelProyecto, "CLAUDE.md": `@AGENTS.md\n\n${ajenoDelProyecto["CLAUDE.md"]}` };
  for (const vuelta of [1, 2]) {
    fragua(["init", "--integracion", "claude,codex,gemini"]);
    assert.ok(existsSync(join(proyecto, ".claude", "commands", "sdd.diseñar.md")), `vuelta ${vuelta}`);
    instalados.push(Object.keys(foto(proyecto, [".sdd"])).sort());
    const salida = fragua(["desinstalar", "--confirmar"]);
    if (vuelta === 1) assert.match(salida, /CLAUDE\.md \(línea @AGENTS\.md\)/);
    assert.deepEqual(foto(proyecto, [".sdd"]), propio, `vuelta ${vuelta}: queda algo de Fragua o cambió algo propio`);
    assert.deepEqual(personal(), ajenoPersonal, `vuelta ${vuelta}: cambió la configuración personal`);
  }
  assert.deepEqual(instalados[1], instalados[0], "repetir instala lo mismo");

  // Sin AGENTS.md propio no queda ni la importación: el proyecto vuelve byte a byte
  const otro = join(base, "otro");
  const solo = { "CLAUDE.md": "# Mis reglas\n\nNo tocar.\n" };
  poner(otro, solo);
  fragua(["init"], otro);
  fragua(["desinstalar", "--confirmar"], otro);
  assert.deepEqual(foto(otro, [".sdd"]), solo);
});
