// @ts-check
/**
 * E1-06 (P6, hallazgo N7 de 121; 114 §13-15): el servidor MCP valida el tamaño dentro de los objetos, no ejecuta un
 * `tools/call` sin `id` y la cancelación con saludo `initialize` aborta de verdad. En memoria: nada llama a un modelo.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";

import { ServidorMcp, validarArgumentos } from "../core/mcp/protocolo.js";
import { crearHerramientaGuardian } from "../core/mcp/herramientas-guardian.js";

const req = (/** @type {any} */ id, /** @type {string} */ method, /** @type {any} */ params) => JSON.stringify({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
const INIT = req(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });

describe("E1-06: tamaño de los objetos", () => {
  const schema = { type: "object", properties: { dentro: { type: "object", properties: { texto: { type: "string", maxLength: 10 } }, additionalProperties: false } }, required: ["dentro"] };
  test("un campo de un objeto anidado que supera su tamaño se rechaza", () => {
    assert.match(String(validarArgumentos(schema, { dentro: { texto: "x".repeat(11) } })), /dentro\.texto/);
    assert.match(String(validarArgumentos(schema, { dentro: { otro: "x" } })), /desconocido/);
    assert.match(String(validarArgumentos(schema, { dentro: "no" })), /objeto/);
    assert.match(String(validarArgumentos(schema, { dentro: [] })), /objeto/);
    assert.equal(validarArgumentos(schema, { dentro: { texto: "corto" } }), null);
  });
  test("guardian_evaluar rechaza 3 MB sin llegar al guardián", async () => {
    let llamado = false;
    const h = crearHerramientaGuardian({ cwd: process.cwd(), env: {}, ejecutarHook: () => { llamado = true; return { codigo: 0, stderr: "" }; } });
    assert.notEqual(validarArgumentos(h.inputSchema, { tool_name: "Write", tool_input: { file_path: "a", content: "x".repeat(3 * 1024 * 1024) } }), null);
    const r = await h.ejecutar({ tool_name: "Write", tool_input: { file_path: "a", content: "x".repeat(3 * 1024 * 1024) } });
    assert.equal(llamado, false, "el guardián no debía recibir 3 MB");
    assert.match(r.texto, /no_evaluada/);
  });
});

describe("E1-06: llamadas sin identificador y cancelación", () => {
  test("un tools/call sin id no ejecuta nada", async () => {
    let ejecutada = 0;
    const entrada = new PassThrough(); const salida = new PassThrough(); let crudo = ""; salida.on("data", (d) => (crudo += d));
    const s = new ServidorMcp({ nombre: "p", version: "1", herramientas: [{ name: "gasta", description: "", inputSchema: { type: "object", properties: {} }, ejecutar: async () => { ejecutada++; return { texto: "ok" }; } }], entrada, salida });
    const fin = s.iniciar();
    entrada.write(INIT + "\n");
    entrada.write(JSON.stringify({ jsonrpc: "2.0", method: "tools/call", params: { name: "gasta", arguments: {} } }) + "\n");
    entrada.end(); await fin;
    assert.equal(ejecutada, 0);
    assert.equal(crudo.split("\n").filter(Boolean).length, 1, "solo la respuesta a initialize");
  });
  test("con saludo, notifications/cancelled aborta la herramienta y no sale respuesta", async () => {
    /** @type {AbortSignal|undefined} */ let vista;
    const entrada = new PassThrough(); const salida = new PassThrough(); let crudo = ""; salida.on("data", (d) => (crudo += d));
    const s = new ServidorMcp({ nombre: "p", version: "1", entrada, salida, herramientas: [{ name: "lenta", description: "", inputSchema: { type: "object", properties: {} },
      ejecutar: async (_a, senal) => { vista = senal; await new Promise((r) => { const t = setTimeout(r, 5000); senal?.addEventListener("abort", () => { clearTimeout(t); r(undefined); }); }); return { texto: "terminó" }; } }] });
    const fin = s.iniciar();
    entrada.write(INIT + "\n");
    entrada.write(req(2, "tools/call", { name: "lenta", arguments: {} }) + "\n");
    await new Promise((r) => setTimeout(r, 50));
    entrada.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 2 } }) + "\n");
    entrada.end(); await fin;
    assert.equal(vista?.aborted, true, "la herramienta debía recibir la señal abortada");
    const ids = crudo.split("\n").filter(Boolean).map((l) => JSON.parse(l).id);
    assert.deepEqual(ids, [1], "la petición cancelada no recibe respuesta");
  });
});
