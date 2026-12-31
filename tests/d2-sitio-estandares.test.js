// @ts-check
/**
 * D2-03 (330, 323 §4 filas [S]): con un DESIGN.md con tokens, `comprobar-sitio` mide además lo que se puede medir
 * leyendo el código, como avisos. Sin DESIGN.md con tokens, la salida es la de siempre.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { comprobarSitio } from "../core/sitio/comprobar.js";
import { construirInforme, textoDelInforme } from "../core/sitio/informe.js";
import { comoArreglarlo } from "../core/sitio/arreglos.js";

const DESIGN = readFileSync(new URL("./fixtures/d2/design-md/valido.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const pagina = (/** @type {string} */ cuerpo, estilo = "") => `<!doctype html>
<html lang="es"><head><title>Notas</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{color:#1F2A37;background:#FAF7F2}${estilo}</style></head><body><h1>Notas</h1>${cuerpo}</body></html>
`;
const BUENA = pagina('<label for="t">Título</label><input id="t"><button>Guardar nota</button>');

/** @param {Record<string,string>} archivos */
function sitio(archivos) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-sitio-"));
  try {
    mkdirSync(join(raiz, "web"));
    for (const [n, t] of Object.entries(archivos)) writeFileSync(join(raiz, n), t);
    return comprobarSitio(raiz, { sitio: "web" });
  } finally { rmSync(raiz, { recursive: true, force: true }); }
}
const propios = (/** @type {ReturnType<typeof comprobarSitio>} */ r) => r.avisos.map((a) => a.codigo);

describe("D2-03: estándares del sitio a partir de DESIGN.md", () => {
  test("sin DESIGN.md, o con uno sin tokens, el resultado es idéntico al de siempre", () => {
    const sin = sitio({ "web/index.html": pagina('<input><h3>Salto</h3>') });
    assert.equal("estandares" in sin, false);
    assert.deepEqual(sitio({ "web/index.html": pagina('<input><h3>Salto</h3>'), "DESIGN.md": "# Mi diseño\n\nAzul.\n" }), sin);
  });
  test("el sitio bueno no tiene avisos de diseño y dice N de M y lo que queda para una persona", () => {
    const r = sitio({ "web/index.html": BUENA, "DESIGN.md": DESIGN });
    assert.deepEqual(r.avisos, []);
    assert.equal(r.estandares?.pasan, r.estandares?.total);
    const texto = textoDelInforme(construirInforme({ comprobado: r, manuales: { casillas: [], aviso: null } }));
    assert.match(texto, new RegExp(`sin fallos detectables leyendo el código: ${r.estandares?.total} de ${r.estandares?.total}; 7 quedan para revisión humana`));
    assert.doesNotMatch(texto, /accesible|cumple WCAG|responsiv|\búnic[oa]\b/i);
  });
  for (const [codigo, archivos] of /** @type {[string, Record<string,string>][]} */ ([
    ["diseno_contraste", { "web/index.html": BUENA, "DESIGN.md": DESIGN.replace('texto-secundario: "#5B6472"', 'texto-secundario: "#9AA3AE"') }],
    ["color_fuera_de_paleta", { "web/index.html": BUENA, "web/e.css": ".x{color:#FF00FF}\n" }],
    ["zoom_bloqueado", { "web/index.html": BUENA.replace("initial-scale=1", "initial-scale=1, user-scalable=no") }],
    ["control_sin_nombre", { "web/index.html": pagina('<input type="text"><button></button>') }],
    ["encabezados", { "web/index.html": pagina("<h1>Otro</h1><h3>Salto</h3>") }],
    ["estado_solo_color", { "web/index.html": pagina('<span class="estado error"></span>') }],
    ["movimiento_sin_reduccion", { "web/index.html": pagina("<p>x</p>", "p{transition:opacity .2s}") }],
    ["fuente_sin_credito", { "web/index.html": BUENA, "DESIGN.md": DESIGN.replace('familia: "system-ui"\n    licencia: "del sistema"\n    url-licencia: ""', 'familia: "Inter"\n    licencia: "OFL-1.1"\n    url-licencia: "https://ejemplo.invalid/OFL.txt"') }],
    ["rasgo_de_plantilla", { "web/index.html": pagina("<p>x</p>", "p{background:linear-gradient(90deg,#7C3AED,#3B82F6)}") }],
  ])) {
    test(`${codigo}: aviso, sin cambiar el veredicto, con «cómo arreglarlo»`, () => {
      const r = sitio({ "DESIGN.md": DESIGN, ...archivos });
      assert.ok(propios(r).includes(codigo), JSON.stringify(r.avisos));
      assert.deepEqual(r.errores, []);
      assert.ok((r.estandares?.pasan ?? 99) < (r.estandares?.total ?? 0));
      assert.ok(comoArreglarlo(codigo));
    });
  }
});
