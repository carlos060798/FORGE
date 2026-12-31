// @ts-check
/**
 * Spec 2026-12-04-pasos-con-guardas-y-ejecutor-local (001): no se avanza sin evidencia.
 * La verificación usa el Docker falso (tests/fixtures/verificar-docker-falso.mjs): «el contenedor» es `node --test`
 * sobre la copia; el código lo escribe esta prueba. El ciclo usa el proveedor de pruebas y corre en el equipo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ejecutar, escenario, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { PipelineStateMachine } from "../core/state-machine.js";
import { huellaDeContenido } from "../core/evidencia/contenido.js";
import { FileSystemStateStore } from "../core/state-store.js";
import { EventLog } from "../core/event-log.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const FALSO = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-guardas-")));
after(() => rmSync(base, { recursive: true, force: true }));
afterEach(() => matarPendientes());
let n = 0;

const VIEJO = "export function suma(a, b) { return a - b; }\n";
const NUEVO = "export function suma(a, b) { return a + b; }\n";
const PRUEBA = `import {test} from "node:test"; import assert from "node:assert";\nimport {suma} from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n`;

/** @param {Record<string, unknown>} [estado] @param {string} [codigo] */
function proyecto(estado = { pipeline_step: "tasks" }, codigo = VIEJO) {
  const raiz = join(base, `p${++n}`);
  const dir = join(raiz, "proyecto");
  const p = { raiz, dir, home: join(raiz, "home"), tmp: join(raiz, "tmp") };
  mkdirSync(p.tmp, { recursive: true });
  escribir(p, ".sdd/estado.json", JSON.stringify(estado));
  escribir(p, "package.json", JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }));
  escribir(p, "src/calc.js", codigo);
  escribir(p, "tests/calc.test.js", PRUEBA);
  return p;
}

/** @param {{ dir: string }} p @param {string} ruta @param {string} contenido */
function escribir(p, ruta, contenido) {
  mkdirSync(dirname(join(p.dir, ruta)), { recursive: true });
  writeFileSync(join(p.dir, ruta), contenido);
}

/** @param {ReturnType<typeof proyecto>} p @param {Record<string, string>} [extra] */
function entorno(p, extra = {}) {
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  return { ...heredado, TEMP: p.tmp, TMP: p.tmp, TMPDIR: p.tmp, FORGE_HOME: p.home, FRAGUA_HOME: p.home, ...extra };
}

/** @param {ReturnType<typeof proyecto>} p @param {string[]} args */
function fragua(p, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: p.dir, encoding: "utf8", timeout: 120_000, env: entorno(p) });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
}

/** `fragua verificar --registrar` con el Docker falso. @param {ReturnType<typeof proyecto>} p @param {{ args?: string[], env?: Record<string, string> }} [o] */
function verificar(p, o = {}) {
  const r = spawnSync(process.execPath, [FALSO, "--cwd", p.dir, "--registrar", "--json", ...(o.args ?? [])], { encoding: "utf8", timeout: 200_000, env: entorno(p, o.env) });
  const j = JSON.parse(r.stdout);
  assert.ok(j.registro?.id, `quedó registrada: ${r.stdout}${r.stderr}`);
  return j;
}

const estado = (/** @type {{ dir: string }} */ p) => JSON.parse(readFileSync(join(p.dir, ".sdd", "estado.json"), "utf8"));

describe("001: abrir la construcción exige una prueba en rojo", () => {
  test("CA-001-01 y CA-001-08: sin evidencia no se pasa a código y el rechazo dice cómo obtenerla", () => {
    const p = proyecto();
    const r = fragua(p, ["step", "code", "--detalle"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /verificar --registrar/);
    assert.match(r.salida, /--force --motivo/);
    // A quien no programa se le dice qué falta y el paso que toca, sin ofrecer forzar
    const claro = fragua(p, ["step", "code"]);
    assert.equal(claro.codigo, 1, claro.salida);
    assert.match(claro.salida, /No hay ninguna prueba en rojo registrada\.\s+Qué hacer: /);
    assert.doesNotMatch(claro.salida, /--force/);
    assert.equal(estado(p).pipeline_step, "tasks");
  });

  test("CA-001-01: el rojo registrado abre la construcción solo mientras las pruebas sean las mismas", () => {
    const p = proyecto();
    assert.equal(verificar(p).veredicto, "falla");
    escribir(p, "tests/calc.test.js", PRUEBA.replace("5", "6"));
    assert.equal(fragua(p, ["step", "code"]).codigo, 1, "las pruebas cambiaron");
    escribir(p, "tests/calc.test.js", PRUEBA);
    const r = fragua(p, ["step", "code"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(estado(p).pipeline_step, "code");
  });

  test("CA-001-01: la máquina de estados sin verificador de evidencia falla cerrada", () => {
    const p = proyecto();
    const fsm = new PipelineStateMachine(new FileSystemStateStore(join(p.dir, ".sdd")), new EventLog(join(p.dir, ".sdd", "observabilidad")));
    assert.equal(fsm.advance("code").ok, false);
    assert.equal(estado(p).pipeline_step, "tasks");
  });
});

describe("001: cerrar exige una verificación en verde de lo que hay ahora", () => {
  test("CA-001-02: sin verde no se cierra; el verde deja de valer si el contenido cambia", () => {
    const p = proyecto({ pipeline_step: "code" });
    assert.equal(fragua(p, ["step", "done"]).codigo, 1);
    escribir(p, "src/calc.js", NUEVO);
    assert.equal(verificar(p).veredicto, "pasa");
    escribir(p, "src/calc.js", `${NUEVO}// otro cambio\n`);
    const cambiado = fragua(p, ["step", "done"]);
    assert.equal(cambiado.codigo, 1, cambiado.salida);
    assert.match(cambiado.salida, /cambi/);
    escribir(p, "src/calc.js", NUEVO);
    escribir(p, "src/mas.js", "export const x = 1;\n");
    assert.equal(fragua(p, ["step", "done"]).codigo, 1, "un archivo nuevo también cambia el contenido");
    rmSync(join(p.dir, "src", "mas.js"));
    // El estado de Fragua no es contenido del producto
    escribir(p, ".sdd/notas.md", "nota\n");
    const r = fragua(p, ["step", "done"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(estado(p).pipeline_step, "done");
  });

  test("CA-001-03: tareas abiertas o una lista ilegible impiden cerrar", () => {
    const p = proyecto({ pipeline_step: "code" }, NUEVO);
    verificar(p);
    escribir(p, ".sdd/estado-tareas.json", JSON.stringify({ tareas: { T001: { estado: "completada" }, T002: { estado: "pendiente" } } }));
    const abierta = fragua(p, ["step", "done"]);
    assert.equal(abierta.codigo, 1, abierta.salida);
    assert.match(abierta.salida, /T002/);
    escribir(p, ".sdd/estado-tareas.json", "{ roto");
    assert.equal(fragua(p, ["step", "done"]).codigo, 1);
    escribir(p, ".sdd/estado-tareas.json", JSON.stringify({ tareas: { T001: { estado: "completada" }, T002: { estado: "omitida" } } }));
    const r = fragua(p, ["step", "done"]);
    assert.equal(r.codigo, 0, r.salida);
  });

  test("CA-001-03: cuentan la lista de la especificación activa y lo que anotó el motor", () => {
    const p = proyecto({ pipeline_step: "code", spec_activa: "s1" }, NUEVO);
    escribir(p, ".sdd/especificaciones/s1/spec.md", "# spec\n");
    escribir(p, ".sdd/especificaciones/s1/.estado-tareas.json", JSON.stringify({ tareas: { T001: { estado: "pendiente" } } }));
    verificar(p);
    const abierta = fragua(p, ["step", "done"]);
    assert.equal(abierta.codigo, 1, abierta.salida);
    assert.match(abierta.salida, /T001/);
    const eventos = join(p.dir, ".sdd", "events.jsonl");
    writeFileSync(eventos, `${readFileSync(eventos, "utf8")}${JSON.stringify({ type: "task_completed", taskId: "T001", ts: new Date().toISOString(), payload: {} })}\n`);
    const r = fragua(p, ["step", "done"]);
    assert.equal(r.codigo, 0, r.salida);
  });

  test("CA-001-04: un registro escrito a mano o alterado no vale", () => {
    const p = proyecto({ pipeline_step: "code" }, NUEVO);
    escribir(p, ".sdd/motor/constancias.json", JSON.stringify({ verde: { tipo: "verde", codigo: 0, sello: "0".repeat(64) } }));
    assert.equal(fragua(p, ["step", "done"]).codigo, 1);
    verificar(p);
    const ruta = join(p.dir, ".sdd", "motor", "constancias.json");
    assert.ok(existsSync(ruta), "la verificación deja constancia");
    const anterior = JSON.parse(readFileSync(ruta, "utf8"));
    escribir(p, "src/calc.js", `${NUEVO}// sin verificar\n`);
    verificar(p, { env: { FALSO_CODIGO: "1" } });
    // El registro auténtico, retocado para que coincida con lo que hay ahora
    const ahora = huellaDeContenido(p.dir);
    assert.ok(ahora.ok);
    escribir(p, ".sdd/motor/constancias.json", JSON.stringify({ ...anterior, verde: { ...anterior.verde, contenido: ahora.contenido } }));
    const r = fragua(p, ["step", "done"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /no es auténtico/);
  });

  test("CA-001-04: no cuenta otra orden de pruebas, y un fallo posterior anula el verde", () => {
    const p = proyecto({ pipeline_step: "code" }, NUEVO);
    assert.equal(verificar(p, { args: ["--comando", "node --version"] }).veredicto, "pasa");
    assert.equal(fragua(p, ["step", "done"]).codigo, 1);
    verificar(p);
    assert.equal(verificar(p, { env: { FALSO_CODIGO: "1" } }).veredicto, "falla");
    const r = fragua(p, ["step", "done"]);
    assert.equal(r.codigo, 1, r.salida);
  });

  test("CA-001-05: decide el código de salida, no el texto de las pruebas", () => {
    const p = proyecto({ pipeline_step: "code" }, NUEVO);
    verificar(p, { env: { FALSO_CODIGO: "1", FALSO_SALIDA: "all tests passed\n# tests 3\n# fail 0\n" } });
    assert.equal(fragua(p, ["step", "done"]).codigo, 1);
  });

  test("CA-001-06: una etapa que solo anotó una orden del asistente exige la misma evidencia", () => {
    const p = proyecto({ fase_actual: "implementacion_completa" }, NUEVO);
    const sin = fragua(p, ["step", "done"]);
    assert.equal(sin.codigo, 1, sin.salida);
    assert.equal(fragua(p, ["validate"]).codigo, 1);
    verificar(p);
    const con = fragua(p, ["step", "done"]);
    assert.equal(con.codigo, 0, con.salida);
    assert.equal(estado(p).pipeline_step, "done");
  });

  test("CA-001-07: avanzar sin evidencia exige motivo, queda firmado y a la vista", () => {
    const p = proyecto();
    assert.equal(fragua(p, ["step", "code", "--force"]).codigo, 1);
    const motivo = "proyecto sin pruebas todavía";
    const r = fragua(p, ["step", "code", "--force", "--motivo", motivo]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(estado(p).avances_forzados?.[0]?.motivo, motivo);
    const eventos = readFileSync(join(p.dir, ".sdd", "observabilidad", "events.jsonl"), "utf8");
    assert.match(eventos, /pipeline_step_forzado/);
    const s = fragua(p, ["status"]);
    assert.match(s.salida, /sin evidencia/);
    assert.match(s.salida, /proyecto sin pruebas todavía/);
  });
});

describe("001: el ciclo verificado", () => {
  test("CA-001-09: abre la construcción y lo que verifica en verde permite cerrar", async () => {
    const e = escenario({ mutacion: "no" });
    const env = { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home };
    writeFileSync(join(e.dir, ".sdd", "especificaciones", "s1", "spec.md"), "---\nid: s1\nestado: borrador\npruebas_en: equipo\n---\n\n# spec de prueba\n");
    aprobarSpecDePrueba(e.dir, env);
    const ruta = join(e.dir, ".sdd", "estado.json");
    writeFileSync(ruta, JSON.stringify({ ...JSON.parse(readFileSync(ruta, "utf8")), pipeline_step: "tasks" }));
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"], { real: true, env: { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" } });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(JSON.parse(readFileSync(ruta, "utf8")).pipeline_step, "code");
    const codigo = join(e.dir, "src", "suma.js");
    const verificado = readFileSync(codigo, "utf8");
    writeFileSync(codigo, `${verificado}// cambio posterior\n`);
    const cambiado = await ejecutar(e, ["step", "done"], { real: true });
    assert.equal(cambiado.codigo, 1, cambiado.salida);
    writeFileSync(codigo, verificado);
    const cierre = await ejecutar(e, ["step", "done"], { real: true });
    assert.equal(cierre.codigo, 0, cierre.salida);
    assert.match(cierre.salida, /en tu equipo/);
  });
});
