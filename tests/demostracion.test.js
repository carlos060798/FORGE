// @ts-check
/**
 * Spec 2026-12-04-demostracion-reproducible: el camino completo con el proveedor de pruebas, sin clave ni gasto.
 *
 * Dos niveles:
 *   1. Sin Docker: la demostración con el motor sustituido por tests/fixtures/forge-docker-falso.mjs (solo posible
 *      importando el módulo) y, aparte, el guion real en un entorno sin la orden `docker`.
 *   2. Con FORGE_TEST_DOCKER=1: el guion tal cual lo ejecuta una persona, con Docker de verdad.
 */

import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { homedir, tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { demostrar } from "../scripts/demostracion.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { EventLog } from "../core/event-log.js";
import { dockerActivo } from "./fixtures/ciclo-guionizado.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "demostracion.mjs");
const FALSO = join(RAIZ, "tests", "fixtures", "forge-docker-falso.mjs");
const nuevaCarpeta = () => join(realpathSync(mkdtempSync(join(tmpdir(), "fragua-demo-prueba-"))), "proyecto");

/** La demostración con el motor falso; devuelve el resultado y todo lo que escribió. */
async function conDockerFalso(opciones = {}) {
  let salida = "";
  const r = await demostrar({ carpeta: nuevaCarpeta(), interactivo: false, motor: [process.execPath, FALSO], escribir: (/** @type {string} */ t) => { salida += t; }, ...opciones });
  return { ...r, salida };
}

const eventos = (/** @type {string} */ dir) => new EventLog(join(dir, ".sdd")).readAll();

describe("demostración: camino completo sin terminal (Docker falso)", () => {
  /** @type {Awaited<ReturnType<typeof conDockerFalso>>} */ let r;

  test("CA-001-01: termina con código 0 y la tarea acaba con éxito", { timeout: 600_000 }, async () => {
    r = await conDockerFalso();
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(existsSync(join(r.proyecto, "src", "suma.js")), r.salida);
    assert.ok(existsSync(join(r.proyecto, "tests", "suma.test.js")));
    assert.ok(existsSync(join(r.proyecto, ".sdd", "sdd.config.yaml")), "instaló con `fragua init`");
    const tarea = new EventLog(join(r.proyecto, ".sdd")).replayTaskStates().get("T1");
    assert.equal(tarea?.estado, "completada", JSON.stringify(tarea));
    assert.deepEqual(r.pasos.map((p) => p.id), ["version", "instalar", "diagnostico", "especificacion", "sin-aprobacion", "aprobacion", "ciclo", "resultado", "rojo-bloqueo-verde"]);
  });

  test("J-13: `npm run demostracion` enseña, en orden, el rojo, el bloqueo y el verde", () => {
    const guiones = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8")).scripts;
    assert.equal(guiones.demostracion, "node scripts/demostracion.mjs");
    assert.equal(guiones["demostracion:rojo-verde"], "node scripts/demostracion-rojo-verde.mjs");
    const [rojo, bloqueo, verde] = ["1. ROJO", "2. BLOQUEO", "3. VERDE"].map((m) => r.salida.indexOf(m));
    assert.ok(rojo > 0 && bloqueo > rojo && verde > bloqueo, r.salida);
  });

  test("CA-001-02: dice que no hay modelo real, al principio y al final", () => {
    const lineas = r.salida.split("\n").filter((l) => l.trim());
    assert.match(lineas.slice(0, 5).join("\n"), /SIN MODELO REAL/);
    assert.match(lineas.slice(-6).join("\n"), /SIN MODELO REAL/);
  });

  test("CA-001-03: antes de ejecutar enseña que sin aprobación no se avanza", () => {
    const paso = r.pasos.find((p) => p.id === "sin-aprobacion");
    assert.ok(paso && paso.codigo !== 0, JSON.stringify(paso));
    assert.ok(r.salida.indexOf("sin aprobación") < r.salida.indexOf("Ciclo verificado"), "el rechazo se enseña antes del ciclo");
  });

  test("CA-001-04: no crea ningún registro de aprobación y la ejecución forzada queda anotada", () => {
    assert.equal(existsSync(join(r.proyecto, ".sdd", "aprobaciones.jsonl")), false);
    assert.ok(eventos(r.proyecto).some((e) => e.type === "pipeline_step_forzado"));
    assert.match(r.salida, /nadie ha aprobado/i);
  });

  // Spec 2026-12-05-demostracion-evidencia-comprobable (E-04)
  test("evidencia CA-001-01: al terminar dice con qué estado de usuario se comprueba lo firmado", () => {
    const cierre = r.salida.slice(r.salida.lastIndexOf("Camino completo recorrido"));
    assert.match(cierre, /clave temporal/);
    assert.ok(cierre.includes("FRAGUA_HOME") && cierre.includes(r.estadoUsuario), cierre);
    assert.match(cierre, /verificar --comprobar-evidencia/);
  });

  test("CA-002-03: el estado del usuario está en la carpeta temporal, fuera del proyecto y de la carpeta personal", () => {
    assert.ok(r.estadoUsuario && existsSync(r.estadoUsuario));
    assert.ok(relative(r.proyecto, r.estadoUsuario).startsWith(".."), "fuera del proyecto");
    assert.ok(!resolve(r.estadoUsuario).startsWith(resolve(homedir(), ".forge")));
    assert.ok(resolve(r.estadoUsuario).startsWith(resolve(realpathSync(tmpdir()))), r.estadoUsuario);
  });
});

describe("demostración: con una persona que aprueba", () => {
  test("CA-001-05: tras aprobar sigue sin forzar nada", { timeout: 600_000 }, async () => {
    const r = await conDockerFalso({
      interactivo: true,
      // La persona de la prueba: deja el mismo registro firmado que `fragua aprobar spec` en un terminal
      aprobar: async (/** @type {{ proyecto: string, env: NodeJS.ProcessEnv }} */ { proyecto, env }) => {
        const ruta = join(proyecto, ".sdd", "estado.json");
        writeFileSync(ruta, JSON.stringify({ ...JSON.parse(readFileSync(ruta, "utf8")), spec_aprobado: true }));
        const previo = { FORGE_HOME: process.env.FORGE_HOME, FRAGUA_HOME: process.env.FRAGUA_HOME };
        aprobarSpecDePrueba(proyecto, env);
        Object.assign(process.env, Object.fromEntries(Object.entries(previo).filter(([, v]) => v !== undefined)));
        return 0;
      },
    });
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(existsSync(join(r.proyecto, ".sdd", "aprobaciones.jsonl")), true);
    assert.equal(eventos(r.proyecto).some((e) => e.type === "pipeline_step_forzado"), false);
  });

  test("si la persona no aprueba, se detiene sin ejecutar el ciclo", { timeout: 300_000 }, async () => {
    const r = await conDockerFalso({ interactivo: true, aprobar: async () => 1 });
    assert.equal(r.codigo, 3, r.salida);
    assert.equal(existsSync(join(r.proyecto, "src", "suma.js")), false);
    assert.equal(r.pasos.some((p) => p.id === "ciclo"), false);
  });
});

describe("demostración: límites", () => {
  test("CA-002-01: sin la orden de Docker se detiene con código 4, lo explica y no escribe el código", { timeout: 300_000 }, () => {
    const carpeta = nuevaCarpeta();
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^path$/i.test(k)) delete env[k];
    env.PATH = dirname(process.execPath);
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [GUION, "--carpeta", carpeta, "--sin-preguntas"], { encoding: "utf8", env, timeout: 280_000 });
    const salida = r.stdout + r.stderr;
    assert.equal(r.status, 4, salida);
    assert.match(salida, /Docker/);
    assert.match(salida, /SIN MODELO REAL/);
    assert.equal(existsSync(join(carpeta, "src", "suma.js")), false);
  });

  test("evidencia CA-001-03: borrando la carpeta no se indica cómo comprobar lo que ya no está", { timeout: 600_000 }, async () => {
    const r = await conDockerFalso({ borrar: true });
    assert.equal(r.codigo, 0, r.salida);
    assert.doesNotMatch(r.salida, /FRAGUA_HOME|clave temporal/);
  });

  test("CA-002-02: una carpeta con contenido se rechaza sin tocarla", async () => {
    const carpeta = nuevaCarpeta();
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, "mio.txt"), "no me toques");
    const r = await conDockerFalso({ carpeta });
    assert.equal(r.codigo, 2, r.salida);
    assert.deepEqual(readdirSync(carpeta), ["mio.txt"]);
    rmSync(dirname(carpeta), { recursive: true, force: true });
  });

  test("la línea de órdenes no admite sustituir el motor ni el aislamiento", () => {
    const r = spawnSync(process.execPath, [GUION, "--motor", "x"], { encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 2, r.stdout + r.stderr);
  });
});

describe("demostración: con Docker de verdad", { skip: !dockerActivo() && "requiere FORGE_TEST_DOCKER=1 y Docker en marcha" }, () => {
  test("CA-001-01: el guion tal cual termina con código 0 y deja evidencia comprobable", { timeout: 900_000 }, () => {
    const carpeta = nuevaCarpeta();
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [GUION, "--carpeta", carpeta, "--sin-preguntas"], { encoding: "utf8", env, timeout: 880_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(existsSync(join(carpeta, "src", "suma.js")));
    assert.match(r.stdout, /verificar/);
    // Spec 2026-12-05-demostracion-evidencia-comprobable, CA-001-02: con lo que la salida indica, la cadena se comprueba
    const estado = /^ {2}(.+[\\/]usuario)\s*$/m.exec(r.stdout)?.[1];
    assert.ok(estado, r.stdout);
    const v = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "verificar", "--comprobar-evidencia"],
      { cwd: carpeta, encoding: "utf8", env: { ...env, FRAGUA_HOME: estado, FORGE_HOME: estado }, timeout: 120_000 });
    assert.match(v.stdout, /íntegra y firmada/, v.stdout + v.stderr);
  });
});
