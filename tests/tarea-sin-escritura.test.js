// @ts-check
/**
 * E1-09 / P11 — Una tarea que no escribe nada no sale «completada». En modo ciclo, una tarea de un agente
 * que no escribe código no se manda al modelo: queda en revisión con un motivo propio, sin llamada.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { Orchestrator } from "../core/orchestrator.js";
import { EventLog } from "../core/event-log.js";

function montar() {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-sin-escritura-"));
  mkdirSync(join(cwd, ".sdd", "observabilidad"), { recursive: true });
  const log = new EventLog(join(cwd, ".sdd", "observabilidad"));
  const registry = /** @type {any} */ ({ get: (n) => ({ name: n, model: "sonnet", systemPrompt: "s" }) });
  let llamadasCiclo = 0;
  const ciclo = /** @type {any} */ ({ ejecutarTarea: async () => { llamadasCiclo++; return { estado: "completada" }; } });
  const store = /** @type {any} */ ({ read: () => ({}) });
  const orch = new Orchestrator(registry, /** @type {any} */ (null), log, store, { cwd, ciclo });
  return { orch, cwd, llamadas: () => llamadasCiclo };
}

describe("P11: una tarea que no escribe no sale completada", () => {
  test("tarea de «arquitecto» con el ciclo activo: en revisión, motivo propio, sin llamar a nadie", async () => {
    const { orch } = montar();
    const r = await orch.run([{ id: "T001", agente: "arquitecto", prompt: "diseña" }], undefined);
    assert.equal(r.completedTasks.length, 0);
    assert.equal(r.pausedTasks.length, 1);
    assert.equal(r.pausedTasks[0].status, "en_revision");
    assert.equal(r.pausedTasks[0].ciclo.revision.motivo, "salida_invalida");
    assert.match(r.pausedTasks[0].error, /arquitecto/);
  });

  test("/sdd.tareas no da al motor agentes que no escriben", () => {
    const t = readFileSync(new URL("../commands/sdd.tareas.md", import.meta.url), "utf8");
    for (const a of ["arquitecto", "disenador-api", "asesor-datos"]) {
      assert.doesNotMatch(t, new RegExp(`\\*\\*Agente:\\*\\* ${a}|"agente": "${a}"|\\| ${a}( o |\\s*\\|)`), a);
    }
    assert.match(t, /Solo escriben archivos/);
  });
});
