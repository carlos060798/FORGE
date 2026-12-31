// @ts-check
/** D2-02 (330): lector del subconjunto YAML y validador de DESIGN.md. Sin modelo, sin red. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { leerBloqueTokens } from "../core/diseno/yaml-tokens.js";
import { validarDesignMd } from "../core/diseno/design-md.js";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "d2", "design-md");
const leer = (/** @type {string} */ n) => readFileSync(join(DIR, `${n}.md`), "utf8");
const codigos = (/** @type {{ codigo: string }[]} */ l) => [...new Set(l.map((e) => e.codigo))];

describe("D2-02: lector de tokens", () => {
  test("mapas, escalares, hex, listas en línea y listas de mapas", () => {
    const { tokens, errores } = leerBloqueTokens(`version: alpha\ncolors:\n  fondo: "#FAF7F2"\n  texto: #1F2A37   # comentario\nescala: [4, 8]\nfonts:\n  - familia: "system-ui"\n    licencia: "del sistema"\ncontrast-pairs:\n  - [texto, fondo, 4.5]\n`);
    assert.deepEqual(errores, []);
    assert.deepEqual(tokens, { version: "alpha", colors: { fondo: "#FAF7F2", texto: "#1F2A37" }, escala: [4, 8], fonts: [{ familia: "system-ui", licencia: "del sistema" }], "contrast-pairs": [["texto", "fondo", 4.5]] });
  });
  test("anclas, bloques y llaves de flujo no se admiten, con su línea", () => {
    for (const t of ["a: &x 1", "a: *x", "a: |\n  b", "a: {b: 1}", "a: !tag 1"]) {
      const r = leerBloqueTokens(t);
      assert.deepEqual(codigos(r.errores), ["DIS-YAML-NO-SOPORTADO"], t);
      assert.equal(r.errores[0].linea, 1);
    }
  });
  test("no contamina prototipos", () => {
    leerBloqueTokens("__proto__:\n  contaminado: 1\n");
    assert.equal(/** @type {any} */ ({}).contaminado, undefined);
  });
});

describe("D2-02: validador DESIGN.md", () => {
  test("el válido pasa en estricto y resuelve los pares en hex", () => {
    const r = validarDesignMd(leer("valido"), { modo: "estricto" });
    assert.deepEqual(r.errores, []);
    assert.ok(r.ok && r.pares.length >= 7);
    assert.match(r.pares[0].hexPrimero, /^#/);
  });
  for (const [fixture, codigo] of [["sin-frontmatter", "DIS-SIN-FRONTMATTER"], ["ref-rota", "DIS-REF-ROTA"], ["ciclo", "DIS-REF-CICLO"], ["par-falla", "DIS-PAR-FALLA"], ["yaml-ancla", "DIS-YAML-NO-SOPORTADO"]]) {
    test(`${fixture} → ${codigo}`, () => {
      const r = validarDesignMd(leer(fixture), { modo: "estricto" });
      assert.equal(r.ok, false);
      assert.ok(codigos(r.errores).includes(codigo), JSON.stringify(r.errores));
    });
  }
  test("títulos en inglés se admiten", () => {
    assert.deepEqual(validarDesignMd(leer("titulos-en"), { modo: "estricto" }).errores, []);
  });
  test("sección desconocida: error en estricto, aviso en modo aviso", () => {
    assert.ok(codigos(validarDesignMd(leer("desconocido"), { modo: "estricto" }).errores).includes("DIS-SECCION-DESCONOCIDA"));
    const r = validarDesignMd(leer("desconocido"), { modo: "aviso" });
    assert.ok(r.ok && codigos(r.avisos).includes("DIS-SECCION-DESCONOCIDA"), JSON.stringify(r));
  });
  test("versión, orden, pares obligatorios y licencia de fuente", () => {
    const v = leer("valido").replace(/\r\n/g, "\n");
    const con = (/** @type {string} */ t) => codigos(validarDesignMd(t, { modo: "estricto" }).errores);
    assert.ok(con(v.replace("version: alpha", "version: beta")).includes("DIS-VERSION"));
    assert.ok(con(v.replace("## Colores (Colors)", "## Formas (Shapes)")).includes("DIS-SECCION-ORDEN"));
    assert.ok(con(v.replace("  - [foco, fondo, 3]\n", "")).includes("DIS-PARES-MINIMOS"));
    assert.ok(con(v.replace('    licencia: "del sistema"\n', "")).includes("DIS-FUENTE-SIN-LICENCIA"));
  });
  test("el tema oscuro (colors-dark) pasa por los mismos pares", () => {
    const v = leer("valido").replace(/\r\n/g, "\n").replace("typography:\n", 'colors-dark:\n  fondo: "#111111"\n  texto: "#222222"\ntypography:\n');
    const r = validarDesignMd(v, { modo: "estricto" });
    assert.ok(r.errores.some((e) => e.codigo === "DIS-PAR-FALLA" && /oscuro/.test(e.mensaje)), JSON.stringify(r.errores));
  });
});
