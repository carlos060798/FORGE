// @ts-check
/** D2-05 (330, D-d): distancia de paleta y pareja tipográfica frente a las bases y a huellas previas. Aviso, nunca parada. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { UMBRAL_DELTA_E, distanciaPaletas, huella, comprobarUnicidad, comprobarDirecciones, leerBases, paletasParecidas } from "../core/diseno/unicidad.js";

const tokens = (/** @type {string[]} */ c, tipos = ["Alfa", "Beta"]) => ({
  colors: { fondo: c[0], superficie: c[1], texto: c[2], "texto-secundario": c[3], acento: c[4] },
  typography: { principal: `'${tipos[0]}', serif`, apoyo: `${tipos[1]}, sans-serif` },
});
const A = tokens(["#FAF7F2", "#FFFFFF", "#1F2A37", "#5B6472", "#B4471F"]);
const B = tokens(["#101828", "#1D2939", "#F2F4F7", "#98A2B3", "#B4471F"], ["Gamma", "Delta"]);
const C = tokens(["#0B3D2E", "#14532D", "#ECFDF3", "#A6F4C5", "#FDE047"], ["Eps", "Zeta"]);
const codigos = (/** @type {{ avisos: { codigo: string }[] }} */ r) => r.avisos.map((a) => a.codigo);

describe("D2-05: unicidad", () => {
  test("umbral de D-d y huella de 5 papeles", () => {
    assert.equal(UMBRAL_DELTA_E, 0.10);
    assert.deepEqual(huella(A), { paleta: ["#FAF7F2", "#FFFFFF", "#1F2A37", "#5B6472", "#B4471F"], tipos: ["alfa", "beta"] });
    assert.equal(distanciaPaletas(huella(A), huella(A)), 0);
    assert.equal(distanciaPaletas(huella(A), huella(B)), 4);
  });
  test("igual a una base: DIS-SIMILAR-BASE; propio: pasa", () => {
    const bases = [{ nombre: "una-base", huella: huella(A) }];
    assert.ok(codigos(comprobarUnicidad(A, { bases, registro: [] })).includes("DIS-SIMILAR-BASE"));
    const r = comprobarUnicidad(B, { bases, registro: [] });
    assert.deepEqual(r, { ok: true, avisos: [], comparado: true });
  });
  test("huella repetida y tres direcciones casi iguales", () => {
    assert.ok(codigos(comprobarUnicidad(B, { bases: [], registro: [huella(B)] })).includes("DIS-SIMILAR-HUELLA"));
    assert.ok(codigos(comprobarDirecciones({ a: A, b: tokens(["#FAF7F2", "#FFFFFF", "#1F2A37", "#5B6472", "#B4471F"], ["X", "Y"]), c: C })).includes("DIS-DIRECCIONES-CERCANAS"));
    assert.deepEqual(comprobarDirecciones({ a: A, b: B, c: C }).avisos, []);
  });
  test("sin papeles suficientes no se compara: nunca «ok» por falta de datos", () => {
    const r = comprobarUnicidad({ colors: { carton: "#F3E9D8" } }, { bases: [], registro: [] });
    assert.equal(r.comparado, false);
  });
  test("calibrado: dos diseños claros con distinto acento no se parecen", () => {
    const claro = (/** @type {string} */ acento) => huella(tokens(["#FAFAFA", "#FFFFFF", "#111111", "#52525B", acento], [acento, "Beta"]));
    assert.equal(paletasParecidas(claro("#2563EB"), claro("#B4471F")), false);
    assert.equal(paletasParecidas(claro("#2563EB"), claro("#2A6BE0")), true);
    // Mismo acento con fondo oscuro es otra paleta
    assert.equal(paletasParecidas(huella(A), huella(B)), false);
  });
  test("calibrado con las bases: cada copia avisa y entre las ocho solo la pareja de acentos cercanos", () => {
    const bases = leerBases();
    for (const b of bases) assert.equal(paletasParecidas(b.huella, b.huella), true, b.nombre);
    const cercanas = bases.flatMap((a, i) => bases.slice(i + 1).filter((b) => paletasParecidas(a.huella, b.huella)).map((b) => `${a.nombre}+${b.nombre}`));
    assert.deepEqual(cercanas, ["neutral-modern+vibrant-consumer"]);
  });
  test("las bases del paquete se leen todas", () => {
    assert.equal(leerBases().length, 8);
  });
});
