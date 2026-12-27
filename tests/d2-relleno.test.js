// @ts-check
/** Textos de relleno en la propia pantalla (crítica 531, M10): también en otro idioma que el de la página. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { comprobarRelleno } from "../core/diseno/microtexto.js";

const pagina = (/** @type {string} */ cuerpo, lang = "es") => `<!doctype html><html lang="${lang}"><body>${cuerpo}</body></html>`;
const h = (/** @type {string} */ cuerpo, lang = "es") => comprobarRelleno(pagina(cuerpo, lang)).hallazgos;

describe("M8: relleno en las pantallas", () => {
  for (const c of [
    "<h1>Unlock the power of AI</h1>", "<p>Click here to continue</p>", "<button>Get Started</button>", "<a>Learn more</a>",
    "<p>Lorem ipsum dolor sit amet</p>", "<h2>Welcome to our platform</h2>", "<h2>Bienvenido</h2>", "<p>Haz clic aquí</p>",
    '<input placeholder="Your text here">', '<button aria-label="Submit">→</button>', "<h1>Elevate your experience</h1>",
  ]) {
    test(`relleno: ${c}`, () => assert.ok(h(c).some((x) => x.codigo === "DIS-M8-relleno"), c));
  }
  for (const [c, lang] of /** @type {[string,string][]} */ ([
    ["<button>Confirmar turno</button>", "es"], ["<p>El registro de UPS llega mañana</p>", "es"], ["<button>Get started</button>", "en"],
    ["<a>Learn more</a>", "en-GB"], ["<pre>lorem ipsum</pre><code>click here</code>", "es"], ["<p>Abre tu turno</p><!-- lorem ipsum -->", "es"],
    ["<script>var a='click here'</script>", "es"], ["<p>Software de taller</p>", "es"],
  ])) {
    test(`no es relleno (${lang}): ${c}`, () => assert.deepEqual(h(c, lang), []));
  }
  test("gravedad: aviso en la ruta fácil, error en la técnica", () => {
    assert.equal(h("<p>Lorem ipsum</p>")[0].gravedad, "aviso");
    assert.equal(comprobarRelleno(pagina("<p>Lorem ipsum</p>"), { ruta: "tecnica" }).hallazgos[0].gravedad, "error");
  });
});
