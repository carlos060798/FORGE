// @ts-check
/**
 * D1-B7 (340 §4.1): `/forge` guía el diseño paso a paso, en orden, con lo que se dice, lo que la persona hace y el archivo
 * que queda: tres preguntas, flujo, tres direcciones, 5 segundos, pantallas, textos y firma.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer } from "./d1-ayudas.js";

describe("D1-B7: pasos del diseño en /forge", () => {
  const t = leer("commands", "forge.md").replace(/\r\n/g, "\n");
  const i = t.indexOf("### El paso de diseño");
  const s = t.slice(i, t.indexOf("\n## ", i));

  test("los pasos van en orden, cada uno con su archivo", () => {
    const orden = ["Quién la usará", "sitio físico", "Cómo hablaría", "flujos.md", "director-de-arte", "direcciones/", "critico-visual", "critica.md",
      "5 segundos", "decision.md", "disenador-de-producto", "pantallas/", "redactor-de-interfaz", "microtexto.md", "index.html"];
    let desde = 0;
    for (const p of orden) {
      const n = s.indexOf(p, desde);
      assert.ok(n >= 0, `${p} falta o va fuera de orden`);
      desde = n + 1;
    }
  });

  test("«no lo sé», captura con aviso de privacidad, cambios por número y aviso de coste", () => {
    for (const re of [/no lo sé/i, /captura[^\n]*aviso de privacidad/i, /sección[^\n]*número[^\n]*verbo/i, /3 rondas/i, /coste/i]) assert.match(s, re, String(re));
  });
});
