// @ts-check
/** D2-B4 (estudio de diseño 340 §2.3 y §6): estructura de critica.md, sin modelo. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { comprobarCritica, leerCritica, MODOS_CRITICA } from "../core/diseno/critica.js";

const F = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "d2");
const leer = (...p) => readFileSync(join(F, ...p), "utf8").replace(/\r\n/g, "\n");
const piezas = () => ({ "direcciones/a.html": leer("muestra", "a.html"), "direcciones/b.html": leer("muestra", "b.html") });
const cod = (r) => r.hallazgos.map((h) => h.codigo);

describe("D2-B4 crítica", () => {
  test("modos admitidos", () => assert.deepEqual([...MODOS_CRITICA], ["subagente", "mismo-modelo-sin-subagente"]));

  test("la crítica bien hecha pasa y se lee por pieza", () => {
    const r = comprobarCritica(leer("critica", "buena.md"), { piezas: piezas() });
    assert.deepEqual(r.hallazgos, []);
    const c = leerCritica(leer("critica", "buena.md"));
    assert.equal(c.piezas.length, 2);
    assert.equal(c.piezas[1].veredicto, "rehacer");
  });

  test("«muy limpio y moderno» sin elemento da error", () => {
    const t = leer("critica", "buena.md").replace("- hallazgo: el sello compite con el número en móvil | elemento: .sello | cambio: bajarlo a 1,2 rem y moverlo bajo el número", "- hallazgo: muy limpio y moderno");
    const c = cod(comprobarCritica(t, { piezas: piezas() }));
    assert.ok(c.includes("DIS-CRITICA-adjetivo"), c.join());
    assert.ok(c.includes("DIS-CRITICA-sin-elemento"), c.join());
  });

  test("un elemento que no existe en la pieza da error; sin la pieza, sin comprobar", () => {
    const t = leer("critica", "buena.md").replace("elemento: .sello", "elemento: [9]");
    assert.ok(cod(comprobarCritica(t, { piezas: piezas() })).includes("DIS-CRITICA-elemento-inexistente"));
    const r = comprobarCritica(leer("critica", "buena.md"), { piezas: {} });
    assert.ok(r.hallazgos.every((h) => h.gravedad === "sin-comprobar"), JSON.stringify(r.hallazgos));
    assert.equal(r.estado, "sin-comprobar");
  });

  test("notas numéricas, más de 3 hallazgos, veredicto inválido y falta de modo dan error", () => {
    let t = leer("critica", "buena.md").replace("veredicto: presentable", "veredicto: 8/10, muy bien");
    let c = cod(comprobarCritica(t, { piezas: piezas() }));
    assert.ok(c.includes("DIS-CRITICA-nota") && c.includes("DIS-CRITICA-veredicto"), c.join());
    const extra = "- hallazgo: x mal alineado | elemento: p | cambio: alinear a la rejilla\n";
    t = leer("critica", "buena.md").replace("veredicto: presentable", extra.repeat(2) + "veredicto: presentable");
    assert.ok(cod(comprobarCritica(t, { piezas: piezas() })).includes("DIS-CRITICA-demasiados"));
    t = leer("critica", "buena.md").replace("modo: subagente\n", "");
    assert.ok(cod(comprobarCritica(t, { piezas: piezas() })).includes("DIS-CRITICA-modo"));
    t = leer("critica", "buena.md").replace(/^logo-tapado:.*\n/m, "");
    assert.ok(cod(comprobarCritica(t, { piezas: piezas() })).includes("DIS-CRITICA-falta"));
  });

  test("vacía o sin piezas da error", () => {
    assert.ok(cod(comprobarCritica("modo: subagente\n")).includes("DIS-CRITICA-sin-piezas"));
  });
});
