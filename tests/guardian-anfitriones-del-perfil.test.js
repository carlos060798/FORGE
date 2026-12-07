// @ts-check
/**
 * Spec 2026-12-06-herramienta-solo-como-dato, CA-004-01: la lista de herramientas que admite `fragua guardian probar`, su texto de
 * uso y el archivo y la variable de raíz con que se prueban salen de los perfiles, sin una rama propia de una herramienta.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { PERFILES } from "../core/enrutador/perfiles.js";
import { CON_HOOKS_Y_MCP_POR_DEFECTO } from "../core/instalacion/herramientas-destino.js";
import { ANFITRIONES_PROBABLES, eventosDePrueba } from "../core/instalacion/prueba-guardian.js";
import { cmdGuardian } from "../cli/comandos/guardian.js";

describe("guardian probar: las herramientas salen de una sola lista y de los perfiles", () => {
  test("las admitidas son las que se instalan con guardián y MCP por defecto, en el mismo orden", () => {
    assert.deepEqual([...ANFITRIONES_PROBABLES], [...CON_HOOKS_Y_MCP_POR_DEFECTO]);
  });
  test("todas tienen perfil con hooks y se sabe probarlas (un evento propio, o el contrato v1 del registro por plantilla)", () => {
    for (const c of ANFITRIONES_PROBABLES) {
      const p = /** @type {any} */ (PERFILES[c]);
      assert.ok(p?.hooks, `${c}: sin hooks en el perfil`);
      assert.ok(eventosDePrueba(c) !== null || p.registro === "plantilla", `${c}: sin evento de prueba`);
      assert.ok(typeof p.hooks.archivo === "string" && p.hooks.archivo.length > 0, `${c}: sin archivo de hooks`);
    }
  });
  test("las que se prueban por la orden registrada con args dicen en su perfil la variable de la raíz", () => {
    for (const c of ANFITRIONES_PROBABLES.filter((x) => PERFILES[x].registro === "plantilla")) {
      assert.match(String(/** @type {any} */ (PERFILES[c]).hooks.variableRaiz), /^[A-Z][A-Z0-9_]*$/, c);
    }
  });
  test("el texto de uso de `fragua guardian` nombra las herramientas probables, no una lista escrita a mano", () => {
    const dicho = [];
    const original = console.error;
    console.error = (/** @type {string} */ t) => { dicho.push(String(t)); };
    try { assert.equal(cmdGuardian([]), 1); } finally { console.error = original; }
    assert.ok(dicho[0].includes(`guardian probar --anfitrion ${ANFITRIONES_PROBABLES.join("|")}`), dicho[0]);
  });
});
