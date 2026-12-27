// @ts-check
/** E2-15 y J-05: gasto acumulado visible en cada pausa y una línea por tarea. */

import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { textoDeGasto, lineaDeTarea } from "../core/ciclo/gasto-visible.js";
import { Orchestrator } from "../core/orchestrator.js";
import { EventLog } from "../core/event-log.js";
import { dirMotorBase, nuevaSesion } from "../core/ciclo/index.js";
import { LibroDeGasto } from "../core/ciclo/diario.js";

import { ejecutar, escenario, matarPendientes, reglas } from "./fixtures/ciclo-guionizado.mjs";

const MOTOR = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "core", "engine-cli.js");
const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), "e2-15-")));

describe("E2-15: el texto del gasto", () => {
  test("llamadas de la tarea y de la sesión, dólares y porcentaje del tope", () => {
    const t = textoDeGasto({ total: { usd: 1.25, llamadas: 7 }, tarea: { llamadas: 3 }, tope_usd: 5 });
    assert.equal(t, "esta tarea 3 llamadas · la sesión 7 llamadas · 1.2500 de 5.00 USD (25 % del tope)");
  });
  test("con la suscripción: llamadas y tokens del día contra su tope, sin dólares", () => {
    const t = textoDeGasto({ total: { usd: 0, llamadas: 6, llamadas_suscripcion: 6 }, tope_usd: 5, dia: { llamadas: 6, tokens: 30000 }, topes: { llamadas: 60, tokens: 600000 } });
    assert.equal(t, "la sesión 6 llamadas · suscripción, hoy: 6 de 60 llamadas (10 % del tope) y 30000 de 600000 tokens (5 % del tope)");
  });
});

describe("J-05: una línea por tarea", () => {
  test("tres tareas dan tres líneas, con su resultado y sin porcentaje de avance", async () => {
    const dir = tmp();
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    const registry = /** @type {any} */ ({ get: (n) => ({ name: n }) });
    const ciclo = /** @type {any} */ ({ ejecutar: async (t) => ({ status: "completada", estado: { iteracion: 1, resultado: "exito", presupuesto: { gastado_usd: 0 }, revision: null, id: t.id } }) });
    /** @type {string[]} */
    const lineas = [];
    const orch = new Orchestrator(registry, /** @type {any} */ (null), new EventLog(join(dir, ".sdd")), /** @type {any} */ ({ read: () => ({}) }), {
      cwd: dir, ciclo, alTerminarTarea: (r, n, total) => lineas.push(lineaDeTarea(r, n, total, "la sesión 2 llamadas")),
    });
    await orch.run(["T1", "T2", "T3"].map((id) => ({ id, agente: "desarrollador-backend", prompt: "x" })));
    assert.equal(lineas.length, 3);
    assert.match(lineas[0], /^\[1\/3\] T1 · completada · \d+(\.\d+)? s · gasto acumulado: la sesión 2 llamadas$/);
    assert.match(lineas[2], /^\[3\/3\] T3 /);
    assert.doesNotMatch(lineas.join("\n"), /% completado|quedan|\bETA\b/i);
  });
});

describe("E2-15: la pausa de `run`", () => {
  afterEach(() => matarPendientes());
  test("dice cuánto se lleva gastado", async () => {
    const e = escenario({ mutacion: "no" });
    // Sin pruebas válidas del agente de pruebas, la tarea queda en revisión
    writeFileSync(e.guion, JSON.stringify({ completar: reglas({ pruebas: { salida: "nada" } }), registro: e.llamadas }));
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 3, r.salida);
    assert.match(r.salida, /Gasto acumulado: esta tarea \d+ llamadas? · la sesión \d+ llamadas?/);
  });
});

describe("E2-15: la pausa por la línea de órdenes", () => {
  test("resume sin decisión dice cuánto se lleva gastado", () => {
    const dir = tmp();
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "x", scripts: { test: "node --test" } }));
    const log = new EventLog(join(dir, ".sdd"));
    log.append("task_paused", { taskId: "T1", motivo: "salida_invalida", detalle: "NO-PUEDO: x" }, { taskId: "T1" });
    const sesion = nuevaSesion(dir);
    const libro = new LibroDeGasto(join(dirMotorBase(dir), sesion.runId));
    for (let i = 0; i < 2; i++) libro.anotar({ taskId: "T1", usd: 0.5, inputTokens: 1, outputTokens: 1, proveedor: "anthropic" });
    const env = { ...process.env, FRAGUA_LLM_PROVIDER: "stub" };
    delete env.FORGE_LLM_PROVIDER;
    const r = spawnSync(process.execPath, [MOTOR, "resume", "--cwd", dir], { encoding: "utf8", timeout: 60_000, env });
    assert.equal(r.status, 3, r.stdout + r.stderr);
    assert.match(r.stdout, /Gasto acumulado: esta tarea 2 llamadas · la sesión 2 llamadas · 1\.0000 de \d+\.\d\d USD \(\d+ % del tope\)/);
  });
});

describe("E1-12: la pausa por el tope de la suscripción no manda subir lo que no puede", () => {
  test("dice cómo se sube de verdad y no propone --presupuesto-extra para eso", async () => {
    const dir = tmp();
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    const libro = /** @type {any} */ ({ puedeLlamar: () => false, presupuesto: { gastado_usd: 0, tope_usd: 5, llamadas_suscripcion: 60, tokens_suscripcion: 1000 } });
    const orch = new Orchestrator(/** @type {any} */ ({}), /** @type {any} */ (null), new EventLog(join(dir, ".sdd")), /** @type {any} */ ({ read: () => ({}) }), { cwd: dir, ciclo: /** @type {any} */ ({}), libro });
    const r = await orch.run([{ id: "T1", agente: "desarrollador-backend", prompt: "x" }]);
    const detalle = r.pausedTasks[0].error;
    assert.match(detalle, /tope de la suscripción/i);
    assert.match(detalle, /fragua config set suscripcion\.llamadas_dia/);
    assert.doesNotMatch(detalle, /FRAGUA_BUDGET|resume --decision continuar --presupuesto-extra/);
  });
});
