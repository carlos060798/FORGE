// @ts-check
/** D2-01 (330), parte usada por M2 (340): razón de contraste WCAG 2.x sin dependencias y sin red. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { razonContraste } from "../core/diseno/contraste.js";

test("tabla de 323 §3.1 sobre #FAF7F2", () => {
  const esperado = { "#1F2A37": 13.6, "#5B6472": 5.6, "#B4471F": 5.09, "#2F6F5E": 5.53, "#8A919C": 2.97, "#9AA3AE": 2.39, "#E8E2D8": 1.21 };
  for (const [hex, r] of Object.entries(esperado)) assert.equal(razonContraste(hex, "#FAF7F2"), r, hex);
  assert.equal(razonContraste("#FFFFFF", "#B4471F"), 5.44);
  assert.equal(razonContraste("#fff", "#000"), 21);
});

test("un hex mal formado lanza DIS-HEX", () => {
  assert.throws(() => razonContraste("#12", "#FFFFFF"), (e) => /** @type {any} */ (e).codigo === "DIS-HEX");
  assert.throws(() => razonContraste("azul", "#FFFFFF"), (e) => /** @type {any} */ (e).codigo === "DIS-HEX");
});
