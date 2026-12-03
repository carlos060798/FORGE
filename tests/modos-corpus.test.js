// @ts-check
/**
 * Spec 2026-12-04-modos-en-init-y-diagnostico, CA-003 (CA-004-05 de 2026-11-27-modos-de-riesgo-y-persona): el corpus de los
 * detectores está en el repositorio y la tasa publicada en docs/DETECTORES-DE-RIESGO.md es la que se mide. No hay umbral de
 * aprobación: falla si falta el corpus, falta la tasa o la publicada no coincide.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { detectarDisparadores } from "../core/modos/detectores.js";
import { DATOS } from "../core/modos/tabla.js";
import { ROOT } from "./instalacion-ayudas.js";

const corpus = () => JSON.parse(readFileSync(join(ROOT, "tests", "corpus", "disparadores.json"), "utf8"));

/** @param {any[]} casos */
function medir(casos) {
  /** @type {Record<string, { esperados: number, detectados: number, no_detectados: number, falsas_alarmas: number }>} */
  const por = {};
  const de = (d) => (por[d] ??= { esperados: 0, detectados: 0, no_detectados: 0, falsas_alarmas: 0 });
  for (const caso of casos) {
    const dir = mkdtempSync(join(tmpdir(), "fragua-corpus-"));
    for (const [ruta, texto] of Object.entries(caso.archivos)) {
      mkdirSync(dirname(join(dir, ruta)), { recursive: true });
      writeFileSync(join(dir, ruta), String(texto));
    }
    const hallados = new Set(detectarDisparadores(dir).map((d) => d.dato));
    rmSync(dir, { recursive: true, force: true });
    for (const d of caso.esperado) { de(d).esperados++; if (hallados.has(d)) de(d).detectados++; else de(d).no_detectados++; }
    for (const d of hallados) if (!caso.esperado.includes(d)) de(d).falsas_alarmas++;
  }
  return Object.fromEntries(DATOS.filter((d) => por[d]).map((d) => [d, por[d]]));
}

describe("corpus de los detectores de riesgo", () => {
  test("el corpus está versionado, con casos positivos, negativos y fallos conocidos", () => {
    const c = corpus();
    assert.ok(c.casos.length >= 25, String(c.casos.length));
    assert.equal(new Set(c.casos.map((x) => x.nombre)).size, c.casos.length);
    for (const caso of c.casos) for (const d of caso.esperado) assert.ok(DATOS.includes(d), `${caso.nombre}: ${d}`);
    assert.ok(c.casos.some((x) => x.esperado.length === 0), "hay casos sin riesgo");
    for (const d of ["personales", "pagos", "auth", "publico", "borrado"]) assert.ok(c.casos.some((x) => x.esperado.includes(d)), d);
  });

  test("la tasa publicada es la que se mide, con aciertos y fallos", () => {
    const doc = readFileSync(join(ROOT, "docs", "DETECTORES-DE-RIESGO.md"), "utf8").replace(/\r\n/g, "\n");
    const publicado = /```json\n([\s\S]*?)\n```/.exec(doc)?.[1];
    assert.ok(publicado, "falta el bloque con la tasa publicada");
    const medido = medir(corpus().casos);
    assert.deepEqual(JSON.parse(publicado), { casos: corpus().casos.length, por_dato: medido });
    for (const [d, m] of Object.entries(medido)) {
      assert.match(doc, new RegExp(`\\| ${d} \\| ${m.esperados} \\| ${m.detectados} \\| ${m.no_detectados} \\| ${m.falsas_alarmas} \\|`), `fila de ${d}`);
    }
    assert.ok(Object.values(medido).some((m) => m.no_detectados > 0), "el corpus incluye lo que no se detecta");
  });

  test("los detectores son deterministas sobre el corpus", () => {
    assert.deepEqual(medir(corpus().casos), medir(corpus().casos));
  });
});
