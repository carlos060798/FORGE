// @ts-check
/**
 * S10 (plan Fragua 2.0): inventario con origen, licencia y huella de cada skill, guía de craft/ y base de diseño.
 * Una unidad sin entrada, o cambiada sin rehacer su huella, detiene la suite: quien la incorpora tiene que anotar de
 * dónde sale. Se rehace con `node scripts/inventario-origen.mjs`; que lo anotado sea cierto lo revisa una persona.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { INVENTARIO, comprobar, huella, unidades } from "../scripts/inventario-origen.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "inventario-origen.mjs");

/** Árbol mínimo con una skill, una guía y una base de diseño. */
function arbol() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-s10-")));
  for (const [r, t] of [["skills/una/SKILL.md", "a\n"], ["craft/guia.md", "b\n"], ["design-systems/base/DESIGN.md", "c\n"]]) {
    mkdirSync(dirname(join(d, r)), { recursive: true });
    writeFileSync(join(d, r), t);
  }
  mkdirSync(join(d, "scripts"));
  cpSync(GUION, join(d, "scripts", "inventario-origen.mjs"));
  return d;
}
const correr = (/** @type {string} */ d, /** @type {string[]} */ ...a) => spawnSync(process.execPath, [join(d, "scripts", "inventario-origen.mjs"), ...a], { encoding: "utf8", timeout: 60_000 });

describe("S10: inventario de origen", () => {
  test("cada skill, guía y base de diseño del paquete tiene origen, licencia y su huella vigente", () => {
    assert.ok(unidades(RAIZ).length > 40);
    assert.deepEqual(comprobar(RAIZ), []);
  });

  test("lo que NOTICE declara adaptado no figura como sin origen ajeno", () => {
    const inv = JSON.parse(readFileSync(join(RAIZ, INVENTARIO), "utf8"));
    const adaptados = [...readFileSync(join(RAIZ, "NOTICE"), "utf8").matchAll(/^ {2}((?:craft|design-systems)\/[\w./-]+\.md)\s*$/gm)]
      .map((m) => m[1].replace(/\/DESIGN\.md$/, ""));
    assert.ok(adaptados.length >= 7, String(adaptados));
    for (const a of adaptados) assert.doesNotMatch(inv[a].origen, /^sin origen ajeno/, a);
  });

  test("la huella no depende de los finales de línea", () => {
    const d = arbol();
    const antes = huella(d, "craft/guia.md");
    writeFileSync(join(d, "craft", "guia.md"), "b\r\n");
    assert.equal(huella(d, "craft/guia.md"), antes);
  });

  test("falla con una unidad sin entrada, cambiada, sobrante o sin origen anotado", () => {
    const d = arbol();
    assert.equal(correr(d, "--verificar").status, 1);
    assert.equal(correr(d).status, 1, "las entradas nuevas quedan sin origen: hay que anotarlo");
    const ruta = join(d, INVENTARIO);
    const inv = JSON.parse(readFileSync(ruta, "utf8"));
    for (const e of Object.values(inv)) Object.assign(/** @type {object} */ (e), { origen: "propio", licencia: "MIT" });
    writeFileSync(ruta, JSON.stringify(inv));
    assert.equal(correr(d, "--verificar").status, 0);
    writeFileSync(join(d, "skills", "una", "SKILL.md"), "otra cosa\n");
    assert.match(correr(d, "--verificar").stderr, /skills\/una: la huella no coincide/);
    assert.equal(correr(d).status, 0, "rehacer la huella conserva el origen anotado");
    assert.equal(JSON.parse(readFileSync(ruta, "utf8"))["skills/una"].origen, "propio");
    mkdirSync(join(d, "skills", "nueva"));
    writeFileSync(join(d, "skills", "nueva", "SKILL.md"), "x\n");
    assert.match(correr(d, "--verificar").stderr, /skills\/nueva: sin entrada/);
    assert.equal(correr(d, "--verifcar").status, 2);
  });
});
