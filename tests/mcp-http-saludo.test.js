// @ts-check
/**
 * Revisiones con saludo del protocolo por Streamable HTTP, sin sesión (spec 2026-12-02-mcp-desplegable, requisitos 001 y 002).
 * Cliente mínimo escrito según las revisiones 2025-03-26 y 2025-06-18; las herramientas son falsas salvo donde se dice.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { crearServidorMcpHttp } from "../core/mcp/transporte-http.js";
import { crearHerramientaVerificar } from "../core/mcp/herramientas-verificar.js";
import { META, VERSIONES, VERSION_POR_DEFECTO } from "../core/mcp/protocolo.js";
import { pedirMcp } from "./ayudas/pedir-mcp-http.js";

/** @type {import("../core/mcp/protocolo.js").Herramienta[]} */
const HERRAMIENTAS = [
  { name: "eco", description: "Devuelve el texto", inputSchema: { type: "object", properties: { texto: { type: "string", maxLength: 20 } }, required: ["texto"] }, ejecutar: async ({ texto }) => ({ texto: `eco: ${texto}` }) },
];

const saludo = (version = "2025-06-18") => ({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: version, capabilities: {}, clientInfo: { name: "prueba", version: "1" } } });
const conVersion = (version = "2025-06-18") => ({ cabeceras: { "MCP-Protocol-Version": version } });

/** @type {Awaited<ReturnType<typeof crearServidorMcpHttp>>} */ let s;
before(async () => { s = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0 }); });
after(async () => { await s.cerrar(); });

describe("R001: revisiones con saludo por HTTP", () => {
  test("CA-001-01: initialize responde 200 con JSON, la versión pedida y sin identificador de sesión", async () => {
    for (const version of VERSIONES) {
      const r = await pedirMcp(s, saludo(version));
      assert.equal(r.estado, 200, `${version}: ${r.texto}`);
      assert.match(String(r.cabeceras["content-type"]), /application\/json/);
      assert.equal(r.cabeceras["mcp-session-id"], undefined);
      assert.equal(r.json.id, 0);
      assert.equal(r.json.result.protocolVersion, version);
      assert.equal(r.json.result.serverInfo.name, "fragua");
      assert.deepEqual(r.json.result.capabilities, { tools: { listChanged: false } });
      assert.match(r.json.result.instructions, /verificar/);
      assert.equal(r.json.result.resultType, undefined);
    }
    const rara = await pedirMcp(s, saludo("1999-01-01"));
    assert.equal(rara.estado, 200, rara.texto);
    assert.equal(rara.json.result.protocolVersion, VERSION_POR_DEFECTO);
  });

  test("CA-001-02: notificaciones y respuestas del cliente reciben 202 sin cuerpo", async () => {
    for (const cuerpo of [
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 7 } },
      { jsonrpc: "2.0", method: "notifications/inventada" },
      { jsonrpc: "2.0", id: 3, result: {} },
      { jsonrpc: "2.0", id: 4, error: { code: -32601, message: "no" } },
    ]) {
      const r = await pedirMcp(s, cuerpo, conVersion());
      assert.equal(r.estado, 202, `${JSON.stringify(cuerpo)}: ${r.texto}`);
      assert.equal(r.texto, "");
    }
  });

  test("CA-001-03: tools/list, tools/call y ping, con y sin cabecera de versión; método desconocido -32601", async () => {
    for (const o of [{}, conVersion("2025-03-26"), conVersion("2025-11-25")]) {
      const lista = await pedirMcp(s, { jsonrpc: "2.0", id: 1, method: "tools/list" }, o);
      assert.equal(lista.estado, 200, lista.texto);
      assert.deepEqual(lista.json.result.tools.map((/** @type {any} */ t) => t.name), ["eco"]);
      assert.equal(lista.json.result.resultType, undefined, "la forma con saludo no lleva resultType");
    }
    const llamada = await pedirMcp(s, { jsonrpc: "2.0", id: "a", method: "tools/call", params: { name: "eco", arguments: { texto: "hola" }, _meta: { progressToken: 1 } } }, conVersion());
    assert.equal(llamada.estado, 200, llamada.texto);
    assert.equal(llamada.json.id, "a");
    assert.equal(llamada.json.result.content[0].text, "eco: hola");
    const ping = await pedirMcp(s, { jsonrpc: "2.0", id: 2, method: "ping" }, conVersion());
    assert.equal(ping.estado, 200, ping.texto);
    assert.deepEqual(ping.json.result, {});
    const raro = await pedirMcp(s, { jsonrpc: "2.0", id: 3, method: "resources/list" }, conVersion());
    assert.equal(raro.estado, 200, raro.texto);
    assert.equal(raro.json.error.code, -32601);
  });

  test("CA-001-04: MCP-Protocol-Version no admitida: 400 con las que sí", async () => {
    for (const version of ["1999-01-01", "ayer"]) {
      const r = await pedirMcp(s, { jsonrpc: "2.0", id: 1, method: "tools/list" }, conVersion(version));
      assert.equal(r.estado, 400, `${version}: ${r.texto}`);
      assert.match(r.json.error.message, /2025-06-18/);
      assert.equal(r.json.id, 1);
    }
    assert.equal((await pedirMcp(s, { jsonrpc: "2.0", method: "notifications/initialized" }, conVersion("1999-01-01"))).estado, 400);
  });

  test("CA-001-05: GET y DELETE 405, lotes 400, un Mcp-Session-Id ajeno se ignora", async () => {
    for (const metodo of ["GET", "DELETE"]) {
      const r = await pedirMcp(s, undefined, { metodo, cabeceras: { Accept: "text/event-stream" } });
      assert.equal(r.estado, 405, `${metodo}: ${r.texto}`);
      assert.equal(r.cabeceras.allow, "POST");
    }
    const lote = await pedirMcp(s, undefined, { crudo: JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "tools/list" }]), ...conVersion("2025-03-26") });
    assert.equal(lote.estado, 400, lote.texto);
    assert.match(lote.json.error.message, /agrupad|lote/i);
    const conSesion = await pedirMcp(s, { jsonrpc: "2.0", id: 1, method: "tools/list" }, { cabeceras: { "Mcp-Session-Id": "inventada" } });
    assert.equal(conSesion.estado, 200, conSesion.texto);
  });

  test("CA-001-06: la revisión sin estado sigue igual: sin sus metadatos o sus cabeceras, 400", async () => {
    const sinMeta = await pedirMcp(s, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }, { cabeceras: { "Mcp-Method": "tools/list" } });
    assert.equal(sinMeta.estado, 400, sinMeta.texto);
    assert.match(sinMeta.json.error.message, /2026-07-28/);
    const soloVersion = await pedirMcp(s, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, conVersion("2026-07-28"));
    assert.equal(soloVersion.estado, 400, soloVersion.texto);
    const meta = { [META.VERSION]: "2026-07-28", [META.CAPACIDADES]: {} };
    const sinCabecera = await pedirMcp(s, { jsonrpc: "2.0", id: 3, method: "tools/list", params: { _meta: meta } });
    assert.equal(sinCabecera.estado, 400, sinCabecera.texto);
    assert.match(sinCabecera.json.error.message, /Mcp-Method/);
    const discover = await pedirMcp(s, { jsonrpc: "2.0", id: 4, method: "server/discover", params: {} });
    assert.equal(discover.estado, 400, discover.texto);
    const bien = await pedirMcp(s, { jsonrpc: "2.0", id: 5, method: "tools/list", params: { _meta: meta } }, { cabeceras: { "Mcp-Method": "tools/list", "MCP-Protocol-Version": "2026-07-28" } });
    assert.equal(bien.estado, 200, bien.texto);
    assert.equal(bien.json.result.resultType, "complete");
  });

  test("CA-001-07: ciclo completo de un cliente con saludo, con el secreto en cada petición", async () => {
    const ini = await pedirMcp(s, saludo("2025-11-25"));
    assert.equal(ini.estado, 200, ini.texto);
    const v = conVersion(ini.json.result.protocolVersion);
    assert.equal((await pedirMcp(s, { jsonrpc: "2.0", method: "notifications/initialized" }, v)).estado, 202);
    const lista = await pedirMcp(s, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }, v);
    assert.equal(lista.json.result.tools[0].name, "eco");
    const r = await pedirMcp(s, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "eco", arguments: { texto: "fin" } } }, v);
    assert.equal(r.json.result.content[0].text, "eco: fin");
    assert.equal((await pedirMcp(s, saludo(), { token: null })).estado, 401, "el saludo también exige el secreto");
    assert.equal((await pedirMcp(s, saludo(), { cabeceras: { Origin: "http://evil.example" } })).estado, 403);
    assert.equal((await pedirMcp(s, saludo(), { cabeceras: { Host: "evil.example" } })).estado, 403);
  });
});

describe("R002: las garantías del perfil siguen rigiendo", () => {
  /** @type {string[]} */ const temporales = [];
  const carpeta = () => { const d = mkdtempSync(join(tmpdir(), "mcp-saludo-")); temporales.push(d); return d; };
  after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });
  const llamar = { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "verificar", arguments: {} } };

  test("CA-002-01 y CA-002-02: solo `verificar` y el interruptor la apaga", async () => {
    const cwd = carpeta();
    const real = await crearServidorMcpHttp({ cwd, port: 0, env: { FRAGUA_HOME: carpeta(), FRAGUA_MCP_CICLO: "apagado" } });
    try {
      const lista = await pedirMcp(real, { jsonrpc: "2.0", id: 1, method: "tools/list" }, conVersion());
      assert.deepEqual(lista.json.result.tools.map((/** @type {any} */ t) => t.name), ["verificar"]);
      const r = await pedirMcp(real, llamar, conVersion());
      assert.equal(r.estado, 200, r.texto);
      assert.equal(r.json.result.isError, true);
      assert.equal(JSON.parse(r.json.result.content[0].text).codigo, "apagado");
    } finally { await real.cerrar(); }
  });

  test("CA-002-02: el cupo por hora rechaza la segunda llamada con saludo", async () => {
    const cwd = carpeta();
    const env = { FRAGUA_HOME: carpeta(), FRAGUA_MCP_POR_HORA: "1" };
    let veces = 0;
    const herramienta = crearHerramientaVerificar({ cwd, env, verificarFn: async () => { veces++; return { formato: 1, veredicto: "pasa", codigoSalida: 0 }; } });
    const servidor = await crearServidorMcpHttp({ cwd, port: 0, env, herramientas: [herramienta] });
    try {
      const primera = await pedirMcp(servidor, llamar, conVersion());
      assert.equal(JSON.parse(primera.json.result.content[0].text).veredicto, "pasa", primera.texto);
      const segunda = await pedirMcp(servidor, llamar, conVersion());
      assert.equal(JSON.parse(segunda.json.result.content[0].text).codigo, "cupo", segunda.texto);
      assert.equal(veces, 1);
    } finally { await servidor.cerrar(); }
  });
});
