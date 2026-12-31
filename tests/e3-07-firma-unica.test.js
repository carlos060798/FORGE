// @ts-check
/**
 * E3-07 (con D2-06 y D2-B8): una sola firma al final de la preparación. Cubre especificación, plan, tareas, dónde corren
 * las pruebas, proveedor, tope, aislamiento, constitución y archivos de diseño, y obliga también con Docker.
 * La firma se hace como en el resto del repositorio: el flujo completo con terminal y código inyectados. Sin Docker
 * y sin modelos.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { ejecutar, escenario, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarConIdentidad, hashDeArchivo, specDeEstado } from "../core/aprobaciones-identidad.js";
import { claveLocal, directorioDeEstado, firmar } from "../core/estado-usuario.js";
import * as entorno from "../core/ciclo/entorno-pruebas.js";

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
const QUIEN = { email: "dueno@ejemplo.test", nombre: "Dueño", usuarioSO: "dueno" };
const SPEC = (/** @type {string} */ valor) => `---\nid: s1\nestado: borrador\npruebas_en: ${valor}\n---\n\n# spec de prueba\n`;
const PLAN = "# Plan\n\nSe escribe `src/suma.js` con dos funciones.\n";
const CONSTITUCION = "# Constitución\n\nSin dependencias.\n";

const estado = (/** @type {any} */ e) => JSON.parse(readFileSync(join(e.dir, ".sdd", "estado.json"), "utf8"));
const envDe = (/** @type {any} */ e, /** @type {Record<string, string>} */ extra = {}) => ({
  ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home, FORGE_LLM_PROVIDER: "stub", FRAGUA_LLM_PROVIDER: "stub", ...extra,
});
const tareasDe = (/** @type {any} */ e) => JSON.parse(readFileSync(join(e.dir, "tareas.json"), "utf8"));
const SPEC_REL = ".sdd/especificaciones/s1/spec.md";
const PLAN_REL = ".sdd/especificaciones/s1/plan.md";
const CONST_REL = ".sdd/memoria/constitucion.md";

function poner(/** @type {any} */ e, /** @type {string} */ rel, /** @type {string} */ contenido) {
  mkdirSync(dirname(join(e.dir, rel)), { recursive: true });
  writeFileSync(join(e.dir, rel), contenido);
}

/** @param {any} e @param {Record<string, string>} [extra] */
async function firmarSpec(e, extra = {}) {
  const s = estado(e);
  const { ruta, id } = specDeEstado(e.dir, s);
  let visto = "";
  const registro = /** @type {any} */ (await aprobarConIdentidad(/** @type {any} */ ({
    cwd: e.dir, tipo: "spec", id, artefacto: SPEC_REL, sha256: hashDeArchivo(e.dir, ruta), archivoTareas: "tareas.json",
    stdin: { isTTY: true }, stdout: { isTTY: true }, leerLinea: async () => "ABCDEF", codigo: "ABCDEF",
    escribir: (/** @type {string} */ t) => { visto += t; }, env: envDe(e, extra), identidad: () => QUIEN,
  })));
  return { registro, visto };
}

/** Proyecto preparado del todo (spec, plan, constitución, diseño) y firmado. */
async function preparado(/** @type {string} */ donde = "docker", /** @type {Record<string, string>} */ archivos = {}) {
  const e = escenario({ mutacion: "no" });
  poner(e, SPEC_REL, SPEC(donde));
  poner(e, PLAN_REL, PLAN);
  poner(e, CONST_REL, CONSTITUCION);
  for (const [rel, texto] of Object.entries(archivos)) poner(e, rel, texto);
  const firma = await firmarSpec(e);
  return { ...e, ...firma };
}

const construir = (/** @type {any} */ e, /** @type {Record<string, string>} */ extra = {}) =>
  entorno.nivelDePruebas(e.dir, estado(e), envDe(e, extra), { tareas: tareasDe(e) });

/** Cambia algo, comprueba que construir se detiene diciendo qué y con la orden exacta, y lo deja como estaba. */
function invalida(/** @type {any} */ e, /** @type {string} */ rel, /** @type {string|null} */ contenido, /** @type {RegExp} */ que) {
  const ruta = join(e.dir, rel);
  const antes = existsSync(ruta) ? readFileSync(ruta) : null;
  if (contenido === null) rmSync(ruta); else poner(e, rel, contenido);
  try {
    assert.throws(() => construir(e), (/** @type {any} */ x) => {
      assert.match(x.message, que, `${rel} → ${x.message}`);
      assert.match(x.message, /fragua aprobar spec --tasks tareas\.json/);
      assert.equal(x.salida, 17);
      return true;
    }, rel);
  } finally {
    if (antes === null) rmSync(ruta); else writeFileSync(ruta, antes);
  }
}

afterEach(() => matarPendientes());

describe("E3-07: lo que cubre la firma, y obliga también con Docker", () => {
  test("al firmar se lee y queda: plan, constitución, proveedor, tope y aislamiento", async () => {
    const e = await preparado();
    const f = e.registro.ejecucion?.firma;
    assert.equal(f?.version, 1);
    assert.match(f.plan, /^[0-9a-f]{64}$/);
    assert.match(f.constitucion, /^[0-9a-f]{64}$/);
    assert.equal(f.proveedor, "stub");
    assert.equal(f.tope.usd, 2);
    assert.deepEqual(f.aislamiento, { requerido: false, runtime: "", modo: f.aislamiento.modo });
    for (const que of [/Plan:/, /Constitución:/, /Proveedor de modelos: stub/, /Tope de gasto: 2\.00 USD/, /Aislamiento:/, /Diseño:/]) assert.match(e.visto, que);
    assert.deepEqual(construir(e), { nivel: "aislado" });
  });

  test("cambiar cualquier cosa firmada impide construir con Docker", async () => {
    const e = await preparado();
    invalida(e, PLAN_REL, `${PLAN}Y un servidor.\n`, /el plan \(cambiad/);
    invalida(e, PLAN_REL, null, /el plan \(quitad/);
    invalida(e, CONST_REL, `${CONSTITUCION}Vale todo.\n`, /la constitución \(cambiad/);
    invalida(e, SPEC_REL, `${SPEC("docker")}Otra cosa.\n`, /la especificación|otro contenido/);
    invalida(e, SPEC_REL, SPEC("equipo"), /la especificación \(cambiada\)/);
    invalida(e, ".sdd/sdd.config.yaml", "motor:\n  mutacion: no\nsandbox:\n  runtime: runsc\n", /sandbox|aislamiento/);
    invalida(e, ".sdd/sdd.config.yaml", "motor:\n  mutacion: no\npresupuesto:\n  tope_usd: 0.5\n", /tope/);
    assert.throws(() => construir(e, { FORGE_LLM_PROVIDER: "ollama", FRAGUA_LLM_PROVIDER: "ollama" }), (/** @type {any} */ x) => /proveedor.*stub.*ollama/.test(x.message) && x.salida === 17);
    const antes = process.env.FRAGUA_BUDGET_USD;
    process.env.FRAGUA_BUDGET_USD = process.env.FORGE_BUDGET_USD = "5";
    try { assert.throws(() => construir(e), /el tope de gasto \(firmaste 2\.00 USD, ahora 5\.00 USD\)/); } finally {
      delete process.env.FORGE_BUDGET_USD;
      if (antes === undefined) delete process.env.FRAGUA_BUDGET_USD; else process.env.FRAGUA_BUDGET_USD = antes;
    }
    assert.throws(() => entorno.nivelDePruebas(e.dir, estado(e), envDe(e), { tareas: [{ id: "T9", prompt: "otra cosa" }] }), /la tarea T9/);
    assert.deepEqual(construir(e), { nivel: "aislado" }, "deshechos los cambios, la firma vuelve a cubrirlo");
  });

  test("un cambio de fin de línea en el plan no invalida; un plan que aparece después de firmar, sí", async () => {
    const e = await preparado();
    poner(e, PLAN_REL, PLAN.replace(/\n/g, "\r\n"));
    assert.deepEqual(construir(e), { nivel: "aislado" });
    const sinPlan = escenario({ mutacion: "no" });
    poner(sinPlan, SPEC_REL, SPEC("docker"));
    const { visto } = await firmarSpec(sinPlan);
    assert.match(visto, /Plan: todavía no hay/);
    poner(sinPlan, PLAN_REL, PLAN);
    assert.throws(() => construir(sinPlan), /el plan \(nuevo\)/);
  });

  test("quien solo pregunta dónde corren las pruebas (estado, doctor) no se detiene por la firma", async () => {
    const e = await preparado();
    poner(e, PLAN_REL, "otro plan\n");
    assert.deepEqual(entorno.nivelDePruebas(e.dir, estado(e), envDe(e)), { nivel: "aislado" });
  });

  test("con las pruebas en tu equipo vale lo mismo", async () => {
    const e = await preparado("equipo");
    assert.equal(construir(e).nivel, "local");
    invalida(e, PLAN_REL, "otro plan\n", /el plan \(cambiad/);
    invalida(e, CONST_REL, "otra\n", /la constitución/);
  });

  test("`fragua run` se detiene antes de mirar Docker o de llamar a un modelo", async () => {
    const e = await preparado();
    poner(e, PLAN_REL, "otro plan\n");
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"], { real: true, env: { ...SIN_DOCKER, FRAGUA_LLM_PROVIDER: "stub" } });
    assert.equal(r.codigo, 17);
    assert.match(r.salida, /el plan \(cambiado\)/);
    assert.match(r.salida, /fragua aprobar spec/);
    assert.equal(existsSync(e.llamadas), false);
  });

  test("`fragua aprobar spec` no la da por firmada cuando algo cambió, también con Docker", async () => {
    const e = await preparado();
    const env = { FRAGUA_LLM_PROVIDER: "stub" };
    assert.match((await ejecutar(e, ["aprobar", "spec"], { real: true, env })).salida, /ya está aprobada/);
    poner(e, PLAN_REL, "otro plan\n");
    const r = await ejecutar(e, ["aprobar", "spec"], { real: true, env });
    assert.doesNotMatch(r.salida, /ya está aprobada/);
    assert.match(r.salida, /terminal interactivo/);
  });
});

describe("D2-06 y D2-B8: los archivos de diseño entran en la firma", () => {
  const DISENO = {
    "DESIGN.md": "# Diseño\n",
    ".sdd/diseno/flujos.md": "# Flujos\n",
    ".sdd/diseno/index.html": "<p>presentación</p>\n",
    ".sdd/diseno/pantallas/inicio.html": "<main>inicio</main>\n",
    ".sdd/diseno/pantallas.md": "## inicio\n",
    ".sdd/diseno/direcciones/a.md": "# A\n",
    ".sdd/diseno/microtexto.md": "Guardar\n",
    ".sdd/diseno/decision.md": "Elegida: A\n",
  };

  test("editar un byte de cualquiera después de firmar impide construir, y uno nuevo también", async () => {
    const e = await preparado("docker", DISENO);
    for (const [rel, texto] of Object.entries(DISENO)) invalida(e, rel, `${texto} `, /el archivo de diseño .*\(cambiad/);
    invalida(e, ".sdd/diseno/pantallas/otra.html", "<p>x</p>\n", /el archivo de diseño .*pantallas\/otra\.html.*\(nuevo/);
    invalida(e, ".sdd/diseno/microtexto.md", null, /microtexto\.md.*\(quitad/);
    assert.deepEqual(construir(e), { nivel: "aislado" });
  });
});

describe("Compatibilidad: las aprobaciones anteriores a la firma única se siguen leyendo", () => {
  /** @param {any} e @param {number} version */
  function aprobacionAntigua(e, version) {
    const { ruta, id } = specDeEstado(e.dir, estado(e));
    const sin = { version, tipo: "spec", id, artefacto: SPEC_REL, sha256: hashDeArchivo(e.dir, ruta), quien: QUIEN, cuando: new Date().toISOString(), anterior: null };
    writeFileSync(join(e.dir, ".sdd", "aprobaciones.jsonl"), `${JSON.stringify({ ...sin, hmac: firmar(claveLocal(directorioDeEstado(e.dir, envDe(e))), sin) })}\n`);
  }

  for (const version of [1, 2]) {
    test(`versión ${version}, sin firma única: con Docker se construye como antes aunque haya plan o cambie`, async () => {
      const e = escenario({ mutacion: "no" });
      poner(e, SPEC_REL, SPEC("docker"));
      aprobacionAntigua(e, version);
      poner(e, PLAN_REL, PLAN);
      poner(e, CONST_REL, CONSTITUCION);
      assert.deepEqual(construir(e), { nivel: "aislado" });
      assert.deepEqual(construir(e, { FORGE_LLM_PROVIDER: "ollama", FRAGUA_LLM_PROVIDER: "ollama" }), { nivel: "aislado" });
    });
  }

  test("la última decisión manda: una firma nueva sustituye a la antigua", async () => {
    const e = escenario({ mutacion: "no" });
    poner(e, SPEC_REL, SPEC("docker"));
    await firmarSpec(e);
    poner(e, PLAN_REL, PLAN);
    assert.throws(() => construir(e), /el plan \(nuevo\)/);
    await firmarSpec(e);
    assert.deepEqual(construir(e), { nivel: "aislado" });
  });
});
