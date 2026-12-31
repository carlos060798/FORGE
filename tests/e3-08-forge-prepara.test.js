// @ts-check
/**
 * E3-08 (plan 2.0): /forge prepara de punta a punta, en orden y sin saltos, y se detiene en una sola firma con un resumen
 * de una pantalla que empieza por los criterios. Las órdenes a las que delega tienen un modo de preparación que no pide
 * aprobaciones intermedias ni avanza de etapa.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer } from "./d1-ayudas.js";

const lf = (/** @type {string[]} */ ...r) => leer(...r).replace(/\r\n/g, "\n");
/** Texto desde un encabezado hasta el siguiente del mismo nivel. */
const apartado = (/** @type {string} */ t, /** @type {string} */ titulo) => {
  const i = t.indexOf(`\n${titulo}`);
  assert.ok(i >= 0, `falta «${titulo}»`);
  const nivel = titulo.split(" ")[0];
  const j = t.indexOf(`\n${nivel} `, i + titulo.length);
  return t.slice(i, j < 0 ? undefined : j);
};
const enOrden = (/** @type {string} */ t, /** @type {RegExp[]} */ pasos) => {
  let desde = 0;
  for (const p of pasos) {
    const m = p.exec(t.slice(desde));
    assert.ok(m, `${p} falta o va fuera de orden`);
    desde += m.index + 1;
  }
};

describe("E3-08: /forge prepara y se detiene en la firma", () => {
  const f = lf("commands", "forge.md");

  test("el recorrido va en orden: idea, especificación, diseño, plan, tareas, firma, construir", () => {
    enOrden(apartado(f, "## El recorrido"), [/\| Idea/, /\| Especificación en borrador/, /\| Diseño/, /\| Especificación \|/, /\| Plan/, /\| Tareas/, /\| Firma única/, /\| Construir/]);
  });

  test("el resumen de la firma empieza por los criterios y no lanza la construcción", () => {
    const s = apartado(f, "## La firma única");
    enOrden(s, [/criterios/i, /diseño/i, /plan/i, /tareas/i, /dónde corren las pruebas/i, /proveedor/i, /tope/i, /fragua aprobar spec/]);
    assert.match(s, /una pantalla/i);
    assert.match(s, /no lances la construcción/i);
    assert.match(s, /firma intermedia/i);
    assert.match(s, /firmar (otra vez|de nuevo)/i);
    assert.match(s, /no digas[^\n]*más de/i);
  });

  test("antes de la firma no se avanza de etapa; después sí, y entonces se construye", () => {
    const s = apartado(f, "## La firma única");
    enOrden(s, [/fragua aprobar spec/, /fragua step plan/, /fragua step tasks/, /\/sdd\.implementar/]);
    assert.doesNotMatch(f, /\/sdd\.interpretar \[idea\]/);
  });

  test("anfitrión sin agentes aparte: mismos pasos, cada uno con su archivo, y gemelo en texto", () => {
    const s = apartado(f, "## Sin agentes aparte");
    for (const re of [/mismo orden/i, /antes de pasar al siguiente/i, /mismo-modelo-sin-agente-aparte/, /en texto/i]) assert.match(s, re);
  });

  for (const o of ["sdd.planificar", "sdd.tareas"]) {
    test(`${o}: modo de preparación sin etapa ni aprobación intermedia`, () => {
      const s = apartado(lf("commands", `${o}.md`), "## Modo preparación");
      assert.match(s, /no ejecutes `fragua step/i);
      assert.match(s, /no pidas/i);
      assert.match(s, /firma/i);
    });
  }

  test("sdd.especificar en preparación no pide firma todavía", () => {
    assert.match(apartado(lf("commands", "sdd.especificar.md"), "## Modo preparación"), /no pidas la firma todavía/i);
  });

  test("sdd.construir y el hub no saltan pasos ni piden firmas sueltas", () => {
    for (const ruta of [["commands", "sdd.construir.md"], ["commands", "sdd.md"], ["skills", "modo-guiado", "SKILL.md"]]) {
      assert.match(lf(...ruta), /una sola firma/i, ruta.join("/"));
    }
    assert.doesNotMatch(lf("commands", "sdd.construir.md"), /la persona aprueba la especificación en su terminal \(`fragua aprobar spec`\)/);
  });
});
