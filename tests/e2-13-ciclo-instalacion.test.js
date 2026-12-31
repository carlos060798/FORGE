// @ts-check
/**
 * E2-13: instalar el PAQUETE (`npm pack` extraído, sin instalar nada de la red), quitarlo y repetir, sin tocar la
 * configuración ajena ni de la persona ni del proyecto. Las dependencias del paquete se enlazan desde este repositorio.
 */
import "./helpers-sin-residuos.js";
import { test, after, before } from "node:test";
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

const casa = join(base, "casa");
/** Ejecuta la orden del paquete desempaquetado. */
function fragua(/** @type {string[]} */ args, /** @type {string} */ cwd) {
  // E1-12: confirmar el borrado exige una persona en un terminal; se inyecta sobre el módulo del PAQUETE desempaquetado
  const orden = args[0] === "desinstalar" ? [join(RAIZ, "tests", "ayudas", "desinstalar-con-persona.mjs"), join(base, "package", "cli", "comandos", "desinstalar.js")] : [join(base, "package", "cli", "index.js"), ...args];
  const r = spawnSync(process.execPath, orden, { cwd, input: "", encoding: "utf8", timeout: 240_000, env: entornoLimpio(casa) });
  assert.equal(r.status, 0, `fragua ${args.join(" ")}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

before(() => {
  const junto = dirname(process.execPath);
  const npm = [process.env.npm_execpath, join(junto, "node_modules", "npm", "bin", "npm-cli.js"), join(junto, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")]
    .find((c) => c && c.endsWith(".js") && existsSync(c));
  assert.ok(npm, "no se encontró npm junto a Node");
  const p = spawnSync(process.execPath, [npm, "pack", "--ignore-scripts", "--json", "--pack-destination", base], { cwd: RAIZ, encoding: "utf8", timeout: 180_000, maxBuffer: 32 * 1048576 });
  assert.equal(p.status, 0, p.stderr);
  const t = spawnSync("tar", ["-xzf", JSON.parse(p.stdout)[0].filename.replace(/^@/, "").replace("/", "-")], { cwd: base, encoding: "utf8" });
  assert.equal(t.status, 0, t.stderr);
  symlinkSync(join(RAIZ, "node_modules"), enlace, "junction");
  mkdirSync(casa, { recursive: true });
});

/** Cambia el nombre de la orden de diseño del paquete a la forma pedida; así la prueba vale en cualquier sistema. */
function nombrarEnLaForma(/** @type {string} */ carpeta, /** @type {"NFC"|"NFD"|null} */ forma) {
  const actual = readdirSync(carpeta).find((n) => n.normalize("NFC") === "sdd.diseñar.md");
  assert.ok(actual, "la orden de diseño viene en el paquete");
  const texto = readFileSync(join(carpeta, actual), "utf8");
  unlinkSync(join(carpeta, actual));
  if (forma) writeFileSync(join(carpeta, "sdd.diseñar.md".normalize(forma)), texto);
  return texto;
}

test("instalar el paquete, desinstalar y repetir no toca nada ajeno", { timeout: 600_000 }, () => {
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

  const personal = () => Object.fromEntries(Object.keys(ajenoPersonal).map((f) => [f, readFileSync(join(casa, f), "utf8")]));
  /** @type {string[][]} */ const instalados = [];

  // La línea que importa el AGENTS.md propio se queda (no se sabe quién la puso) y la orden lo dice
  const propio = { ...ajenoDelProyecto, "CLAUDE.md": `@AGENTS.md\n\n${ajenoDelProyecto["CLAUDE.md"]}` };
  for (const vuelta of [1, 2]) {
    fragua(["init", "--integracion", "claude,codex,gemini"], proyecto);
    assert.ok(existsSync(join(proyecto, ".claude", "commands", "sdd.diseñar.md")), `vuelta ${vuelta}`);
    instalados.push(Object.keys(foto(proyecto, [".sdd"])).sort());
    const salida = fragua(["desinstalar", "--confirmar"], proyecto);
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

test("la orden de diseño se instala aunque su nombre llegue descompuesto (NFD), y si falta no se dice que se instaló", { timeout: 600_000 }, () => {
  // Como lo dejan algunos sistemas al extraer el paquete
  const NFC = "sdd.diseñar.md".normalize("NFC");
  const delPaquete = join(base, "package", "commands");
  const original = nombrarEnLaForma(delPaquete, "NFD");
  const des = join(base, "descompuesto");
  const comandos = join(des, ".claude", "commands");
  mkdirSync(des);
  const salidaNfd = fragua(["init", "--integracion", "claude,codex,gemini", "--detalle"], des);
  assert.match(salidaNfd, /Diseño instalado: 5 agentes, 14 skills y \/sdd\.diseñar\./);
  assert.ok(readdirSync(comandos).includes(NFC), "se instala, y con el nombre compuesto");
  assert.ok(existsSync(join(des, ".agents", "skills", "sdd-disenar", "SKILL.md")) || existsSync(join(des, ".codex", "skills", "sdd-disenar", "SKILL.md")), "también como skill");

  // Un proyecto que ya lo tenía descompuesto: actualizar no deja dos y desinstalar lo quita
  nombrarEnLaForma(comandos, "NFD");
  fragua(["update"], des);
  assert.equal(readdirSync(comandos).filter((n) => n.normalize("NFC") === NFC).length, 1, "una sola orden de diseño");
  fragua(["desinstalar", "--confirmar"], des);
  assert.deepEqual(foto(des, [".sdd"]), {}, "no queda nada de Fragua");

  // Y si de verdad falta, no se dice que se instaló
  nombrarEnLaForma(delPaquete, null);
  const falta = join(base, "falta");
  mkdirSync(falta);
  const salidaFalta = fragua(["init", "--integracion", "claude", "--detalle"], falta);
  assert.doesNotMatch(salidaFalta, /Diseño instalado:[^\n]*\/sdd\.diseñar/);
  assert.match(salidaFalta, /no se instaló: \/sdd\.diseñar/);
  writeFileSync(join(delPaquete, NFC), original);
});
