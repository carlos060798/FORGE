// @ts-check
/** D2-01 (330): ajuste de un color en pasos de luminosidad OKLCH hasta el contraste mínimo. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ajustarHastaContraste, razonContraste } from "../core/diseno/contraste.js";

describe("D2-01: ajustarHastaContraste", () => {
  test("el gris que falla llega a 4,5:1 en menos de 50 pasos", () => {
    const r = ajustarHastaContraste("#8A919C", "#FAF7F2", 4.5);
    assert.ok(r.razon >= 4.5 && r.pasos > 0 && r.pasos < 50, JSON.stringify(r));
    assert.equal(razonContraste(r.hex, "#FAF7F2"), r.razon);
    assert.match(r.hex, /^#[0-9A-F]{6}$/);
  });
  test("sobre fondo oscuro aclara; si ya llega, no toca el color", () => {
    assert.ok(ajustarHastaContraste("#555555", "#101010", 4.5).razon >= 4.5);
    assert.deepEqual(ajustarHastaContraste("#1F2A37", "#FAF7F2", 4.5), { hex: "#1F2A37", razon: 13.6, pasos: 0 });
  });
  test("mínimo imposible o hex malo: error con código", () => {
    assert.throws(() => ajustarHastaContraste("#777777", "#777777", 22), { codigo: "DIS-CONTRASTE-imposible" });
    assert.throws(() => ajustarHastaContraste("rojo", "#FFFFFF", 4.5), { codigo: "DIS-HEX" });
  });
});
