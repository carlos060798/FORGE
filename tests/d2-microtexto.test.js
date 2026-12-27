// @ts-check
/** D2-B5 (estudio de diseño 340 §2.4 y §6, M8): microtexto sin modelo, en tabla y en el código. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { PROHIBIDAS_MICROTEXTO, leerMicrotexto, comprobarMicrotexto, comprobarMicrotextoEnCodigo } from "../core/diseno/microtexto.js";

const tabla = (filas) => [
  "# Microtexto", "", "| id | pantalla | elemento | texto | alternativa | regla |", "|---|---|---|---|---|---|",
  ...filas.map((f) => `| ${f.join(" | ")} |`), "",
].join("\n");
const BUENAS = [
  ["T-01", "01-confirmar-turno", "1 título", "Tu turno 047", "Turno 047", "el número primero"],
  ["T-02", "01-confirmar-turno", "4 botón", "Confirmo que voy", "Voy", "verbo + objeto"],
  ["T-03", "01-confirmar-turno", "error", "No se envió tu confirmación. El turno 047 no ha cambiado. [Reintentar]", "-", "qué pasó · qué sigue · qué hacer"],
];
const cod = (r) => r.hallazgos.map((h) => h.codigo);

describe("D2-B5 microtexto", () => {
  test("la lista prohibida contiene lo del estudio", () => {
    for (const p of ["bienvenido", "haz clic aquí", "ups", "algo salió mal", "lorem"]) assert.ok(PROHIBIDAS_MICROTEXTO.includes(p), p);
  });
  test("la tabla buena pasa y se lee", () => {
    assert.equal(leerMicrotexto(tabla(BUENAS)).filas.length, 3);
    assert.deepEqual(comprobarMicrotexto(tabla(BUENAS)).hallazgos, []);
  });
  test("«¡Ups! Algo salió mal» da prohibido y error sin tres partes", () => {
    const c = cod(comprobarMicrotexto(tabla([...BUENAS, ["T-04", "01-confirmar-turno", "error de red", "¡Ups! Algo salió mal", "-", "-"]])));
    assert.ok(c.includes("DIS-M8-prohibido"), c.join());
    assert.ok(c.includes("DIS-M8-error"), c.join());
    assert.ok(c.includes("DIS-M8-exclamacion"), c.join());
  });
  test("botón de más de 4 palabras, «Enviar» u «OK» solos y culpar a la persona", () => {
    const c = cod(comprobarMicrotexto(tabla([
      ["T-05", "p", "2 botón", "Pulsa aquí para confirmar tu turno", "-", "-"],
      ["T-06", "p", "3 botón", "Enviar", "-", "-"],
      ["T-07", "p", "error", "Introdujiste mal el correo. Nada se perdió. Corrígelo.", "-", "-"],
    ])));
    assert.ok(c.includes("DIS-M8-boton"), c.join());
    assert.ok(c.includes("DIS-M8-prohibido"), c.join());
    assert.ok(c.includes("DIS-M8-culpa"), c.join());
  });
  test("elemento numerado con texto en un boceto sin fila da DIS-M8-sin-fila", () => {
    const pantallas = { "01-confirmar-turno.html": '<h1 data-n="1">Tu turno</h1><button data-n="4">Confirmo</button><p data-n="5">Trae el cable</p><div data-n="6"></div>' };
    const r = comprobarMicrotexto(tabla(BUENAS), { pantallas });
    assert.deepEqual(r.hallazgos.map((h) => `${h.codigo}:${h.detalle.match(/\[\d+\]/)?.[0]}`), ["DIS-M8-sin-fila:[5]"]);
  });
  test("sin tabla da DIS-M8-sin-tabla", () => assert.deepEqual(cod(comprobarMicrotexto("# nada")), ["DIS-M8-sin-tabla"]));
  test("gravedad: aviso en la ruta fácil, error en la técnica", () => {
    const t = tabla([["T-1", "p", "botón", "OK", "-", "-"]]);
    assert.equal(comprobarMicrotexto(t, { ruta: "facil" }).hallazgos[0].gravedad, "aviso");
    assert.equal(comprobarMicrotexto(t, { ruta: "tecnica" }).hallazgos[0].gravedad, "error");
  });
});

describe("D2-B5 modo código", () => {
  test("busca literales prohibidos en src/ y textos de la tabla que no aparecen; no sigue enlaces ni lee fuera", () => {
    const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-micro-"));
    try {
      mkdirSync(join(raiz, "src", "ui"), { recursive: true });
      writeFileSync(join(raiz, "src", "ui", "Turno.jsx"), 'export const T = () => <button>Confirmo que voy</button>;\nconst e = "¡Ups! Algo salió mal";\n');
      writeFileSync(join(raiz, "src", "nota.bin"), "Bienvenido");
      const r = comprobarMicrotextoEnCodigo(tabla(BUENAS), { raiz });
      const c = r.hallazgos.map((h) => `${h.codigo}:${h.archivo}`);
      assert.ok(c.includes("DIS-M8-literal-prohibido:src/ui/Turno.jsx"), c.join());
      assert.ok(!c.some((x) => x.includes("nota.bin")), "solo lee extensiones de interfaz");
      assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-M8-texto-sin-usar" && /Tu turno 047/.test(h.detalle)));
    } finally { rmSync(raiz, { recursive: true, force: true }); }
  });
  test("sin carpeta src/ es sin comprobar", () => {
    const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-micro-"));
    try { assert.equal(comprobarMicrotextoEnCodigo(tabla(BUENAS), { raiz }).estado, "sin-comprobar"); }
    finally { rmSync(raiz, { recursive: true, force: true }); }
  });
});
