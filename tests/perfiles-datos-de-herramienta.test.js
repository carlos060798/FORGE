// @ts-check
/**
 * Spec 2026-12-06-herramienta-solo-como-dato, paso 2: los cinco datos que faltaban en el perfil para que el instalador y
 * `fragua doctor` dejen de nombrar a mano a una herramienta. Solo datos y su validación: ningún consumidor los lee todavía.
 *
 *   hooks.plantillaPaquete  ruta, dentro del paquete, de la plantilla de configuración de hooks (registro `plantilla`)
 *   hooks.versionMinima     versión de la herramienta que entiende el registro y la que detiene ante fallos del guardián
 *   senalesDeEntorno        variables de entorno que define la propia herramienta al arrancar (senalesEnHooks: las que solo existen en un hook)
 *   identidadAgente         la variable con la que la herramienta dice qué agente actúa
 *   mcp.rutasAntiguas       rutas anteriores del archivo MCP que `fragua doctor` también revisa
 *
 * Todos opcionales: una herramienta que no los tiene no los declara (o los deja en null / lista vacía).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { CLAVES_PERFIL, PERFILES } from "../core/enrutador/perfiles.js";
import { validarPerfil } from "../core/enrutador/validar.js";

/** Copia modificable de un perfil (los perfiles reales están congelados). @param {string} clave @returns {any} */
const copia = (clave) => JSON.parse(JSON.stringify(PERFILES[clave]));
/** @param {any} perfil */
const errores = (perfil) => validarPerfil(perfil).errores;

describe("los cinco datos del perfil: forma en todos los perfiles", () => {
  for (const clave of CLAVES_PERFIL) {
    test(`${clave}: su perfil es válido`, () => {
      assert.deepEqual(errores(PERFILES[clave]), []);
    });
  }

  test("los datos propios de Claude Code no aparecen en las demás herramientas (salvo las señales de entorno de Codex)", () => {
    for (const clave of CLAVES_PERFIL.filter((c) => c !== "claude")) {
      const p = /** @type {any} */ (PERFILES[clave]);
      assert.ok(p.hooks?.plantillaPaquete == null, `${clave}: hooks.plantillaPaquete`);
      assert.ok(p.hooks?.versionMinima == null, `${clave}: hooks.versionMinima`);
      // Codex tiene las suyas: sin ellas sus órdenes contaban como de una persona
      const suyas = clave === "codex" ? ["CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "CODEX_THREAD_ID"] : [];
      assert.deepEqual([...(p.senalesDeEntorno ?? [])], suyas, `${clave}: senalesDeEntorno`);
      assert.deepEqual([...(p.senalesEnHooks ?? [])], [], `${clave}: senalesEnHooks`);
      assert.ok(p.identidadAgente == null, `${clave}: identidadAgente`);
      assert.deepEqual([...(p.mcp?.rutasAntiguas ?? [])], [], `${clave}: mcp.rutasAntiguas`);
    }
  });

  test("todo perfil con registro por plantilla dice dónde está la plantilla en el paquete", () => {
    const conPlantilla = CLAVES_PERFIL.filter((c) => PERFILES[c].registro === "plantilla");
    assert.ok(conPlantilla.length > 0);
    for (const c of conPlantilla) assert.equal(typeof (/** @type {any} */ (PERFILES[c]).hooks.plantillaPaquete), "string", c);
  });
});

describe("los cinco datos del perfil: lo que declara Claude Code (los valores que hoy escribe a mano el instalador)", () => {
  const c = /** @type {any} */ (PERFILES.claude);
  test("plantilla del paquete", () => assert.equal(c.hooks.plantillaPaquete, ".claude-plugin/.claude/settings.json"));
  test("versiones mínimas y orden con la que se consultan", () => {
    assert.deepEqual(c.hooks.versionMinima, { comando: ["claude", "--version"], conArgs: "2.1.139", anteFallos: "2.1.295" });
    assert.equal(c.hooks.versionMinima.comando[0], c.ejecutable);
  });
  test("señales de entorno e identidad del agente", () => {
    assert.deepEqual([...c.senalesDeEntorno], ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"], "las que define al arrancar");
    assert.deepEqual([...c.senalesEnHooks], ["CLAUDE_AGENT_NAME", "CLAUDE_SESSION_ID"], "las que solo existen dentro de un hook o un agente");
    assert.equal(c.identidadAgente, "CLAUDE_AGENT_NAME");
  });
  test("rutas antiguas del archivo MCP", () => assert.deepEqual([...c.mcp.rutasAntiguas], ["mcp.json", "~/.claude/mcp.json"]));
});

describe("los cinco datos del perfil: la validación rechaza lo mal formado", () => {
  test("hooks.plantillaPaquete: ruta relativa y dentro del paquete", () => {
    for (const mala of ["", "/etc/settings.json", "../fuera.json", "C:/x/settings.json", ".claude\\settings.json", 3]) {
      const p = copia("claude"); p.hooks.plantillaPaquete = mala;
      assert.ok(errores(p).some((e) => e.includes("hooks.plantillaPaquete")), `debía rechazar ${JSON.stringify(mala)}`);
    }
  });
  test("hooks.plantillaPaquete: sin hooks no hay plantilla, y el registro por plantilla la necesita", () => {
    const porFusion = copia("codex"); porFusion.hooks.plantillaPaquete = "x/settings.json";
    assert.ok(errores(porFusion).some((e) => e.includes("plantillaPaquete") && e.includes("fusion")), "una plantilla en un perfil de registro por fusión sobra");
    const sinHooks = copia("zed"); sinHooks.hooks = { ...copia("codex").hooks, plantillaPaquete: "x/settings.json" };
    assert.ok(errores(sinHooks).some((e) => e.includes("plantillaPaquete")));
    const claudeSin = copia("claude"); delete claudeSin.hooks.plantillaPaquete;
    assert.ok(errores(claudeSin).some((e) => e.includes("registro") && e.includes("plantillaPaquete")));
  });
  test("hooks.versionMinima: comando, versiones con forma x.y.z y de menor a mayor, y la orden es la del ejecutable", () => {
    const casos = [
      ["comando vacío", (/** @type {any} */ p) => { p.hooks.versionMinima.comando = []; }],
      ["comando sin cadenas", (/** @type {any} */ p) => { p.hooks.versionMinima.comando = ["claude", 2]; }],
      ["orden distinta del ejecutable", (/** @type {any} */ p) => { p.hooks.versionMinima.comando = ["otra", "--version"]; }],
      ["versión sin forma", (/** @type {any} */ p) => { p.hooks.versionMinima.conArgs = "2.1"; }],
      ["versión que no es texto", (/** @type {any} */ p) => { p.hooks.versionMinima.anteFallos = 295; }],
      ["conArgs posterior a anteFallos", (/** @type {any} */ p) => { p.hooks.versionMinima.conArgs = "3.0.0"; }],
      ["no es un objeto", (/** @type {any} */ p) => { p.hooks.versionMinima = "2.1.139"; }],
    ];
    for (const [nombre, rompe] of /** @type {[string, (p: any) => void][]} */ (casos)) {
      const p = copia("claude"); rompe(p);
      assert.ok(errores(p).some((e) => e.includes("hooks.versionMinima")), `debía rechazar: ${nombre}`);
    }
  });
  test("senalesDeEntorno y senalesEnHooks: listas de nombres de variable en mayúsculas, sin repetirse entre ellas", () => {
    for (const campo of ["senalesDeEntorno", "senalesEnHooks"]) {
      for (const mala of ["CLAUDECODE", [3], ["claudecode"], ["CON ESPACIO"], [""]]) {
        const p = copia("claude"); p[campo] = mala;
        assert.ok(errores(p).some((e) => e.includes(campo)), `${campo}: debía rechazar ${JSON.stringify(mala)}`);
      }
    }
    const repetida = copia("claude"); repetida.senalesEnHooks = ["CLAUDECODE", "CLAUDE_AGENT_NAME"];
    assert.ok(errores(repetida).some((e) => e.includes("senalesEnHooks") && e.includes("CLAUDECODE")));
  });
  test("identidadAgente: una variable en mayúsculas que también es una de las señales", () => {
    for (const mala of ["agente", 7, "OTRA_VARIABLE"]) {
      const p = copia("claude"); p.identidadAgente = mala;
      assert.ok(errores(p).some((e) => e.includes("identidadAgente")), `debía rechazar ${JSON.stringify(mala)}`);
    }
    const nula = copia("claude"); nula.identidadAgente = null;
    assert.deepEqual(errores(nula), [], "null es válido: la herramienta no tiene");
  });
  test("mcp.rutasAntiguas: rutas relativas o con ~/, sin salir de la carpeta y distintas del archivo actual", () => {
    for (const mala of ["mcp.json", ["/etc/mcp.json"], ["../mcp.json"], [""], [".mcp.json"], [4]]) {
      const p = copia("claude"); p.mcp.rutasAntiguas = mala;
      assert.ok(errores(p).some((e) => e.includes("mcp.rutasAntiguas")), `debía rechazar ${JSON.stringify(mala)}`);
    }
  });
});
