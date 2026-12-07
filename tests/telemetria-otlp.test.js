// @ts-check
/**
 * Spec 2026-12-05-exportacion-opentelemetry. Trazas OTLP/JSON sobre HTTP, apagadas de serie y sin contenido.
 * El colector es un servidor HTTP local de la propia prueba; proveedor de pruebas, sin Docker ni red externa.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

import { ejecutar, escenario, matarPendientes, LLAMADAS_DEL_CICLO } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";

const config = () => import("../core/telemetria/config.js");
const trazas = () => import("../core/telemetria/trazas.js");
const envio = () => import("../core/telemetria/enviar.js");

/** @type {string[]} */ const temporales = [];
/** @type {import("node:http").Server[]} */ const servidores = [];
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });
afterEach(async () => {
  await matarPendientes();
  for (const s of servidores.splice(0)) { s.closeAllConnections(); await new Promise((r) => s.close(r)); }
});

/** Colector local: responde en orden con lo dado (el último se repite) y guarda lo recibido. @param {{ estado: number, cuerpo?: string, callar?: boolean }[]} respuestas */
async function colector(respuestas = [{ estado: 200, cuerpo: "{}" }]) {
  /** @type {{ ruta: string, metodo: string, cabeceras: any, cuerpo: string }[]} */
  const recibido = [];
  const s = createServer((req, res) => {
    let cuerpo = "";
    req.setEncoding("utf8");
    req.on("data", (d) => { cuerpo += d; });
    req.on("end", () => {
      recibido.push({ ruta: String(req.url), metodo: String(req.method), cabeceras: req.headers, cuerpo });
      const r = respuestas[Math.min(recibido.length - 1, respuestas.length - 1)];
      if (r.callar) return;
      res.writeHead(r.estado, { "Content-Type": "application/json" });
      res.end(r.cuerpo ?? "{}");
    });
  });
  servidores.push(s);
  await new Promise((ok) => s.listen(0, "127.0.0.1", () => ok(undefined)));
  return { url: `http://127.0.0.1:${/** @type {any} */ (s.address()).port}`, recibido };
}

describe("HU-001: activación", () => {
  test("CA-001-01: sin la variable propia no hay exportación, aunque estén las estándar", async () => {
    const { leerConfigTelemetria } = await config();
    assert.equal(leerConfigTelemetria({}), null);
    assert.equal(leerConfigTelemetria({ OTEL_EXPORTER_OTLP_ENDPOINT: "http://localhost:4318" }), null);
    assert.equal(leerConfigTelemetria({ FRAGUA_OTEL: "0" }), null);
    assert.equal(leerConfigTelemetria({ FRAGUA_OTEL: "1", OTEL_SDK_DISABLED: "true" }), null);
  });

  test("CA-001-02: variables estándar del exportador", async () => {
    const { leerConfigTelemetria } = await config();
    const c = /** @type {any} */ (leerConfigTelemetria({ FRAGUA_OTEL: "1" }));
    assert.equal(c.url.href, "http://localhost:4318/v1/traces");
    assert.equal(c.tiempoMs, 10_000);
    assert.equal(c.servicio, "fragua");
    const base = /** @type {any} */ (leerConfigTelemetria({ FRAGUA_OTEL: "si", OTEL_EXPORTER_OTLP_ENDPOINT: "https://colector.example/otlp/", OTEL_EXPORTER_OTLP_HEADERS: "authorization=Bearer%20abc,x-equipo=uno", OTEL_EXPORTER_OTLP_TIMEOUT: "2500", OTEL_SERVICE_NAME: "mi-app" }));
    assert.equal(base.url.href, "https://colector.example/otlp/v1/traces");
    assert.deepEqual(base.cabeceras, { authorization: "Bearer abc", "x-equipo": "uno" });
    assert.equal(base.tiempoMs, 2500);
    assert.equal(base.servicio, "mi-app");
    const propia = /** @type {any} */ (leerConfigTelemetria({ FRAGUA_OTEL: "1", OTEL_EXPORTER_OTLP_ENDPOINT: "http://a:1", OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://127.0.0.1:9/mis/trazas" }));
    assert.equal(propia.url.href, "http://127.0.0.1:9/mis/trazas", "la variable de trazas se usa tal cual");
    for (const [env, patron] of /** @type {[Record<string,string>, RegExp][]} */ ([
      [{ OTEL_EXPORTER_OTLP_PROTOCOL: "grpc" }, /http\/json/],
      [{ OTEL_EXPORTER_OTLP_ENDPOINT: "ftp://x" }, /destino/],
      [{ OTEL_EXPORTER_OTLP_ENDPOINT: "https://usuario:clave@colector.example" }, /destino/],
      [{ OTEL_EXPORTER_OTLP_ENDPOINT: "http://colector.example", OTEL_EXPORTER_OTLP_HEADERS: "authorization=x" }, /sin cifrar/],
      [{ OTEL_EXPORTER_OTLP_HEADERS: "mal formada" }, /cabecera/],
      [{ OTEL_EXPORTER_OTLP_HEADERS: "content-type=text/plain" }, /cabecera/],
    ])) {
      const r = /** @type {any} */ (leerConfigTelemetria({ FRAGUA_OTEL: "1", ...env }));
      assert.match(String(r.problema), patron, JSON.stringify(env));
      assert.equal(r.url, undefined);
      assert.ok(!String(r.problema).includes("clave"), "el motivo no repite credenciales");
    }
  });
});

describe("HU-002 y HU-003: formato y contenido", () => {
  const MARCA = "contenido-que-no-debe-salir";
  const ev = (/** @type {string} */ type, /** @type {number} */ s, /** @type {object} */ payload, taskId = "T1") => ({ type, ts: new Date(Date.UTC(2026, 11, 5, 10, 0, s)).toISOString(), taskId, payload });

  test("CA-002-01, CA-003-01 a CA-003-03: tramos, codificación y nada de contenido", async () => {
    const { construirTrazas } = await trazas();
    const t0 = Date.UTC(2026, 11, 5, 10, 0, 0);
    const doc = construirTrazas({
      comando: "run", sesion: "s-1", servicio: "fragua", version: "9.9.9", inicio: t0, fin: t0 + 60_000, resultado: "ok",
      eventos: [
        ev("task_started", 1, { agente: "desarrollador-backend", prompt: MARCA }),
        ev("ciclo:nodo_completado", 10, { nodo: "coder", siguiente: "sandbox", iteracion: 0, durationMs: 5000 }),
        ev("ciclo:ejecucion", 12, { categoria: "fail", exitCode: 1, timedOut: false, durationMs: 1000, iteracion: 1, salida: MARCA }),
        ev("ciclo:nodo_completado", 13, { nodo: "sandbox", siguiente: "coder", iteracion: 1, durationMs: 2000 }),
        ev("ciclo:revision", 20, { modo: "informar", estado: "incompleta", motivo: "proveedor", detalle: MARCA }),
        ev("ciclo:nodo_completado", 21, { nodo: "revisar", siguiente: null, iteracion: 1, durationMs: 3000 }),
        ev("task_completed", 22, { resultado: "exito", iteraciones: 1, output: MARCA }),
        ev("custom", 23, { message: MARCA }),
      ],
      llamadas: [
        { taskId: "T1", agente: "desarrollador-backend", inicio: t0 + 6000, fin: t0 + 9000, proveedor: "gemini", modeloPedido: "modelo-x", r: { ok: true, modelo: "modelo-x-1", proveedor: "gemini", inputTokens: 100, outputTokens: 20, cacheReadTokens: 50, cacheCreationTokens: 0, output: MARCA } },
        { taskId: "T1", agente: MARCA + " con\nsalto y ruta ../x", inicio: t0 + 9100, fin: t0 + 9200, proveedor: "anthropic", modeloPedido: "m", r: { ok: false, error: MARCA, abortada: true } },
      ],
    });
    const texto = JSON.stringify(doc);
    assert.ok(!texto.includes(MARCA), texto);
    const [recurso] = doc.resourceSpans;
    assert.ok(recurso.resource.attributes.some((a) => a.key === "service.name" && a.value.stringValue === "fragua"));
    const spans = recurso.scopeSpans[0].spans;
    const nombres = spans.map((s) => s.name);
    assert.deepEqual(nombres.filter((n) => n.startsWith("fragua")).sort(), ["fragua node coder", "fragua node revisar", "fragua node sandbox", "fragua run", "fragua task", "fragua tests"]);
    assert.deepEqual(nombres.filter((n) => n.startsWith("chat")), ["chat modelo-x", "chat m"]);
    for (const s of spans) {
      assert.match(s.traceId, /^[0-9a-f]{32}$/);
      assert.match(s.spanId, /^[0-9a-f]{16}$/);
      assert.equal(typeof s.startTimeUnixNano, "string");
      assert.match(s.endTimeUnixNano, /^\d{19}$/);
      assert.equal(typeof s.kind, "number");
      assert.ok(BigInt(s.endTimeUnixNano) >= BigInt(s.startTimeUnixNano));
    }
    assert.equal(new Set(spans.map((s) => s.traceId)).size, 1);
    const por = (/** @type {string} */ n) => /** @type {any} */ (spans.find((s) => s.name === n));
    const attr = (/** @type {any} */ s, /** @type {string} */ k) => s.attributes.find((/** @type {any} */ a) => a.key === k)?.value;
    assert.equal(por("fragua run").parentSpanId, undefined);
    assert.equal(por("fragua task").parentSpanId, por("fragua run").spanId);
    assert.equal(por("fragua node coder").parentSpanId, por("fragua task").spanId);
    assert.equal(por("fragua tests").parentSpanId, por("fragua node sandbox").spanId);
    const chat = por("chat modelo-x");
    assert.equal(chat.parentSpanId, por("fragua node coder").spanId);
    assert.equal(chat.kind, 3);
    assert.deepEqual(attr(chat, "gen_ai.operation.name"), { stringValue: "chat" });
    assert.deepEqual(attr(chat, "gen_ai.provider.name"), { stringValue: "gcp.gemini" });
    assert.deepEqual(attr(chat, "gen_ai.request.model"), { stringValue: "modelo-x" });
    assert.deepEqual(attr(chat, "gen_ai.response.model"), { stringValue: "modelo-x-1" });
    assert.deepEqual(attr(chat, "gen_ai.usage.input_tokens"), { intValue: "150" }, "la entrada incluye la caché");
    assert.deepEqual(attr(chat, "gen_ai.usage.cache_read.input_tokens"), { intValue: "50" });
    assert.equal(attr(chat, "gen_ai.usage.cache_write.input_tokens"), undefined);
    const fallida = por("chat m");
    assert.equal(fallida.status.code, 2);
    assert.deepEqual(attr(fallida, "error.type"), { stringValue: "fragua.aborted" });
    assert.equal(attr(fallida, "gen_ai.usage.input_tokens"), undefined, "sin dato no se manda cero");
    assert.equal(attr(fallida, "gen_ai.usage.output_tokens"), undefined);
  });

  test("CA-002-02: reintenta solo lo permitido e informa el rechazo parcial", async () => {
    const { enviarOtlp } = await envio();
    const doc = { resourceSpans: [] };
    const enviar = async (/** @type {any[]} */ respuestas, tiempoMs = 5000) => {
      const c = await colector(respuestas);
      const r = await enviarOtlp(doc, { url: new URL(`${c.url}/v1/traces`), cabeceras: { "x-k": "v" }, tiempoMs, version: "9.9.9" });
      return { r, c };
    };
    const reintento = await enviar([{ estado: 503 }, { estado: 200 }]);
    assert.equal(reintento.r.ok, true);
    assert.equal(reintento.c.recibido.length, 2);
    const [p] = reintento.c.recibido;
    assert.equal(p.metodo, "POST");
    assert.equal(p.cabeceras["content-type"], "application/json");
    assert.equal(p.cabeceras["x-k"], "v");
    assert.match(String(p.cabeceras["user-agent"]), /Fragua.*JavaScript\/9\.9\.9/);
    for (const estado of [400, 401, 500]) {
      const { r, c } = await enviar([{ estado }]);
      assert.equal(r.ok, false);
      assert.equal(c.recibido.length, 1, String(estado));
    }
    const parcial = await enviar([{ estado: 200, cuerpo: JSON.stringify({ partialSuccess: { rejectedSpans: "2", errorMessage: "x" } }) }]);
    assert.equal(parcial.r.rechazados, 2);
    assert.equal(parcial.c.recibido.length, 1);
    const antes = Date.now();
    const mudo = await enviar([{ estado: 200, callar: true }], 400);
    assert.equal(mudo.r.ok, false);
    assert.ok(Date.now() - antes < 5000);
  });
});

test("CA-003-04: las cabeceras del colector no llegan al entorno de las pruebas que corren en el equipo", async () => {
  const { entornoSinCredenciales } = await import("../core/sandbox/runner-local.js");
  const env = entornoSinCredenciales({ OTEL_EXPORTER_OTLP_HEADERS: "authorization=x", OTEL_EXPORTER_OTLP_TRACES_HEADERS: "api-key=y", OTEL_EXPORTER_OTLP_METRICS_HEADERS: "z=1", OTEL_SERVICE_NAME: "app" }, "bin");
  assert.deepEqual(Object.keys(env).filter((k) => k.startsWith("OTEL_")), ["OTEL_SERVICE_NAME"]);
});

// ─── Por la línea de órdenes ──────────────────────────────────────────────────

const RUN = ["run", "--tasks", "tareas.json"];
const SIN_OTEL = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "", FRAGUA_OTEL: "", OTEL_SDK_DISABLED: "", OTEL_EXPORTER_OTLP_ENDPOINT: "", OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "", OTEL_EXPORTER_OTLP_HEADERS: "", OTEL_EXPORTER_OTLP_PROTOCOL: "", OTEL_SERVICE_NAME: "" };

function enEquipo() {
  const e = escenario({ mutacion: "no" });
  temporales.push(e.base);
  writeFileSync(join(e.dir, ".sdd", "especificaciones", "s1", "spec.md"), "---\nid: s1\nestado: borrador\npruebas_en: equipo\n---\n\n# spec de prueba\n");
  aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  return e;
}
const correr = (/** @type {any} */ e, /** @type {Record<string, string>} */ env) => ejecutar(e, RUN, { real: true, env: { ...SIN_OTEL, ...env } });

describe("ciclo completo", () => {
  test("CA-001-01: con el colector configurado pero sin activar, no se envía nada", async () => {
    const c = await colector();
    const r = await correr(enEquipo(), { OTEL_EXPORTER_OTLP_ENDPOINT: c.url });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(c.recibido.length, 0);
    assert.doesNotMatch(r.salida, /Telemetría/);
  });

  test("CA-003-01 y CA-003-02: activada, llega una traza completa sin contenido", async () => {
    const c = await colector();
    const r = await correr(enEquipo(), { FRAGUA_OTEL: "1", OTEL_EXPORTER_OTLP_ENDPOINT: c.url, OTEL_EXPORTER_OTLP_HEADERS: "authorization=valor-de-cabecera-secreto" });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(c.recibido.length, 1, r.salida);
    const [p] = c.recibido;
    assert.equal(p.ruta, "/v1/traces");
    assert.equal(p.cabeceras.authorization, "valor-de-cabecera-secreto");
    assert.ok(!r.salida.includes("valor-de-cabecera-secreto"));
    assert.ok(!p.cuerpo.includes("valor-de-cabecera-secreto"));
    assert.match(r.salida, /Telemetría: \d+ tramos enviados/);
    for (const prohibido of ["suma", "esPar", "Descompón", "assert", "src/"]) assert.ok(!p.cuerpo.includes(prohibido), prohibido);
    const spans = JSON.parse(p.cuerpo).resourceSpans[0].scopeSpans[0].spans;
    const nombres = spans.map((/** @type {any} */ s) => s.name);
    assert.ok(nombres.includes("fragua run") && nombres.includes("fragua task") && nombres.includes("fragua node coder") && nombres.includes("fragua tests"), nombres.join(", "));
    assert.equal(nombres.filter((/** @type {string} */ n) => n.startsWith("chat ")).length, LLAMADAS_DEL_CICLO);
  });

  test("CA-002-03: un colector que rechaza o no está no cambia el resultado", async () => {
    const c = await colector([{ estado: 400 }]);
    const r = await correr(enEquipo(), { FRAGUA_OTEL: "1", OTEL_EXPORTER_OTLP_ENDPOINT: c.url });
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /Telemetría no enviada.*400/);
    const s = await correr(enEquipo(), { FRAGUA_OTEL: "1", OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:1", OTEL_EXPORTER_OTLP_TIMEOUT: "1500" });
    assert.equal(s.codigo, 0, s.salida);
    assert.match(s.salida, /Telemetría no enviada/);
    const g = await correr(enEquipo(), { FRAGUA_OTEL: "1", OTEL_EXPORTER_OTLP_PROTOCOL: "grpc" });
    assert.equal(g.codigo, 0, g.salida);
    assert.match(g.salida, /http\/json/);
  });
});
