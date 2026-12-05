// @ts-check
/**
 * El manifiesto del plugin de Claude Code cumple la referencia oficial y no fija modelos ni servidores ajenos
 * (spec 2026-12-01-independencia-del-anfitrion, CA-001-01 a CA-001-04; ADR-44, propuesta).
 *
 * Referencia leída el 2026-12-01: https://code.claude.com/docs/en/plugins/manifest-reference
 *  - toda ruta de componente empieza por `./`, existe y está dentro del plugin; `agents` solo acepta archivos `.md`;
 *  - una opción de `userConfig` es un objeto estricto: `type` ∈ string|number|boolean|directory|file, `title` y
 *    `description` obligatorios; una clave desconocida IMPIDE cargar el plugin;
 *  - `.mcp.json` en la raíz se carga siempre: solo debe declarar servidores que ejecutan código de Fragua.
 * No ejecuta `claude plugin validate` (no está instalado en la CI); fija lo que la referencia exige y lo que el proyecto decide.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

const leer = (/** @type {string} */ r) => JSON.parse(readFileSync(join(ROOT, r), "utf8"));
const plugin = leer(".claude-plugin/plugin.json");
const mcp = leer(".mcp.json");

const TIPOS = new Set(["string", "number", "boolean", "directory", "file"]);
const CLAVES_OPCION = new Set(["type", "title", "description", "required", "default", "options", "multiple", "sensitive", "min", "max"]);
// Un id concreto de modelo lleva familia y versión (`claude-opus-4-8`, `gpt-4o`, `gemini-3-flash`); `claude.ai` (URL del esquema) no lo es.
const ID_MODELO = /\b(claude|gpt|gemini|deepseek|qwen|llama)-[a-z0-9-]*\d[\w.-]*/i;

/** Un componente es una ruta o una lista de rutas; las normaliza a lista. */
const rutas = (/** @type {unknown} */ v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]);

describe("plugin.json: rutas de componentes (CA-001-01)", () => {
  test("name es kebab-case y no se hace pasar por uno de Anthropic", () => {
    assert.match(plugin.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.doesNotMatch(plugin.name, /^(claude|anthropic|anthropics|cc-plugin)(-|$)/);
  });
  test("el plugin se llama fragua (decisión D5 del dueño, 2026-12-01) y el marketplace lo lista con ese nombre", () => {
    assert.equal(plugin.name, "fragua");
    const marketplace = leer(".claude-plugin/marketplace.json");
    assert.ok(marketplace.plugins.some((/** @type {any} */ p) => p.name === "fragua"), "marketplace.json lista el plugin fragua");
    assert.ok(!marketplace.plugins.some((/** @type {any} */ p) => p.name === "forge"), "ya no hay un plugin forge");
  });
  for (const campo of ["commands", "agents", "skills"]) {
    test(`${campo}: cada ruta empieza por ./, no sale del plugin y existe`, () => {
      const lista = rutas(plugin[campo]);
      assert.ok(lista.length > 0, `${campo} debe declararse (la prueba de consistencia lo compara con el disco)`);
      for (const r of lista) {
        assert.equal(typeof r, "string", `${campo}: ${JSON.stringify(r)} no es una ruta`);
        assert.ok(r.startsWith("./"), `${campo}: "${r}" debe empezar por ./`);
        assert.ok(!r.includes(".."), `${campo}: "${r}" contiene ..`);
        assert.ok(existsSync(join(ROOT, r)), `${campo}: "${r}" no existe`);
      }
    });
  }
  test("agents: solo archivos .md, exactamente los generados para Claude Code en anfitriones/claude/agents/ (uno por agente de la fuente)", () => {
    const declarados = rutas(plugin.agents).map((r) => r.replace(/^\.\//, "")).sort();
    for (const r of declarados) {
      assert.ok(r.endsWith(".md"), `${r} no es .md`);
      assert.ok(statSync(join(ROOT, r)).isFile(), `${r} no es un archivo`);
    }
    const generados = readdirSync(join(ROOT, "anfitriones", "claude", "agents")).filter((f) => f.endsWith(".md")).map((f) => `anfitriones/claude/agents/${f}`).sort();
    assert.deepEqual(declarados, generados);
    const fuente = readdirSync(join(ROOT, "agents")).filter((f) => f.endsWith(".md")).sort();
    assert.deepEqual(generados.map((r) => r.split("/").pop()), fuente, "un artefacto de Claude Code por cada agente de la fuente neutral");
  });
  test("commands apunta a los comandos generados para Claude Code (spec enrutador-de-anfitriones, CA-003-08) y skills a su carpeta estándar", () => {
    assert.deepEqual(rutas(plugin.commands), ["./anfitriones/claude/commands/"]);
    assert.deepEqual(rutas(plugin.skills), ["./skills/"]);
  });
});

describe("plugin.json: ajustes consumidos y sin modelos concretos (CA-001-02, CA-001-03)", () => {
  const opciones = Object.entries(plugin.userConfig ?? {});
  test("las opciones que haya son objetos estrictos de la referencia", () => {
    for (const [clave, o] of opciones) {
      assert.match(clave, /^[A-Za-z_][A-Za-z0-9_]*$/, `clave "${clave}"`);
      for (const k of Object.keys(o)) assert.ok(CLAVES_OPCION.has(k), `${clave}: la clave "${k}" no existe en la referencia (impide cargar el plugin)`);
      assert.ok(TIPOS.has(o.type), `${clave}: type "${o.type}" no es string|number|boolean|directory|file`);
      assert.ok(typeof o.title === "string" && o.title.trim(), `${clave}: title obligatorio`);
      assert.ok(typeof o.description === "string" && o.description.trim(), `${clave}: description obligatoria`);
      if (o.options !== undefined) {
        assert.equal(o.type, "string", `${clave}: options solo con type string`);
        assert.ok(Array.isArray(o.options) && o.options.every((x) => typeof x === "string" && x.length >= 1 && x.length <= 64));
        if (o.default !== undefined) assert.ok(o.options.includes(o.default), `${clave}: default fuera de options`);
      }
    }
  });
  // spec 2026-12-02-skills-y-comandos-que-no-danan, CA-005-01 (hallazgo H14): pedir un ajuste que nadie lee promete un efecto
  test("CA-005-01: todo ajuste que se pide a la persona lo lee algo del paquete", () => {
    const CARPETAS = ["cli", "core", "guardian", "utils", "commands", "agents", "skills", "bin", "hooks", "anfitriones", ".claude-plugin"];
    /** @param {string} d @returns {string[]} */
    const archivos = (d) => (!existsSync(d) ? [] : readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? archivos(join(d, n)) : [join(d, n)])));
    const textos = [...CARPETAS.flatMap((c) => archivos(join(ROOT, c))), join(ROOT, ".mcp.json")].map((f) => readFileSync(f, "utf8"));
    const sinLector = opciones.map(([clave]) => clave)
      .filter((clave) => !textos.some((t) => t.includes(`user_config.${clave}`) || t.includes(`CLAUDE_PLUGIN_OPTION_${clave.toUpperCase()}`)));
    assert.deepEqual(sinLector, []);
  });
  test("ningún texto del manifiesto nombra un identificador concreto de modelo", () => {
    const texto = JSON.stringify(plugin);
    const m = ID_MODELO.exec(texto);
    assert.equal(m, null, `identificador de modelo en plugin.json: ${m && m[0]}`);
  });
  test("si alguna opción habla de niveles de modelo, son los neutrales de ADR-19", () => {
    const conNiveles = opciones.filter(([, o]) => Array.isArray(o.options) && o.options.some((x) => ["alto", "medio", "economico"].includes(x)));
    for (const [clave, o] of conNiveles) assert.deepEqual([...o.options].sort(), ["alto", "economico", "medio"], clave);
  });
});

describe(".mcp.json del paquete: solo servidores de Fragua (CA-001-04)", () => {
  const servidores = Object.entries(mcp.mcpServers ?? {});
  test("declara al menos el servidor de Fragua y ninguno remoto ni descargado", () => {
    assert.ok(servidores.length >= 1);
    for (const [nombre, s] of servidores) {
      assert.equal(s.url, undefined, `${nombre}: un servidor remoto no es de Fragua`);
      assert.equal(s.command, "node", `${nombre}: debe ejecutar código de Fragua con node`);
      const args = (s.args ?? []).join(" ");
      assert.match(args, /cli\/index\.js\b.*\bmcp\b/, `${nombre}: debe arrancar fragua mcp`);
      assert.doesNotMatch(args, /\bnpx\b|-y\b/, `${nombre}: no descarga nada`);
    }
  });
  test("los servidores ajenos quedan como ejemplo opcional, y los documentos que los usaban lo dicen", () => {
    const opcionales = leer("configuracion-ejemplo/mcp-opcionales.json");
    assert.ok(opcionales.mcpServers.playwright, "playwright es opcional, no del paquete");
    assert.ok(opcionales.mcpServers.github, "github es opcional, no del paquete");
    for (const doc of ["commands/sdd.qa.md", "agents/tester.md"]) {
      const t = readFileSync(join(ROOT, doc), "utf8");
      assert.match(t, /mcp-opcionales\.json/, `${doc} debe remitir al ejemplo opcional`);
      assert.doesNotMatch(t, /mcpServers\.playwright|declarado en `plugin\.json`/, `${doc} ya no puede decir que el paquete lo declara`);
    }
  });
  // `claude plugin validate .` (2.1.333, 2026-12-02) listaba el servidor `fragua` dos veces: el inline de plugin.json y el de
  // `.mcp.json`, que el plugin carga siempre y cuya ruta relativa no existe en un proyecto ajeno (spec 2026-12-02-validacion-plugin).
  test("CA-001-01: el servidor de Fragua se declara en un solo sitio, `.mcp.json`, y no también en plugin.json", () => {
    assert.equal(plugin.mcpServers, undefined, "plugin.json no declara mcpServers: ya lo hace .mcp.json de la raíz, que el plugin carga siempre");
  });
  test("CA-001-02: `.mcp.json` ancla la ruta a la raíz del plugin y pasa el proyecto del usuario, con valor por defecto para este repositorio", () => {
    const fragua = mcp.mcpServers?.fragua;
    assert.ok(fragua, "servidor `fragua`");
    assert.equal(fragua.command, "node");
    const args = /** @type {string[]} */ (fragua.args);
    assert.equal(args[0], "${CLAUDE_PLUGIN_ROOT:-.}/cli/index.js", "la ruta se ancla a la raíz del plugin; sin plugin (este repositorio) vale `.`");
    assert.deepEqual(args.slice(1, 3), ["mcp", "--cwd"]);
    assert.equal(args[3], "${CLAUDE_PROJECT_DIR:-.}", "el proyecto del usuario");
    assert.deepEqual(args.slice(4), ["--perfil", "verificacion"], "solo el perfil que no escribe ni gasta");
  });
});
