// @ts-check
/**
 * Servidor MCP por Streamable HTTP, revisión sin estado 2026-07-28 (spec 2026-12-02-mcp-http). Cliente mínimo escrito aquí
 * siguiendo la especificación; no es el cliente oficial (queda en verificacion.md). Sin Docker ni red externa: herramientas falsas.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";

import { crearServidorMcpHttp, MAX_CUERPO } from "../core/mcp/transporte-http.js";
import { leerArgumentosMcp } from "../core/mcp/argumentos.js";
import { META } from "../core/mcp/protocolo.js";

const VIGENTE = "2026-07-28";
/** @type {import("../core/mcp/protocolo.js").Herramienta[]} */
const HERRAMIENTAS = [
  { name: "eco", description: "Devuelve el texto", inputSchema: { type: "object", properties: { texto: { type: "string", maxLength: 20 } }, required: ["texto"] }, ejecutar: async ({ texto }) => ({ texto: `eco: ${texto}` }) },
];
const meta = (version = VIGENTE) => ({ [META.VERSION]: version, [META.CAPACIDADES]: {}, [META.CLIENTE]: { name: "prueba", version: "1" } });

/** @type {{ url: string, token: string, cerrar: () => Promise<void> }} */ let s;
before(async () => { s = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0 }); });
after(async () => { await s.cerrar(); });

/**
 * @param {object} cuerpo
 * @param {{ cabeceras?: Record<string,string>, ruta?: string, metodo?: string, token?: string|null, crudo?: string }} [o]
 * @returns {Promise<{ estado: number, texto: string, json: any, cabeceras: import("node:http").IncomingHttpHeaders }>}
 */
function pedir(cuerpo, o = {}) {
  const url = new URL(o.ruta ?? "/mcp", s.url);
  const datos = o.crudo ?? JSON.stringify(cuerpo);
  const cab = {
    "Content-Type": "application/json",
    ...(o.token === null ? {} : { Authorization: `Bearer ${o.token ?? s.token}` }),
    ...("method" in /** @type {any} */ (cuerpo) ? { "Mcp-Method": /** @type {any} */ (cuerpo).method } : {}),
    ...(/** @type {any} */ (cuerpo)?.params?.name ? { "Mcp-Name": /** @type {any} */ (cuerpo).params.name } : {}),
    ...(/** @type {any} */ (cuerpo)?.params?._meta ? { "MCP-Protocol-Version": /** @type {any} */ (cuerpo).params._meta[META.VERSION] } : {}),
    ...(o.cabeceras ?? {}),
  };
  return new Promise((resolver, rechazar) => {
    const req = request(url, { method: o.metodo ?? "POST", headers: cab }, (res) => {
      let texto = "";
      res.setEncoding("utf8");
      res.on("data", (d) => (texto += d));
      res.on("end", () => { let json = null; try { json = JSON.parse(texto); } catch { /* vacío o no JSON */ } resolver({ estado: res.statusCode ?? 0, texto, json, cabeceras: res.headers }); });
    });
    req.on("error", rechazar);
    req.end(datos);
  });
}

describe("R001: transporte Streamable HTTP sin estado", () => {
  test("CA-001-01: tools/list y tools/call responden 200 con el JSON-RPC del servidor (resultType incluido)", async () => {
    const lista = await pedir({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta() } });
    assert.equal(lista.estado, 200, lista.texto);
    assert.match(String(lista.cabeceras["content-type"]), /application\/json/);
    assert.equal(lista.json.id, 1);
    assert.ok(Array.isArray(lista.json.result.tools) && lista.json.result.tools[0].name === "eco");
    assert.ok(lista.json.result.resultType, "la revisión sin estado lleva resultType");
    const llamada = await pedir({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "eco", arguments: { texto: "hola" }, _meta: meta() } });
    assert.equal(llamada.estado, 200, llamada.texto);
    assert.equal(llamada.json.result.content[0].text, "eco: hola");
  });
  test("CA-001-02: una notificación responde 202 sin cuerpo", async () => {
    const r = await pedir({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 99, _meta: meta() } });
    assert.equal(r.estado, 202);
    assert.equal(r.texto, "");
  });
  test("CA-001-03: Mcp-Method y Mcp-Name deben venir y coincidir con el cuerpo", async () => {
    const sin = await pedir({ jsonrpc: "2.0", id: 3, method: "tools/list", params: { _meta: meta() } }, { cabeceras: { "Mcp-Method": "" } });
    assert.equal(sin.estado, 400, sin.texto);
    const otro = await pedir({ jsonrpc: "2.0", id: 4, method: "tools/list", params: { _meta: meta() } }, { cabeceras: { "Mcp-Method": "tools/call" } });
    assert.equal(otro.estado, 400);
    const nombre = await pedir({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "eco", arguments: { texto: "x" }, _meta: meta() } }, { cabeceras: { "Mcp-Name": "otra" } });
    assert.equal(nombre.estado, 400);
    const sinNombre = await pedir({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "eco", arguments: { texto: "x" }, _meta: meta() } }, { cabeceras: { "Mcp-Name": "" } });
    assert.equal(sinNombre.estado, 400);
  });
  // Cambiado a propósito por la spec 2026-12-02-mcp-desplegable: `initialize` ya se atiende (tests/mcp-http-saludo.test.js)
  test("CA-001-04: una petición con las cabeceras de la revisión sin estado y sin su versión se rechaza con 400", async () => {
    const sinMeta = await pedir({ jsonrpc: "2.0", id: 8, method: "tools/list", params: {} });
    assert.equal(sinMeta.estado, 400);
    assert.match(sinMeta.json.error.message, /2026-07-28/);
  });
  test("CA-001-05: GET 405, otra ruta 404, sin JSON 415, cuerpo enorme 413, JSON ilegible 400 con -32700", async () => {
    assert.equal((await pedir({ method: "tools/list" }, { metodo: "GET" })).estado, 405);
    assert.equal((await pedir({ jsonrpc: "2.0", id: 9, method: "tools/list", params: { _meta: meta() } }, { ruta: "/otra" })).estado, 404);
    assert.equal((await pedir({ jsonrpc: "2.0", id: 10, method: "tools/list", params: { _meta: meta() } }, { cabeceras: { "Content-Type": "text/plain" } })).estado, 415);
    const grande = await pedir({ method: "tools/list" }, { crudo: "{" + "x".repeat(MAX_CUERPO + 10), cabeceras: { "Mcp-Method": "tools/list" } });
    assert.equal(grande.estado, 413);
    const roto = await pedir({ method: "tools/list" }, { crudo: "{no es json", cabeceras: { "Mcp-Method": "tools/list" } });
    assert.equal(roto.estado, 400);
    assert.equal(roto.json.error.code, -32700);
  });
});

describe("R002: acceso", () => {
  test("CA-002-01: sin token o con otro, 401, también en rutas que no existen", async () => {
    const sin = await pedir({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta() } }, { token: null });
    assert.equal(sin.estado, 401);
    assert.equal(sin.cabeceras["www-authenticate"], "Bearer");
    assert.equal((await pedir({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta() } }, { token: "x".repeat(64) })).estado, 401);
    assert.equal((await pedir({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta() } }, { token: null, ruta: "/otra" })).estado, 401);
  });
  test("CA-002-02: Origin 403, Host ajeno 403", async () => {
    assert.equal((await pedir({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta() } }, { cabeceras: { Origin: "http://evil.example" } })).estado, 403);
    assert.equal((await pedir({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta() } }, { cabeceras: { Host: "evil.example" } })).estado, 403);
  });
  test("CA-002-03: el secreto es aleatorio (64 hex) o el de FRAGUA_MCP_TOKEN, que debe tener al menos 16 caracteres", async () => {
    assert.match(s.token, /^[0-9a-f]{64}$/);
    const propio = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0, env: { FRAGUA_MCP_TOKEN: "un-secreto-largo-de-verdad" } });
    try { assert.equal(propio.token, "un-secreto-largo-de-verdad"); } finally { await propio.cerrar(); }
    await assert.rejects(crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0, env: { FRAGUA_MCP_TOKEN: "corto" } }), /16/);
    await assert.rejects(crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0, env: { FRAGUA_MCP_TOKEN: "con espacio dentro xxxxxxx" } }), /espacio/);
  });
});

describe("R003: argumentos de arranque", () => {
  test("CA-003-01: --transporte http fija el perfil verificacion y rechaza los demás", () => {
    assert.deepEqual(leerArgumentosMcp(["--transporte", "http"]), { perfil: "verificacion", transporte: "http", ok: true });
    assert.deepEqual(leerArgumentosMcp(["--transporte=http", "--port", "4100"]), { perfil: "verificacion", transporte: "http", port: 4100, ok: true });
    assert.deepEqual(leerArgumentosMcp(["--transporte", "http", "--perfil", "verificacion"]), { perfil: "verificacion", transporte: "http", ok: true });
    for (const p of ["completo", "guardian"]) {
      const r = leerArgumentosMcp(["--transporte", "http", "--perfil", p]);
      assert.equal(r.ok, false);
      if (r.ok === false) assert.match(r.error, /verificacion/);
    }
  });
  test("CA-003-02: sin --transporte es stdio y nada cambia; valores malos no arrancan", () => {
    assert.deepEqual(leerArgumentosMcp([]), { transporte: "stdio", ok: true });
    assert.deepEqual(leerArgumentosMcp(["--perfil", "guardian", "--cwd", "x"]), { cwd: "x", perfil: "guardian", transporte: "stdio", ok: true });
    assert.equal(leerArgumentosMcp(["--transporte", "ws"]).ok, false);
    assert.equal(leerArgumentosMcp(["--port", "80"]).ok, false, "--port sin http");
    assert.equal(leerArgumentosMcp(["--transporte", "http", "--port", "99999"]).ok, false);
    assert.equal(leerArgumentosMcp(["--transporte", "http", "--port", "abc"]).ok, false);
  });
});
