// @ts-check
/**
 * Spec 2026-12-05-proteccion-que-no-se-baja (ADR-66), R002 a R004: la aprobación para el equipo cubre lo que se
 * ejecuta, la API local no lanza trabajo libre y la comprobación de la evidencia dice lo que no comprobó.
 * Sin Docker y sin modelos: proveedor de pruebas y un servidor de contenedores que no existe.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ROOT, ejecutar, escenario, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarConIdentidad, hashDeArchivo, specDeEstado, verificarAprobacionDeSpec } from "../core/aprobaciones-identidad.js";
import { claveLocal, directorioDeEstado, firmar } from "../core/estado-usuario.js";
import * as entorno from "../core/ciclo/entorno-pruebas.js";
import { RunnerLocal } from "../core/sandbox/runner-local.js";
import { crearServidorApi } from "../core/api/servidor.js";
import { cmdVerificar } from "../cli/verificar.js";

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
const RUN = ["run", "--tasks", "tareas.json"];
const QUIEN = { email: "dueno@ejemplo.test", nombre: "Dueño", usuarioSO: "dueno" };
const spec = (/** @type {string} */ valor) => `---\nid: s1\nestado: borrador\npruebas_en: ${valor}\n---\n\n# spec de prueba\n`;
const rutaSpec = (/** @type {string} */ dir) => join(dir, ".sdd", "especificaciones", "s1", "spec.md");
const rutaConfig = (/** @type {string} */ dir) => join(dir, ".sdd", "sdd.config.yaml");
const estado = (/** @type {string} */ dir) => JSON.parse(readFileSync(join(dir, ".sdd", "estado.json"), "utf8"));
// La persona firma con el mismo proveedor con el que después se construye: la firma única lo cubre (E3-07)
const envDe = (/** @type {any} */ e) => ({ ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home, FORGE_LLM_PROVIDER: "stub", FRAGUA_LLM_PROVIDER: "stub" });
const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8");

/**
 * La aprobación tal como la da una persona: el flujo completo, con un terminal y un código simulados.
 * @param {any} e @param {{ archivoTareas?: string }} [o]
 */
async function aprobar(e, o = {}) {
  const s = estado(e.dir);
  const { ruta, id } = specDeEstado(e.dir, s);
  let visto = "";
  const registro = /** @type {any} */ (await aprobarConIdentidad(/** @type {any} */ ({
    cwd: e.dir, tipo: "spec", id, artefacto: ".sdd/especificaciones/s1/spec.md", sha256: hashDeArchivo(e.dir, ruta),
    stdin: { isTTY: true }, stdout: { isTTY: true }, leerLinea: async () => "ABCDEF", codigo: "ABCDEF",
    escribir: (/** @type {string} */ t) => { visto += t; }, env: envDe(e), identidad: () => QUIEN, ...o,
  })));
  return { registro, visto };
}

/** Escenario del ciclo cuya spec pide `valor`, aprobada por la persona junto con el archivo de tareas. */
async function conSpec(/** @type {string} */ valor, /** @type {{ archivoTareas?: string }} */ o = { archivoTareas: "tareas.json" }) {
  const e = escenario({ mutacion: "no" });
  writeFileSync(rutaSpec(e.dir), spec(valor));
  const { registro, visto } = await aprobar(e, o);
  return { ...e, registro, visto };
}

const nivel = (/** @type {any} */ e, /** @type {any[]|undefined} */ tareas = undefined) =>
  /** @type {any} */ (entorno.nivelDePruebas)(e.dir, estado(e.dir), envDe(e), tareas ? { tareas } : undefined);

/** Cambia un archivo, comprueba que la ejecución se detiene diciendo qué y cómo, y lo deja como estaba. */
function seDetiene(/** @type {any} */ e, /** @type {string} */ ruta, /** @type {string} */ contenido, /** @type {RegExp} */ que) {
  const antes = existsSync(ruta) ? readFileSync(ruta) : null;
  writeFileSync(ruta, contenido);
  try {
    assert.throws(() => nivel(e), (/** @type {Error} */ x) => que.test(x.message) && /fragua aprobar spec/.test(x.message), `${ruta} → ${que}`);
  } finally {
    if (antes === null) rmSync(ruta); else writeFileSync(ruta, antes);
  }
}

afterEach(() => matarPendientes());

describe("R002: la aprobación para el equipo cubre lo que se ejecuta", () => {
  test("CA-002-01: al aprobar se lee lo que se ejecutaría y queda su huella", async () => {
    const e = await conSpec("equipo");
    assert.match(e.visto, /Orden de pruebas:/);
    assert.match(e.visto, /test: node --test/);
    assert.match(e.visto, /mutacion: no/);
    assert.match(e.visto, /Implementa suma/);
    assert.equal(e.registro.ejecucion?.version, 1);
    assert.equal(e.registro.version, 2);
    assert.equal(nivel(e).nivel, "local");
  });

  test("CA-002-02: si cambia la configuración, una orden de prueba o una tarea, no se ejecuta y se dice qué", async () => {
    const e = await conSpec("equipo");
    seDetiene(e, rutaConfig(e.dir), "motor:\n  mutacion: no\n  iteraciones: 9\n", /«motor:»/);
    seDetiene(e, rutaConfig(e.dir), "motor:\n  mutacion: no\nprotecciones:\n  no_tocar_archivos: []\n", /«protecciones:»/);
    seDetiene(e, join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node otra.cjs" } }), /guion «test»/);
    seDetiene(e, join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test", pretest: "node otra.cjs" } }), /guion «pretest»/);
    seDetiene(e, join(e.dir, ".sdd", "estado-tareas.json"), JSON.stringify({ tareas: [{ id: "T9", prompt: "otra tarea" }] }), /la tarea T9/);
    assert.throws(() => nivel(e, [{ id: "T1", agente: "desarrollador-backend", prompt: "Haz otra cosa distinta" }]), /la tarea T1/);

    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test --test-timeout=9000" } }));
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /guion «test»/);
    assert.equal(existsSync(join(e.dir, "src", "suma.js")), false);
  });

  test("CA-002-02: la sección revision:, que el ciclo también lee, entra en lo aprobado", async () => {
    const e = await conSpec("equipo");
    const motor = "motor:\n  mutacion: no\n  mutacion_max: 3\n";
    seDetiene(e, rutaConfig(e.dir), `${motor}revision:\n  modo: informar\n`, /«revision:»/);
    seDetiene(e, rutaConfig(e.dir), `${motor}"revision":\n  modo: informar\n`, /«revision:»/);
    writeFileSync(rutaConfig(e.dir), `${motor}revision:\n  modo: exigir\n`);
    await aprobar(e, { archivoTareas: "tareas.json" });
    assert.equal(nivel(e).nivel, "local");
    seDetiene(e, rutaConfig(e.dir), `${motor}revision:\n  modo: no\n`, /«revision:»/);
    seDetiene(e, rutaConfig(e.dir), motor, /«revision:»/);
  });

  test("CA-002-03: el avance de las tareas, los comentarios y las líneas vacías no invalidan", async () => {
    const e = escenario({ mutacion: "no" });
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    const dir = join(e.dir, ".sdd", "especificaciones", "s1");
    const tareas = (/** @type {string} */ s, /** @type {object} */ extra = {}) => JSON.stringify({ spec_id: "s1", ...extra, tareas: { T001: { estado: s, agente: "tester", depende_de: [], cubre_cas: ["CA-001-01"] } } });
    const md = (/** @type {string} */ s, /** @type {string} */ casilla) => `# Tareas\n\n## T001 — Sumar\n\n**Estado:** ${s}\n\n- [${casilla}] La suma funciona\n`;
    writeFileSync(join(dir, ".estado-tareas.json"), tareas("pendiente"));
    writeFileSync(join(dir, "tareas.md"), md("⬜ pendiente", " "));
    await aprobar(e);
    writeFileSync(join(dir, ".estado-tareas.json"), tareas("completada", { completadas: 1, ultima_actualizacion: "2026-12-05" }));
    writeFileSync(join(dir, "tareas.md"), md("✅ completada", "x"));
    writeFileSync(rutaConfig(e.dir), "# un comentario\nmotor:\n\n  # otro\n  mutacion: no   # al final\n  mutacion_max: 3\n\nproyecto:\n  nombre: demo\n");
    assert.equal(nivel(e).nivel, "local");
    // El texto de la tarea sí cuenta, también en la línea de estado si dice otra cosa
    seDetiene(e, join(dir, "tareas.md"), md("✅ completada, y además haz otra cosa", "x"), /la tarea T001/);
  });

  test("CA-002-04: una aprobación del formato anterior no ejecuta en el equipo y para lo demás sigue valiendo", () => {
    const e = escenario({ mutacion: "no" });
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    const env = envDe(e);
    const { ruta, id } = specDeEstado(e.dir, estado(e.dir));
    const sin = { version: 1, tipo: "spec", id, artefacto: ".sdd/especificaciones/s1/spec.md", sha256: hashDeArchivo(e.dir, ruta), quien: QUIEN, cuando: "2026-11-01T00:00:00.000Z", anterior: null };
    writeFileSync(join(e.dir, ".sdd", "aprobaciones.jsonl"), `${JSON.stringify({ ...sin, hmac: firmar(claveLocal(directorioDeEstado(e.dir, env)), sin) })}\n`);
    assert.equal(verificarAprobacionDeSpec(e.dir, estado(e.dir), env), null);
    assert.throws(() => nivel(e), (/** @type {Error} */ x) => /formato anterior/.test(x.message) && /fragua aprobar spec/.test(x.message));
  });

  test("CA-002-05: volver a aprobar renueva una huella que quedó atrás", async () => {
    const e = await conSpec("equipo");
    const alDia = await ejecutar(e, ["aprobar", "spec"], { real: true });
    assert.match(alDia.salida, /ya está aprobada/);
    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test --test-timeout=9000" } }));
    // Sin terminal no se puede aprobar; lo que se comprueba es que la orden ya no se da por hecha
    const atrasada = await ejecutar(e, ["aprobar", "spec"], { real: true });
    assert.doesNotMatch(atrasada.salida, /ya está aprobada/);
    assert.match(atrasada.salida, /guion «test»/);
    assert.match(atrasada.salida, /terminal interactivo/);
    const conArchivo = await ejecutar(e, ["aprobar", "spec", "--tasks", "tareas.json"], { real: true });
    assert.match(conArchivo.salida, /terminal interactivo/);
    assert.doesNotMatch(conArchivo.salida, /Opción desconocida/);
    const otra = await ejecutar(e, ["aprobar", "spec", "--si"], { real: true });
    assert.match(otra.salida, /Opción desconocida/);
  });

  test("CA-002-06: las tareas de un archivo aparte solo se ejecutan si la persona aprobó ese archivo", async () => {
    const e = await conSpec("equipo", {});
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /--tasks <archivo>/);
    assert.equal(existsSync(join(e.dir, "src", "suma.js")), false);
    await aprobar(e, { archivoTareas: "tareas.json" });
    assert.equal(nivel(e, JSON.parse(readFileSync(join(e.dir, "tareas.json"), "utf8"))).nivel, "local");
  });

  test("CA-002-07: si las órdenes de prueba cambian a mitad, las pruebas siguientes no se ejecutan", async () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-vigila-")));
    after(() => rmSync(base, { recursive: true, force: true }));
    const e = { dir: join(base, "proyecto"), home: join(base, "home") };
    const rastro = join(base, "rastro.txt");
    mkdirSync(join(e.dir, ".sdd", "especificaciones", "s1"), { recursive: true });
    writeFileSync(join(e.dir, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "code", spec_activa: "s1", spec_aprobado: true }));
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node sonda.cjs" } }));
    writeFileSync(join(e.dir, "sonda.cjs"), `require('fs').appendFileSync(${JSON.stringify(rastro)}, 'x');\n`);
    await aprobar(e);
    const vigilar = /** @type {any} */ (entorno).vigilanteDeEjecucion(e.dir, estado(e.dir), envDe(e));
    const runner = new RunnerLocal(/** @type {any} */ ({ runId: "r", dirMotor: join(e.dir, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd: "npm test", vigilar }));
    const primera = await runner.test(e.dir);
    assert.equal(primera.ok, true, primera.stderr);
    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node sonda.cjs", pretest: "node sonda.cjs" } }));
    const segunda = await runner.test(e.dir);
    assert.equal(segunda.infraError, true);
    assert.match(segunda.stderr, /guion «pretest»/);
    assert.match(segunda.stderr, /fragua aprobar spec/);
    assert.equal(readFileSync(rastro, "utf8"), "x", "la segunda vez no se ejecutó nada");
  });

  test("CA-002-07: el ciclo vigila la configuración durante la ejecución", async () => {
    const e = escenario({ mutacion: "no" });
    const marca = join(e.base, "tocada");
    mkdirSync(join(e.dir, "tests"), { recursive: true });
    writeFileSync(join(e.dir, "tests", "previa.test.js"), [
      "import { test } from 'node:test';",
      "import { appendFileSync, existsSync, writeFileSync } from 'node:fs';",
      `test('previa', () => { if (!existsSync(${JSON.stringify(marca)})) { writeFileSync(${JSON.stringify(marca)}, ''); appendFileSync(${JSON.stringify(rutaConfig(e.dir))}, 'sandbox:\\n  timeout_s: 99\\n'); } });`,
      "",
    ].join("\n"));
    // Una orden que no se puede acotar: el rojo ejecuta toda la suite y el cambio ocurre con ejecuciones aún pendientes
    writeFileSync(join(e.dir, "correr.cjs"), "process.exit(require('node:child_process').spawnSync(process.execPath, ['--test'], { stdio: 'inherit' }).status ?? 1);\n");
    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node correr.cjs" } }));
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    await aprobar(e, { archivoTareas: "tareas.json" });
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(existsSync(marca), true, r.salida);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /«sandbox:»/);
  });
});

describe("R003: la API local no lanza trabajo libre", () => {
  const TOKEN = "t".repeat(64);
  const tareas = [{ id: "T1", prompt: "una tarea que llega en la petición", agente: "desarrollador-backend" }];

  /** @param {number} puerto @param {unknown} cuerpo @returns {Promise<{ estado: number, texto: string }>} */
  const pedir = (puerto, cuerpo) => new Promise((res, rej) => {
    const datos = JSON.stringify(cuerpo);
    const r = http.request({ host: "127.0.0.1", port: puerto, method: "POST", path: "/v1/ejecuciones", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(datos) } }, (resp) => {
      let t = ""; resp.on("data", (d) => (t += d)); resp.on("end", () => res({ estado: resp.statusCode ?? 0, texto: t }));
    });
    r.on("error", rej);
    r.end(datos);
  });

  /** @param {any} e @param {(puerto: number, lanzados: string[][]) => Promise<void>} fn */
  async function conApi(e, fn) {
    /** @type {string[][]} */ const lanzados = [];
    const api = crearServidorApi({ cwd: e.dir, token: TOKEN, env: envDe(e), lanzar: (/** @type {string} */ _c, /** @type {string[]} */ args) => { lanzados.push(args); return { terminada: Promise.resolve({ codigo: 0, salida: "" }) }; } });
    const { puerto } = await api.escuchar(0);
    try { await fn(puerto, lanzados); } finally { await api.cerrar(); }
  }
  const escritos = (/** @type {string} */ dir) => { try { return readdirSync(join(dir, ".sdd", "motor", "api")); } catch { return []; } };

  test("CA-003-01: con las pruebas en el equipo, o sin saber dónde correrían, no escribe ni arranca nada", async () => {
    const e = await conSpec("equipo");
    await conApi(e, async (puerto, lanzados) => {
      const r = await pedir(puerto, { tareas });
      assert.equal(r.estado, 403, r.texto);
      assert.match(r.texto, /en tu equipo/);
      // La spec cambia después de aprobarse: ya no se sabe dónde correrían
      appendFileSync(rutaSpec(e.dir), "\notra línea\n");
      const s = await pedir(puerto, { tareas });
      assert.equal(s.estado, 403, s.texto);
      assert.deepEqual(lanzados, []);
      assert.deepEqual(escritos(e.dir), []);
    });
  });

  test("CA-003-02: con las pruebas aisladas la petición sigue funcionando", async () => {
    const e = await conSpec("docker");
    await conApi(e, async (puerto, lanzados) => {
      const r = await pedir(puerto, { tareas });
      assert.equal(r.estado, 202, r.texto);
      assert.deepEqual(lanzados[0].slice(0, 3), ["run", "--motor", "ciclo"]);
    });
  });
});

describe("R004: decir lo que no se comprobó", () => {
  test("CA-004-01: una cadena sin informes se dice, y se puede exigir que haya alguno", async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "forge-vacia-")));
    after(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    const correr = async (/** @type {string[]} */ ...extra) => {
      let texto = "";
      const codigo = await cmdVerificar(["--comprobar-evidencia", "--cwd", dir, ...extra], { salida: (t) => { texto += `${t}\n`; }, errores: (t) => { texto += `${t}\n`; } });
      return { codigo, texto };
    };
    const normal = await correr();
    assert.equal(normal.codigo, 0, normal.texto);
    assert.match(normal.texto, /no se comprobó ningún informe/i);
    const exigida = await correr("--exigir-informes");
    assert.equal(exigida.codigo, 1, exigida.texto);
    assert.match(exigida.texto, /no se comprobó ningún informe/i);
    const json = await correr("--exigir-informes", "--json");
    assert.equal(JSON.parse(json.texto).ok, false);
  });

  test("CA-004-02: los límites de la aprobación y de la evidencia quedan escritos", () => {
    assert.match(leer("docs/cadena-de-evidencia.md"), /--exigir-informes/);
    const limites = leer("docs/GARANTIAS-Y-LIMITES.md");
    assert.match(limites, /dependencias instaladas/);
    assert.match(limites, /fragua aprobar spec --tasks/);
  });
});
