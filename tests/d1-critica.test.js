// @ts-check
/**
 * D1-B6 (consenso3 340 §2.3, §3.4, §4.4): `critica-con-ojo-externo` sustituye a `critica-diseno` (alias). Regla de contexto
 * limpio y declaración `modo: mismo-modelo-sin-agente-aparte` cuando el anfitrión no puede delegar en otro agente.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { PROMESAS, skill } from "./d1-ayudas.js";

describe("D1-B6: critica-con-ojo-externo", () => {
  test("contiene la regla de contexto limpio y el modo sin agente aparte", () => {
    const t = skill("critica-con-ojo-externo");
    assert.match(t, /contexto limpio/i);
    assert.match(t, /modo: mismo-modelo-sin-agente-aparte/);
    assert.match(t, /turno nuevo/i);
  });
  test("rúbrica: 5 segundos, logo tapado, gris, textos y estados; sin notas numéricas", () => {
    const t = skill("critica-con-ojo-externo");
    for (const re of [/5 segundos/, /logo tapado/i, /gris/i, /voz alta/i, /estados/i, /presentable/, /rehacer/]) assert.match(t, re);
    assert.match(t, /sin notas num[ée]ricas|nunca (una )?nota num[ée]rica|prohibido[^\n]*notas num[ée]ricas/i);
    assert.doesNotMatch(t, PROMESAS);
  });
  test("el veredicto ayuda pero no prueba nada", () => {
    assert.match(skill("critica-con-ojo-externo"), /no (es|cuenta como) (una )?prueba/i);
  });
  test("critica-diseno queda como alias", () => {
    const t = skill("critica-diseno");
    assert.match(t, /critica-con-ojo-externo/);
    assert.ok(t.split("\n").length < 40);
  });
});
