// @ts-check
/**
 * D1-07 (consenso3 330 D-f, D1-07; encargo del dueño): `web-moderna` es una skill PROPIA (texto escrito para Fragua, licencia
 * MIT del paquete) con atribución de la inspiración. No contiene texto de MDN ni de W3C ni de Modern Web Guidance, no usa
 * `npx` ni la red. Por eso no hay carpeta CC-BY: si un día se importa texto CC-BY 4.0, esta prueba exige su licencia.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { ROOT, existe, leer, skill } from "./d1-ayudas.js";

const refs = () => readdirSync(join(ROOT, "skills", "web-moderna", "references")).filter((f) => f.endsWith(".md"));

describe("D1-07: web-moderna propia", () => {
  test("tiene referencias por tema, todas enlazadas desde SKILL.md, con frontmatter de origen propio", () => {
    const s = skill("web-moderna");
    assert.ok(refs().length >= 5, refs().join());
    for (const f of refs()) {
      assert.ok(s.includes(`references/${f}`), `SKILL.md no enlaza ${f}`);
      const t = leer("skills", "web-moderna", "references", f);
      assert.match(t, /^---\norigen: propio\nlicencia: MIT\n/, f);
    }
  });
  test("references/atribucion.md cita la inspiración sin copiar texto y dice qué no se usó", () => {
    assert.ok(existe("skills", "web-moderna", "references", "atribucion.md"));
    const a = leer("skills", "web-moderna", "references", "atribucion.md");
    assert.match(a, /Modern Web Guidance/);
    assert.match(a, /no (se )?copi/i);
    assert.match(a, /MDN/);
  });
  test("ningún archivo usa MDN ni w3.org/TR como fuente del texto, ni npx, ni @latest", () => {
    for (const f of ["SKILL.md", ...refs().map((r) => `references/${r}`)]) {
      const t = leer("skills", "web-moderna", ...f.split("/"));
      assert.doesNotMatch(t, /developer\.mozilla\.org|w3\.org\/TR/, f);
      assert.doesNotMatch(t, /\bnpx\s|@latest/, f);
    }
  });
  test("si alguna vez entra texto CC-BY 4.0, lleva su licencia y NOTICE lo nombra", () => {
    const hay = refs().some((f) => /licencia: CC-BY-4\.0/.test(leer("skills", "web-moderna", "references", f)));
    if (!hay) return;
    assert.ok(existe("skills", "web-moderna", "references", "licencia-cc-by-4.0.md"));
    assert.match(leer("NOTICE"), /skills\/web-moderna/);
  });
});
