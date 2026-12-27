// @ts-check
/**
 * D1-10 (parte segura): el método de depurar por la causa está en una skill existente, con texto propio. No es una skill
 * nueva (cambiaría el recuento del paquete). «Simplificar» y las especialidades van como sección del revisor, sin agente nuevo.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer, skill } from "./d1-ayudas.js";

describe("D1-10 y DF-11: especialidades y simplificar en el revisor", () => {
  test("las cuatro especialidades y simplificar como cambio aparte con pruebas en verde", () => {
    const t = leer("agents", "revisor.md");
    for (const re of [/Errores silenciosos/, /Pruebas/, /Tipos y nombres/, /Comentarios/, /## Simplificar/, /cambio pequeño aparte, nunca dentro de la tarea/, /en verde antes y después/]) assert.match(t, re);
  });
});

describe("D1-10: depurar por la causa", () => {
  test("verificador-implementacion lo enlaza y pide reproducir, una hipótesis y prueba primero", () => {
    assert.match(skill("verificador-implementacion"), /references\/depuracion-sistematica\.md/);
    const t = leer("skills", "verificador-implementacion", "references", "depuracion-sistematica.md");
    for (const re of [/Reproducir/, /Una hipótesis/, /Prueba primero/, /cambio pequeño aparte/, /en verde antes y después/]) assert.match(t, re);
  });
});
