// @ts-check
/** Spec 2026-12-28-beta4-tanda-3, CA-001-01 a 03 y 09 (M12, M13 y M16). Sin modelos. */

import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { proyecto, ejecutarRol, ESPEC } from "./helpers-contexto.js";
import { normalizarTareas } from "../core/tareas.js";
import { comprobarCobertura } from "../core/ciclo/cobertura.js";
import { estadoInicial } from "../core/ciclo/estado.js";

const PLAN = `# Plan

## 7. Modelo de Datos
horario = { dia: bloques }

## 8. Contratos de API
Los contratos van abajo.

### 8.1 Errores y tiempo
ErrorReserva y aMinutos.

### 8.2 Disponibilidad
horariosLibres(horario).

## 9. Estrategia de Tests
node --test.
`;
const SPEC = "# Spec\n- [ ] **CA-001-01**: Se listan los horarios libres.\n";
const base = (/** @type {Record<string, string>} */ extra = {}) => proyecto({ [`${ESPEC}/plan.md`]: PLAN, [`${ESPEC}/spec.md`]: SPEC, ...extra });

describe("CA-001-01 — varias secciones del plan", () => {
  const tarea = { cubre_cas: ["CA-001-01"], seccion_plan: ["7. Modelo de Datos", "8.2 Disponibilidad"] };

  test("llegan todas, enteras, a quien escribe las pruebas", async () => {
    const r = await ejecutarRol("qa", base(), tarea);
    assert.match(r.mensaje, /horario = \{ dia: bloques \}/);
    assert.match(r.mensaje, /horariosLibres\(horario\)/);
    assert.doesNotMatch(r.mensaje, /ErrorReserva y aMinutos/);
  });

  test("si falta una, no se llama a ningún modelo y se dice cuál", async () => {
    const r = await ejecutarRol("qa", base(), { ...tarea, seccion_plan: ["7. Modelo de Datos", "8.9 No existe"] });
    assert.equal(r.llamadas.length, 0);
    assert.match(String(r.parcial.revision?.detalle), /PLAN-SECCION-NO-ENCONTRADA.*8\.9 No existe/s);
  });

  test("la lista de tareas la conserva y el estado del ciclo también", () => {
    const [t] = /** @type {any[]} */ (normalizarTareas({ tareas: { T1: { agente: "a", seccion_plan: ["Uno", "## Dos"] }, } }));
    assert.deepEqual(t.seccion_plan, ["Uno", "Dos"]);
    assert.deepEqual(estadoInicial(t, { runId: "r", cwd: "." }).tarea.seccion_plan, ["Uno", "Dos"]);
    const [una] = /** @type {any[]} */ (normalizarTareas({ tareas: { T1: { agente: "a", seccion_plan: ["Uno"] } } }));
    assert.equal(una.seccion_plan, "Uno");
  });
});

describe("CA-001-02 — avisos antes de la primera llamada", () => {
  const T1 = { id: "T1", cubre_cas: ["CA-001-01"], seccion_plan: "8.1 Errores y tiempo", provee: ["tiempo", "errores"] };
  const T2 = { id: "T2", depende_de: ["T1"], seccion_plan: "8.2 Disponibilidad", consume: ["tiempo"] };
  const avisos = (/** @type {any[]} */ tareas) => comprobarCobertura({ specMd: SPEC, planMd: PLAN, tareas }).avisos.join("\n");

  test("lo que se consume y no aparece en lo que recibirá, y la sección de datos que nadie cita", () => {
    const a = avisos([T1, T2]);
    assert.match(a, /T2 consume «tiempo»/);
    assert.match(a, /«7\. Modelo de Datos».*ninguna tarea/);
    assert.doesNotMatch(a, /Contratos de API|Estrategia de Tests/);
    assert.equal(comprobarCobertura({ specMd: SPEC, planMd: PLAN, tareas: [T1, T2] }).problemas.length, 0, "no detiene");
  });

  test("citar la sección de quien lo provee y la de datos quita los avisos", () => {
    assert.equal(avisos([T1, { ...T2, seccion_plan: ["8.2 Disponibilidad", "8.1 Errores y tiempo", "Modelo de datos"] }]), "");
  });

  test("el nombre en singular o dentro de otra palabra vale", () => {
    assert.doesNotMatch(avisos([T1, { ...T2, seccion_plan: ["8.1 Errores y tiempo", "7. Modelo de Datos"], consume: ["errores"] }]), /consume/);
  });

  test("una sección citada que no existe", () => {
    assert.match(avisos([{ ...T1, seccion_plan: "8.7 Nada" }]), /T1.*«8\.7 Nada»/);
  });

  test("sin secciones citadas o sin plan no avisa", () => {
    assert.equal(avisos([{ id: "T1", cubre_cas: ["CA-001-01"] }]), "");
    assert.equal(comprobarCobertura({ specMd: SPEC, tareas: [T1, T2] }).avisos.length, 0);
  });
});

describe("CA-001-03 — ver el contexto sin gastar", () => {
  const CLI = fileURLToPath(new URL("../cli/index.js", import.meta.url));
  const tareas = { tareas: { T1: { estado: "pendiente", agente: "desarrollador-backend", cubre_cas: ["CA-001-01"], seccion_plan: "8.2 Disponibilidad" } } };
  const preparar = () => base({
    ".sdd/estado.json": JSON.stringify({ spec_activa: "001-x", pipeline_step: "tasks" }),
    [`${ESPEC}/.estado-tareas.json`]: JSON.stringify(tareas),
    [`${ESPEC}/tareas.md`]: "# Tareas\n\n### T1 — Disponibilidad\nListar horarios.\n",
  });
  const ver = (/** @type {string} */ cwd, /** @type {string[]} */ args = []) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/API_KEY|LLM_PROVIDER|_BASE_URL|OLLAMA/i.test(k)));
    return spawnSync(process.execPath, [CLI, "run", "--ver-contexto", ...args, "--cwd", cwd], { cwd, encoding: "utf8", env, timeout: 120_000 });
  };

  test("sin proveedor ni firma enseña el mismo texto que recibe el agente y no escribe nada", async () => {
    const cwd = preparar();
    const antes = readFileSync(join(cwd, ".sdd/estado.json"), "utf8");
    const r = ver(cwd);
    assert.equal(r.status, 0, r.stderr);
    const [t] = /** @type {any[]} */ (normalizarTareas(tareas));
    const agente = await ejecutarRol("planner", preparar(), t);
    const seccion = /<<<(\S+) inicio · sección del plan>>>[^]*?<<<\1 fin>>>/.exec(agente.mensaje)?.[0];
    assert.ok(seccion && r.stdout.includes(seccion), r.stdout);
    assert.match(r.stdout, /Se listan los horarios libres/);
    assert.equal(readFileSync(join(cwd, ".sdd/estado.json"), "utf8"), antes);
    for (const f of [".sdd/events.jsonl", ".sdd/motor"]) assert.equal(existsSync(join(cwd, f)), false, f);
  });

  test("se puede pedir una sola tarea, y una que no existe lo dice", () => {
    assert.match(ver(preparar(), ["T1"]).stdout, /── T1/);
    const r = ver(preparar(), ["T9"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /T9/);
  });
});

describe("CA-001-09 — la regla de planificación", () => {
  test("dice que quien escribe las pruebas solo ve las secciones citadas", () => {
    for (const f of ["../commands/sdd.planificar.md", "../agents/arquitecto.md"]) {
      assert.match(readFileSync(new URL(f, import.meta.url), "utf8"), /escrib\w+ las pruebas[^.\n]*solo/i, f);
    }
  });
});
