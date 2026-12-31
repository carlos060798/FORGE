// @ts-check
/**
 * E5-02 (plan 2.0): la especificación trae criterios de flujo (confirmar o deshacer, éxito y error distintos, vacío y
 * carga, cada dato pedido aparece) y los archivos de texto para Windows no salen rotos.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer } from "./d1-ayudas.js";

describe("E5-02: criterios de flujo", () => {
  for (const ruta of [["plantillas", "especificacion.md"], ["commands", "sdd.especificar.md"]]) {
    test(`${ruta.join("/")}: apartado «Criterios de flujo» con sus cinco casos`, () => {
      const t = leer(...ruta).replace(/\r\n/g, "\n");
      const i = t.indexOf("### Criterios de flujo");
      assert.ok(i >= 0, "falta el apartado");
      const s = t.slice(i, t.indexOf("## 6.", i));
      for (const re of [/confirmar o deshacer/i, /éxito[^\n]*error[^\n]*distint/i, /vacío/i, /carga/i, /cada dato que se pide/i, /\[pantalla\]/]) assert.match(s, re, String(re));
    });
  }

  test("desarrollador-frontend: texto para Windows con marca y .cmd sin ella", () => {
    const t = leer("agents", "desarrollador-frontend.md");
    assert.match(t, /UTF-8 con marca/);
    assert.match(t, /\.cmd[^\n]*sin marca/);
  });
});
