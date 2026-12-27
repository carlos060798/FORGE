// @ts-check
/**
 * E3-06 (plan 2.0): los agentes que usa el motor miden menos de 3 KB, no llevan órdenes de terminal (el motor no les da
 * terminal) y llevan dentro sus reglas de disciplina (consenso2 120 §7).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { leer } from "./d1-ayudas.js";

const AGENTES = ["tester", "desarrollador-backend", "arquitecto", "desarrollador-frontend"];
const cuerpo = (/** @type {string} */ a) => leer("agents", `${a}.md`).replace(/\r\n/g, "\n");

describe("E3-06: agentes del motor", () => {
  for (const a of AGENTES) {
    test(`${a}: menos de 3 KB`, () => {
      const n = Buffer.byteLength(cuerpo(a));
      assert.ok(n < 3072, `${a}: ${n} bytes`);
    });

    test(`${a}: ninguna orden de terminal en el cuerpo`, () => {
      const t = cuerpo(a);
      assert.doesNotMatch(t, /```(bash|sh|shell|powershell|cmd)/i);
      assert.doesNotMatch(t, /(^|[`\n])\s*(cat|grep|find|ls|head|npx|npm|node|mkdir|echo|python -m|cargo|go) [^\n]*/);
      assert.doesNotMatch(t, /2>\/dev\/null|\$\(/);
    });

    test(`${a}: dice qué hacer sin herramientas y no da por bueno lo que no se ha comprobado`, () => {
      const t = cuerpo(a);
      assert.match(t, /sin herramientas/i);
      assert.match(t, /código de salida|informe/i);
    });
  }

  test("tester: prueba comportamiento, valor esperado independiente y datos ficticios reservados", () => {
    const t = cuerpo("tester");
    assert.match(t, /comportamiento, no (el )?texto/i);
    assert.match(t, /valor esperado[^\n]*no se calcula con el código/i);
    assert.match(t, /example\.com/);
  });

  for (const a of ["desarrollador-backend", "desarrollador-frontend"]) {
    test(`${a}: lee el error, nombra la causa y al segundo fallo igual cambia de hipótesis`, () => {
      const t = cuerpo(a);
      assert.match(t, /lee el error/i);
      assert.match(t, /nombra la causa/i);
      assert.match(t, /segund[ao][^\n]*(cambia de hipótesis|otra hipótesis)/i);
      assert.match(t, /falta_contexto|no_puedo|bloquead/);
    });
  }

  test("arquitecto: cada tarea dice qué consume y qué provee, y las restricciones comunes", () => {
    const t = cuerpo("arquitecto");
    assert.match(t, /consume/i);
    assert.match(t, /provee/i);
    assert.match(t, /restricciones/i);
  });
});
