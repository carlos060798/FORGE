// @ts-check
/** D2-B3 (estudio de diseño 340 §6): estados vacío y error (M7) y movimiento con alternativa reducida (M10). */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { comprobarEstados } from "../core/diseno/estados.js";
import { comprobarMovimiento } from "../core/diseno/movimiento.js";

const M = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "d2", "muestra");
const leer = (n) => readFileSync(join(M, n), "utf8");
const cod = (r) => r.hallazgos.map((h) => h.codigo);

describe("M7 estados", () => {
  test("la muestra tiene vacío y error", () => {
    for (const n of ["a.html", "b.html", "c.html"]) assert.equal(comprobarEstados(leer(n)).estado, "pasa", n);
  });
  test("sin data-estado=\"error\" da DIS-M7-error", () => {
    const html = leer("a.html").replace(/<section data-estado="error">[\s\S]*?<\/section>/, "");
    assert.deepEqual(cod(comprobarEstados(html)), ["DIS-M7-error"]);
  });
  test("sin ninguno da los dos códigos", () => {
    assert.deepEqual(cod(comprobarEstados("<p>hola</p>")).sort(), ["DIS-M7-error", "DIS-M7-vacio"]);
  });
  test("«no aplica: motivo» en la sección vale para pantallas sin datos", () => {
    const html = '<p>x</p><section data-estado="vacio" data-no-aplica="no carga datos"></section><section data-estado="error">No se guardó.</section>';
    assert.equal(comprobarEstados(html).estado, "pasa");
    assert.deepEqual(cod(comprobarEstados('<section data-estado="vacio" data-no-aplica=""></section><section data-estado="error">x</section>')), ["DIS-M7-vacio"]);
  });
  test("un atributo en un comentario o en un script no cuenta", () => {
    assert.deepEqual(cod(comprobarEstados('<!-- data-estado="vacio" --><script>"data-estado=\\"error\\""</script>')).sort(), ["DIS-M7-error", "DIS-M7-vacio"]);
  });
});

describe("M10 movimiento", () => {
  test("la muestra declara la alternativa reducida o no anima", () => {
    for (const n of ["a.html", "b.html", "c.html"]) assert.equal(comprobarMovimiento(leer(n)).estado, "pasa", n);
  });
  test("animación sin prefers-reduced-motion da DIS-M10", () => {
    const html = leer("c.html").replace(/@media \(prefers-reduced-motion:reduce\)\{[^}]*\}\}/, "");
    assert.deepEqual(cod(comprobarMovimiento(html)), ["DIS-M10"]);
  });
  test("transition de 0 s o none no exige nada", () => {
    assert.equal(comprobarMovimiento("<style>a{transition:none}b{transition:color 0s}</style>").estado, "pasa");
    assert.deepEqual(cod(comprobarMovimiento('<p style="transition:opacity .2s">x</p>')), ["DIS-M10"]);
  });
});
