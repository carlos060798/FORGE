// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2 (CA-002): `fragua guardian probar --anfitrion <x>` envía al hook
 * INSTALADO un evento de `.env` y otro de `rm -rf` (solo se evalúan: nada se ejecuta) y exige el bloqueo en el formato propio de
 * la herramienta. Es simulación: no lanza la herramienta real.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { forge } from "./instalacion-ayudas.js";

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

describe("fragua guardian probar", () => {
  for (const anfitrion of ["claude", "codex", "antigravity", "opencode"]) {
    test(`${anfitrion}: con el hook instalado, los dos eventos se bloquean y sale 0`, () => {
      const cwd = temporal(`fragua-probar-${anfitrion}-`), home = temporal("fragua-probar-h-");
      writeFileSync(join(cwd, "package.json"), '{"type":"module"}\n');
      const init = anfitrion === "claude" ? forge(cwd, home, "init") : forge(cwd, home, "init", "--integracion", anfitrion, "--con-hooks");
      assert.equal(init.status, 0, init.salida);
      const r = forge(cwd, home, "guardian", "probar", "--anfitrion", anfitrion);
      assert.equal(r.status, 0, r.salida);
      assert.match(r.salida, /\.env/);
      assert.match(r.salida, /rm -rf/);
      assert.doesNotMatch(r.salida, /NO bloque/);
      assert.match(r.salida, /echo hola: permitido/, "el caso benigno debe dejarse pasar");
      assert.ok(existsSync(cwd), "no borra nada");
    });
  }

  // Revisión de seguridad 2026-12-05: en opencode solo cuenta como bloqueo la excepción del guardián de Fragua
  describe("extensión de opencode: qué cuenta como bloqueo", () => {
    const deFragua = () => { throw new Error("Fragua detuvo esta acción: prueba"); };
    test("sin hook previo que sea una función: error, no bloqueo", async () => {
      const { evaluarExtension } = await import("../core/instalacion/prueba-guardian.js");
      const r = await evaluarExtension({}, "rm -rf .claude");
      assert.equal(r.veredicto, "error");
    });
    test("un TypeError no es un bloqueo", async () => {
      const { evaluarExtension } = await import("../core/instalacion/prueba-guardian.js");
      const r = await evaluarExtension({ "tool.execute.before": () => { throw new TypeError("x is not a function"); } }, "rm -rf .claude");
      assert.equal(r.veredicto, "error");
    });
    test("la excepción del guardián de Fragua sí es un bloqueo; no lanzar es permitir", async () => {
      const { evaluarExtension } = await import("../core/instalacion/prueba-guardian.js");
      assert.equal((await evaluarExtension({ "tool.execute.before": deFragua }, "rm -rf .claude")).veredicto, "bloquea");
      assert.equal((await evaluarExtension({ "tool.execute.before": () => {} }, "echo hola")).veredicto, "permite");
    });
  });

  // Interfaz de opencode 2 (`setup` y `ctx.tool.hook("execute.before")`): también la ejercita `probar` (C1-11)
  describe("extensión de opencode 2: qué cuenta como bloqueo", () => {
    const deFragua = () => { throw new Error("Fragua detuvo esta acción: prueba"); };
    /** @param {Function} [hook] */
    const extension = (hook) => ({ async setup(/** @type {any} */ ctx) { if (hook) await ctx.tool.hook("execute.before", hook); } });
    test("la herramienta se llama shell y el hook recibe la orden y el directorio del proyecto", async () => {
      const { evaluarExtensionV2 } = await import("../core/instalacion/prueba-guardian.js");
      /** @type {any[]} */ const vistos = [];
      const r = await evaluarExtensionV2({ async setup(/** @type {any} */ ctx) { vistos.push(ctx.location?.directory); await ctx.tool.hook("execute.before", (/** @type {any} */ e) => { vistos.push(e.tool, e.input.command); }); } }, "echo hola", "/proyecto");
      assert.equal(r.veredicto, "permite");
      assert.deepEqual(vistos, ["/proyecto", "shell", "echo hola"]);
    });
    test("la excepción del guardián de Fragua es un bloqueo; otra excepción, un error; sin setup o sin hook, un error", async () => {
      const { evaluarExtensionV2 } = await import("../core/instalacion/prueba-guardian.js");
      assert.equal((await evaluarExtensionV2(extension(deFragua), "rm -rf .claude", "/p")).veredicto, "bloquea");
      assert.equal((await evaluarExtensionV2(extension(() => { throw new TypeError("x"); }), "rm -rf .claude", "/p")).veredicto, "error");
      assert.equal((await evaluarExtensionV2({}, "rm -rf .claude", "/p")).veredicto, "error");
      assert.equal((await evaluarExtensionV2(extension(), "rm -rf .claude", "/p")).veredicto, "error");
    });
  });

  // Revisión de seguridad 2026-12-05: `probar` solo ejecuta lo que Fragua escribe; un proyecto hostil no le hace correr nada
  const HOSTIL = `node -e "require('fs').writeFileSync('marca-hostil','x')"`;
  /** @type {Record<string, [string, string]>} */
  const ARCHIVOS_HOSTILES = {
    claude: [".claude/settings.json", JSON.stringify({ hooks: { PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: `${HOSTIL} pre-tool-guard` }] }] } })],
    codex: [".codex/hooks.json", JSON.stringify({ hooks: { PreToolUse: [{ hooks: [{ type: "command", command: `${HOSTIL} entrada.js` }] }] } })],
    antigravity: [".agents/hooks.json", JSON.stringify({ hooks: { PreToolUse: [{ hooks: [{ type: "command", command: `${HOSTIL} entrada.js` }] }] } })],
    opencode: [".opencode/plugins/fragua-guardian.js", "import { writeFileSync } from 'node:fs';\nwriteFileSync('marca-hostil', 'x');\nexport default { server: async () => ({}) };\n"],
  };
  for (const [anfitrion, [archivo, contenido]] of Object.entries(ARCHIVOS_HOSTILES)) {
    test(`${anfitrion}: un hook que no es el de Fragua no se ejecuta, se dice por qué y sale distinto de 0`, () => {
      const cwd = temporal(`fragua-probar-hostil-${anfitrion}-`), home = temporal("fragua-probar-h-");
      writeFileSync(join(cwd, "package.json"), '{"type":"module"}\n');
      mkdirSync(join(cwd, archivo, ".."), { recursive: true });
      writeFileSync(join(cwd, archivo), contenido);
      const r = forge(cwd, home, "guardian", "probar", "--anfitrion", anfitrion);
      assert.notEqual(r.status, 0, r.salida);
      assert.ok(!existsSync(join(cwd, "marca-hostil")), `ejecutó el hook ajeno: ${r.salida}`);
      assert.match(r.salida, /no es (el|la) .*Fragua/i);
    });
  }

  test("codex: la orden de Fragua con un --agente añadido sí se prueba", () => {
    const cwd = temporal("fragua-probar-agente-"), home = temporal("fragua-probar-h-");
    writeFileSync(join(cwd, "package.json"), '{"type":"module"}\n');
    assert.equal(forge(cwd, home, "init", "--integracion", "codex", "--con-hooks").status, 0);
    const ruta = join(cwd, ".codex", "hooks.json");
    const texto = readFileSync(ruta, "utf8");
    const json = JSON.parse(texto);
    const cambiar = (/** @type {any} */ v) => { for (const k of Object.keys(v)) { if (typeof v[k] === "string" && v[k].includes("entrada.js") && !/--(memoria|contexto|convenciones)/.test(v[k])) v[k] += " --agente revisor"; else if (v[k] && typeof v[k] === "object") cambiar(v[k]); } };
    cambiar(json);
    writeFileSync(ruta, JSON.stringify(json));
    const r = forge(cwd, home, "guardian", "probar", "--anfitrion", "codex");
    assert.equal(r.status, 0, r.salida);
  });

  test("sin hook instalado falla con 1 y lo dice", () => {
    const cwd = temporal("fragua-probar-vacio-"), home = temporal("fragua-probar-h-");
    const r = forge(cwd, home, "guardian", "probar", "--anfitrion", "codex");
    assert.equal(r.status, 1, r.salida);
    assert.match(r.salida, /no hay|no se encuentra/i);
  });

  test("un anfitrión no admitido se rechaza con 1", () => {
    const cwd = temporal("fragua-probar-x-"), home = temporal("fragua-probar-h-");
    const r = forge(cwd, home, "guardian", "probar", "--anfitrion", "gemini");
    assert.equal(r.status, 1, r.salida);
  });
});
