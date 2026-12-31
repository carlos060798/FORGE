// @ts-check
/**
 * D1-06 y pedido del dueño (estándar de UI/UX comprobable): `interfaz-base` es la mecánica (accesibilidad WCAG 2.2 AA,
 * estados vacío/carga/error, móvil primero, teclado, movimiento reducido, contraste) en forma de lista comprobable, con cada
 * fila marcada [S] script, [N] navegador o [H] persona, y sin prometer «accesible» ni «cumple WCAG».
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { PROMESAS, leer, skill, skillCompleta } from "./d1-ayudas.js";

describe("D1-06: interfaz-base", () => {
  test("cubre los seis frentes del estándar", () => {
    const t = skillCompleta("interfaz-base");
    for (const re of [/WCAG 2\.2/, /\bAA\b/, /vac[íi]o/i, /carga/i, /error/i, /m[óo]vil primero/i, /teclado/i, /prefers-reduced-motion/, /4,5:1/, /3:1/, /24\s*×\s*24/, /foco/i]) assert.match(t, re);
  });
  test("cada criterio de la lista dice cómo se comprueba: [S], [N] o [H]", () => {
    const l = leer("skills", "interfaz-base", "references", "lista-comprobable.md");
    const filas = l.split("\n").filter((x) => /^\| *UI-\d+/.test(x));
    assert.ok(filas.length >= 15, `${filas.length} filas`);
    for (const f of filas) assert.match(f, /\[(S|N|H)\]/, f);
  });
  test("no promete y dice cómo informar", () => {
    const t = skillCompleta("interfaz-base");
    assert.doesNotMatch(t, PROMESAS);
    assert.match(t, /pasa N de M/);
  });
  test("no copia texto de las normas: cita criterios por número", () => {
    const t = skillCompleta("interfaz-base");
    assert.match(t, /1\.4\.3/);
    assert.match(t, /2\.4\.11/);
    assert.doesNotMatch(t, /contrast ratio of at least|developer\.mozilla\.org/);
  });
  test("las guías de craft/ siguen y la skill las cita como detalle", () => {
    assert.match(skill("interfaz-base"), /craft\//);
  });
});
