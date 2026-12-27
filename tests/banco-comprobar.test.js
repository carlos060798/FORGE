// @ts-check
/**
 * El banco de cambios sembrados (scripts/banco-comprobar.mjs), con un Docker falso; los de jest, vitest, pytest y go piden Docker real: comprueba que el banco funciona y que
 * la lógica acierta. No demuestra nada sobre un Docker real; para eso se lanza el script con Docker en marcha.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CASOS, CASOS_DE_PROGRAMAS, pasarBanco } from "../scripts/banco-comprobar.mjs";

const FALSO = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "tests", "fixtures", "verificar-docker-falso.mjs");
/** @param {Record<string, string>} extra @param {string[]} lineas */
const opciones = (extra, lineas) => ({
  casos: CASOS,
  orden: [process.execPath, FALSO], escribir: (/** @type {string} */ t) => { lineas.push(t); },
  envDe: (/** @type {{ id: string }} */ c) => ({ FALSO_ORDEN: "comprobar", ...(c.id === "no-termina" ? { FALSO_AGOTAR: "test" } : {}), ...extra }),
});

test("los 17 casos de node dan el resultado conocido", async () => {
  /** @type {string[]} */ const lineas = [];
  const r = await pasarBanco(opciones({}, lineas));
  assert.deepEqual([CASOS.length, CASOS_DE_PROGRAMAS.length], [17, 8]);
  assert.deepEqual(r.resultados.filter((x) => !x.acierta), [], lineas.join(""));
  assert.equal(r.codigo, 0);
});

test("el banco se entera cuando la orden se equivoca", async () => {
  /** @type {string[]} */ const lineas = [];
  // «Contenedor» que siempre termina en 0: ningún rojo sale y ninguna regresión se ve
  const r = await pasarBanco({ ...opciones({ FALSO_CODIGO: "0", FALSO_SALIDA: "ok 1 - a\n# tests 1\n# pass 1\n" }, lineas), casos: CASOS.filter((c) => ["bueno", "regresion"].includes(c.id)) });
  assert.equal(r.codigo, 1);
  assert.ok(r.resultados.some((x) => x.id === "bueno" && !x.acierta), lineas.join(""));
  assert.ok(r.resultados.some((x) => x.id === "regresion" && !x.acierta), lineas.join(""));
});

test("sin Docker termina en 4 y dice que no se midió nada", async () => {
  /** @type {string[]} */ const lineas = [];
  const r = await pasarBanco(opciones({ FALSO_SIN_DOCKER: "1" }, lineas));
  assert.equal(r.codigo, 4);
  assert.deepEqual(r.resultados, []);
  assert.match(lineas.join(""), /no dice nada de los casos/);
});
