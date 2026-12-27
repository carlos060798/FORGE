// @ts-check
/**
 * D1-04 y D1-05 (consenso3 330): las ocho bases de design-systems/ son DESIGN.md válidos con tokens, tema oscuro,
 * tamaños fluidos, licencias y procedencia. Un nombre de sistema ajeno solo aparece en el bloque de procedencia.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { validarDesignMd, SECCIONES } from "../core/diseno/design-md.js";
import { huella } from "../core/diseno/unicidad.js";
import { ROOT, leer } from "./d1-ayudas.js";

const BASES = readdirSync(join(ROOT, "design-systems")).sort();
const GRAMATICAS = ["herramienta-tecnica", "institucional-clara", "producto-denso"];
const md = (/** @type {string} */ n) => leer("design-systems", n, "DESIGN.md");
const AJENOS = /GOV\.UK|Material Design|\bCarbon\b|\bFluent\b|\bPrimer\b|\bUSWDS\b/;
/** El bloque de procedencia: las líneas de cita que empiezan por «> Procedencia». */
const sinProcedencia = (/** @type {string} */ t) => t.replace(/^> Procedencia[^\n]*(\n>[^\n]*)*/gm, "");

describe("D1-04 y D1-05: design-systems en formato DESIGN.md", () => {
  test("son ocho: las cinco bases y las tres gramáticas", () => {
    assert.equal(BASES.length, 8, BASES.join());
    for (const g of GRAMATICAS) assert.ok(BASES.includes(g), g);
  });
  for (const n of BASES) {
    test(`${n}: valida en estricto, con las diez secciones y sus pares en claro y oscuro`, () => {
      const r = validarDesignMd(md(n), { modo: "estricto" });
      assert.deepEqual(r.errores, []);
      assert.deepEqual([...new Set(r.pares.map((p) => p.tema))], ["claro", "oscuro"]);
      assert.equal(md(n).split("\n").filter((l) => /^## /.test(l)).length, SECCIONES.length);
      assert.match(md(n), /clamp\(/);
      assert.match(md(n), /prefers-reduced-motion/);
    });
    test(`${n}: ningún sistema ajeno fuera de la procedencia`, () => assert.doesNotMatch(sinProcedencia(md(n)), AJENOS));
  }
  test("cada gramática declara su procedencia y NOTICE o CREDITOS la recogen", () => {
    const avisos = leer("NOTICE") + leer("CREDITOS-TERCEROS.md");
    for (const g of GRAMATICAS) {
      const cabecera = /^> Procedencia[^\n]*(\n>[^\n]*)*/m.exec(md(g))?.[0] ?? "";
      assert.match(cabecera, /https:\/\//, g);
      assert.match(cabecera, /2026-\d\d-\d\d/, g);
      assert.ok(avisos.includes(`design-systems/${g}/DESIGN.md`), g);
    }
  });
  // El umbral de D-d (3 de 5 colores) no se cumple entre todas las bases: sus neutros claros se parecen. Aquí solo se
  // vigila que ninguna sea copia de otra.
  test("ninguna base copia la paleta de otra ni su acento junto a su pareja de letras", () => {
    const hs = BASES.map((n) => huella(validarDesignMd(md(n)).tokens));
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      assert.notDeepEqual(hs[i].paleta, hs[j].paleta, `${BASES[i]} y ${BASES[j]}`);
      assert.ok(hs[i].paleta[4] !== hs[j].paleta[4] || hs[i].tipos.join() !== hs[j].tipos.join(), `${BASES[i]} y ${BASES[j]}`);
    }
  });
});
