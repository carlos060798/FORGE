// @ts-check
/**
 * Spec 2026-12-06-docker-opcional-elegido-en-la-spec (ADR-65). La persona elige en la spec dónde corren las pruebas.
 * Estas pruebas no usan Docker: se apunta a un servidor que no existe para que cualquier intento falle.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ROOT, comprobarFinal, ejecutar, escenario, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { leerEventosDe } from "../core/mantenimiento.js";
import { describirEleccion, nivelDePruebas, pruebasEnDeTexto } from "../core/ciclo/entorno-pruebas.js";
import { RunnerLocal, entornoSinCredenciales } from "../core/sandbox/runner-local.js";
import { lineaAislamiento } from "../core/ciclo/index.js";

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
const RUN = ["run", "--tasks", "tareas.json"];
const spec = (/** @type {string|null} */ valor) => `---\nid: s1\nestado: borrador\n${valor === null ? "" : `pruebas_en: ${valor}  # elección\n`}---\n\n# spec de prueba\n`;
const rutaSpec = (/** @type {string} */ dir) => join(dir, ".sdd", "especificaciones", "s1", "spec.md");
const estado = (/** @type {string} */ dir) => JSON.parse(readFileSync(join(dir, ".sdd", "estado.json"), "utf8"));
const envDe = (/** @type {any} */ e) => ({ ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });

/** Escenario del ciclo con la spec que declara `valor`, aprobada. */
function conSpec(/** @type {string|null} */ valor, opciones = {}) {
  const e = escenario({ mutacion: "no", ...opciones });
  writeFileSync(rutaSpec(e.dir), spec(valor));
  aprobarSpecDePrueba(e.dir, envDe(e));
  return e;
}

afterEach(() => matarPendientes());

describe("R001: la elección está a la vista", () => {
  const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8");

  test("CA-001-01: la plantilla propone probar en el equipo y la orden lo pregunta explicando el riesgo", () => {
    assert.equal(pruebasEnDeTexto(leer("plantillas/especificacion.md")), "equipo");
    const orden = leer("commands/sdd.especificar.md");
    assert.match(orden, /pruebas_en: equipo/);
    assert.match(orden, /pruebas_en: docker/);
    assert.match(orden, /sin aislamiento/);
  });

  test("CA-001-02: al aprobar se lee dónde correrán las pruebas", () => {
    assert.match(describirEleccion("equipo"), /en tu equipo, sin aislamiento/);
    assert.match(describirEleccion("docker"), /aisladas en Docker/);
    assert.match(describirEleccion(null), /aisladas en Docker/);
    assert.match(leer("cli/comandos/aprobar.js"), /describirEleccion\(/);
  });
});

describe("R002: el ciclo completo en el equipo", () => {
  test("CA-002-01 y CA-004-01: termina sin Docker, avisa y queda registrado como local", async () => {
    const e = conSpec("equipo", { mutacion: "informar" });
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /sin aislamiento/);
    assert.doesNotMatch(r.salida, /ciclo verificado · sesión/);
    comprobarFinal(e);
    const eventos = leerEventosDe(e.dir);
    assert.ok(eventos.some((x) => x.type === "custom" && JSON.stringify(x).includes('"aislamiento_local"')), "queda el evento del nivel local");
    assert.ok(eventos.some((x) => x.type === "ciclo:rojo" && JSON.stringify(x).includes('"fallan"')), "las pruebas fallaron antes de implementar");
    const antes = { f: process.env.FORGE_HOME, g: process.env.FRAGUA_HOME };
    process.env.FORGE_HOME = e.home; process.env.FRAGUA_HOME = e.home;
    try { assert.match(lineaAislamiento(e.dir), /ninguno/); } finally {
      for (const [k, v] of [["FORGE_HOME", antes.f], ["FRAGUA_HOME", antes.g]]) { if (v === undefined) delete process.env[/** @type {string} */ (k)]; else process.env[/** @type {string} */ (k)] = v; }
    }
  });

  test("CA-002-02: sin credenciales, sobre una copia y con tiempo máximo", async () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-local-")));
    after(() => rmSync(base, { recursive: true, force: true }));
    mkdirSync(join(base, ".sdd"), { recursive: true });
    writeFileSync(join(base, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node sonda.cjs" } }));
    writeFileSync(join(base, "sonda.cjs"), "require('fs').writeFileSync('rastro.txt','x'); console.log('clave=' + (process.env.ANTHROPIC_API_KEY || 'ninguna') + ' token=' + (process.env.MI_TOKEN || 'ninguno'));\n");
    writeFileSync(join(base, "lenta.cjs"), "setTimeout(() => {}, 60000);\n");
    const antes = { a: process.env.ANTHROPIC_API_KEY, t: process.env.MI_TOKEN };
    process.env.ANTHROPIC_API_KEY = "valor-falso"; process.env.MI_TOKEN = "otro-falso";
    try {
      const opciones = { runId: "r", dirMotor: join(base, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd: "npm test" };
      const r = await new RunnerLocal(opciones).test(base);
      assert.equal(r.exitCode, 0, r.stderr);
      assert.match(r.stdout, /clave=ninguna token=ninguno/);
      assert.throws(() => readFileSync(join(base, "rastro.txt")), "la prueba escribió en la copia, no en el proyecto");
      const lenta = await new RunnerLocal({ ...opciones, testCmd: "node lenta.cjs", timeoutMs: 1500 }).test(base);
      assert.equal(lenta.timedOut, true);
      assert.equal(lenta.ok, false);
    } finally {
      for (const [k, v] of [["ANTHROPIC_API_KEY", antes.a], ["MI_TOKEN", antes.t]]) { if (v === undefined) delete process.env[/** @type {string} */ (k)]; else process.env[/** @type {string} */ (k)] = v; }
    }
  });
});

describe("R003: la elección no baja nada sin permiso", () => {
  test("CA-003-01: si la spec cambia tras aprobarla, o se fuerza sin aprobación, no se ejecuta nada", async () => {
    const e = conSpec("docker");
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.notEqual(r.codigo, 0, r.salida);
    const forzada = await ejecutar(e, [...RUN, "--force"], { real: true, env: SIN_DOCKER });
    assert.notEqual(forzada.codigo, 0, forzada.salida);
    assert.match(forzada.salida, /solo vale con la spec aprobada/);
    assert.throws(() => readFileSync(join(e.dir, "src", "suma.js")));
  });

  test("CA-003-06: una aprobación antigua no revive si después se aprobó otra cosa", () => {
    const e = conSpec("equipo");
    writeFileSync(rutaSpec(e.dir), spec("docker"));
    aprobarSpecDePrueba(e.dir, envDe(e));
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    assert.throws(() => nivelDePruebas(e.dir, estado(e.dir), envDe(e)), /solo vale con la spec aprobada/);
  });

  test("CA-003-07: un borrador distinto de la spec activa no decide el aislamiento", () => {
    const e = conSpec("docker");
    writeFileSync(join(e.dir, "borrador.md"), spec("equipo"));
    const s = { ...estado(e.dir), spec_draft_path: "borrador.md" };
    writeFileSync(join(e.dir, ".sdd", "estado.json"), JSON.stringify(s));
    aprobarSpecDePrueba(e.dir, envDe(e));
    assert.throws(() => nivelDePruebas(e.dir, estado(e.dir), envDe(e)), /borrador/);
  });

  test("CA-002-03: no pasan variables que suelen llevar credenciales", () => {
    const sucio = { PATH: "x", NORMAL: "si", DATABASE_URL: "a", GH_PAT: "a", MYSQL_PWD: "a", SENTRY_DSN: "a", AZURE_STORAGE_CONNECTION_STRING: "a", SLACK_WEBHOOK_URL: "a", REDIS_URL: "a", HTTPS_PROXY: "http://persona:clave@proxy:8080", HTTP_PROXY: "http://proxy:8080" };
    const limpio = entornoSinCredenciales(sucio, "bin");
    assert.deepEqual(Object.keys(limpio).sort(), ["CI", "HTTP_PROXY", "NORMAL", "PATH", "PYTHONDONTWRITEBYTECODE"]);
  });

  test("CA-003-02: sandbox.requerido mantiene el aislamiento", async () => {
    const e = escenario({ mutacion: "no" });
    writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), "motor:\n  mutacion: no\nsandbox:\n  requerido: true\n");
    writeFileSync(rutaSpec(e.dir), spec("equipo"));
    aprobarSpecDePrueba(e.dir, envDe(e));
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 4, r.salida);
    assert.match(r.salida, /sandbox\.requerido/);
  });

  test("CA-003-03: un modo que exige contenedor no admite la elección", () => {
    const e = conSpec("equipo");
    writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), "modo:\n  riesgo: mvp\n");
    assert.throws(() => nivelDePruebas(e.dir, estado(e.dir), envDe(e)), /exige ejecución aislada/);
  });

  test("CA-003-04: un valor que no se entiende detiene", () => {
    const e = conSpec("equipo");
    writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), "sandbox:\n    requerido: true\n");
    assert.throws(() => nivelDePruebas(e.dir, estado(e.dir), envDe(e)), /sangría/, "una protección mal sangrada no se ignora");
    assert.throws(() => pruebasEnDeTexto(spec("nube")), /pruebas_en/);
    assert.throws(() => pruebasEnDeTexto("---\npruebas_en: equipo\npruebas_en: docker\n---\n"), /pruebas_en/);
    assert.equal(pruebasEnDeTexto("# sin cabecera\npruebas_en: equipo\n"), null);
  });

  test("CA-003-05: sin la elección se exige Docker como antes y se dice cómo elegir", async () => {
    const e = conSpec(null);
    const claro = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(claro.codigo, 4, claro.salida);
    assert.match(claro.salida, /elegir probar en tu equipo sin esa separación/);
    const r = await ejecutar(e, [...RUN, "--detalle"], { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 4, r.salida);
    assert.match(r.salida, /pruebas_en: equipo/);
  });
});
