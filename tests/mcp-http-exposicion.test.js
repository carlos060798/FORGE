// @ts-check
/**
 * Exposición explícita del servidor MCP por HTTP (spec 2026-12-02-mcp-desplegable, requisitos 003 y 004; ADR-50, propuesta).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { crearServidorMcpHttp, MAX_CUERPO, TOKEN_MIN_EXPUESTO } from "../core/mcp/transporte-http.js";
import { leerArgumentosMcp } from "../core/mcp/argumentos.js";
import { pedirMcp } from "./ayudas/pedir-mcp-http.js";

const CLI = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "cli", "index.js");
const SECRETO = "secreto-de-prueba-0123456789-abcdefghij";
/** @type {import("../core/mcp/protocolo.js").Herramienta[]} */
const HERRAMIENTAS = [{ name: "eco", description: "x", inputSchema: { type: "object", properties: {} }, ejecutar: async () => ({ texto: "eco" }) }];
const LISTA = { jsonrpc: "2.0", id: 1, method: "tools/list" };

/** @param {Partial<Parameters<typeof crearServidorMcpHttp>[0]>} [o] */
const crear = (o = {}) => crearServidorMcpHttp({ cwd: process.cwd(), herramientas: HERRAMIENTAS, port: 0, env: {}, avisar: () => {}, ...o });
/** Comprueba que no arranca; si arrancara, se cierra para no dejar el proceso colgado. @param {Partial<Parameters<typeof crearServidorMcpHttp>[0]>} o @param {RegExp[]} patrones */
async function noArranca(o, ...patrones) {
  let s;
  try { s = await crear(o); } catch (e) {
    for (const p of patrones) assert.match(String(/** @type {Error} */ (e).message), p, JSON.stringify(o));
    return;
  }
  await s.cerrar();
  assert.fail(`arrancó y no debía: ${JSON.stringify(o)}`);
}
/** @param {Awaited<ReturnType<typeof crear>>} s @param {Record<string,string>} [cabeceras] */
const listar = async (s, cabeceras = {}) => pedirMcp(s, LISTA, { cabeceras });

describe("R003: exposición explícita", () => {
  test("CA-003-01: sin opciones, solo la propia máquina, nombres locales y secreto aleatorio", async () => {
    const s = await crear();
    try {
      assert.equal(s.interfaz, "127.0.0.1");
      assert.equal(s.expuesto, false);
      assert.match(s.token, /^[0-9a-f]{64}$/);
      for (const h of [`127.0.0.1:${s.puerto}`, `localhost:${s.puerto}`, `[::1]:${s.puerto}`]) assert.equal((await listar(s, { Host: h })).estado, 200, h);
      for (const h of ["localhost", `fragua.ejemplo.com:${s.puerto}`, "fragua.ejemplo.com"]) assert.equal((await listar(s, { Host: h })).estado, 403, h);
    } finally { await s.cerrar(); }
  });

  test("CA-003-02: otra interfaz sin lista de nombres no arranca y dice cómo declararla", async () => {
    for (const host of ["0.0.0.0", "::", "192.168.1.20"]) {
      await noArranca({ host, env: { FRAGUA_MCP_TOKEN: SECRETO } }, /--host-permitido/, /FRAGUA_MCP_HOSTS/);
    }
  });

  test("CA-003-03: expuesto exige un secreto propio de al menos 32 caracteres", async () => {
    assert.equal(TOKEN_MIN_EXPUESTO, 32);
    for (const o of [{ host: "0.0.0.0", hostsPermitidos: ["fragua.ejemplo.com"] }, { hostsPermitidos: ["fragua.ejemplo.com"] }]) {
      await noArranca(o, /FRAGUA_MCP_TOKEN/, /32/);
      await noArranca({ ...o, env: { FRAGUA_MCP_TOKEN: "a".repeat(31) } }, /32/);
      await noArranca({ ...o, env: { FRAGUA_MCP_TOKEN: `${"a".repeat(32)} b` } }, /espacio/);
    }
    const s = await crear({ hostsPermitidos: ["fragua.ejemplo.com"], env: { FRAGUA_MCP_TOKEN: "a".repeat(32) } });
    try { assert.equal(s.expuesto, true); } finally { await s.cerrar(); }
  });

  test("CA-003-04: el nombre declarado se acepta exacto; los demás 403 con la forma de declararlos", async () => {
    const s = await crear({ host: "0.0.0.0", hostsPermitidos: ["Fragua.Ejemplo.com", "equipo:8443"], env: { FRAGUA_MCP_TOKEN: SECRETO } });
    try {
      assert.equal(s.interfaz, "0.0.0.0");
      assert.equal(s.expuesto, true);
      for (const h of ["fragua.ejemplo.com", "FRAGUA.EJEMPLO.COM", "equipo:8443", `127.0.0.1:${s.puerto}`]) assert.equal((await listar(s, { Host: h })).estado, 200, h);
      for (const h of ["fragua.ejemplo.com:8443", "fragua.ejemplo.com.", "equipo", "evil.example", "x.fragua.ejemplo.com"]) {
        const r = await listar(s, { Host: h });
        assert.equal(r.estado, 403, h);
        assert.match(r.json.error, /--host-permitido/);
      }
      assert.equal((await pedirMcp(s, LISTA, { token: null, cabeceras: { Host: "fragua.ejemplo.com" } })).estado, 401);
    } finally { await s.cerrar(); }
  });

  test("CA-003-04: comodines, esquemas, rutas y valores vacíos en la lista no arrancan", async () => {
    for (const malo of ["*", "*.ejemplo.com", "http://ejemplo.com", "ejemplo.com/mcp", "", "dos nombres", "ejemplo.com:99999", "usuario@ejemplo.com"]) {
      await noArranca({ hostsPermitidos: [malo], env: { FRAGUA_MCP_TOKEN: SECRETO } }, /Host/);
    }
  });

  test("CA-003-05 y CA-004-02: FRAGUA_MCP_HOSTS no cambia la interfaz; las opciones mandan sobre la variable", async () => {
    const env = { FRAGUA_MCP_TOKEN: SECRETO, FRAGUA_MCP_HOSTS: "uno.ejemplo, dos.ejemplo" };
    const s = await crear({ env });
    try {
      assert.equal(s.interfaz, "127.0.0.1");
      assert.equal(s.expuesto, true);
      for (const h of ["uno.ejemplo", "dos.ejemplo"]) assert.equal((await listar(s, { Host: h })).estado, 200, h);
    } finally { await s.cerrar(); }
    const t = await crear({ env, hostsPermitidos: ["tres.ejemplo"] });
    try {
      assert.equal((await listar(t, { Host: "tres.ejemplo" })).estado, 200);
      assert.equal((await listar(t, { Host: "uno.ejemplo" })).estado, 403);
    } finally { await t.cerrar(); }
    await noArranca({ env: { ...env, FRAGUA_MCP_HOSTS: "uno.ejemplo,*" } }, /Host/);
    await noArranca({ env: { ...env, FORGE_MCP_HOSTS: "otro.ejemplo" } }, /FRAGUA_MCP_HOSTS/, /FORGE_MCP_HOSTS/);
  });

  test("CA-003-06 y CA-004-02: Origin 403 salvo lista exacta, sin comodines ni null", async () => {
    const s = await crear({ origenesPermitidos: ["https://app.ejemplo.com"] });
    try {
      assert.equal((await listar(s, { Origin: "https://app.ejemplo.com" })).estado, 200);
      for (const origen of ["https://app.ejemplo.com:444", "http://app.ejemplo.com", "null", "https://evil.example"]) assert.equal((await listar(s, { Origin: origen })).estado, 403, origen);
    } finally { await s.cerrar(); }
    const porVariable = await crear({ env: { FRAGUA_MCP_ORIGENES: "https://a.ejemplo,http://localhost:5173" } });
    try { assert.equal((await listar(porVariable, { Origin: "http://localhost:5173" })).estado, 200); } finally { await porVariable.cerrar(); }
    for (const malo of ["*", "null", "https://app.ejemplo.com/", "app.ejemplo.com", ""]) await noArranca({ origenesPermitidos: [malo] }, /Origin|origen/i);
  });

  test("CA-003-07: la interfaz debe ser una dirección numérica o localhost", async () => {
    for (const host of ["fragua.ejemplo.com", "*", "0.0.0.0/0", ""]) await noArranca({ host, hostsPermitidos: ["x.ejemplo"], env: { FRAGUA_MCP_TOKEN: SECRETO } }, /--host/);
    const s = await crear({ host: "localhost" });
    try { assert.equal(s.expuesto, false); } finally { await s.cerrar(); }
  });

  test("CA-003-09: el límite del cuerpo se mide en bytes", async () => {
    const s = await crear();
    try {
      const crudo = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping", params: { relleno: "é".repeat(Math.ceil(MAX_CUERPO / 2) + 10) } });
      assert.ok(crudo.length < MAX_CUERPO && Buffer.byteLength(crudo) > MAX_CUERPO);
      assert.equal((await pedirMcp(s, undefined, { crudo })).estado, 413);
    } finally { await s.cerrar(); }
  });
});

describe("R004: opciones de arranque", () => {
  test("CA-004-01: --host, --host-permitido (repetible) y --origen-permitido solo por HTTP", () => {
    assert.deepEqual(leerArgumentosMcp(["--transporte", "http", "--host", "0.0.0.0", "--host-permitido", "a.ejemplo", "--host-permitido=b.ejemplo:8443", "--origen-permitido", "https://a.ejemplo"]), {
      ok: true, perfil: "verificacion", transporte: "http", host: "0.0.0.0", hostsPermitidos: ["a.ejemplo", "b.ejemplo:8443"], origenesPermitidos: ["https://a.ejemplo"],
    });
    for (const args of [["--host", "0.0.0.0"], ["--host-permitido", "a"], ["--origen-permitido", "https://a"], ["--transporte", "http", "--host", "a", "--host", "b"], ["--transporte", "http", "--host"]]) {
      assert.equal(leerArgumentosMcp(args).ok, false, JSON.stringify(args));
    }
  });
});

describe("R003: el proceso real", () => {
  /** @param {string[]} args @param {Record<string,string>} extra */
  const entorno = (extra) => {
    const e = { ...process.env };
    for (const k of Object.keys(e)) if (/^(FRAGUA|FORGE)_MCP_/.test(k)) delete e[k];
    return { ...e, ...extra };
  };
  /** Arranca la CLI, lee la primera línea de la salida estándar y la detiene. @param {string[]} args @param {Record<string,string>} extra */
  async function primeraLinea(args, extra) {
    const casa = mkdtempSync(join(tmpdir(), "mcp-cli-"));
    const hijo = spawn(process.execPath, [CLI, "mcp", "--cwd", casa, "--transporte", "http", "--port", "0", ...args], { env: entorno({ FRAGUA_HOME: casa, ...extra }) });
    let fuera = "", errores = "";
    hijo.stdout.on("data", (d) => (fuera += d));
    hijo.stderr.on("data", (d) => (errores += d));
    try {
      await new Promise((resolver, rechazar) => {
        const reloj = setTimeout(() => rechazar(new Error(`sin arranque: ${errores}`)), 30_000);
        const mirar = () => { if (fuera.includes("\n") && errores.includes("\n")) { clearTimeout(reloj); resolver(undefined); } };
        hijo.stdout.on("data", mirar);
        hijo.stderr.on("data", mirar);
        hijo.once("exit", () => { clearTimeout(reloj); rechazar(new Error(`salió: ${errores}`)); });
      });
      return { linea: JSON.parse(fuera.split("\n")[0]), fuera, errores };
    } finally {
      hijo.removeAllListeners("exit");
      const fin = new Promise((resolver) => hijo.once("close", resolver));
      hijo.kill();
      await fin;
      rmSync(casa, { recursive: true, force: true });
    }
  }

  test("CA-003-01 y CA-003-08: en local imprime el secreto; expuesto no lo imprime en ninguna salida", async () => {
    const local = await primeraLinea([], {});
    assert.match(local.linea.token, /^[0-9a-f]{64}$/);
    assert.match(local.linea.url, /^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
    const expuesto = await primeraLinea(["--host-permitido", "fragua.ejemplo.com"], { FRAGUA_MCP_TOKEN: SECRETO });
    assert.equal(expuesto.linea.token, undefined);
    assert.equal(expuesto.linea.expuesto, true);
    assert.deepEqual(expuesto.linea.hosts, ["fragua.ejemplo.com"]);
    assert.ok(!expuesto.fuera.includes(SECRETO) && !expuesto.errores.includes(SECRETO));
    assert.match(expuesto.errores, /TLS/);
  });

  test("CA-003-02: la orden sin lista de nombres sale con 1 y lo explica", () => {
    const r = spawnSync(process.execPath, [CLI, "mcp", "--transporte", "http", "--port", "0", "--host", "0.0.0.0"], { env: entorno({ FRAGUA_MCP_TOKEN: SECRETO }), encoding: "utf8", timeout: 30_000 });
    assert.equal(r.status, 1, r.stderr);
    assert.equal(r.stdout, "");
    assert.match(r.stderr, /--host-permitido/);
    assert.ok(!r.stderr.includes(SECRETO));
  });
});
