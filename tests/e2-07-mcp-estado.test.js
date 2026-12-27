// @ts-check
/**
 * E2-07 (plan Fragua 2.0): `verificar` por MCP devuelve salida estructurada con el esquema del contrato, hay una
 * herramienta `estado` de solo lectura y ninguna aprueba ni avanza. Sin Docker: la verificación se inyecta.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";

import { validar } from "../core/contrato/validar.js";
import { crearHerramientaVerificar } from "../core/mcp/herramientas-verificar.js";
import { PERFILES } from "../core/mcp/perfiles.js";
import { herramientasDelPerfil, iniciarServidor } from "../core/mcp/servidor.js";
import { crearResultado } from "../core/verificar/resultado.js";
import { usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const esquema = (/** @type {string} */ n) => JSON.parse(readFileSync(join(ROOT, "docs", "contrato", `${n}.schema.json`), "utf8"));

/** @type {string[]} */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
function proyecto() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-mcp-estado-")));
  creadas.push(d);
  mkdirSync(join(d, ".sdd"));
  return d;
}

/** Habla con el servidor real por flujos en memoria. @param {string} cwd @param {string} perfil @param {object[]} peticiones */
async function hablar(cwd, perfil, peticiones) {
  const entrada = new PassThrough(), salida = new PassThrough();
  let texto = "";
  salida.on("data", (d) => { texto += d; });
  const fin = iniciarServidor({ cwd, perfil, entrada, salida });
  entrada.write(JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "p", version: "1" } } }) + "\n");
  entrada.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  peticiones.forEach((p, i) => entrada.write(JSON.stringify({ jsonrpc: "2.0", id: i + 1, ...p }) + "\n"));
  const completas = () => texto.split("\n").filter(Boolean).map((l) => JSON.parse(l));
  for (let i = 0; i < 200 && completas().filter((r) => r.id > 0).length < peticiones.length; i++) await new Promise((r) => setTimeout(r, 25));
  entrada.end();
  await fin;
  return peticiones.map((_, i) => completas().find((r) => r.id === i + 1));
}

const resultado = (/** @type {Record<string, any>} */ extra) => crearResultado(/** @type {any} */ ({ veredicto: "pasa", motivo: "ok", codigoPruebas: 0, comando: "npm test", lenguaje: "node", imagen: "node:22", duracionMs: 5, salida: "ok", ...extra }));

describe("E2-07: la herramienta `estado`", () => {
  test("se anuncia con su esquema y devuelve estado-cambio estructurado", async () => {
    const d = proyecto();
    const [lista, llamada] = await hablar(d, "completo", [{ method: "tools/list" }, { method: "tools/call", params: { name: "estado", arguments: {} } }]);
    const h = lista.result.tools.find((/** @type {any} */ t) => t.name === "estado");
    assert.deepEqual(h.outputSchema, esquema("estado-cambio"));
    assert.deepEqual(h.inputSchema, { type: "object", properties: {}, additionalProperties: false });
    assert.equal(llamada.result.isError, undefined);
    assert.deepEqual(validar(esquema("estado-cambio"), llamada.result.structuredContent), []);
    assert.deepEqual(JSON.parse(llamada.result.content[0].text), llamada.result.structuredContent);
  });

  test("ninguna herramienta de ningún perfil aprueba ni avanza", () => {
    const nombres = Object.values(PERFILES).flat();
    assert.deepEqual(nombres.filter((n) => /aprob|aprueb|avanz|step|approve|forz|reset/i.test(n)), []);
    for (const perfil of Object.keys(PERFILES)) {
      assert.deepEqual(herramientasDelPerfil({ cwd: proyecto(), perfil }).map((h) => h.name).sort(), [...PERFILES[perfil]].sort());
    }
  });
});

describe("E2-07: `verificar` con salida estructurada", () => {
  const e = esquema("resultado-verificar");
  /** @param {Record<string, any>} r @param {Record<string, string>} [env] */
  async function llamar(r, env = {}) {
    const h = crearHerramientaVerificar({ cwd: proyecto(), env: { ...process.env, ...env }, cli: /** @type {any} */ ({ ejecutar: async () => ({ code: 0, stdout: "", stderr: "" }) }), verificarFn: async () => r });
    assert.deepEqual(h.outputSchema, e);
    return h.ejecutar({});
  }

  test("cada veredicto valida contra el contrato y avisa de que el texto es dato no confiable", async () => {
    for (const veredicto of ["pasa", "falla", "sin_pruebas", "infraestructura"]) {
      const r = await llamar(resultado({ veredicto }));
      assert.ok(r.estructurado, veredicto);
      assert.deepEqual(validar(e, r.estructurado), [], veredicto);
      assert.equal(r.estructurado.veredicto, veredicto);
      assert.match(r.estructurado.avisos.join(" "), /no confiable/);
      assert.equal(JSON.parse(r.texto).veredicto, veredicto);
    }
  });

  test("una respuesta recortada sigue validando", async () => {
    const r = await llamar(resultado({ salida: "x".repeat(400_000) }), { FRAGUA_MCP_SALIDA_MAX_BYTES: "1024" });
    assert.deepEqual(validar(e, r.estructurado), []);
    assert.ok(JSON.stringify(r.estructurado).length < 4096);
  });

  test("lo que no se ejecutó va como error y sin contenido estructurado", async () => {
    const h = crearHerramientaVerificar({ cwd: proyecto(), env: { ...process.env, FRAGUA_MCP_CICLO: "off" } });
    const r = await h.ejecutar({});
    assert.equal(r.error, true);
    assert.equal(r.estructurado, undefined);
  });
});
