// @ts-check
/**
 * Conformidad del servidor MCP por Streamable HTTP con la revisión 2026-07-28 (spec 2026-12-05-mcp-http-conforme), con
 * peticiones HTTP reales a un servidor local en un puerto libre. Sin Docker, sin red externa y sin el SDK oficial (la
 * pasada con la suite oficial de conformidad se hace aparte y queda en verificacion.md).
 * https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { crearServidorMcpHttp } from "../core/mcp/transporte-http.js";
import { crearHerramientaVerificar } from "../core/mcp/herramientas-verificar.js";
import { directorioDeEstado } from "../core/estado-usuario.js";
import { META, VERSIONES, VERSIONES_SIN_ESTADO, MAX_SUSCRIPCIONES } from "../core/mcp/protocolo.js";
import { pedirMcp } from "./ayudas/pedir-mcp-http.js";

const VIGENTE = "2026-07-28";
const SESION = "mcp-session-id";

/** Señales que recibieron las llamadas a `espera`. @type {AbortSignal[]} */
const senales = [];
/** @type {import("../core/mcp/protocolo.js").Herramienta[]} */
const HERRAMIENTAS = [
  { name: "eco", description: "Devuelve el texto", inputSchema: { type: "object", properties: { texto: { type: "string", maxLength: 20 } }, required: ["texto"] }, ejecutar: async ({ texto }) => ({ texto: `eco: ${texto}` }) },
  {
    name: "espera", description: "No termina sola en 3 s", inputSchema: { type: "object", properties: {} },
    ejecutar: async (_a, senal) => {
      const s = senal ?? new AbortController().signal;
      senales.push(s);
      await new Promise((r) => { const t = setTimeout(r, 3000); s.addEventListener("abort", () => { clearTimeout(t); r(undefined); }, { once: true }); });
      return { texto: "fin" };
    },
  },
];

const meta = (version = VIGENTE) => ({ [META.VERSION]: version, [META.CAPACIDADES]: {}, [META.CLIENTE]: { name: "prueba", version: "1" } });
/** Petición bien formada de la revisión vigente. @param {string|number} id @param {string} method @param {Record<string, any>} [params] */
const peticion = (id, method, params = {}, version = VIGENTE) => ({ jsonrpc: "2.0", id, method, params: { ...params, _meta: meta(version) } });
/** Sus cabeceras obligatorias. @param {any} cuerpo */
const cabecerasDe = (cuerpo) => ({
  "MCP-Protocol-Version": cuerpo.params?._meta?.[META.VERSION] ?? VIGENTE,
  "Mcp-Method": cuerpo.method,
  ...(cuerpo.method === "tools/call" ? { "Mcp-Name": cuerpo.params.name } : {}),
});

/** @type {Awaited<ReturnType<typeof crearServidorMcpHttp>>} */ let s;
before(async () => { s = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0 }); });
after(async () => { await s.cerrar(); });

/** @param {any} cuerpo @param {Record<string, string|undefined>} [cambios] cabeceras que se cambian; `undefined` las quita */
function moderna(cuerpo, cambios = {}, o = {}) {
  const cabeceras = /** @type {Record<string, string>} */ ({ ...cabecerasDe(cuerpo) });
  for (const [k, v] of Object.entries(cambios)) { if (v === undefined) delete cabeceras[k]; else cabeceras[k] = v; }
  return pedirMcp(s, cuerpo, { ...o, cabeceras });
}

/**
 * Abre una petición y entrega el flujo según llega.
 * @param {{ puerto: number, token: string }} servidor @param {any} cuerpo @param {Record<string,string>} [cabeceras]
 */
function abrir(servidor, cuerpo, cabeceras = cabecerasDe(cuerpo)) {
  let texto = "";
  let terminado = false;
  /** @type {import("node:http").IncomingMessage|null} */ let respuesta = null;
  const req = request({ host: "127.0.0.1", port: servidor.puerto, path: "/mcp", method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${servidor.token}`, ...cabeceras } });
  const cabecera = new Promise((resolver, rechazar) => {
    req.on("response", (res) => {
      respuesta = res;
      res.setEncoding("utf8");
      res.on("data", (d) => (texto += d));
      res.on("end", () => (terminado = true));
      res.on("error", () => {});
      resolver(res);
    });
    req.on("error", rechazar);
  });
  cabecera.catch(() => {});
  req.end(JSON.stringify(cuerpo));
  return {
    cabecera,
    get texto() { return texto; },
    get terminado() { return terminado; },
    /** Mensajes JSON-RPC llegados como eventos. @returns {any[]} */
    eventos: () => texto.split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6))),
    cortar: () => { respuesta?.destroy(); req.destroy(); },
  };
}

/** @param {() => boolean} condicion */
async function hasta(condicion, ms = 5000) {
  const limite = Date.now() + ms;
  while (!condicion()) {
    if (Date.now() > limite) throw new Error("no llegó a cumplirse a tiempo");
    await new Promise((r) => setTimeout(r, 10));
  }
}

describe("R001: versión del protocolo", () => {
  test("CA-001-01: cabecera y cuerpo con versiones distintas: 400 con -32020 y el id de la petición", async () => {
    for (const [enCuerpo, enCabecera] of [[VIGENTE, "2025-11-25"], ["1999-01-01", VIGENTE]]) {
      const r = await moderna(peticion(11, "tools/list", {}, enCuerpo), { "MCP-Protocol-Version": enCabecera });
      assert.equal(r.estado, 400, r.texto);
      assert.equal(r.json.error.code, -32020);
      assert.equal(r.json.id, 11);
    }
  });

  test("CA-001-02: falta un campo obligatorio de _meta: 400 con -32602", async () => {
    for (const _meta of [{ [META.VERSION]: VIGENTE }, { [META.CAPACIDADES]: {} }, { [META.VERSION]: VIGENTE, [META.CAPACIDADES]: "todas" }, undefined]) {
      const r = await moderna({ jsonrpc: "2.0", id: 12, method: "tools/list", params: _meta === undefined ? {} : { _meta } });
      assert.equal(r.estado, 400, `${JSON.stringify(_meta)}: ${r.texto}`);
      assert.equal(r.json.error.code, -32602, r.texto);
      assert.equal(r.json.id, 12);
    }
  });

  test("CA-001-03: versión no admitida: 400 con -32022, las que sirven para reintentar y la pedida", async () => {
    for (const metodo of ["server/discover", "tools/list"]) {
      const r = await moderna(peticion(13, metodo, {}, "2099-01-01"));
      assert.equal(r.estado, 400, r.texto);
      assert.equal(r.json.error.code, -32022);
      assert.deepEqual(r.json.error.data, { supported: [...VERSIONES_SIN_ESTADO], requested: "2099-01-01" });
    }
    const conSaludo = await pedirMcp(s, { jsonrpc: "2.0", id: 14, method: "tools/list" }, { cabeceras: { "MCP-Protocol-Version": "1999-01-01" } });
    assert.equal(conSaludo.estado, 400, conSaludo.texto);
    assert.deepEqual(conSaludo.json.error.data, { supported: [...VERSIONES_SIN_ESTADO, ...VERSIONES], requested: "1999-01-01" });
  });

  test("server/discover bien formado responde 200 con las versiones y las capacidades", async () => {
    const r = await moderna(peticion("d", "server/discover"));
    assert.equal(r.estado, 200, r.texto);
    assert.deepEqual(r.json.result.supportedVersions, [VIGENTE]);
    assert.deepEqual(r.json.result.capabilities, { tools: { listChanged: false } });
    assert.equal(r.json.result.resultType, "complete");
  });
});

describe("R002: cabeceras obligatorias", () => {
  const llamada = () => peticion(21, "tools/call", { name: "eco", arguments: { texto: "x" } });

  test("CA-002-01: falta una cabecera obligatoria: 400 con -32020", async () => {
    for (const cabecera of ["MCP-Protocol-Version", "Mcp-Method", "Mcp-Name"]) {
      const r = await moderna(llamada(), { [cabecera]: undefined });
      assert.equal(r.estado, 400, `${cabecera}: ${r.texto}`);
      assert.equal(r.json.error.code, -32020, `${cabecera}: ${r.texto}`);
      assert.ok(r.json.error.message.includes(cabecera), r.json.error.message);
      assert.equal(r.json.id, 21);
    }
  });

  test("CA-002-01: valor distinto del cuerpo, también por mayúsculas, o con caracteres no admitidos: 400 con -32020", async () => {
    /** @type {Record<string, string>[]} */
    const casos = [{ "Mcp-Method": "TOOLS/CALL" }, { "Mcp-Method": "tools/list" }, { "Mcp-Name": "espera" }, { "Mcp-Name": "ECO" }, { "Mcp-Name": "ecó" }];
    for (const cambios of casos) {
      const r = await moderna(llamada(), cambios);
      assert.equal(r.estado, 400, `${JSON.stringify(cambios)}: ${r.texto}`);
      assert.equal(r.json.error.code, -32020, r.texto);
    }
  });

  test("CA-002-02: Mcp-Name codificado en Base64 se descodifica antes de comparar; mal codificado, -32020", async () => {
    const bien = await moderna(llamada(), { "Mcp-Name": `=?base64?${Buffer.from("eco").toString("base64")}?=` });
    assert.equal(bien.estado, 200, bien.texto);
    assert.equal(bien.json.result.content[0].text, "eco: x");
    for (const valor of ["=?base64?no es base64?=", "=?base64?ZWN?=", `=?base64?${Buffer.from("otra").toString("base64")}?=`]) {
      const r = await moderna(llamada(), { "Mcp-Name": valor });
      assert.equal(r.estado, 400, `${valor}: ${r.texto}`);
      assert.equal(r.json.error.code, -32020);
    }
    const noAscii = peticion(22, "tools/call", { name: "añadir", arguments: {} });
    const desconocida = await moderna(noAscii, { "Mcp-Name": `=?base64?${Buffer.from("añadir").toString("base64")}?=` });
    assert.equal(desconocida.estado, 200, desconocida.texto);
    assert.equal(desconocida.json.error.code, -32602, "la cabecera es correcta; lo que no existe es la herramienta");
  });

  test("CA-002-02: una cabecera Mcp-Param-* que ninguna herramienta declara se ignora", async () => {
    const r = await moderna(llamada(), { "Mcp-Param-Region": "cualquiera" });
    assert.equal(r.estado, 200, r.texto);
    assert.ok(!JSON.stringify(HERRAMIENTAS).includes("x-mcp-header"));
  });
});

describe("R003: métodos, mensajes y sesiones", () => {
  test("CA-003-01: en la revisión vigente un método que no existe es 404 con -32601", async () => {
    for (const metodo of ["ping", "initialize", "logging/setLevel", "resources/list", "prompts/list", "resources/subscribe", "no/existe"]) {
      const r = await moderna(peticion(31, metodo));
      assert.equal(r.estado, 404, `${metodo}: ${r.texto}`);
      assert.equal(r.json.error.code, -32601, r.texto);
      assert.equal(r.json.id, 31);
    }
  });

  test("CA-003-01: con saludo, el método desconocido sigue siendo 200 con -32601; herramienta desconocida, 200 con -32602", async () => {
    const saludo = await pedirMcp(s, { jsonrpc: "2.0", id: 32, method: "resources/list" }, { cabeceras: { "MCP-Protocol-Version": "2025-11-25" } });
    assert.equal(saludo.estado, 200, saludo.texto);
    assert.equal(saludo.json.error.code, -32601);
    const herramienta = await moderna(peticion(33, "tools/call", { name: "no_existe", arguments: {} }));
    assert.equal(herramienta.estado, 200, herramienta.texto);
    assert.equal(herramienta.json.error.code, -32602);
  });

  test("CA-003-02 y CA-003-03: mensaje mal formado: 400 con -32600, sin id si no se pudo leer", async () => {
    for (const cuerpo of [
      { id: 1, method: "tools/list" },
      { jsonrpc: "1.0", id: 1, method: "tools/list" },
      { jsonrpc: "2.0", id: null, method: "tools/list" },
      { jsonrpc: "2.0", id: { a: 1 }, method: "tools/list" },
      { jsonrpc: "2.0", id: 1 },
    ]) {
      const r = await pedirMcp(s, cuerpo);
      assert.equal(r.estado, 400, `${JSON.stringify(cuerpo)}: ${r.texto}`);
      assert.equal(r.json.error.code, -32600, r.texto);
      assert.equal("id" in r.json, cuerpo.id === 1, r.texto);
    }
    const roto = await pedirMcp(s, undefined, { crudo: "{no es json" });
    assert.equal(roto.estado, 400);
    assert.equal(roto.json.error.code, -32700);
    assert.equal("id" in roto.json, false, roto.texto);
  });

  test("CA-003-02: en la revisión vigente el cliente no envía respuestas; con saludo siguen siendo 202", async () => {
    const respuesta = { jsonrpc: "2.0", id: 3, result: {} };
    const nueva = await pedirMcp(s, respuesta, { cabeceras: { "MCP-Protocol-Version": VIGENTE } });
    assert.equal(nueva.estado, 400, nueva.texto);
    assert.equal(nueva.json.error.code, -32600);
    const vieja = await pedirMcp(s, respuesta, { cabeceras: { "MCP-Protocol-Version": "2025-11-25" } });
    assert.equal(vieja.estado, 202, vieja.texto);
  });

  test("avisos de la revisión vigente: 202 con o sin cabeceras; si las trae y no coinciden, 400", async () => {
    const aviso = { jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1, _meta: meta() } };
    const sin = await pedirMcp(s, aviso);
    assert.equal(sin.estado, 202, sin.texto);
    assert.equal(sin.texto, "");
    for (const cabeceras of [{ "Mcp-Method": "notifications/otra" }, { "MCP-Protocol-Version": "2025-11-25" }]) {
      const r = await pedirMcp(s, aviso, { cabeceras: /** @type {any} */ (cabeceras) });
      assert.equal(r.estado, 400, r.texto);
      assert.equal(r.json.error.code, -32020);
      assert.equal("id" in r.json, false);
    }
  });

  test("CA-006-02: con una versión con saludo en la cabecera, un Mcp-Method de más se ignora", async () => {
    const cabeceras = (/** @type {string} */ metodo) => ({ "MCP-Protocol-Version": "2025-11-25", "Mcp-Method": metodo });
    const aviso = await pedirMcp(s, { jsonrpc: "2.0", method: "notifications/initialized" }, { cabeceras: cabeceras("notifications/initialized") });
    assert.equal(aviso.estado, 202, aviso.texto);
    const lista = await pedirMcp(s, { jsonrpc: "2.0", id: 1, method: "tools/list" }, { cabeceras: cabeceras("tools/list") });
    assert.equal(lista.estado, 200, lista.texto);
    assert.equal(lista.json.result.resultType, undefined);
  });

  test("CA-003-04: sin sesiones: no se emite identificador, uno ajeno se ignora, GET y DELETE 405", async () => {
    const r = await moderna(peticion(34, "tools/list"), { "Mcp-Session-Id": "inventada", "Last-Event-ID": "7" });
    assert.equal(r.estado, 200, r.texto);
    assert.equal(r.cabeceras[SESION], undefined);
    for (const metodo of ["GET", "DELETE"]) {
      const x = await pedirMcp(s, undefined, { metodo, cabeceras: { "MCP-Protocol-Version": VIGENTE, "Mcp-Session-Id": "inventada" } });
      assert.equal(x.estado, 405, `${metodo}: ${x.texto}`);
      assert.equal(x.cabeceras.allow, "POST");
    }
  });
});

describe("R004: subscriptions/listen es un flujo de eventos", () => {
  const escucha = (/** @type {string|number} */ id) => peticion(id, "subscriptions/listen", { notifications: { toolsListChanged: true } });
  const ACUSE = (/** @type {string|number} */ id) => ({ jsonrpc: "2.0", method: "notifications/subscriptions/acknowledged", params: { _meta: { [META.SUSCRIPCION]: id }, notifications: {} } });

  test("CA-004-01: confirma primero, queda abierta y manda señales de vida", async () => {
    const servidor = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0, latidoMs: 30 });
    const f = abrir(servidor, escucha("sub-1"));
    try {
      const res = await f.cabecera;
      assert.equal(res.statusCode, 200);
      assert.match(String(res.headers["content-type"]), /^text\/event-stream/);
      assert.equal(res.headers["x-accel-buffering"], "no");
      assert.equal(res.headers[SESION], undefined);
      await hasta(() => /^:/m.test(f.texto) && f.eventos().length > 0);
      assert.deepEqual(f.eventos(), [ACUSE("sub-1")]);
      assert.equal(f.terminado, false);
    } finally { f.cortar(); await servidor.cerrar(); }
  });

  test("CA-004-02: al detener el servidor cada suscripción recibe su respuesta final y se cierra", async () => {
    const servidor = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0 });
    const flujos = [abrir(servidor, escucha(1)), abrir(servidor, escucha("dos"))];
    try {
      await hasta(() => flujos.every((f) => f.eventos().length === 1));
      await servidor.cerrar();
      await hasta(() => flujos.every((f) => f.terminado));
      for (const [i, id] of [[0, 1], [1, "dos"]]) {
        const final = flujos[Number(i)].eventos()[1];
        assert.equal(final.id, id);
        assert.equal(final.result.resultType, "complete");
        assert.equal(final.result._meta[META.SUSCRIPCION], id);
      }
    } finally { for (const f of flujos) f.cortar(); await servidor.cerrar(); }
  });

  test("CA-004-03: hay un tope de suscripciones abiertas y cerrar una libera su sitio", async () => {
    const servidor = await crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0 });
    const flujos = Array.from({ length: MAX_SUSCRIPCIONES }, (_, i) => abrir(servidor, escucha(i)));
    try {
      await hasta(() => flujos.every((f) => f.eventos().length === 1), 20_000);
      const sobra = await pedirMcp(servidor, escucha("sobra"), { cabeceras: cabecerasDe(escucha("sobra")) });
      assert.equal(sobra.estado, 503, sobra.texto);
      assert.equal(sobra.json.id, "sobra");
      flujos[0].cortar();
      let nueva;
      const limite = Date.now() + 5000;
      for (;;) {
        nueva = abrir(servidor, escucha("nueva"));
        const res = await nueva.cabecera;
        if (res.statusCode === 200 || Date.now() > limite) { assert.equal(res.statusCode, 200); break; }
        nueva.cortar();
        await new Promise((r) => setTimeout(r, 20));
      }
      flujos.push(nueva);
    } finally { for (const f of flujos) f.cortar(); await servidor.cerrar(); }
  });

  test("CA-006-01: sin secreto, con Origin ajeno o con cabeceras que no coinciden no se abre ningún flujo", async () => {
    const cuerpo = escucha(41);
    assert.equal((await pedirMcp(s, cuerpo, { token: null, cabeceras: cabecerasDe(cuerpo) })).estado, 401);
    assert.equal((await moderna(cuerpo, { Origin: "http://evil.example" })).estado, 403);
    assert.equal((await moderna(cuerpo, { Host: "evil.example" })).estado, 403);
    const mal = await moderna(cuerpo, { "Mcp-Method": "tools/list" });
    assert.equal(mal.estado, 400);
    assert.equal(mal.json.error.code, -32020);
  });
});

describe("R005: desconexión del cliente", () => {
  const espera = () => peticion(51, "tools/call", { name: "espera", arguments: {} });

  test("CA-005-01: en la revisión vigente, desconectarse cancela la herramienta", async () => {
    senales.length = 0;
    const f = abrir(s, espera());
    try {
      await hasta(() => senales.length === 1);
      assert.equal(senales[0].aborted, false);
      f.cortar();
      await hasta(() => senales[0].aborted, 2000);
    } finally { f.cortar(); }
  });

  test("CA-005-02: con saludo, desconectarse no cancela", async () => {
    senales.length = 0;
    const f = abrir(s, { jsonrpc: "2.0", id: 52, method: "tools/call", params: { name: "espera", arguments: {} } }, { "MCP-Protocol-Version": "2025-11-25" });
    await hasta(() => senales.length === 1);
    f.cortar();
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(senales[0].aborted, false);
  });

  test("CA-005-01: la herramienta `verificar` real queda anotada como cancelada", async () => {
    const carpetas = [mkdtempSync(join(tmpdir(), "mcp-conforme-")), mkdtempSync(join(tmpdir(), "mcp-conforme-h-"))];
    const [cwd, casa] = carpetas;
    const env = { FRAGUA_HOME: casa };
    let empezada = false;
    const herramienta = crearHerramientaVerificar({
      cwd, env, cli: /** @type {any} */ ({ ejecutar: async () => ({ code: 0, stdout: "", stderr: "", timedOut: false }) }),
      verificarFn: async () => { empezada = true; await new Promise((r) => setTimeout(r, 800)); return { formato: 1, veredicto: "pasa", codigoSalida: 0 }; },
    });
    const servidor = await crearServidorMcpHttp({ cwd, port: 0, env, herramientas: [herramienta] });
    try {
      const f = abrir(servidor, peticion(53, "tools/call", { name: "verificar", arguments: {} }));
      await hasta(() => empezada);
      f.cortar();
      const anotado = () => { try { return readFileSync(join(directorioDeEstado(cwd, env), "mcp", "auditoria.jsonl"), "utf8"); } catch { return ""; } };
      await hasta(() => anotado().includes('"cancelada"'), 3000);
      // Se espera a que el trabajo suelte el candado antes de borrar la carpeta
      await new Promise((r) => setTimeout(r, 900));
    } finally {
      await servidor.cerrar();
      for (const c of carpetas) rmSync(c, { recursive: true, force: true });
    }
  });
});
