// @ts-check
/**
 * D1-B4 (consenso3 340 §3.2, §4.3): `presentar-diseno` monta `.sdd/diseno/index.html` con 6 secciones fijas, sin red, y da
 * siempre un gemelo en texto para anfitriones que no ven imágenes ni abren navegador; prueba de los 5 segundos en decision.md.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { PROMESAS, leer, skill } from "./d1-ayudas.js";

const SECCIONES = ["producto", "flujo", "direcciones", "pantallas", "microtexto", "revision-humana"];

describe("D1-B4: presentar-diseno", () => {
  test("la plantilla index.html no carga nada de la red", () => {
    const h = leer("plantillas", "diseno", "index.html");
    assert.doesNotMatch(h, /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i);
    assert.doesNotMatch(h, /@import|url\(\s*["']?(?:https?:)?\/\//i);
    assert.doesNotMatch(h, /<script[^>]+src=/i);
  });
  test("tiene las 6 secciones con id fijo, lang, viewport sin bloquear el zoom, print y movimiento reducido", () => {
    const h = leer("plantillas", "diseno", "index.html");
    for (const id of SECCIONES) assert.match(h, new RegExp(`<section[^>]*id="${id}"`), id);
    assert.match(h, /<html lang="es"/);
    assert.match(h, /name="viewport"/);
    assert.doesNotMatch(h, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?!\d)/);
    assert.match(h, /@media print/);
    assert.match(h, /prefers-reduced-motion/);
    assert.equal((h.match(/<h1\b/g) ?? []).length, 1);
  });
  test("la skill da el gemelo en texto, la prueba de 5 segundos y la plantilla de mensaje", () => {
    const t = skill("presentar-diseno");
    assert.match(t, /gemelo en texto/i);
    assert.match(t, /5 segundos/);
    assert.match(t, /Para elegir escribe la letra/);
    assert.doesNotMatch(t, PROMESAS);
  });
  test("decision.md registra la elección y lo que la persona recordó", () => {
    const d = leer("plantillas", "diseno", "decision.md");
    assert.match(d, /eleg/i);
    assert.match(d, /record/i);
  });
});
