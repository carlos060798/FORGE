// @ts-check
/**
 * docs/SEGURIDAD-AGENTICA.md (plan del estado del arte, fase 8): una fila por riesgo ASI01–ASI10, cada defensa nombra
 * archivos que existen, cada fila dice lo que NO hay, y el nombre no confirmado de ASI04 se marca.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DOC = join(RAIZ, "docs", "SEGURIDAD-AGENTICA.md");

test("una fila por ASI01–ASI10, con archivos que existen y con lo que falta", () => {
  const texto = readFileSync(DOC, "utf8");
  const filas = texto.split("\n").filter((l) => /^\| \*\*ASI\d\d\*\*/.test(l));
  assert.deepEqual(filas.map((l) => /ASI\d\d/.exec(l)?.[0]), ["ASI01", "ASI02", "ASI03", "ASI04", "ASI05", "ASI06", "ASI07", "ASI08", "ASI09", "ASI10"]);
  for (const fila of filas) {
    const celdas = fila.split("|").map((c) => c.trim());
    assert.equal(celdas.length, 6, `cuatro columnas: ${fila.slice(0, 40)}`);
    const rutas = [...celdas[3].matchAll(/`([\w./-]+\.(?:js|mjs|sh|md))`/g)].map((m) => m[1]);
    assert.ok(rutas.length > 0 || /ninguna/i.test(celdas[3]), `${celdas[1]}: la defensa no nombra archivos`);
    for (const r of rutas) assert.ok(existsSync(join(RAIZ, r)), `${celdas[1]}: ${r} no existe`);
    assert.ok(celdas[4].length > 10, `${celdas[1]}: falta decir qué no hay`);
  }
  assert.match(filas[3], /no confirmado/i, "el nombre de ASI04 no está confirmado y se dice");
});
