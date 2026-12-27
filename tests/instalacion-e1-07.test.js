// @ts-check
/**
 * E1-07 (P8; 130 §1.3 y §1.4, 102-A2 y A3): la instalación nunca deja el proyecto sin guardián por un gancho de la persona
 * con un nombre parecido, y nunca pisa un gancho ajeno que contenga `entrada.js`. Funciones puras: no se escribe nada.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { fusionarSettings } from "../core/instalacion/fusionar-settings.js";
import { fusionarHooks, hookAutonomo } from "../core/instalacion/hooks-anfitrion.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLANTILLA = JSON.parse(readFileSync(join(RAIZ, ".claude-plugin", ".claude", "settings.json"), "utf8"));
/** Entradas del guardián de la plantilla (las de PreToolUse que nombran pre-tool-guard) */
const guardianDe = (/** @type {any} */ s) => (s.hooks?.PreToolUse ?? []).flatMap((/** @type {any} */ g) => g.hooks ?? []).filter((/** @type {any} */ h) => JSON.stringify(PLANTILLA.hooks.PreToolUse).includes(JSON.stringify(h)));

describe("E1-07: un gancho propio con nombre parecido no deja sin guardián", () => {
  test("PreToolUse con my-pre-tool-guard-lint.js: se añade el guardián y se conserva el gancho de la persona", () => {
    const propio = { type: "command", command: "node scripts/my-pre-tool-guard-lint.js" };
    const previo = { hooks: { PreToolUse: [{ matcher: "*", hooks: [propio] }] } };
    const r = fusionarSettings(JSON.stringify(previo), PLANTILLA);
    assert.equal(r.error, undefined);
    assert.equal(r.cambiado, true);
    const s = JSON.parse(r.texto);
    assert.ok(guardianDe(s).length > 0, "el guardián de la plantilla debía quedar registrado");
    assert.ok(JSON.stringify(s).includes("my-pre-tool-guard-lint.js"), "el gancho de la persona se conserva");
  });
  test("con el guardián de la plantilla ya registrado no se duplica", () => {
    const una = fusionarSettings(null, PLANTILLA).texto;
    const r = fusionarSettings(una, PLANTILLA);
    assert.equal(r.cambiado, false);
  });
});

describe("E1-07: un gancho ajeno con entrada.js no se pisa", () => {
  test("cursor: `node tools/entrada.js` se conserva y el de Fragua se añade", () => {
    const previo = { version: 1, hooks: { beforeShellExecution: [{ command: "node tools/entrada.js" }] } };
    const r = fusionarHooks("cursor", JSON.stringify(previo), hookAutonomo("cursor").orden);
    assert.equal(r.error, undefined);
    const texto = JSON.stringify(JSON.parse(r.texto));
    assert.ok(texto.includes("node tools/entrada.js"), "el gancho de la persona desapareció");
    assert.ok(texto.includes(".fragua/guardian/entrada.js"), "falta el guardián de Fragua");
  });
  test("una entrada anterior de Fragua sí se renueva en su sitio (no se duplica)", () => {
    const orden = hookAutonomo("cursor").orden;
    const una = fusionarHooks("cursor", null, orden).texto;
    const r = fusionarHooks("cursor", una, orden);
    assert.equal(r.cambiado, false);
  });
});
