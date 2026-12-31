// @ts-check
/** D2-07 (330): página autocontenida para enseñar, sin red y sin la librería Mermaid. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { paginaParaEnsenar, leerFlujo } from "../core/diseno/pagina-ensenar.js";
import { comprobarSinRed } from "../core/diseno/sin-red.js";

const flujos = "# Flujos\n\n```mermaid\nflowchart TD\n  inicio[Abrir] --> nota{¿Hay notas?}\n  nota -->|sí| exito([Lista])\n  nota -- no --> vacio([Vacío])\n```\n";
const piezas = {
  brief: "# Brief\n\n<script>alert(1)</script>\n\n## No incluye\n- Cuentas de usuario\n",
  flujos,
  pantallas: { "inicio.html": '<!doctype html><title>Inicio</title><img src="https://malo.invalid/x.png"><p data-n="1">Nota</p>', "lista.html": "<p>Lista</p>" },
  direcciones: {},
};

describe("D2-07: página para enseñar", () => {
  const html = paginaParaEnsenar(piezas);
  test("un boceto aislado por pantalla, sin script ejecutable y con CSS de impresión", () => {
    assert.equal(html.match(/<iframe sandbox="" /g)?.length, 2);
    assert.match(html, /@media print/);
    assert.match(html, /@page\s*\{\s*size:\s*A4/);
    assert.doesNotMatch(html, /<script/i);
    assert.match(html, /default-src 'none'/);
  });
  test("lo no confiable se escapa y nada apunta a la red fuera de los bocetos aislados", () => {
    assert.deepEqual(comprobarSinRed(html).hallazgos, []);
    assert.match(html, /&lt;script&gt;alert/);
  });
  test("sección «No incluye» y flujo en texto y en lista", () => {
    assert.match(html, /<h2>No incluye<\/h2>[\s\S]*Cuentas de usuario/);
    assert.match(html, /flowchart TD/);
    assert.match(html, /¿Hay notas\? → Lista \(sí\)/);
  });
  test("el analizador de flowchart saca nodos y aristas", () => {
    const f = leerFlujo(flujos.split("```mermaid\n")[1].split("```")[0]);
    assert.deepEqual(f.aristas.map((a) => [a.de, a.a, a.texto]), [["inicio", "nota", ""], ["nota", "exito", "sí"], ["nota", "vacio", "no"]]);
    assert.equal(f.nodos.get("nota"), "¿Hay notas?");
  });
  test("sin piezas dice qué falta y no inventa", () => {
    assert.match(paginaParaEnsenar({ pantallas: {}, direcciones: {} }), /No hay «No incluye» escrito/);
  });
});
