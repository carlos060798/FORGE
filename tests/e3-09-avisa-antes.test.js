// @ts-check
/**
 * E3-09 (plan 2.0), parte de los textos: si falta Docker (cuando hace falta), proveedor o el guardián, `/forge` lo dice antes
 * de especificar. La pregunta única de `init` es de la CLI y no se prueba aquí.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer } from "./d1-ayudas.js";

describe("E3-09: /forge avisa antes de especificar", () => {
  const t = leer("commands", "forge.md").replace(/\r\n/g, "\n");
  const i = t.indexOf("### Antes de especificar");

  test("comprueba con doctor y nombra Docker, proveedor y guardián", () => {
    assert.ok(i >= 0, "falta el apartado");
    const s = t.slice(i, t.indexOf("\n##", i + 5));
    for (const re of [/fragua doctor/, /Docker/, /proveedor/i, /guardián/i, /antes de especificar/i, /no instales nada/i]) assert.match(s, re, String(re));
    assert.ok(i < t.indexOf("### El paso de diseño"));
  });
});
