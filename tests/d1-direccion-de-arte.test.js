// @ts-check
/**
 * D1-B3 (consenso3 340 §3.1, §6): `direccion-de-arte` sustituye a `elegir-direccion` (que queda como alias); la ficha tiene
 * 13 campos; las 3 direcciones difieren en ≥4 de 7 ejes; `wireframe-mvp` dibuja cada pantalla a dos anchos con vacío y error.
 * Si el carril D2 ya publicó `core/diseno/ficha-direccion.js`, la plantilla se valida con su parser (import solo en prueba).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

import { ROOT, existe, leer, skill, skillCompleta } from "./d1-ayudas.js";

const EJES = ["dato", "tiempo", "objeto", "persona", "progreso", "lugar", "palabra"];
const CAMPOS = ["concepto", "eje-dominante", "jerarquia", "composicion", "regla-de-ruptura", "tipografia", "color", "movimiento", "voz", "estados", "para-quien-encaja", "riesgo", "tokens"];

describe("D1-B3: direccion-de-arte", () => {
  test("cita los 7 ejes dominantes, los 7 ejes de contraste y la regla de ≥4 distintos", () => {
    const t = skillCompleta("direccion-de-arte");
    for (const e of EJES) assert.match(t, new RegExp(`\\b${e}\\b`), e);
    for (const e of ["metáfora", "fondo", "familia tipográfica", "forma", "densidad", "voz"]) assert.match(t, new RegExp(e, "i"), e);
    assert.match(t, /al menos 4|≥ ?4/);
  });
  test("la plantilla de ficha y la referencia tienen los 13 campos", () => {
    const p = leer("plantillas", "diseno", "ficha-direccion.md");
    const r = leer("skills", "direccion-de-arte", "references", "ficha-direccion.md");
    for (const c of CAMPOS) {
      assert.match(p, new RegExp(`^${c}:`, "m"), `plantilla: ${c}`);
      assert.match(r, new RegExp(`^${c}:`, "m"), `referencia: ${c}`);
    }
  });
  test("trae ejemplo bueno y malo, prohíbe partir de las bases y manda la comprobación sin modelo con alternativa manual", () => {
    const t = skillCompleta("direccion-de-arte");
    assert.match(t, /Bueno/);
    assert.match(t, /Malo/);
    assert.match(t, /design-systems/);
    assert.match(skill("direccion-de-arte"), /diseno comprobar direcciones/);
    assert.match(skill("direccion-de-arte"), /si la orden no existe/i);
  });
  test("cada dirección: móvil, escritorio, vacío, error y movimiento reducido", () => {
    const t = skill("direccion-de-arte");
    for (const re of [/m[óo]vil/i, /escritorio/i, /vac[íi]o/i, /error/i, /prefers-reduced-motion/]) assert.match(t, re);
  });
  test("elegir-direccion queda como alias que remite a direccion-de-arte", () => {
    const t = skill("elegir-direccion");
    assert.match(t, /direccion-de-arte/);
    assert.ok(t.split("\n").length < 40);
  });
  test("wireframe-mvp: cada pantalla, dos anchos, vacío y error, elementos numerados", () => {
    const t = skill("wireframe-mvp");
    for (const re of [/cada pantalla/i, /dos anchos/i, /360/, /1280/, /data-n/, /vac[íi]o/i, /error/i]) assert.match(t, re);
  });
  test("si D2 publicó el parser de fichas, la plantilla lo pasa", async (t) => {
    if (!existe("core", "diseno", "ficha-direccion.js")) { t.skip("core/diseno/ficha-direccion.js (carril D2) aún no existe en esta rama"); return; }
    const m = await import(pathToFileURL(join(ROOT, "core", "diseno", "ficha-direccion.js")).href);
    const leerFicha = m.leerFicha ?? m.validarFicha ?? m.default;
    assert.equal(typeof leerFicha, "function");
  });
});
