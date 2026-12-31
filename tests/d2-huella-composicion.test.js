// @ts-check
/** D2-B2 (estudio de diseño 340 §6): huella de composición (M3), ejes (M4) y lista negra (M5), sin modelo. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { huellaComposicion, distanciaHuellas, comprobarHuellas } from "../core/diseno/huella-composicion.js";
import { ejesDeFicha, comprobarEjes } from "../core/diseno/ejes.js";
import { comprobarListaNegra } from "../core/diseno/lista-negra.js";
import { leerCss } from "../core/diseno/css.js";
import { leerHtml } from "../core/diseno/html.js";

const F = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "d2");
const leer = (...p) => readFileSync(join(F, ...p), "utf8");

describe("lectores mínimos de CSS y HTML", () => {
  test("el CSS separa reglas, @media, @keyframes e @import sin ejecutar nada", () => {
    const css = leerCss("@import 'x.css'; /* c */ a{color:red} @media (min-width:9px){b{color:blue}} @keyframes k{from{opacity:0}}");
    assert.deepEqual(css.imports, ["'x.css'"]);
    assert.equal(css.reglas.length, 2);
    assert.equal(css.reglas[1].media, "(min-width:9px)");
    assert.deepEqual(css.keyframes, ["k"]);
  });
  test("el HTML ignora el contenido de <script> y no se cuelga con etiquetas sin cerrar", () => {
    const h = leerHtml("<p class=a>uno<script>var x='<div>'</script><div><span>dos</div>");
    assert.equal(h.elementos.filter((e) => e.tag === "div").length, 1);
    assert.ok(h.elementos.find((e) => e.tag === "p").clases.includes("a"));
  });
});

describe("M3 huella de composición", () => {
  test("misma maqueta con otra paleta: distancia por debajo del umbral", () => {
    const a = huellaComposicion(leer("muestra", "plantilla-1.html"));
    const b = huellaComposicion(leer("muestra", "plantilla-2.html"));
    assert.ok(distanciaHuellas(a, b) < 2, JSON.stringify({ a, b }));
    const r = comprobarHuellas({ "plantilla-1.html": leer("muestra", "plantilla-1.html"), "plantilla-2.html": leer("muestra", "plantilla-2.html") });
    assert.equal(r.estado, "falla");
    assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-M3-cercanas"));
  });
  test("las tres direcciones de la muestra superan M3", () => {
    const r = comprobarHuellas({ "a.html": leer("muestra", "a.html"), "b.html": leer("muestra", "b.html"), "c.html": leer("muestra", "c.html") });
    assert.deepEqual(r.hallazgos, [], JSON.stringify(r.huellas));
    assert.equal(r.estado, "pasa");
  });
  test("repetir una huella registrada da DIS-M6-huella", () => {
    const h = huellaComposicion(leer("muestra", "a.html"));
    const r = comprobarHuellas({ "a.html": leer("muestra", "a.html") }, { registro: [h] });
    assert.ok(r.hallazgos.some((x) => x.codigo === "DIS-M6-huella"));
  });
});

describe("M4 ejes", () => {
  test("la muestra difiere en ≥4 ejes entre cada par", () => {
    const r = comprobarEjes({ "a.md": leer("muestra", "a.md"), "b.md": leer("muestra", "b.md"), "c.md": leer("muestra", "c.md") });
    assert.equal(r.estado, "pasa", JSON.stringify(r));
  });
  test("tres fichas casi iguales dan DIS-M4-cercanas", () => {
    const a = leer("muestra", "a.md");
    const b = a.replace(/^concepto:.*$/m, "concepto: otro resguardo de mostrador con número grande.");
    const r = comprobarEjes({ "a.md": a, "b.md": b });
    assert.equal(r.estado, "falla");
    assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-M4-cercanas"));
  });
  test("un eje que no se puede determinar no cuenta como diferencia: queda sin comprobar", () => {
    const e = ejesDeFicha("# Dirección A · X\nconcepto: algo\neje-dominante: dato\n");
    assert.equal(e.fondo, null);
    const r = comprobarEjes({ "a.md": "# Dirección A · X\nconcepto: uno\neje-dominante: dato\n", "b.md": "# Dirección B · Y\nconcepto: dos\neje-dominante: tiempo\n" });
    assert.equal(r.estado, "sin-comprobar");
  });
  test("la línea «ejes:» manda sobre la deducción", () => {
    const e = ejesDeFicha(leer("muestra", "a.md") + "\nejes: fondo=oscuro; densidad=aire\n");
    assert.equal(e.fondo, "oscuro");
    assert.equal(e.densidad, "aire");
  });
});

describe("M5 lista negra", () => {
  test("cada patrón vetado da su código", () => {
    const c = comprobarListaNegra(leer("lista-negra", "vetado.html")).hallazgos.map((h) => h.codigo);
    for (const x of ["DIS-M5-degradado-violeta-azul", "DIS-M5-sombra-unica", "DIS-M5-tarjetas-anidadas", "DIS-M5-una-familia", "DIS-M5-radio-unico", "DIS-M5-icono-en-baldosa"]) {
      assert.ok(c.includes(x), `${x} en ${c.join()}`);
    }
  });
  test("las direcciones de la muestra no tienen rasgos vetados", () => {
    for (const n of ["a.html", "b.html", "c.html"]) assert.deepEqual(comprobarListaNegra(leer("muestra", n)).hallazgos, [], n);
  });
});
