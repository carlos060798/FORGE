// @ts-check
/**
 * Spec 2026-12-06-quitar-fragua-del-proyecto, apartado 3.2: `fragua desinstalar`. Ejecuta el CLI de verdad en proyectos
 * temporales con un repositorio; cada uno instala Fragua y la quita. Nada de esto prueba una herramienta de código real.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, lstatSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { noVerificado } from "./helpers-enlaces.js";
import { planificar } from "../core/instalacion/desinstalar.js";
import { cmdDesinstalar } from "../cli/comandos/desinstalar.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const AQUI = dirname(fileURLToPath(import.meta.url));
const CON_PERSONA = [join(AQUI, "ayudas", "desinstalar-con-persona.mjs"), join(AQUI, "..", "cli", "comandos", "desinstalar.js")];

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-q-")); });
after(() => { rmSync(base, { recursive: true, force: true }); });

/** Proyecto con repositorio y un archivo de la persona. @param {string} nombre */
function proyecto(nombre) {
  const p = join(base, nombre);
  mkdirSync(p, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: p });
  writeFileSync(join(p, "mio.txt"), "mío\n");
  return p;
}
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const casa = join(base, "casa");
  mkdirSync(casa, { recursive: true });
  // E1-12: confirmar el borrado exige una persona en un terminal; aquí se inyecta
  const orden = args[0] === "desinstalar" && args[1] === "--confirmar" ? CON_PERSONA : [CLI, ...args];
  return spawnSync(process.execPath, orden, { cwd, encoding: "utf8", timeout: 240_000, env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, "estado") } });
}
/** Todos los archivos (rutas relativas con /), sin entrar en .git ni en enlaces. @param {string} raiz @param {string} [sub] @returns {string[]} */
function arbol(raiz, sub = "") {
  /** @type {string[]} */ const s = [];
  for (const e of readdirSync(join(raiz, sub), { withFileTypes: true })) {
    const rel = sub === "" ? e.name : `${sub}/${e.name}`;
    if (rel === ".git") continue;
    if (e.isDirectory()) s.push(`${rel}/`, ...arbol(raiz, rel)); else s.push(rel);
  }
  return s.sort();
}
const sinSdd = (/** @type {string[]} */ l) => l.filter((x) => !x.startsWith(".sdd"));
const leer = (/** @type {string} */ p, /** @type {string} */ r) => readFileSync(join(p, r), "utf8");
const TODAS = "claude,codex,gemini,antigravity,cursor,opencode";

describe("fragua desinstalar", () => {
  test("CA-002-01 y CA-002-03: sin confirmar solo muestra y no cambia nada; .sdd/ no se toca", () => {
    const p = proyecto("a");
    assert.equal(fragua(p, ["init", "--integracion", "claude"]).status, 0);
    const antes = arbol(p);
    const r = fragua(p, ["desinstalar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /Borraría/);
    assert.match(r.stdout, /--confirmar/);
    assert.deepEqual(arbol(p), antes, "sin confirmar cambió el árbol");
  });

  test("CA-002-02 y CA-002-03: con confirmar, tras instalar en un proyecto limpio el árbol queda como antes salvo .sdd/", () => {
    const p = proyecto("b");
    const original = arbol(p);
    assert.equal(fragua(p, ["init", "--integracion", TODAS]).status, 0);
    const conSdd = arbol(p).filter((x) => x.startsWith(".sdd"));
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual(sinSdd(arbol(p)), original, `quedó algo que Fragua escribió:\n${sinSdd(arbol(p)).join("\n")}`);
    assert.deepEqual(arbol(p).filter((x) => x.startsWith(".sdd")), conSdd, ".sdd/ cambió");
    assert.equal(leer(p, "mio.txt"), "mío\n");
  });

  test("CA-002-13: repetir la orden después dice que no queda nada", () => {
    const p = proyecto("c");
    fragua(p, ["init", "--integracion", "claude"]);
    fragua(p, ["desinstalar", "--confirmar"]);
    const antes = arbol(p);
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /No queda nada de Fragua que quitar/);
    assert.deepEqual(arbol(p), antes);
  });

  test("CA-002-12: en un proyecto sin Fragua no escribe nada", () => {
    const p = proyecto("d");
    const antes = arbol(p);
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /No queda nada de Fragua que quitar/);
    assert.deepEqual(arbol(p), antes);
  });

  test("CA-002-04 y CA-002-05: un hook y un servidor ajenos sobreviven; un hook que nombra al guardián pero no es el suyo, también", () => {
    const p = proyecto("e");
    fragua(p, ["init", "--integracion", "claude,codex"]);
    const ajeno = { type: "command", command: "echo mio" };
    const casiGuardian = { type: "command", command: "node .fragua/guardian/entrada.js --evil" };
    const s = JSON.parse(leer(p, ".claude/settings.json"));
    s.hooks.PreToolUse.push({ matcher: "Bash", hooks: [ajeno, casiGuardian] });
    s.hooks.PreToolUse[0].hooks.push({ type: "command", command: "echo en-el-mismo-grupo" });
    s.permissions.allow.push("Bash(ls)");
    s.env = { MI_VAR: "1" };
    writeFileSync(join(p, ".claude/settings.json"), JSON.stringify(s, null, 2));
    const m = JSON.parse(leer(p, ".mcp.json"));
    m.mcpServers.otro = { command: "otro", args: ["x"] };
    writeFileSync(join(p, ".mcp.json"), JSON.stringify(m, null, 2));
    const h = JSON.parse(leer(p, ".codex/hooks.json"));
    h.hooks.PreToolUse.push({ matcher: "Bash", hooks: [{ type: "command", command: "echo codex-mio" }] });
    writeFileSync(join(p, ".codex/hooks.json"), JSON.stringify(h, null, 2));

    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const s2 = JSON.parse(leer(p, ".claude/settings.json"));
    const comandos = JSON.stringify(s2);
    assert.ok(!comandos.includes("pre-tool-guard"), "quedó el guardián de Fragua");
    assert.ok(!comandos.includes("context-manager"), "quedó un hook de memoria de Fragua");
    for (const mio of ["echo mio", "--evil", "echo en-el-mismo-grupo"]) assert.ok(comandos.includes(mio), `se perdió: ${mio}`);
    assert.deepEqual(s2.permissions.allow, ["Bash(ls)"], "se tocaron los permisos de la persona");
    assert.deepEqual(s2.env, { MI_VAR: "1" });
    const m2 = JSON.parse(leer(p, ".mcp.json"));
    assert.deepEqual(Object.keys(m2.mcpServers), ["otro"]);
    const h2 = leer(p, ".codex/hooks.json");
    assert.ok(h2.includes("echo codex-mio") && !h2.includes("guardian/entrada"), "el hook de codex no quedó como debía");
    assert.ok(!existsSync(join(p, ".fragua")), ".fragua/ debería haberse ido");
  });

  test("CA-002-06 y CA-002-07: lo que la persona cambió o creó se deja; en CLAUDE.md solo se quita la sección de Fragua", () => {
    const p = proyecto("f");
    fragua(p, ["init", "--integracion", "claude"]);
    writeFileSync(join(p, ".claude/agents/tester.md"), leer(p, ".claude/agents/tester.md") + "\nmi cambio\n");
    writeFileSync(join(p, ".claude/agents/mio.md"), "mi agente\n");
    writeFileSync(join(p, "AGENTS.md"), leer(p, "AGENTS.md") + "\n## Mis reglas\nsí\n");
    writeFileSync(join(p, "CLAUDE.md"), "# Mi proyecto\nnotas mías\n\n" + leer(p, "CLAUDE.md"));
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.ok(existsSync(join(p, ".claude/agents/tester.md")) && leer(p, ".claude/agents/tester.md").includes("mi cambio"));
    assert.match(r.stdout, /tester\.md/);
    assert.equal(leer(p, ".claude/agents/mio.md"), "mi agente\n");
    assert.ok(!existsSync(join(p, ".claude/agents/arquitecto.md")), "un agente intacto de Fragua debía borrarse");
    assert.ok(leer(p, "AGENTS.md").includes("## Mis reglas"), "AGENTS.md editado por la persona se borró");
    const c = leer(p, "CLAUDE.md");
    assert.ok(c.includes("notas mías") && !c.includes("forge-version") && !/^## Fragua/m.test(c), `CLAUDE.md quedó mal:\n${c}`);
  });

  test("CA-002-08: de .gitignore solo se quitan las líneas de Fragua", () => {
    const p = proyecto("g");
    writeFileSync(join(p, ".gitignore"), "node_modules/\n# mío\n*.log\n");
    fragua(p, ["init", "--integracion", "claude"]);
    assert.match(leer(p, ".gitignore"), /Fragua: archivos locales/);
    fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(leer(p, ".gitignore"), "node_modules/\n# mío\n*.log\n");
  });

  test("CA-002-10: un enlace en el camino no se sigue ni se borra", (t) => {
    const p = proyecto("h");
    fragua(p, ["init", "--integracion", "claude"]);
    const fuera = join(base, "fuera-h");
    mkdirSync(fuera);
    writeFileSync(join(fuera, "tester.md"), leer(p, ".claude/agents/tester.md"));
    rmSync(join(p, ".claude/agents"), { recursive: true });
    try { symlinkSync(fuera, join(p, ".claude/agents"), "junction"); } catch { return noVerificado(t, "no se pudo crear una unión de directorio en este equipo, así que no se comprobó que no se siga"); }
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.ok(existsSync(join(fuera, "tester.md")), "se borró a través del enlace");
    assert.ok(lstatSync(join(p, ".claude/agents")).isSymbolicLink(), "se quitó el enlace");
    assert.match(r.stdout, /enlace|unión/);
  });

  test("una opción desconocida sale con 1 y no cambia nada", () => {
    const p = proyecto("i");
    fragua(p, ["init", "--integracion", "claude"]);
    const antes = arbol(p);
    const r = fragua(p, ["desinstalar", "--todo"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--todo/);
    assert.deepEqual(arbol(p), antes);
  });

  test("CA-002-14: si no puede preparar la referencia, no borra nada y sale con 1", async () => {
    const p = proyecto("j");
    fragua(p, ["init", "--integracion", "claude"]);
    const antes = arbol(p);
    const anterior = process.cwd();
    const errores = [];
    const original = console.error;
    console.error = (/** @type {any} */ m) => { errores.push(String(m)); };
    let codigo;
    try { process.chdir(p); codigo = await cmdDesinstalar(["--confirmar"], { cwd: p, referencia: () => { throw new Error("sin referencia"); } }); } finally { console.error = original; process.chdir(anterior); }
    assert.equal(codigo, 1);
    assert.match(errores.join("\n"), /no se ha borrado nada/);
    assert.deepEqual(arbol(p), antes);
  });

  test("CA-002-11: planificar solo lee: con una referencia vacía no hay nada que reconocer salvo la copia sellada, .gitignore y .gitattributes, y no escribe", () => {
    const p = proyecto("k");
    fragua(p, ["init", "--integracion", "claude"]);
    const antes = arbol(p);
    const ref = join(base, "ref-k");
    mkdirSync(ref);
    const plan = planificar({ proyecto: p, referencias: [ref], seccionDeInstrucciones: () => null });
    assert.deepEqual(plan.editar, []);
    assert.deepEqual(plan.borrar.map((x) => x.ruta).filter((r) => !r.startsWith(".fragua/")), [".gitignore", ".gitattributes"]);
    assert.deepEqual(arbol(p), antes);
  });
});

describe("E1-12: quitar Fragua lo confirma una persona", () => {
  /** @param {string} p @param {Record<string, any>} o */
  async function conOpciones(p, o) {
    const dicho = /** @type {string[]} */ ([]);
    const [log, err, anterior] = [console.log, console.error, process.cwd()];
    console.log = console.error = (/** @type {any[]} */ ...a) => { dicho.push(a.join(" ")); };
    let codigo;
    try { process.chdir(p); codigo = await cmdDesinstalar(["--confirmar"], { cwd: p, env: {}, ...o }); } finally { console.log = log; console.error = err; process.chdir(anterior); }
    return { codigo, salida: dicho.join("\n") };
  }

  test("sin terminal sale con 1, lo dice y no borra nada", () => {
    const p = proyecto("sin-terminal");
    assert.equal(fragua(p, ["init", "--integracion", "claude"]).status, 0);
    const antes = arbol(p);
    const casa = join(base, "casa");
    const r = spawnSync(process.execPath, [CLI, "desinstalar", "--confirmar"], { cwd: p, encoding: "utf8", input: "", timeout: 240_000, env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, "estado") } });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /terminal/);
    assert.match(r.stderr, /No se ha borrado nada/);
    assert.deepEqual(arbol(p), antes);
  });

  test("en integración continua o con el código mal tecleado no borra nada", async () => {
    const p = proyecto("codigo-mal");
    assert.equal(fragua(p, ["init", "--integracion", "claude"]).status, 0);
    const antes = arbol(p);
    const persona = { stdin: { isTTY: true }, stdout: { isTTY: true }, codigo: "QX7K" };
    const ci = await conOpciones(p, { ...persona, env: { CI: "1" }, leerLinea: async () => "QX7K" });
    assert.equal(ci.codigo, 1, ci.salida);
    const mal = await conOpciones(p, { ...persona, leerLinea: async () => "OTRO" });
    assert.equal(mal.codigo, 1, mal.salida);
    assert.match(mal.salida, /No se ha borrado nada[\s\S]*no coincide/);
    assert.deepEqual(arbol(p), antes);
  });
});
