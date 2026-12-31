// @ts-check
/** E2-02: la respuesta del agente puede decir «falta contexto» o «no puedo»: la tarea se pausa con su código, sin reintentar. */

import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { CicloVerificado } from "../core/ciclo/index.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";
import { CONTRATO_CODER, CONTRATO_CODER_TURNOS, CONTRATO_QA, leerEstadoDeRespuesta } from "../core/ciclo/contratos.js";

const TAREA = { id: "T1", agente: "desarrollador-backend", prompt: "Implementa suma(a, b)" };
const json = (o) => "```json\n" + JSON.stringify(o) + "\n```";
const PLAN = json({ pasos: ["escribir suma"], archivosObjetivo: ["src/suma.js"] });
const PRUEBAS = json({ archivos: [{ ruta: "tests/suma.test.js", contenido: "// prueba" }] });
const IMPL = json({ estado: "hecho", archivos: [{ ruta: "src/suma.js", contenido: "// v1" }] });

function entorno({ tester = [PRUEBAS], coder = [IMPL], turnos = null } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "forge-e202-"));
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(join(cwd, "src", "suma.js"), "// original");
  const guion = { arquitecto: [PLAN], tester: [...tester], "desarrollador-backend": [...coder] };
  /** @type {string[]} */
  const llamadas = [];
  const ejecuciones = [{ exitCode: 1, stderr: "AssertionError" }, { exitCode: 0 }];
  const ciclo = new CicloVerificado(/** @type {any} */ ({
    cwd, runId: "r1", testCmd: "npm test",
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, grafo: "propio", mutacion: "no", implementador: turnos ? "turnos" : "bloque" } },
    log: { append: () => {} },
    aliasDe: () => "sonnet",
    llamar: async (p) => {
      llamadas.push(p.agente);
      const s = guion[p.agente]?.shift();
      if (s === undefined) throw new Error(`guion agotado para ${p.agente}`);
      return { ok: true, output: s, inputTokens: 100, outputTokens: 10, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
    },
    ...(turnos ? {
      admiteHerramientas: () => true,
      conversar: async () => {
        llamadas.push("turno");
        return { ok: true, stopReason: "fin", contenido: [{ tipo: "texto", texto: turnos.shift() }], inputTokens: 100, outputTokens: 10, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
      },
    } : {}),
    runner: { test: async () => ({ stdout: "# pass 1\n", stderr: "", timedOut: false, infraError: false, durationMs: 1, ...ejecuciones.shift() }) },
  }));
  return { cwd, ciclo, llamadas };
}

describe("E2-02: leer el estado de la respuesta", () => {
  test("sin estado o con «hecho» no hay nada que hacer", () => {
    assert.equal(leerEstadoDeRespuesta(PRUEBAS), null);
    assert.equal(leerEstadoDeRespuesta(IMPL), null);
    assert.equal(leerEstadoDeRespuesta("He terminado."), null);
  });
  test("los dos estados de pausa y uno desconocido", () => {
    assert.deepEqual(leerEstadoDeRespuesta(json({ estado: "falta_contexto", motivo: "no veo la API" })), { estado: "falta_contexto", motivo: "no veo la API" });
    assert.equal(leerEstadoDeRespuesta('{"estado":"no_puedo"}')?.estado, "no_puedo");
    assert.match(String(leerEstadoDeRespuesta(json({ estado: "quizas" }))?.error), /quizas/);
  });
  test("un «estado» dentro del contenido de un archivo no cuenta", () => {
    assert.equal(leerEstadoDeRespuesta(json({ archivos: [{ ruta: "a.json", contenido: '{"estado":"no_puedo"}' }] })), null);
  });
  test("los contratos de los agentes que escriben nombran los estados", () => {
    for (const c of [CONTRATO_QA, CONTRATO_CODER, CONTRATO_CODER_TURNOS]) {
      assert.match(c, /falta_contexto/);
      assert.match(c, /no_puedo/);
    }
  });
});

describe("E2-02: la tarea se pausa con su código y sin reintentar", () => {
  test("agente de pruebas: falta_contexto", async () => {
    const e = entorno({ tester: [json({ estado: "falta_contexto", motivo: "no sé qué devuelve" }), PRUEBAS] });
    const r = await e.ciclo.ejecutar(TAREA);
    assert.equal(r.status, "en_revision");
    assert.equal(r.estado.revision?.motivo, "salida_invalida");
    assert.match(String(r.estado.revision?.detalle), /^FALTA-CONTEXTO: .*no sé qué devuelve/);
    assert.deepEqual(e.llamadas, ["arquitecto", "tester"]);
  });

  test("implementador: no_puedo, y no se escribe nada", async () => {
    const e = entorno({ coder: [json({ estado: "no_puedo", motivo: "pide hardware", archivos: [{ ruta: "src/suma.js", contenido: "x" }] }), IMPL] });
    const r = await e.ciclo.ejecutar(TAREA);
    assert.equal(r.status, "en_revision");
    assert.match(String(r.estado.revision?.detalle), /^NO-PUEDO: .*pide hardware/);
    assert.equal(readFileSync(join(e.cwd, "src", "suma.js"), "utf8"), "// original");
    assert.deepEqual(e.llamadas, ["arquitecto", "tester", "desarrollador-backend"]);
  });

  test("un estado desconocido se trata como salida inservible: un reintento y pausa", async () => {
    const mal = json({ estado: "quizas" });
    const e = entorno({ coder: [mal, mal] });
    const r = await e.ciclo.ejecutar(TAREA);
    assert.equal(r.status, "en_revision");
    assert.match(String(r.estado.revision?.detalle), /quizas/);
    assert.equal(e.llamadas.filter((a) => a === "desarrollador-backend").length, 2);
    assert.ok(existsSync(join(e.cwd, "tests", "suma.test.js")));
  });

  test("por turnos: no_puedo pausa en el primer turno", async () => {
    const e = entorno({ turnos: [json({ estado: "no_puedo", motivo: "no existe esa biblioteca" })] });
    const r = await e.ciclo.ejecutar(TAREA);
    assert.equal(r.status, "en_revision");
    assert.match(String(r.estado.revision?.detalle), /^NO-PUEDO: .*no existe esa biblioteca/);
    assert.equal(e.llamadas.filter((a) => a === "turno").length, 1);
  });
});
