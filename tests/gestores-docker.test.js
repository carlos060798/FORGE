// @ts-check
/**
 * Los proyectos de cada gestor, con Docker real y la orden de verdad (spec 2026-12-29-gestores-y-monorepos, CA-002-01 y
 * CA-004-01/02): un cambio bueno se demuestra y uno malo no. Todos llevan además una prueba que falla si la versión instalada no
 * es la bloqueada. Descarga dependencias y gestores la primera vez. FORGE_TEST_DOCKER=1.
 *
 * Con FORGE_TEST_GESTORES=pnpm,uv solo se ejecutan esos.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { pasarBanco } from "../scripts/banco-comprobar.mjs";
import { PROYECTOS } from "./fixtures/gestores-proyectos.mjs";

const NO_LO_NOTA = /^(?:errores_no_detectados|sin_comprobaciones|no_medido)$/;
const CAB = 'import { test } from "node:test";\nimport assert from "node:assert/strict";\n';
const BIEN = { codigo: 0, causa: null, aviso: null };
const MAL = { codigo: 1, causa: "rojo", aviso: null, motivo: NO_LO_NOTA };

const version = (/** @type {string} */ v) => `${CAB}import { createRequire } from "node:module";\ntest("la versión es la bloqueada", () => { assert.equal(createRequire(import.meta.url)("ms/package.json").version, "${v}"); });\n`;
const ESPERA = 'import ms from "ms";\nexport function espera(texto) {\n  return ms(texto) + 1;\n}\n';
const prueba = (/** @type {string} */ cuerpo) => `${CAB}import { espera } from "../src/espera.js";\ntest("espera", () => { ${cuerpo} });\n`;
const deNode = (/** @type {string} */ id) => [
  { id: `${id}-bueno`, que: `cambio bueno con ${id}`, proyecto: PROYECTOS[id], antes: { "src/otra.js": "export const x = 1;\n", "tests/version.test.js": version("2.0.0") }, cambio: { "src/espera.js": ESPERA, "tests/espera.test.js": prueba('assert.equal(espera("2s"), 2001);') }, espera: BIEN },
  { id: `${id}-malo`, que: `prueba que no comprueba nada con ${id}`, proyecto: PROYECTOS[id], antes: { "src/otra.js": "export const x = 1;\n", "tests/version.test.js": version("2.0.0") }, cambio: { "src/espera.js": ESPERA, "tests/espera.test.js": prueba('espera("2s");') }, espera: MAL },
];
const ANTES_PY = { "src/otro.py": "X = 1\n", "tests/test_version.py": 'from importlib.metadata import version\n\n\ndef test_version():\n    assert version("idna") == "3.6"\n' };
const NOMBRES = 'import idna\n\n\ndef a_ascii(texto):\n    return idna.encode(texto).decode() + "."\n';
const dePython = (/** @type {string} */ id) => [["bueno", 'assert a_ascii("mañana") == "xn--maana-pta."', BIEN], ["malo", 'a_ascii("mañana")', MAL]].map(([caso, cuerpo, espera]) => ({
  id: `${id}-${caso}`, que: `cambio ${caso} con ${id}`, proyecto: PROYECTOS[id], antes: ANTES_PY,
  cambio: { "src/nombres.py": NOMBRES, "tests/test_nombres.py": `from nombres import a_ascii\n\n\ndef test_a_ascii():\n    ${cuerpo}\n` }, espera: /** @type {any} */ (espera),
}));

/** @m/a usa @m/b y ms 2.0.0; @m/b usa ms 2.1.3: cada paquete tiene que ver su versión y el código actual del otro. */
const deVarios = (/** @type {string} */ id) => {
  const antes = {
    "packages/a/src/otra.js": "export const x = 1;\n", "packages/a/tests/version.test.js": version("2.0.0"),
    "packages/b/src/index.js": "export const doble = (a) => a * 2;\n", "packages/b/tests/version.test.js": version("2.1.3"),
  };
  const cambio = (/** @type {string} */ deB) => ({
    "packages/a/src/espera.js": 'import ms from "ms";\nimport { doble } from "@m/b";\nexport function espera(texto) {\n  return doble(ms(texto)) + 1;\n}\n', "packages/a/tests/espera.test.js": prueba('assert.equal(espera("2s"), 4001);'),
    "packages/b/src/triple.js": "export function triple(a) {\n  return a * 3;\n}\n", "packages/b/tests/triple.test.js": `${CAB}import { triple } from "../src/triple.js";\ntest("triple", () => { ${deB} });\n`,
  });
  return [
    { id: `${id}-bueno`, que: `dos paquetes bien cambiados, ${id}`, proyecto: PROYECTOS[id], antes, cambio: cambio("assert.equal(triple(3), 9);"), espera: BIEN },
    { id: `${id}-malo`, que: `uno de los dos con una prueba que no comprueba nada, ${id}`, proyecto: PROYECTOS[id], antes, cambio: cambio("triple(3);"), espera: MAL },
  ];
};

const CASOS = { pnpm: deNode("pnpm"), yarn1: deNode("yarn1"), yarn4: deNode("yarn4"), bun: deNode("bun"), uv: dePython("uv"), poetry: dePython("poetry"),
  ...Object.fromEntries(["mono-npm", "mono-pnpm", "mono-yarn1", "mono-yarn4", "mono-bun"].map((id) => [id, deVarios(id)])) };
const pedidos = process.env.FORGE_TEST_GESTORES?.split(",");

describe("gestores de paquetes con Docker real", { skip: process.env.FORGE_TEST_DOCKER !== "1" && "requiere FORGE_TEST_DOCKER=1 y Docker en marcha" }, () => {
  for (const [id, casos] of Object.entries(CASOS)) {
    test(`${id}: el cambio bueno se demuestra, el malo no, y las versiones son las bloqueadas`, { skip: pedidos && !pedidos.includes(id) }, async () => {
      const lineas = [];
      const r = await pasarBanco({ casos, limiteMs: 2_400_000, escribir: (t) => lineas.push(t) });
      assert.equal(r.codigo, 0, lineas.join(""));
    });
  }
});
