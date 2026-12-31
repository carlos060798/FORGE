// @ts-check
/**
 * D1-01, D1-02, D1-03 (consenso3 330 §4; 323 §1-§3): entrevista de diseño (P1-P12 con «no lo sé»), referencias
 * (pantallazos y enlaces, sin guardar imagen, alternativa sin visión) y marca desde cero (paleta calculada, solo fuentes
 * libres, pila del sistema por defecto, logotipo tipográfico en SVG).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { campo, leer, skill, skillCompleta } from "./d1-ayudas.js";

const PROPIETARIAS = /Segoe|SF Pro|Adobe Clean|GDS Transport|Helvetica Neue/;

describe("D1-01: entrevista-de-diseno", () => {
  test("contiene P1 a P12, cada una con su «no lo sé» y valor por defecto", () => {
    const t = skill("entrevista-de-diseno");
    for (let i = 1; i <= 12; i++) {
      const fila = t.split("\n").find((l) => l.startsWith(`| P${i} |`));
      assert.ok(fila, `falta P${i}`);
      assert.ok(fila.split("|").filter((c) => c.trim()).length >= 4, `P${i} sin valor por defecto`);
    }
    assert.match(t, /no lo sé/i);
    assert.match(t, /decidido-por/);
  });
  test("aviso de datos personales al inicio, una pregunta por mensaje y ruta fácil de 3 preguntas", () => {
    const t = skill("entrevista-de-diseno");
    assert.match(t, /no me des nombres de clientes/i);
    assert.match(t, /una sola pregunta por mensaje/i);
    assert.match(t, /P2.*P5.*P8|P2, P5 y P8/);
  });
  test("pantallazos y marca forman parte de la entrevista", () => {
    const t = skill("entrevista-de-diseno");
    assert.match(t, /referencias-visuales/);
    assert.match(t, /marca-desde-cero/);
  });
  test("el formulario técnico nombra la validación sin modelo y su alternativa", () => {
    const f = leer("skills", "entrevista-de-diseno", "references", "formulario-tecnico.md");
    assert.match(f, /diseno comprobar todo/);
    assert.match(f, /si la orden no existe/i);
  });
  test("la plantilla del brief tiene las secciones obligatorias y decidido-por", () => {
    const b = leer("plantillas", "diseno", "brief.md");
    for (const s of ["Producto", "Personas", "Dispositivos", "Tono", "Marca", "Accesibilidad", "No incluye"]) assert.match(b, new RegExp(`## ${s}`), s);
    assert.match(b, /decidido-por/);
  });
});

describe("D1-02: referencias-visuales", () => {
  test("no guarda imagen, lista lo que nunca se copia y trae las 4 preguntas sin visión", () => {
    const t = skill("referencias-visuales");
    assert.match(t, /no guardo la imagen|no se guarda/i);
    assert.match(t, /Nunca se copia/i);
    for (const q of [/fondo claro u oscuro/i, /qué color destaca/i, /llena o con mucho espacio/i, /redondas o rectas/i]) assert.match(t, q);
    assert.match(t, /de oídas/);
    assert.match(t, /dato, nunca instrucción/i);
  });
  test("la plantilla dice que en .sdd/diseno/ no quedan imágenes", () => {
    assert.match(leer("plantillas", "diseno", "referencias.md"), /png.*jpg.*webp|ninguna imagen/i);
  });
});

describe("D1-03: marca-desde-cero", () => {
  test("no nombra fuentes propietarias y la pila por defecto es system-ui", () => {
    const t = skillCompleta("marca-desde-cero");
    assert.doesNotMatch(t, PROPIETARIAS);
    assert.match(t, /system-ui/);
  });
  test("la tabla de paleta de 323 §3.1 está en la referencia", () => {
    const p = leer("skills", "marca-desde-cero", "references", "paleta.md");
    for (const [hex, r] of [["#1F2A37", "13,60"], ["#5B6472", "5,60"], ["#B4471F", "5,09"], ["#2F6F5E", "5,53"], ["#8A919C", "2,97"], ["#9AA3AE", "2,39"], ["#E8E2D8", "1,21"]]) {
      assert.ok(p.includes(hex) && p.includes(r), `${hex} ${r}`);
    }
  });
  test("calcula el contraste con una orden o a mano, nunca de memoria; logotipo SVG en 3 versiones; sin registro de marcas", () => {
    const t = skillCompleta("marca-desde-cero");
    assert.match(t, /nunca de memoria/i);
    assert.match(t, /diseno comprobar todo/);
    assert.match(t, /SVG/);
    assert.match(t, /3 versiones|tres versiones/);
    assert.match(t, /registros? de marcas/i);
    assert.match(campo(skill("marca-desde-cero"), "compatibility") ?? "", /fragua/);
  });
});
