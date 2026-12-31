// @ts-check
/** D2-09 (330): revisión sin modelo: secretos, valores inseguros y dependencias solo con herramientas ya instaladas. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { revisarEstatico, textoDeRevision } from "../core/revision/estatica.js";

function con(/** @type {Record<string,string>} */ archivos, /** @type {(r: ReturnType<typeof revisarEstatico>) => void} */ fn) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-rev-"));
  try {
    for (const [n, t] of Object.entries(archivos)) { mkdirSync(dirname(join(raiz, n)), { recursive: true }); writeFileSync(join(raiz, n), t); }
    fn(revisarEstatico(raiz, Object.keys(archivos), { existeHerramienta: () => false }));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
}
const CLAVE = ["sk", "ant", "api03", "A".repeat(80)].join("-");

describe("D2-09: revisión estática", () => {
  test("secreto: P0 con archivo y línea, sin reproducir el valor", () => con({ "src/a.js": `const x = 1;\nconst k = "${CLAVE}";\n` }, (r) => {
    const h = r.hallazgos.find((x) => x.codigo === "REV-secreto");
    assert.deepEqual([h?.gravedad, h?.archivo, h?.linea], ["P0", "src/a.js", 2]);
    assert.ok(!textoDeRevision(r).includes(CLAVE));
  }));
  test("cors abierto, eval, innerHTML con datos y contraseña de ejemplo", () => con({ "src/s.js": "app.use(cors({ origin: '*' }));\neval(entrada);\nel.innerHTML = datos;\nconst password = 'admin123';\n" }, (r) => {
    assert.deepEqual(r.hallazgos.map((h) => [h.codigo, h.gravedad, h.linea]), [["REV-cors", "P2", 1], ["REV-eval", "P1", 2], ["REV-innerhtml", "P1", 3], ["REV-clave-ejemplo", "P2", 4]]);
  }));
  test("limpio: sin hallazgos, y las dependencias quedan «no comprobado»", () => con({ "src/l.js": "el.innerHTML = '';\nel.textContent = datos;\n" }, (r) => {
    assert.deepEqual(r.hallazgos, []);
    assert.ok(r.noComprobado.includes("dependencias"));
    assert.match(textoDeRevision(r), /no comprobado: dependencias/);
    assert.doesNotMatch(textoDeRevision(r), /\bseguro\b/i);
  }));
  test("fuera del proyecto o demasiado grande: no comprobado, nunca limpio", () => con({ "a.js": "x".repeat(600 * 1024) }, (r) => {
    assert.ok(r.noComprobado.some((x) => x.includes("a.js")));
  }));
});
