// @ts-check
/** D2-B6 (estudio de diseño 340 §6, M11): desborde a 360 y 390 px. Sin navegador nunca dice «pasa». */
import { test } from "node:test";
import assert from "node:assert/strict";
import { comprobarDesborde, ANCHOS } from "../core/diseno/desborde.js";

test("anchos 360 y 390", () => assert.deepEqual([...ANCHOS], [360, 390]));

test("sin medidor (D2-10 no resolvió el navegador) devuelve sin-comprobar, nunca pasa", async () => {
  const r = await comprobarDesborde("<p>x</p>", { archivo: "a.html" });
  assert.equal(r.estado, "sin-comprobar");
  assert.equal(r.hallazgos[0].codigo, "DIS-M11-sin-comprobar");
  assert.equal(r.hallazgos[0].gravedad, "sin-comprobar");
});

test("con medidor inyectado: desborde da DIS-M11 y sin desborde pasa", async () => {
  const medir = async (_html, ancho) => ({ scrollWidth: ancho === 360 ? 400 : 390, clientWidth: ancho });
  const r = await comprobarDesborde("<p>x</p>", { medir });
  assert.equal(r.estado, "falla");
  assert.match(r.hallazgos[0].detalle, /360/);
  const ok = await comprobarDesborde("<p>x</p>", { medir: async (_h, a) => ({ scrollWidth: a, clientWidth: a }) });
  assert.equal(ok.estado, "pasa");
});

test("un medidor que falla o devuelve basura es sin-comprobar, no pasa", async () => {
  assert.equal((await comprobarDesborde("x", { medir: async () => { throw new Error("sin navegador"); } })).estado, "sin-comprobar");
  assert.equal((await comprobarDesborde("x", { medir: async () => ({}) })).estado, "sin-comprobar");
});
