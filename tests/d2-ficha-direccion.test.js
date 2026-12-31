// @ts-check
/** D2-B1 (estudio de diseño 340 §6, M1): parser de la ficha de dirección de arte, sin modelo. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CAMPOS_FICHA, EJES_DOMINANTES, leerFicha, comprobarFicha } from "../core/diseno/ficha-direccion.js";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "d2", "fichas");
const leer = (n) => readFileSync(join(DIR, n), "utf8");
const codigos = (r) => r.hallazgos.map((h) => `${h.codigo}:${h.campo}`);

describe("D2-B1 ficha de dirección (M1)", () => {
  test("hay 13 campos y 7 ejes dominantes", () => {
    assert.equal(CAMPOS_FICHA.length, 13);
    assert.deepEqual([...EJES_DOMINANTES], ["dato", "tiempo", "objeto", "persona", "progreso", "lugar", "palabra"]);
  });

  test("la ficha completa pasa y devuelve sus campos", () => {
    const r = comprobarFicha(leer("completa.md"));
    assert.deepEqual(r.hallazgos, []);
    assert.equal(r.estado, "pasa");
    const f = leerFicha(leer("completa.md"));
    assert.equal(f.campos.nombre, "Taller");
    assert.equal(f.campos["eje-dominante"], "dato");
    assert.match(f.campos.tokens, /carton/);
  });

  test("la ficha con campos vacíos o ausentes da DIS-M1 con el campo", () => {
    const c = codigos(comprobarFicha(leer("vacia.md")));
    assert.ok(c.includes("DIS-M1-vacio:composicion"), c.join());
    assert.ok(c.includes("DIS-M1-falta:regla-de-ruptura"), c.join());
  });

  test("la ficha genérica da DIS-M1-generico y marcadores sin rellenar", () => {
    const c = codigos(comprobarFicha(leer("generica.md")));
    for (const esperado of ["DIS-M1-generico:concepto", "DIS-M1-generico:color", "DIS-M1-generico:movimiento", "DIS-M1-vacio:composicion", "DIS-M1-vacio:regla-de-ruptura"]) {
      assert.ok(c.includes(esperado), `${esperado} en ${c.join()}`);
    }
    assert.ok(c.includes("DIS-M1-eje:eje-dominante"), "«estado» no es uno de los 7 ejes");
  });

  test("texto vacío o enorme no rompe y no pasa", () => {
    assert.equal(comprobarFicha("").estado, "falla");
    const r = comprobarFicha("x".repeat(2_000_000));
    assert.equal(r.estado, "falla");
    assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-M1-grande"));
  });

  test("«ninguno, porque…» vale en movimiento", () => {
    const t = leer("completa.md").replace(/^movimiento:.*$/m, "movimiento: ninguno, porque un resguardo no se mueve");
    assert.equal(comprobarFicha(t).estado, "pasa");
    const t2 = leer("completa.md").replace(/^movimiento:.*$/m, "movimiento: ninguno");
    assert.ok(codigos(comprobarFicha(t2)).includes("DIS-M1-vacio:movimiento"));
  });
});
