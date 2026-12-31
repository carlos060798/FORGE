// @ts-check
/**
 * J-12 (plan Fragua 2.0): ninguna página nueva en docs/ sin una prueba que la cubra y sin retirar o fusionar otra.
 * La lista congelada está en tests/fixtures/paginas-docs.json: el tope no sube, y una página que no estuviera en ella
 * tiene que aparecer nombrada en alguna prueba. No cuentan los documentos que no se publican (docs/no-publicables.txt)
 * ni docs/archivo/.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");
/** Páginas que había al adoptar la regla (2026-12-09), menos las retiradas después. Solo se cambia una por otra: nunca crece. */
const TOPE = 71;

const paginas = () => {
  const fuera = [...leer("docs/no-publicables.txt").split(/\r?\n/).filter((l) => l.startsWith("docs/")), "docs/archivo/"];
  const recorrer = (/** @type {string} */ d) => readdirSync(join(RAIZ, d), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? recorrer(`${d}/${e.name}`) : [`${d}/${e.name}`]);
  return recorrer("docs").filter((f) => f.endsWith(".md") && !fuera.some((x) => (x.endsWith("/") ? f.startsWith(x) : f === x))).sort();
};

/** @param {string[]} actuales @param {string[]} lista @param {string} pruebas  texto de todas las pruebas */
const faltas = (actuales, lista, pruebas) => [
  ...(actuales.length > TOPE ? [`hay ${actuales.length} páginas y el tope es ${TOPE}: retira o fusiona una`] : []),
  ...actuales.filter((p) => !lista.includes(p) && !pruebas.includes(p)).map((p) => `${p}: página nueva sin ninguna prueba que la nombre`),
];

describe("J-12: páginas de docs/", () => {
  const lista = /** @type {string[]} */ (JSON.parse(leer("tests/fixtures/paginas-docs.json")));
  const pruebas = readdirSync(AQUI).filter((f) => f.endsWith(".test.js") && f !== "docs-paginas.test.js").map((f) => leer(`tests/${f}`)).join("\n");

  test("no hay más páginas que al adoptar la regla, y toda página nueva está cubierta", () => {
    assert.ok(lista.length <= TOPE, "la lista congelada no crece");
    assert.deepEqual(faltas(paginas(), lista, pruebas), []);
  });

  test("la regla detecta una página de más y una sin prueba (prueba de la prueba)", () => {
    assert.equal(faltas([...lista, "docs/NUEVA.md"], lista, "").length, 2);
    assert.deepEqual(faltas([...lista.slice(1), "docs/NUEVA.md"], lista, 'leer("docs/NUEVA.md")'), []);
  });
});
