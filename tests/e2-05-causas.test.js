// @ts-check
/** E2-05: las dos investigaciones. Cada caso fija la causa observada. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { revisarContenido } from "../core/ciclo/control-salida.js";

const revisar = (ruta, texto) => revisarContenido(ruta, texto, null, { destinos_permitidos: [] });
const CABECERA = "const cabeceras = { origin: 'http://ejemplo.com' };";

describe("E2-05 a: el mismo dominio pasa en un archivo y se rechaza en otro", () => {
  test("sin ninguna llamada de red en el archivo, una URL suelta no es un destino", () => {
    assert.equal(revisar("pruebas/seguridad.test.js", CABECERA + "\n").ok, true);
  });
  test("con una llamada de red en cualquier línea, toda URL literal del archivo lo es", () => {
    const r = revisar("pruebas/api.test.js", CABECERA + "\nawait fetch(url);\n");
    assert.deepEqual([r.ok, r.ok === false && r.tipo, r.ok === false && r.destino, r.ok === false && r.linea], [false, "destino", "ejemplo.com", 1]);
  });
});

describe("E2-05: en go.mod y go.work el punto y coma no abre un comentario", () => {
  for (const ruta of ["go.mod", "go.work"]) {
    test(ruta, () => {
      assert.equal(revisar(ruta, ";x https://paquetes.sitio.io/m\n").ok, false);
    });
  }
});
