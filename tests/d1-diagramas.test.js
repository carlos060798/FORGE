// @ts-check
/**
 * Pedido del dueño (diagramas en Markdown) y D1-08 (flujos con cuatro finales): la skill `diagramas` enseña Mermaid dentro de
 * Markdown para flujo de usuario, estados, arquitectura y datos, siempre con versión en texto; las plantillas de
 * especificación y de plan piden esos diagramas cuando aplica; la plantilla de flujos trae los cuatro finales.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer, skill } from "./d1-ayudas.js";

/** Bloques ```mermaid de un texto. @param {string} t */
const bloques = (t) => [...t.matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => m[1]);

describe("skill diagramas", () => {
  test("cubre los cuatro tipos con su palabra de Mermaid", () => {
    const t = skill("diagramas");
    for (const re of [/flowchart/, /stateDiagram-v2/, /erDiagram/, /sequenceDiagram|C4|flowchart LR/]) assert.match(t, re);
    for (const re of [/flujo de usuario/i, /estados/i, /arquitectura/i, /datos/i]) assert.match(t, re);
  });
  test("exige versión en texto junto a cada diagrama y no instala nada", () => {
    const t = skill("diagramas");
    assert.match(t, /versi[óo]n en texto/i);
    assert.match(t, /no se instala|sin instalar/i);
    assert.doesNotMatch(t, /\bnpx\s|npm i(nstall)?\b/);
  });
  test("cada ejemplo Mermaid de la skill va seguido de su versión en texto", () => {
    const t = skill("diagramas");
    const partes = t.split(/```mermaid\n[\s\S]*?```/);
    assert.ok(bloques(t).length >= 4);
    for (let i = 1; i < partes.length; i++) assert.match(partes[i].slice(0, 600), /En texto:/, `ejemplo ${i}`);
  });
  test("los diagramas de ejemplo no tienen errores de forma básicos", () => {
    for (const b of bloques(skill("diagramas"))) {
      assert.match(b.trim(), /^(flowchart (TD|LR)|stateDiagram-v2|erDiagram|sequenceDiagram)/, b.slice(0, 40));
      assert.doesNotMatch(b, /\t/);
    }
  });
});

describe("las plantillas piden diagramas cuando aplica", () => {
  test("especificación: flujo de usuario y estados, con versión en texto, y criterios de vacío, carga y error", () => {
    const t = leer("plantillas", "especificacion.md");
    assert.match(t, /### Diagramas \(si aplica\)/);
    assert.match(t, /```mermaid/);
    assert.match(t, /versi[óo]n en texto/i);
    assert.match(t, /\[pantalla\]/);
    for (const re of [/vac[íi]o/i, /carga/i, /error/i]) assert.match(t, re);
  });
  test("plan: arquitectura y datos, con versión en texto", () => {
    const t = leer("plantillas", "plan.md");
    assert.match(t, /### Diagramas \(si aplica\)/);
    assert.match(t, /```mermaid/);
    assert.match(t, /erDiagram/);
    assert.match(t, /versi[óo]n en texto/i);
  });
  test("flujos.md trae los cuatro finales con criterio o «no-aplica»", () => {
    const t = leer("plantillas", "diseno", "flujos.md");
    for (const f of ["exito", "error", "vacio", "cancelacion"]) assert.match(t, new RegExp(`\\b${f}\\b`), f);
    assert.match(t, /C-\d\d/);
    assert.match(t, /no-aplica:/);
  });
});
