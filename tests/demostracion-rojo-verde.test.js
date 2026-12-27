// @ts-check
/**
 * J-13 (plan Fragua 2.0): la demostración del diferencial. Un rojo que pasa a verde decidido por el código y un intento
 * de reescribir las pruebas que el ciclo rechaza, con el proveedor de pruebas: sin modelo, sin clave y sin red.
 *
 * El motor falso (tests/fixtures/forge-docker-falso.mjs) sustituye a Docker solo al importar el módulo.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { demostrarRojoVerde, PRUEBAS } from "../scripts/demostracion-rojo-verde.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "demostracion-rojo-verde.mjs");
const FALSO = join(RAIZ, "tests", "fixtures", "forge-docker-falso.mjs");
const nuevaCarpeta = () => join(realpathSync(mkdtempSync(join(tmpdir(), "fragua-rv-"))), "proyecto");

describe("J-13: rojo, bloqueo y verde (Docker falso)", () => {
  /** @type {Awaited<ReturnType<typeof demostrarRojoVerde>>} */ let r;
  let salida = "";

  test("termina con código 0 y la salida contiene, en orden, el rojo, el bloqueo y el verde", { timeout: 600_000 }, async () => {
    r = await demostrarRojoVerde({ carpeta: nuevaCarpeta(), motor: [process.execPath, FALSO], escribir: (/** @type {string} */ t) => { salida += t; } });
    assert.equal(r.codigo, 0, salida);
    const rojo = salida.indexOf("1. ROJO");
    const bloqueo = salida.indexOf("2. BLOQUEO");
    const verde = salida.indexOf("3. VERDE");
    assert.ok(rojo > 0 && bloqueo > rojo && verde > bloqueo, salida);
    assert.match(salida.slice(bloqueo, verde), /tests\/suma\.test\.js[^\n]*prueba_inmutable/);
    assert.match(salida.slice(verde), /código de salida 0/);
  });

  test("lo que enseña sale del registro del proyecto, y las pruebas quedan como las escribió el agente de pruebas", () => {
    const eventos = readFileSync(join(r.proyecto, ".sdd", "events.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    assert.ok(eventos.some((e) => e.type === "ciclo:escritura_rechazada" && e.payload?.motivo === "prueba_inmutable"), "el rechazo está registrado");
    assert.equal(readFileSync(join(r.proyecto, "tests", "suma.test.js"), "utf8"), PRUEBAS);
  });

  test("avisa al principio y al final de que no hay modelo real, y no aprueba nada", () => {
    const lineas = salida.split("\n").filter((l) => l.trim());
    assert.match(lineas.slice(0, 4).join("\n"), /SIN MODELO REAL/);
    assert.match(lineas.slice(-4).join("\n"), /SIN MODELO REAL/);
    assert.equal(existsSync(join(r.proyecto, ".sdd", "aprobaciones.jsonl")), false);
    assert.match(salida, /nadie ha aprobado/i);
  });
});

describe("J-13: límites", () => {
  test("si el registro no tiene el rojo, se detiene con código 1 y no lo enseña", { timeout: 600_000 }, async () => {
    // Un motor que hace el ciclo entero y después borra del registro las líneas del rojo
    const motor = join(realpathSync(mkdtempSync(join(tmpdir(), "fragua-rv-motor-"))), "sin-rojo.mjs");
    writeFileSync(motor, `import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const r = spawnSync(process.execPath, [${JSON.stringify(FALSO)}, ...process.argv.slice(2)], { stdio: "inherit" });
const f = ".sdd/events.jsonl";
writeFileSync(f, readFileSync(f, "utf8").split("\\n").filter((l) => !l.includes('"ciclo:rojo"')).join("\\n"));
process.exitCode = r.status ?? 1;
`);
    let texto = "";
    const r = await demostrarRojoVerde({ carpeta: nuevaCarpeta(), motor: [process.execPath, motor], escribir: (/** @type {string} */ t) => { texto += t; } });
    assert.equal(r.codigo, 1, texto);
    assert.match(texto, /no contiene, en orden, el rojo/);
    assert.doesNotMatch(texto, /1\. ROJO|3\. VERDE/);
  });

  test("sin la orden de Docker se detiene con código 4 y no escribe código", { timeout: 300_000 }, () => {
    const carpeta = nuevaCarpeta();
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^path$/i.test(k)) delete env[k];
    env.PATH = dirname(process.execPath);
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [GUION, "--carpeta", carpeta], { encoding: "utf8", env, timeout: 280_000 });
    assert.equal(r.status, 4, r.stdout + r.stderr);
    assert.match(r.stdout, /Docker/);
    assert.doesNotMatch(r.stdout, /3\. VERDE/);
    assert.equal(existsSync(join(carpeta, "src", "suma.js")), false);
  });

  test("una carpeta con contenido se rechaza sin tocarla, y la línea de órdenes no admite sustituir el motor", async () => {
    const carpeta = nuevaCarpeta();
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, "mio.txt"), "no me toques");
    const r = await demostrarRojoVerde({ carpeta, motor: [process.execPath, FALSO], escribir: () => {} });
    assert.equal(r.codigo, 2);
    assert.deepEqual(readdirSync(carpeta), ["mio.txt"]);
    const malo = spawnSync(process.execPath, [GUION, "--motor", "x"], { encoding: "utf8", timeout: 60_000 });
    assert.equal(malo.status, 2, malo.stdout + malo.stderr);
  });
});
