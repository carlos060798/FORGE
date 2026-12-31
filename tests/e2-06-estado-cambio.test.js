// @ts-check
/**
 * E2-06 y J-05 (plan Fragua 2.0): el objeto `estado-cambio`, un solo siguiente paso, «Paso N de 5» y la ayuda corta.
 * Proyectos temporales con FRAGUA_HOME aparte; sin red, sin modelo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { validar } from "../core/contrato/validar.js";
import { estadoCambio, PASOS } from "../core/estado-local.js";
import { aprobarSpecDePrueba, usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const ESQUEMA = JSON.parse(readFileSync(join(ROOT, "docs", "contrato", "estado-cambio.schema.json"), "utf8"));

/** @type {string[]} */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** @param {Record<string, any>|null} estado @param {{ spec?: string|null, config?: string, sdd?: boolean }} [o] */
function proyecto(estado, o = {}) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-cambio-")));
  creadas.push(d);
  if (o.sdd === false) return d;
  mkdirSync(join(d, ".sdd", "especificaciones", "s1"), { recursive: true });
  if (estado !== null) writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify(estado));
  if (o.spec) writeFileSync(join(d, ".sdd", "especificaciones", "s1", "spec.md"), o.spec);
  if (o.config) writeFileSync(join(d, ".sdd", "sdd.config.yaml"), o.config);
  return d;
}
/** El objeto, validado contra el contrato. @param {string} cwd */
async function cambio(cwd) {
  const e = await estadoCambio(cwd);
  assert.deepEqual(validar(ESQUEMA, JSON.parse(JSON.stringify(e))), [], JSON.stringify(e));
  return e;
}
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 180_000, env: { ...process.env, NO_COLOR: "1", FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "" } });
  return { codigo: r.status, salida: r.stdout ?? "", todo: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}
const SPEC = "---\nid: s1\n---\n\n# spec\n\nSumar dos números.\n";

describe("E2-06: estado-cambio", () => {
  test("sin .sdd el siguiente paso es instalar", async () => {
    const e = await cambio(proyecto(null, { sdd: false }));
    assert.equal(e.lectura, "sin_proyecto");
    assert.equal(e.paso, null);
    assert.deepEqual([e.siguiente.actor, e.siguiente.orden], ["persona", "fragua init"]);
  });

  test("proyecto recién iniciado: paso 1 de 5 y la primera orden de su ruta, con la forma de la herramienta instalada", async () => {
    const e = await cambio(proyecto(null));
    assert.deepEqual([e.paso?.numero, e.paso?.total, e.paso?.id], [1, 5, "idea"]);
    assert.deepEqual([e.siguiente.actor, e.siguiente.orden], ["asistente", "/forge"]);
    const codex = await cambio(proyecto(null, { config: "instalacion:\n  integracion: \"codex\"\n" }));
    assert.equal(codex.siguiente.orden, "$forge");
    const tecnico = await cambio(proyecto(null, { config: "ruta: tecnico\n" }));
    assert.equal(tecnico.siguiente.orden, "/sdd.especificar");
  });

  test("los nueve pasos internos se ven como cinco", async () => {
    const esperado = { idea: 1, discovery: 1, ir: 2, design: 2, spec: 2, plan: 3, tasks: 3, code: 4, done: 5 };
    assert.equal(PASOS.length, 5);
    for (const [interno, numero] of Object.entries(esperado)) {
      const e = await cambio(proyecto({ pipeline_step: interno }));
      assert.equal(e.paso?.numero, numero, interno);
      assert.equal(e.paso?.interno, interno);
      assert.equal(e.pasos.length, 5);
    }
  });

  test("una aprobación sin registro firmado no acredita nada", async () => {
    const d = proyecto({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true }, { spec: SPEC });
    const sin = await cambio(d);
    assert.equal(sin.aprobacion.estado, "sin_aprobacion");
    assert.match(String(sin.aprobacion.huella), /^[0-9a-f]{64}$/);
    assert.deepEqual([sin.siguiente.actor, sin.siguiente.orden, sin.siguiente.donde], ["persona", "fragua aprobar spec", "terminal"]);

    aprobarSpecDePrueba(d);
    const con = await cambio(d);
    assert.equal(con.aprobacion.estado, "vigente");
    assert.equal(con.aprobacion.huellaAprobada, con.aprobacion.huella);
    assert.equal(con.siguiente.orden, "fragua step plan");

    writeFileSync(join(d, ".sdd", "especificaciones", "s1", "spec.md"), SPEC + "\nOtra cosa.\n");
    const cambiada = await cambio(d);
    assert.equal(cambiada.aprobacion.estado, "desactualizada");
    assert.notEqual(cambiada.aprobacion.huella, cambiada.aprobacion.huellaAprobada);
    assert.equal(cambiada.siguiente.orden, "fragua aprobar spec");
  });

  test("un avance forzado no sale como completado", async () => {
    const forzado = { from: "tasks", to: "done", motivo: "x".repeat(20), cuando: "2026-01-01T00:00:00.000Z" };
    const d = proyecto({ pipeline_step: "done", spec_activa: "s1", avances_forzados: [forzado] }, { spec: SPEC });
    aprobarSpecDePrueba(d);
    const e = await cambio(d);
    assert.equal(e.completado, false);
    assert.deepEqual(e.forzados, [{ de: "tasks", a: "done", cuando: forzado.cuando }]);
    assert.equal(e.siguiente.orden, "fragua verificar --registrar");
    const s = fragua(d, ["status"]);
    assert.doesNotMatch(s.salida, /Pipeline completado/);
    assert.match(s.salida, /no cuenta como completado/);
  });

  test("estado ilegible: lo dice y no inventa un paso", async () => {
    const d = proyecto(null);
    writeFileSync(join(d, ".sdd", "estado.json"), "{roto");
    const e = await cambio(d);
    assert.equal(e.lectura, "ilegible");
    assert.equal(e.paso, null);
    assert.equal(e.siguiente.actor, "persona");
  });

  test("lo que viene del archivo no acaba en la orden ni arrastra caracteres de control", async () => {
    const e = await cambio(proyecto({ pipeline_step: "spec", spec_activa: "a\u001b[31m\nrm -rf /" }));
    assert.doesNotMatch(String(e.cambio), /[\u0000-\u001f]/);
    assert.doesNotMatch(e.siguiente.orden + e.siguiente.texto, /rm -rf/);
  });

  test("consultar no escribe en el proyecto", async () => {
    const d = proyecto(null);
    await cambio(d);
    fragua(d, ["status", "--json"]);
    assert.equal(existsSync(join(d, ".sdd", "estado.json")), false);
    assert.equal(existsSync(join(d, ".sdd", "observabilidad")), false);
  });
});

// ─── CLI ─────────────────────────────────────────────────────────────────────

describe("E2-06 y J-05: lo que se lee en la terminal", () => {
  test("`fragua` sin argumentos dice un solo siguiente paso, en pocas líneas", () => {
    const r = fragua(proyecto(null), []);
    assert.equal(r.codigo, 0, r.todo);
    assert.equal(r.salida.match(/Siguiente paso/g)?.length, 1, r.salida);
    assert.match(r.salida, /Paso 1 de 5 — Idea/);
    assert.match(r.salida, /\/forge/);
    assert.ok(r.salida.trim().split("\n").length <= 8, r.salida);
    assert.match(fragua(proyecto(null, { sdd: false }), []).salida, /fragua init/);
  });

  test("status: «Paso N de 5», sin porcentajes", () => {
    const r = fragua(proyecto({ pipeline_step: "tasks" }), ["status"]);
    assert.match(r.salida, /Paso 3 de 5 — Preparar/);
    assert.doesNotMatch(r.salida, /%/);
    assert.equal(r.salida.match(/Siguiente paso/g)?.length, 1, r.salida);
  });

  for (const ruta of ["guiado", "tecnico"]) {
    test(`la ayuda corta (${ruta}) cabe en 25 líneas`, () => {
      const r = fragua(proyecto(null, { config: `ruta: ${ruta}\n` }), ["--help"]);
      assert.equal(r.codigo, 0, r.todo);
      const lineas = r.salida.replace(/\n+$/, "").split("\n");
      assert.ok(lineas.length <= 25, `${lineas.length} líneas:\n${r.salida}`);
      assert.match(r.salida, /fragua ayuda --todo/);
      assert.doesNotMatch(r.salida, /fragua (export|import|ui|reset)\b|--force/);
    });
  }

  test("la ayuda completa aparte sigue listando todo", () => {
    for (const args of [["ayuda", "--todo"], ["--help", "--todo"], ["help", "todo"]]) {
      const r = fragua(proyecto(null), args);
      for (const o of ["export", "import", "ui", "reset", "probar-modelo", "mcp", "status [--json]"]) assert.ok(r.salida.includes(`fragua ${o}`), `${args.join(" ")}: falta ${o}`);
    }
  });
});
