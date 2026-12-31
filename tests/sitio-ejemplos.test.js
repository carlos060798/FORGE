// @ts-check
/**
 * E5-04: ejemplos buenos y malos de lo que `comprobar-sitio` mide frente a DESIGN.md (contraste de los pares declarados,
 * colores fuera de paleta, campos con etiqueta y créditos de fotos y fuentes). El informe dice «sin fallos detectables
 * leyendo el código» y nunca da por «accesible» ni «responsivo» un sitio.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import { comprobarSitio } from "../core/sitio/comprobar.js";
import { construirInforme, textoDelInforme } from "../core/sitio/informe.js";
import { comoArreglarlo } from "../core/sitio/arreglos.js";

const DESIGN = readFileSync(new URL("./fixtures/d2/design-md/valido.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const pagina = (/** @type {string} */ cuerpo) => `<!doctype html>
<html lang="es"><head><title>Notas</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{color:#1F2A37;background:#FAF7F2}</style></head><body><h1>Notas</h1>${cuerpo}</body></html>
`;
const CAMPOS = '<label for="t">Título</label><input id="t"><button>Guardar nota</button>';
const FOTO = '<img src="img/Mi%20taller.jpg" alt="El taller">';

/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** @param {Record<string,string>} archivos  rutas relativas al proyecto; el sitio está en web/ */
function revisar(archivos) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-e504-"));
  creadas.push(raiz);
  for (const [n, t] of Object.entries({ "DESIGN.md": DESIGN, ...archivos })) {
    mkdirSync(dirname(join(raiz, n)), { recursive: true });
    writeFileSync(join(raiz, n), t);
  }
  const r = comprobarSitio(raiz, { sitio: "web" });
  const texto = textoDelInforme(construirInforme({ comprobado: r, manuales: { casillas: [], aviso: null } }));
  return { r, texto, codigos: r.avisos.map((a) => a.codigo) };
}

const foto = { "web/index.html": pagina(CAMPOS + FOTO), "web/img/Mi taller.jpg": "jpg" };

describe("E5-04: fotos con crédito", () => {
  test("malo: una foto sin crédito anotado se avisa, con su nombre y cómo arreglarlo, sin cambiar el veredicto", () => {
    const { r, codigos } = revisar(foto);
    assert.ok(codigos.includes("foto_sin_credito"), JSON.stringify(r.avisos));
    assert.match(r.avisos.find((a) => a.codigo === "foto_sin_credito")?.mensaje ?? "", /Mi taller\.jpg/);
    assert.deepEqual(r.errores, []);
    assert.ok(comoArreglarlo("foto_sin_credito"));
  });
  test("bueno: con la foto nombrada en un archivo de créditos no se avisa", () => {
    const { codigos } = revisar({ ...foto, "CREDITOS-TERCEROS.md": "- mi taller.jpg: foto propia.\n" });
    assert.ok(!codigos.includes("foto_sin_credito"), codigos.join());
  });
  test("las imágenes en datos, vectoriales y los iconos de la pestaña no son fotos", () => {
    const { codigos } = revisar({ "web/index.html": pagina(CAMPOS + '<link rel="icon" href="i.png"><img src="logo.svg" alt="Logo"><img src="data:image/png;base64,AA==" alt="x"><img src="  data:image/x.png" alt="y"><img src="vistas/sinpng" alt="z">'), "web/i.png": "p", "web/logo.svg": "<svg xmlns='http://www.w3.org/2000/svg'></svg>" });
    assert.ok(!codigos.includes("foto_sin_credito"), codigos.join());
  });
  test("sin DESIGN.md con tokens no se mide: la salida es la de siempre", () => {
    const { r } = revisar({ ...foto, "DESIGN.md": "# Diseño\n" });
    assert.equal("estandares" in r, false);
    assert.ok(!r.avisos.some((a) => a.codigo === "foto_sin_credito"));
  });
});

describe("E5-04: el informe nunca dice «accesible» ni «responsivo»", () => {
  const MALOS = /** @type {const} */ ([
    ["contraste", { "web/index.html": pagina(CAMPOS), "DESIGN.md": DESIGN.replace('texto-secundario: "#5B6472"', 'texto-secundario: "#9AA3AE"') }, "diseno_contraste"],
    ["paleta", { "web/index.html": pagina(CAMPOS), "web/e.css": ".x{color:#FF00FF}\n" }, "color_fuera_de_paleta"],
    ["campo sin etiqueta", { "web/index.html": pagina('<input type="email">') }, "control_sin_nombre"],
    ["foto sin crédito", foto, "foto_sin_credito"],
  ]);
  test("bueno: dice «sin fallos detectables leyendo el código» y nada más", () => {
    const { r, texto } = revisar({ "web/index.html": pagina(CAMPOS) });
    assert.deepEqual(r.avisos, []);
    assert.match(texto, /sin fallos detectables leyendo el código: (\d+) de \1;/);
    assert.doesNotMatch(texto, /accesible|responsiv/i);
  });
  for (const [nombre, archivos, codigo] of MALOS) {
    test(`malo (${nombre}): avisa, descuenta una fila y no usa esas palabras`, () => {
      const { r, texto, codigos } = revisar(archivos);
      assert.ok(codigos.includes(codigo), JSON.stringify(r.avisos));
      assert.ok((r.estandares?.pasan ?? 99) < (r.estandares?.total ?? 0));
      assert.doesNotMatch(texto, /accesible|responsiv/i);
    });
  }
});
