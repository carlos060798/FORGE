// @ts-check
/**
 * D1-B8, D1-13 y DESIGN.md (consenso3 340 §6, 330 D1-05/D1-13): la documentación del departamento de diseño explica qué hace
 * cada agente, qué se comprueba y qué no se promete, con un diagrama Mermaid y su versión en texto. La plantilla DESIGN.md
 * sigue el formato de secciones fijas con `contrast-pairs` y `fonts`. Ningún texto promete «accesible», «cumple WCAG» ni
 * «único».
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { AGENTES_DISENO, PROMESAS, leer, skill } from "./d1-ayudas.js";

describe("D1-B8: docs/diseno/estudio.md", () => {
  const t = leer("docs", "diseno", "estudio.md");
  test("nombra los cuatro agentes y lo que entrega cada uno", () => {
    for (const a of AGENTES_DISENO) assert.ok(t.includes(a), a);
  });
  test("tiene un diagrama Mermaid del recorrido y su versión en texto", () => {
    assert.match(t, /```mermaid\nflowchart/);
    assert.match(t, /En texto:/);
  });
  test("dice qué no se promete y no afirma «accesible», «cumple WCAG» ni «único»", () => {
    assert.match(t, /no se promete/i);
    assert.doesNotMatch(t, PROMESAS);
    assert.doesNotMatch(t, /\bes único\b|\bson únicos\b/i);
  });
  test("dice que la comprobación sin modelo (orden «diseno comprobar», carril D2) puede no estar aún y da la alternativa manual", () => {
    assert.match(t, /diseno comprobar/);
    assert.match(t, /si la orden no existe/i);
  });
});

describe("DESIGN.md", () => {
  test("la plantilla tiene frontmatter version: alpha, secciones fijas en orden, contrast-pairs y fonts", () => {
    const d = leer("plantillas", "DESIGN.md");
    assert.match(d, /^---\nversion: alpha\nname: /);
    assert.match(d, /^contrast-pairs:/m);
    assert.match(d, /^fonts:/m);
    const orden = ["Resumen", "Colores", "Tipografía", "Composición", "Elevación y profundidad", "Formas", "Movimiento", "Voz y contenido", "Componentes", "Sí y no"];
    let desde = 0;
    for (const s of orden) {
      const i = d.indexOf(`## ${s}`, desde);
      assert.ok(i >= 0, `${s} falta o va fuera de orden`);
      desde = i;
    }
    assert.doesNotMatch(d, /Linear|Notion|Stripe/, "sin marcas reales como inspiración");
  });
  test("la skill design-md explica el formato, los pares obligatorios y cómo validarlo con o sin la orden", () => {
    const t = skill("design-md");
    assert.match(t, /contrast-pairs/);
    assert.match(t, /diseno comprobar todo/);
    assert.match(t, /si la orden no existe/i);
    assert.match(t, /4,5:1/);
    assert.match(t, /3:1/);
  });
});
