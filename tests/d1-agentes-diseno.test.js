// @ts-check
/**
 * D1-B1 y D1-B2 (consenso3 340 §2, §6): el departamento de diseño son cuatro agentes; cada uno entrega un archivo propio y
 * ninguno revisa lo que él mismo hizo. `product-designer` queda como alias de `disenador-de-producto` hasta la versión mayor.
 * `desarrollador-frontend` lee DESIGN.md, el boceto y microtexto.md antes de escribir pantalla.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { AGENTES_DISENO, PROMESAS, existe, leer } from "./d1-ayudas.js";

/** Cabecera de un agente como mapa plano. @param {string} t */
function cabecera(t) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(t);
  assert.ok(m, "sin cabecera");
  return new Map(m[1].split("\n").map((l) => /^([a-z_]+):\s*(.*)$/.exec(l)).filter(Boolean).map((x) => [x[1], x[2]]));
}

/** Archivo de salida que cada agente entrega, y solo él (340 §2). */
const SALIDA = {
  "director-de-arte": ".sdd/diseno/direcciones/",
  "disenador-de-producto": ".sdd/diseno/flujos.md",
  "redactor-de-interfaz": ".sdd/diseno/microtexto.md",
  "critico-visual": ".sdd/diseno/critica.md",
};

describe("D1-B1/B2: los cuatro agentes de diseño", () => {
  for (const a of AGENTES_DISENO) {
    test(`${a}: cabecera neutral válida, «Prohibido», su archivo de salida y sin promesas`, () => {
      assert.ok(existe("agents", `${a}.md`), `falta agents/${a}.md`);
      const t = leer("agents", `${a}.md`);
      const c = cabecera(t);
      assert.equal(c.get("name"), a);
      assert.match(c.get("description") ?? "", /\S{3}/);
      assert.match(c.get("nivel") ?? "", /^(alto|medio)$/);
      assert.match(c.get("herramientas") ?? "", /^\[.*"leer".*\]$/);
      assert.ok(!/^(model|tools):/m.test(t), "sin campos de un anfitrión concreto");
      assert.match(t, /^## Lo que NO haces/m);
      assert.ok(t.includes(SALIDA[a]), `${a} debe nombrar ${SALIDA[a]}`);
      assert.doesNotMatch(t, PROMESAS);
      assert.ok(Buffer.byteLength(t) < 6000, `${a}: ${Buffer.byteLength(t)} bytes`);
    });
  }

  test("critico-visual no escribe archivos de diseño: solo critica.md, y no lee el razonamiento del creador", () => {
    const t = leer("agents", "critico-visual.md");
    assert.match(t, /solo escribe `\.sdd\/diseno\/critica\.md`/i);
    assert.doesNotMatch(t, /escribe[^\n]*(direcciones\/|pantallas\/|microtexto\.md)/i);
    assert.match(t, /modo: mismo-modelo-sin-agente-aparte/);
  });

  test("director-de-arte exige tres ejes dominantes distintos, móvil, vacío y error, y la comprobación sin modelo con alternativa manual", () => {
    const t = leer("agents", "director-de-arte.md");
    for (const re of [/tres/i, /eje dominante/i, /m[óo]vil/i, /vac[íi]o/i, /error/i, /diseno comprobar direcciones/, /si la orden no existe/i]) assert.match(t, re);
  });

  test("redactor-de-interfaz: errores en tres partes y botones de 4 palabras como máximo", () => {
    const t = leer("agents", "redactor-de-interfaz.md");
    assert.match(t, /qué pasó/i);
    assert.match(t, /qué sigue igual/i);
    assert.match(t, /qué hacer/i);
    assert.match(t, /4 palabras/);
  });

  test("disenador-de-producto: cuatro finales del flujo y diagramas Mermaid con versión en texto", () => {
    const t = leer("agents", "disenador-de-producto.md");
    for (const re of [/éxito/, /error/, /vac[íi]o/, /cancelaci[óo]n/, /mermaid/i, /versi[óo]n en texto/i]) assert.match(t, re);
  });

  test("product-designer es un alias corto que remite a disenador-de-producto", () => {
    const t = leer("agents", "product-designer.md");
    assert.match(t, /disenador-de-producto/);
    assert.ok(t.split("\n").length < 25, `${t.split("\n").length} líneas`);
  });

  test("desarrollador-frontend lee DESIGN.md, el boceto y microtexto.md antes de escribir pantalla, y no tokens.json", () => {
    const t = leer("agents", "desarrollador-frontend.md");
    assert.match(t, /## Antes de escribir pantalla/);
    assert.match(t, /DESIGN\.md/);
    assert.match(t, /microtexto\.md/);
    assert.match(t, /pantallas\//);
    assert.doesNotMatch(t, /tokens\.json/);
  });
});
