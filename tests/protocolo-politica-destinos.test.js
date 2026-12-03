// @ts-check
/**
 * Spec 2026-12-01-pruebas-que-detectan-2, CA-004-01: en `aplicarArchivos`, la política de destinos pasada por
 * `opciones.politicaDestinos` MANDA sobre la del entorno (aunque la del entorno permita más o menos), y sin la opción
 * manda la del entorno. El barrido V2 mostró que invertir esa condición no lo detectaba ninguna prueba.
 */
import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aplicarArchivos } from "../core/ciclo/protocolo-archivos.js";

const VARIABLES = ["FRAGUA_DESTINOS_PERMITIDOS", "FORGE_DESTINOS_PERMITIDOS"];
/** @type {Record<string, string | undefined>} */ let guardadas = {};
/** @type {string[]} */ const creadas = [];

beforeEach(() => { guardadas = Object.fromEntries(VARIABLES.map((v) => [v, process.env[v]])); });
afterEach(() => {
  for (const v of VARIABLES) { if (guardadas[v] === undefined) delete process.env[v]; else process.env[v] = guardadas[v]; }
  for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** El entorno del usuario permite estos destinos (las dos formas de la variable, iguales: si difieren no se permite ninguno). */
function entorno(/** @type {string | null} */ destinos) {
  for (const v of VARIABLES) { if (destinos === null) delete process.env[v]; else process.env[v] = destinos; }
}

/** Escribe un script que apunta a `host` y devuelve el resultado de aplicarlo con la política dada. */
function aplicar(/** @type {string} */ host, /** @type {string[] | undefined} */ politicaDestinos) {
  const dir = mkdtempSync(join(tmpdir(), "fragua-pol-"));
  creadas.push(dir);
  const r = aplicarArchivos(dir, [{ ruta: "scripts/s.sh", contenido: `curl https://${host}/x\n` }], { rol: "coder", ...(politicaDestinos !== undefined ? { politicaDestinos } : {}) });
  return { r, escrito: existsSync(join(dir, "scripts/s.sh")) };
}

describe("política de destinos: opciones frente a entorno (CA-004-01)", () => {
  test("control: sin ninguna política un destino de red nuevo pide revisión y no se escribe", () => {
    entorno(null);
    const { r, escrito } = aplicar("api.a.net", undefined);
    assert.equal(r.requiereRevision, true);
    assert.equal(r.escritos.length, 0);
    assert.equal(escrito, false);
  });

  test("la opción manda aunque el entorno NO permita el destino: la opción lo permite", () => {
    entorno("otro.net");
    const { r, escrito } = aplicar("api.a.net", ["api.a.net"]);
    assert.equal(r.requiereRevision, false, JSON.stringify(r));
    assert.deepEqual(r.escritos.map((e) => e.ruta), ["scripts/s.sh"]);
    assert.equal(escrito, true);
  });

  test("la opción manda aunque el entorno SÍ permita el destino: la opción vacía no lo permite", () => {
    entorno("api.a.net");
    const { r, escrito } = aplicar("api.a.net", []);
    assert.equal(r.requiereRevision, true);
    assert.equal(r.escritos.length, 0);
    assert.equal(escrito, false);
  });

  test("sin opción manda el entorno: lo que el entorno permite pasa", () => {
    entorno("api.a.net");
    const { r, escrito } = aplicar("api.a.net", undefined);
    assert.equal(r.requiereRevision, false, JSON.stringify(r));
    assert.equal(escrito, true);
  });

  test("sin opción y con el entorno que permite otro destino, este destino sigue pidiendo revisión", () => {
    entorno("otro.net");
    const { r, escrito } = aplicar("api.a.net", undefined);
    assert.equal(r.requiereRevision, true);
    assert.equal(escrito, false);
  });
});
