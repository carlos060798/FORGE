// @ts-check
/**
 * D1-B5 (consenso3 340 §2.4, §3.3): skill `microtexto` y su plantilla. La lista prohibida debe ser la misma que use la
 * comprobación sin modelo de D2-B5; si ese módulo aún no existe en la rama, esa parte se omite y lo dice.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

import { ROOT, existe, leer, skill } from "./d1-ayudas.js";

export const PROHIBIDAS = ["Bienvenido", "Haz clic aquí", "Ups", "Algo salió mal", "Enviar", "OK", "Lorem"];

describe("D1-B5: microtexto", () => {
  test("la skill trae la lista prohibida, el error en tres partes y botones de 4 palabras", () => {
    const t = skill("microtexto");
    for (const p of PROHIBIDAS) assert.ok(t.includes(p), p);
    assert.match(t, /qué pasó/i);
    assert.match(t, /qué sigue igual/i);
    assert.match(t, /qué hacer/i);
    assert.match(t, /4 palabras/);
    assert.match(t, /culpar/i);
  });
  test("trae ejemplo bueno y malo", () => {
    const t = skill("microtexto");
    assert.match(t, /Bueno/);
    assert.match(t, /Malo/);
  });
  test("la plantilla tiene la tabla id | pantalla | elemento | texto | alternativa | regla y las 3 reglas de voz", () => {
    const p = leer("plantillas", "diseno", "microtexto.md");
    assert.match(p, /\| id \| pantalla \| elemento \| texto \| alternativa \| regla \|/);
    assert.match(p, /Reglas de voz/i);
  });
  test("si D2 publicó la lista prohibida, coincide con la de la skill", async (t) => {
    if (!existe("core", "diseno", "microtexto.js")) { t.skip("core/diseno/microtexto.js (carril D2) aún no existe en esta rama"); return; }
    const m = await import(pathToFileURL(join(ROOT, "core", "diseno", "microtexto.js")).href);
    const lista = m.PROHIBIDAS ?? m.LISTA_PROHIBIDA;
    if (!Array.isArray(lista)) { t.skip("el módulo de D2 no exporta la lista con un nombre conocido"); return; }
    for (const p of lista) assert.ok(skill("microtexto").includes(String(p)), String(p));
  });
});
