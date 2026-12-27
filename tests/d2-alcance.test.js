// @ts-check
/** D2-08: el implementador no escribe fuera de los «archivos» que declara su tarea; si lo intenta, no se escribe nada y se pausa. */

import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { CicloVerificado } from "../core/ciclo/index.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";

const TAREA = { id: "T1", agente: "desarrollador-backend", prompt: "Implementa suma(a, b)", archivos: ["src/suma.js"] };
const json = (o) => "```json\n" + JSON.stringify(o) + "\n```";
const PLAN = json({ pasos: ["escribir suma"], archivosObjetivo: ["src/suma.js"] });
const PRUEBAS = json({ archivos: [{ ruta: "tests/suma.test.js", contenido: "// prueba" }] });
const bloque = (...rutas) => json({ archivos: rutas.map((ruta) => ({ ruta, contenido: "// v1" })) });

function entorno({ coder = [], turnos = null } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "forge-d208-"));
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(join(cwd, "src", "suma.js"), "// original");
  const guion = { arquitecto: [PLAN], tester: [PRUEBAS], "desarrollador-backend": [...coder] };
  /** @type {any[]} */
  const llamadas = [];
  const ejecuciones = [{ exitCode: 1, stderr: "AssertionError" }, { exitCode: 0 }];
  const opciones = /** @type {any} */ ({
    cwd, runId: "r1", testCmd: "npm test",
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, grafo: "propio", mutacion: "no", implementador: turnos ? "turnos" : "bloque" } },
    log: { append: () => {} },
    aliasDe: () => "sonnet",
    llamar: async (p) => {
      llamadas.push(p);
      const s = guion[p.agente]?.shift();
      if (s === undefined) throw new Error(`guion agotado para ${p.agente}`);
      return { ok: true, output: s, inputTokens: 100, outputTokens: 10, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
    },
    ...(turnos ? {
      admiteHerramientas: () => true,
      conversar: async (p) => {
        llamadas.push({ agente: "turno", userPrompt: p.mensajes[0].contenido });
        return { ok: true, stopReason: "herramientas", contenido: turnos.shift(), inputTokens: 100, outputTokens: 10, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
      },
    } : {}),
    runner: { test: async () => ({ stdout: "# pass 1\n", stderr: "", timedOut: false, infraError: false, durationMs: 1, ...ejecuciones.shift() }) },
  });
  const leer = (r) => readFileSync(join(cwd, r), "utf8");
  return { cwd, ciclo: () => new CicloVerificado(opciones), llamadas, leer };
}

describe("D2-08: fuera de los archivos de la tarea no se escribe", () => {
  test("en bloque: no se escribe nada (tampoco lo permitido) y la pausa nombra las rutas", async () => {
    const e = entorno({ coder: [bloque("src/suma.js", "ajeno.txt")] });
    const r = await e.ciclo().ejecutar(TAREA);
    assert.equal(r.status, "en_revision");
    assert.equal(r.estado.revision?.motivo, "salida_invalida");
    assert.match(String(r.estado.revision?.detalle), /^ALCANCE-FUERA: .*ajeno\.txt/);
    assert.equal(existsSync(join(e.cwd, "ajeno.txt")), false);
    assert.equal(e.leer("src/suma.js"), "// original");
    assert.ok(existsSync(join(e.cwd, "tests", "suma.test.js")), "las pruebas del agente de pruebas quedan exentas");
  });

  test("el implementador sabe de antemano qué puede escribir; sin «archivos» no se dice ni se controla", async () => {
    const con = entorno({ coder: [bloque("src/suma.js")] });
    assert.equal((await con.ciclo().ejecutar(TAREA)).status, "completada");
    assert.match(con.llamadas.at(-1).userPrompt, /## Archivos que puedes escribir/);

    const sin = entorno({ coder: [bloque("src/suma.js", "otro.js")] });
    const { archivos, ...libre } = TAREA;
    assert.equal((await sin.ciclo().ejecutar(libre)).status, "completada");
    assert.doesNotMatch(sin.llamadas.at(-1).userPrompt, /Archivos que puedes escribir/);
  });

  test("al ampliar «archivos» y continuar, la tarea pausada puede escribirlo", async () => {
    const e = entorno({ coder: [bloque("ajeno.txt"), bloque("ajeno.txt")] });
    assert.equal((await e.ciclo().ejecutar(TAREA)).status, "en_revision");
    const r = await e.ciclo().ejecutar({ ...TAREA, archivos: ["src/suma.js", "ajeno.txt"] }, { decision: "continuar" });
    assert.equal(r.status, "completada", String(r.estado.revision?.detalle));
    assert.equal(e.leer("ajeno.txt"), "// v1");
  });

  test("por turnos: editar fuera de la lista no escribe y pausa", async () => {
    const e = entorno({ turnos: [[{ tipo: "uso_herramienta", id: "u1", nombre: "editar", entrada: { ruta: "ajeno.txt", contenido: "x" } }]] });
    const r = await e.ciclo().ejecutar(TAREA);
    assert.equal(r.status, "en_revision");
    assert.match(String(r.estado.revision?.detalle), /^ALCANCE-FUERA: .*ajeno\.txt/);
    assert.equal(existsSync(join(e.cwd, "ajeno.txt")), false);
    assert.match(e.llamadas.at(-1).userPrompt, /## Archivos que puedes escribir/);
  });
});
