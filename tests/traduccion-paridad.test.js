// @ts-check
/**
 * Spec 2026-12-04-traduccion-al-dia: lo que se puede comparar entre el original y la traducción sin entender el texto.
 * Que el sentido sea el mismo lo tiene que juzgar una persona.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const PARES = [["README.md", "README.en.md"], ["QUICK-START.md", "QUICK-START.en.md"]];

/** @param {string} t */
const bloques = (t) => [...t.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map((m) => m[1]);
/** Texto fuera de los bloques de órdenes. @param {string} t */
const prosa = (t) => t.replace(/^```[^\n]*\n[\s\S]*?^```/gm, "");
/** @param {string} t */
const estructura = (t) => ({
  apartados: (prosa(t).match(/^#{1,6} /gm) ?? []).length,
  filas: (prosa(t).match(/^\|/gm) ?? []).length,
  elementos: (prosa(t).match(/^\s*(?:-|\d+\.) /gm) ?? []).length,
  bloques: bloques(t).length,
});
/** Documentos enlazados, sin direcciones externas ni anclas. @param {string} t */
const documentos = (t) => [...prosa(t).matchAll(/\]\((?![a-z]+:|#)([^)#\s]+)(?:#[^)]*)?\)/g)].map((m) => m[1]).sort();
/** Órdenes de los bloques: las dos primeras palabras de cada línea (lo demás son textos de ejemplo traducidos). @param {string} t */
const ordenes = (t) => bloques(t).flatMap((b) => b.split("\n"))
  .map((l) => l.replace(/\s+#.*$/, "").trim())
  .filter((l) => /^(fragua|git|npm|node|cd|\/sdd\.|llm:|provider:|idea )/.test(l))
  .map((l) => { const [a, b = ""] = l.split(/\s+/); return a === "cd" || b.startsWith('"') ? a : `${a} ${b}`; });

describe("CA-001: paridad de los documentos de entrada", () => {
  for (const [es, en] of PARES) {
    const sinPar = (/** @type {string[]} */ l) => l.filter((d) => d !== es && d !== en);
    test(`CA-001-01: ${en} tiene la misma estructura que ${es}`, () => {
      assert.deepEqual(estructura(leer(en)), estructura(leer(es)));
    });
    test(`CA-001-02: ${en} enlaza los mismos documentos y cita las mismas órdenes`, () => {
      assert.deepEqual(sinPar(documentos(leer(en))), sinPar(documentos(leer(es))));
      assert.deepEqual(ordenes(leer(en)), ordenes(leer(es)));
    });
    test(`CA-001-03: ${en} dice en su primera línea que no la ha revisado una persona`, () => {
      assert.match(leer(en).split("\n")[0], /not reviewed by a person/i);
    });
  }

  test("CA-001-04: la fila de proveedores nombra todos los que el motor admite, en los dos idiomas", () => {
    const admitidos = readdirSync(join(RAIZ, "core", "llm-providers"))
      .map((f) => /^(.+)-provider\.js$/.exec(f)?.[1]).filter((n) => n !== undefined);
    assert.ok(admitidos.length >= 5);
    for (const [archivo, fila] of [["README.md", /^\| Proveedores LLM \|.*$/m], ["README.en.md", /^\| LLM providers \|.*$/m]]) {
      const linea = /** @type {RegExp} */ (fila).exec(leer(/** @type {string} */ (archivo)))?.[0];
      assert.ok(linea, `${archivo}: falta la fila de proveedores`);
      assert.deepEqual(admitidos.filter((p) => !linea.toLowerCase().includes(p)), [], `${archivo}: ${linea}`);
    }
  });
});
