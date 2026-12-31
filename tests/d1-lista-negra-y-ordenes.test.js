// @ts-check
/**
 * D1-06 (la lista de la skill es la misma que la del código) y coherencia: ninguna skill ni plantilla nombra una orden de
 * diseño que la CLI no tiene.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { REGLAS_LISTA_NEGRA } from "../core/diseno/lista-negra.js";
import { ROOT, leer, skill } from "./d1-ayudas.js";

/** @param {string} dir @returns {string[]} */
const md = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile() && /\.(md|html)$/.test(e.name)).map((e) => join(e.parentPath, e.name));

describe("D1-06 y órdenes de diseño citadas", () => {
  test("la referencia de interfaz-base lista exactamente las reglas del código", () => {
    const t = leer("skills", "interfaz-base", "references", "lista-negra.md");
    assert.deepEqual([...t.matchAll(/^\| `([\w-]+)`/gm)].map((m) => m[1]), [...REGLAS_LISTA_NEGRA]);
    assert.match(skill("interfaz-base"), /references\/lista-negra\.md/);
  });
  test("skills y plantillas solo nombran «diseno comprobar»", () => {
    for (const f of [...md("skills"), ...md("plantillas")]) {
      assert.doesNotMatch(readFileSync(f, "utf8"), /diseno (validar|pagina)\b/, f);
    }
  });
});
