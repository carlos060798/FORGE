// @ts-check
/**
 * Spec 2026-12-04-segunda-especificacion: después de la primera especificación se puede empezar otra, con las mismas
 * guardas, y nada de lo de la anterior sirve para la nueva. Se usa la CLI real en carpetas temporales; el ciclo usa el
 * proveedor de pruebas y corre en el equipo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ejecutar, escenario, matarPendientes, lineas } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba, usarHomeDePrueba } from "./helpers-spec-aprobada.js";
import { hashDeArchivo, registrarAprobacion } from "../core/aprobaciones-identidad.js";
import { anotarComprobacion, comandoDelProyecto, fotografiar } from "../core/evidencia/constancias.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const home = usarHomeDePrueba();
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-segunda-")));
after(() => rmSync(base, { recursive: true, force: true }));
afterEach(() => matarPendientes());
let n = 0;

const PLAN = "# Plan\n\nUn módulo en `src/` con lo que pide la especificación.\n";

/** Un proyecto con dos especificaciones escritas, `alfa` y `beta`. @param {Record<string, unknown>} estado */
function proyecto(estado) {
  const dir = join(base, `p${++n}`);
  const p = {
    dir,
    escribir(/** @type {string} */ ruta, /** @type {string} */ contenido) { mkdirSync(dirname(join(dir, ruta)), { recursive: true }); writeFileSync(join(dir, ruta), contenido); },
    estado: () => JSON.parse(readFileSync(join(dir, ".sdd", "estado.json"), "utf8")),
    cambiar(/** @type {Record<string, unknown>} */ campos) { p.escribir(".sdd/estado.json", JSON.stringify({ ...p.estado(), ...campos })); },
    fragua(/** @type {string[]} */ ...args) {
      const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
      const r = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", input: "", timeout: 120_000, env: { ...heredado, FRAGUA_HOME: home, FORGE_HOME: home, NO_COLOR: "1" } });
      return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
    },
    /** Lo que deja `fragua aprobar spec` cuando la persona lo ejecuta. */
    aprobar(/** @type {string} */ id) {
      const artefacto = `.sdd/especificaciones/${id}/spec.md`;
      registrarAprobacion(dir, { tipo: "spec", id, artefacto, sha256: String(hashDeArchivo(dir, join(dir, artefacto))), quien: { email: "persona@example.invalid", nombre: "Persona", usuarioSO: "persona" } });
      p.cambiar({ spec_aprobado: true });
    },
    /** Lo que anota el verificador al ejecutar las pruebas del proyecto. */
    comprobado(/** @type {"falla"|"pasa"} */ veredicto) {
      const motivo = anotarComprobacion(dir, { antes: fotografiar(dir), origen: "verificar", nivel: "aislado", veredicto, codigoPruebas: veredicto === "pasa" ? 0 : 1, comando: comandoDelProyecto(dir) });
      assert.equal(motivo, null);
    },
    suceso(/** @type {string} */ taskId) {
      const ruta = join(dir, ".sdd", "events.jsonl");
      const antes = existsSync(ruta) ? readFileSync(ruta, "utf8") : "";
      p.escribir(".sdd/events.jsonl", `${antes}${JSON.stringify({ type: "task_completed", taskId, ts: new Date().toISOString(), payload: {} })}\n`);
    },
  };
  p.escribir("package.json", JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }));
  for (const id of ["alfa", "beta"]) p.escribir(`.sdd/especificaciones/${id}/spec.md`, `# Especificación ${id}\n\nLo que hace ${id}.\n`);
  p.escribir(".sdd/estado.json", JSON.stringify(estado));
  return p;
}

/** La primera especificación recorrida hasta `etapa`, con la segunda ya activa. @param {string} etapa @param {Record<string, unknown>} [extra] */
function trasLaPrimera(etapa, extra = {}) {
  const p = proyecto({ pipeline_step: etapa, especificacion_activa: "alfa", spec_del_ciclo: "alfa", plan_activo: ".sdd/especificaciones/alfa/plan.md", plan_aprobado: true, tareas_generadas: true });
  p.escribir(".sdd/especificaciones/alfa/plan.md", PLAN);
  p.aprobar("alfa");
  p.cambiar({ especificacion_activa: "beta", ...extra });
  return p;
}

describe("001: empezar otra especificación", () => {
  for (const etapa of ["plan", "tasks", "code", "done"]) {
    test(`CA-001-01 y CA-002-01: desde ${etapa} se vuelve a planificar con la nueva, sin lo de la anterior`, () => {
      const p = trasLaPrimera(etapa);
      p.aprobar("beta");
      const r = p.fragua("step", "plan");
      assert.equal(r.codigo, 0, r.salida);
      const e = p.estado();
      assert.equal(e.pipeline_step, "plan");
      assert.equal(e.spec_del_ciclo, "beta");
      assert.equal(e.plan_activo, undefined);
      assert.equal(e.plan_aprobado, undefined);
      assert.equal(e.tareas_generadas, undefined);
      assert.ok(e.ciclo_desde, "anota desde cuándo cuenta el ciclo nuevo");
      assert.equal(e.avances_forzados, undefined, "no es un avance forzado");
    });
  }

  test("CA-001-02 y CA-002-02: con la aprobación de la anterior no basta", () => {
    const p = trasLaPrimera("done");
    const r = p.fragua("step", "plan");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /fragua aprobar spec/);
    assert.equal(p.estado().pipeline_step, "done");
    assert.equal(p.estado().plan_aprobado, true, "un rechazo no cambia nada");
  });

  test("CA-001-02: una aprobación de la nueva que ya no está vigente no vale", () => {
    const p = trasLaPrimera("done");
    p.aprobar("beta");
    p.escribir(".sdd/especificaciones/beta/spec.md", "# Especificación beta\n\nOtra cosa.\n");
    assert.notEqual(p.fragua("step", "plan").codigo, 0);
  });

  test("CA-001-03: la misma especificación no reabre el ciclo, y el rechazo dice cómo empezar otra", () => {
    const p = trasLaPrimera("done", { especificacion_activa: "alfa" });
    const r = p.fragua("step", "plan");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /pide \/forge para contar otra idea/);
    assert.match(p.fragua("step", "plan", "--detalle").salida, /sdd\.especificar/);
    assert.equal(p.estado().pipeline_step, "done");
    // La salida explícita la pide una persona, con motivo, y queda anotada
    const forzado = p.fragua("step", "plan", "--force", "--motivo", "cambió el alcance de la misma especificación");
    assert.equal(forzado.codigo, 0, forzado.salida);
    assert.equal(p.estado().pipeline_step, "plan");
    assert.equal(p.estado().avances_forzados.length, 1);
    assert.equal(p.estado().plan_aprobado, undefined);
  });

  test("CA-001-01: al planificar por primera vez queda anotado de quién es la etapa", () => {
    const p = proyecto({ pipeline_step: "spec", especificacion_activa: "alfa" });
    p.aprobar("alfa");
    assert.equal(p.fragua("step", "plan").codigo, 0);
    assert.equal(p.estado().spec_del_ciclo, "alfa");
    assert.equal(p.estado().ciclo_desde, undefined, "el primer ciclo no descarta nada");
  });

  test("CA-001-01: sin la anotación, la ruta del plan dice de quién es la etapa", () => {
    const p = trasLaPrimera("done", { spec_del_ciclo: undefined });
    p.aprobar("beta");
    const r = p.fragua("step", "plan");
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(p.estado().spec_del_ciclo, "beta");
  });

  for (const [etapa, siguiente] of [["plan", "tasks"], ["tasks", "code"], ["code", "done"]]) {
    test(`CA-001-04: en ${etapa} de la anterior no se avanza a ${siguiente} con la nueva`, () => {
      const p = trasLaPrimera(etapa);
      p.aprobar("beta");
      p.escribir(".sdd/especificaciones/beta/plan.md", PLAN);
      p.comprobado("falla");
      p.comprobado("pasa");
      const r = p.fragua("step", siguiente);
      assert.notEqual(r.codigo, 0, r.salida);
      assert.match(r.salida, /alfa/);
      assert.match(r.salida, /fragua step plan/);
      assert.doesNotMatch(r.salida, /Para forzar/);
      assert.equal(p.estado().pipeline_step, etapa);
    });
  }

  test("CA-001-04: fragua status y fragua validate lo dicen", () => {
    const p = trasLaPrimera("done");
    const estado = p.fragua("status");
    assert.match(estado.salida, /fragua step plan/);
    assert.match(estado.salida, /alfa/);
    const validar = p.fragua("validate");
    assert.notEqual(validar.codigo, 0, validar.salida);
    assert.match(validar.salida, /beta/);
  });
});

describe("002: lo de la anterior no sirve para la nueva", () => {
  test("CA-002: plan, evidencia y tareas cerradas de la anterior no abren ni cierran la nueva", () => {
    const p = trasLaPrimera("done");
    // Lo que deja la primera: sus pruebas en rojo y en verde, una lista común cerrada y el motor con T001 completada
    p.cambiar({ especificacion_activa: "alfa" });
    p.comprobado("falla");
    p.comprobado("pasa");
    p.suceso("T001");
    p.escribir(".sdd/estado-tareas.json", JSON.stringify({ tareas: { T001: { estado: "completada" } } }));
    p.cambiar({ especificacion_activa: "beta" });
    p.aprobar("beta");
    assert.equal(p.fragua("step", "plan").codigo, 0);

    const sinPlan = p.fragua("step", "tasks");
    assert.notEqual(sinPlan.codigo, 0, "el plan de la anterior no vale");
    p.escribir(".sdd/especificaciones/beta/plan.md", PLAN);
    p.escribir(".sdd/especificaciones/beta/.estado-tareas.json", JSON.stringify({ tareas: { T001: { estado: "pendiente" } } }));
    assert.equal(p.fragua("step", "tasks").codigo, 0);

    const sinRojo = p.fragua("step", "code");
    assert.notEqual(sinRojo.codigo, 0, "la prueba en rojo de la anterior no vale");
    assert.match(sinRojo.salida, /otra especificación/);
    p.comprobado("falla");
    assert.equal(p.fragua("step", "code").codigo, 0);

    p.comprobado("pasa");
    const abierta = p.fragua("step", "done");
    assert.notEqual(abierta.codigo, 0, "las tareas cerradas con la anterior no cierran las de la nueva");
    assert.match(abierta.salida, /T001/);
    p.suceso("T001");
    const cierre = p.fragua("step", "done");
    assert.equal(cierre.codigo, 0, cierre.salida);
  });

  test("CA-002-02: una constancia anterior al ciclo no sirve, ni siquiera para la misma especificación", () => {
    const p = trasLaPrimera("done", { especificacion_activa: "alfa" });
    p.comprobado("falla");
    const forzado = p.fragua("step", "plan", "--force", "--motivo", "se rehace el trabajo de la misma especificación");
    assert.equal(forzado.codigo, 0, forzado.salida);
    assert.equal(p.fragua("step", "tasks").codigo, 0);
    const vieja = p.fragua("step", "code");
    assert.notEqual(vieja.codigo, 0, vieja.salida);
    assert.match(vieja.salida, /anterior a que empezara el ciclo/);
    p.comprobado("falla");
    assert.equal(p.fragua("step", "code").codigo, 0);
  });

  test("CA-002-03: sin lista propia, la lista común no cierra con lo que anotó la anterior", () => {
    const p = trasLaPrimera("done");
    p.suceso("T001");
    p.aprobar("beta");
    assert.equal(p.fragua("step", "plan").codigo, 0);
    p.escribir(".sdd/especificaciones/beta/plan.md", PLAN);
    p.escribir(".sdd/estado-tareas.json", JSON.stringify({ tareas: [{ id: "T001", agente: "tester", prompt: "algo" }] }));
    assert.equal(p.fragua("step", "tasks").codigo, 0);
    p.comprobado("falla");
    assert.equal(p.fragua("step", "code").codigo, 0);
    p.comprobado("pasa");
    const r = p.fragua("step", "done");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /T001/);
  });
});

describe("003: reiniciar y los mensajes", () => {
  test("CA-003-01: tras reiniciar, registrar la especificación y aprobarla permite planificar", () => {
    const p = trasLaPrimera("done");
    const r = p.fragua("reset", "--force");
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(p.estado().pipeline_step, "idea");
    assert.match(r.salida, /sdd\.especificar/);
    // Lo que anota la orden de especificar
    p.cambiar({ fase_actual: "especificacion", especificacion_activa: "beta" });
    p.aprobar("beta");
    const plan = p.fragua("step", "plan");
    assert.equal(plan.codigo, 0, plan.salida);
    assert.equal(p.estado().spec_del_ciclo, "beta");
    assert.ok(p.estado().ciclo_desde);
  });

  test("CA-003-01: reiniciar no deja pasar por una fase posterior que hubiera anotada", () => {
    const p = trasLaPrimera("done", { fase_actual: "implementacion_completa" });
    assert.equal(p.fragua("reset", "--force").codigo, 0);
    assert.equal(p.estado().fase_actual, undefined);
    p.cambiar({ fase_actual: "implementacion_completa" });
    assert.match(p.fragua("status").salida, /Paso 1 de 5/);
    assert.match(p.fragua("status", "--detalle").salida, /Paso actual:\s+idea/);
  });

  test("CA-003-02: un rechazo no propone forzar lo que no se puede forzar", () => {
    const p = proyecto({ pipeline_step: "idea" });
    const r = p.fragua("step", "done", "--detalle");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /Transición inválida/);
    assert.doesNotMatch(r.salida, /--force/);
    assert.doesNotMatch(p.fragua("step", "done").salida, /--force|Transición/);
  });

  test("CA-003-03: con el trabajo cerrado, el estado dice cómo empezar otra", () => {
    const p = trasLaPrimera("done", { especificacion_activa: "alfa" });
    const r = p.fragua("status");
    assert.equal(r.codigo, 0, r.salida);
    // Ruta guiada: la misma puerta de siempre, dicho que es para otra idea. La técnica conserva la receta completa
    assert.match(r.salida, /Siguiente paso: \/forge[\s\S]*otra idea: esta ya está cerrada[\s\S]*una sola vez/);
    p.escribir(".sdd/sdd.config.yaml", "ruta: tecnico\n");
    const tecnico = p.fragua("status").salida;
    assert.match(tecnico, /sdd\.especificar/);
    assert.match(tecnico, /fragua aprobar spec/);
    assert.match(tecnico, /fragua step plan/);
  });
});

// ─── El ciclo verificado, dos veces ──────────────────────────────────────────

const json = (/** @type {unknown} */ o) => "```json\n" + JSON.stringify(o) + "\n```";
const uso = { inputTokens: 100, outputTokens: 20 };
const PRUEBA_RESTA = "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\n\nconst { resta } = await import('../src/resta.js');\n\ntest('resta dos números', () => { assert.equal(resta(5, 3), 2); });\n";
const RESTA = "export function resta(a, b) {\n  return a - b;\n}\n";

describe("004: la segunda especificación se construye y se cierra con el ciclo", () => {
  test("CA-001-04 y CA-004-02: con la etapa de la anterior el ciclo no arranca; al abrir la nueva, ejecuta sus tareas aunque se llamen igual", async () => {
    const e = escenario({ mutacion: "no" });
    const env = { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home };
    const ruta = join(e.dir, ".sdd", "estado.json");
    const estado = () => JSON.parse(readFileSync(ruta, "utf8"));
    const cambiar = (/** @type {Record<string, unknown>} */ c) => writeFileSync(ruta, JSON.stringify({ ...estado(), ...c }));
    const especificar = (/** @type {string} */ id, /** @type {string} */ texto) => {
      mkdirSync(join(e.dir, ".sdd", "especificaciones", id), { recursive: true });
      writeFileSync(join(e.dir, ".sdd", "especificaciones", id, "spec.md"), `---\nid: ${id}\nestado: borrador\npruebas_en: equipo\n---\n\n# ${texto}\n`);
      writeFileSync(join(e.dir, ".sdd", "especificaciones", id, "plan.md"), PLAN);
    };
    const orden = (/** @type {string[]} */ ...args) => ejecutar(e, args, { real: true, env: { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" } });
    const bien = async (/** @type {string[]} */ ...args) => { const r = await orden(...args); assert.equal(r.codigo, 0, `${args.join(" ")}\n${r.salida}`); return r; };

    especificar("s1", "sumar");
    cambiar({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true });
    aprobarSpecDePrueba(e.dir, env);
    await bien("step", "plan");
    await bien("step", "tasks");
    await bien("run", "--tasks", "tareas.json");
    await bien("step", "done");

    especificar("s2", "restar");
    cambiar({ spec_activa: "s2" });
    writeFileSync(join(e.dir, "tareas.json"), JSON.stringify([{ id: "T1", agente: "desarrollador-backend", prompt: "Implementa resta(a, b) en src/resta.js" }]));
    writeFileSync(e.guion, JSON.stringify({ registro: e.llamadas, completar: [
      { si: "Descompón la tarea en pasos pequeños", salida: json({ pasos: ["escribir resta"], archivosObjetivo: ["src/resta.js"] }), ...uso },
      { si: "Escribe las pruebas automáticas de esta tarea ANTES", salida: json({ archivos: [{ ruta: "tests/resta.test.js", contenido: PRUEBA_RESTA }] }), ...uso },
      { si: "Implementa lo necesario para que las pruebas dadas pasen", salida: json({ archivos: [{ ruta: "src/resta.js", contenido: RESTA }] }), ...uso },
    ] }));
    aprobarSpecDePrueba(e.dir, env);

    const antes = lineas(e.llamadas).length;
    const ajeno = await orden("run", "--tasks", "tareas.json");
    assert.notEqual(ajeno.codigo, 0, ajeno.salida);
    assert.match(ajeno.salida, /fragua step plan/);
    assert.equal(lineas(e.llamadas).length, antes, "no se llama a ningún modelo");
    const retomar = await orden("resume");
    assert.notEqual(retomar.codigo, 0, retomar.salida);
    assert.match(retomar.salida, /fragua step plan/);

    await bien("step", "plan");
    await bien("step", "tasks");
    const segunda = await bien("run", "--tasks", "tareas.json");
    assert.match(segunda.salida, /1 tareas/);
    assert.ok(existsSync(join(e.dir, "src", "resta.js")), segunda.salida);
    await bien("step", "done");
    assert.equal(estado().spec_del_ciclo, "s2");
    assert.equal(estado().avances_forzados, undefined, "nada se forzó");
  });
});
