// @ts-check
/** D2-04 (E5-03): las tareas de pantalla reciben un bloque de diseño de 2 KB como mucho; las demás, nada. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { proyecto, ejecutarRol } from "./helpers-contexto.js";
import { esPantalla, bloqueDeDiseno, MAX_BYTES_DISENO } from "../core/ciclo/bloque-diseno.js";

const VALIDO = readFileSync(new URL("./fixtures/d2/design-md/valido.md", import.meta.url), "utf8")
  .split(String.fromCharCode(13)).join("")
  .replace("## Voz y contenido (Voice & Content Strategy)\ntexto", "## Voz y contenido (Voice & Content Strategy)\n- De tú, frases cortas.\n- Botones: verbo y objeto.");
const BOCETO = '<main><h1 data-n="1">Boletín</h1><label data-n="2">Documento <input></label><button data-n="3" aria-label="Consultar boletín"></button></main>';
const archivos = {
  "DESIGN.md": VALIDO,
  ".sdd/diseno/pantallas/01-ver-boletin.html": BOCETO,
  ".sdd/diseno/pantallas.md": "| Pantalla | Elemento | Qué hace | Criterio |\n|---|---|---|---|\n| 01-ver-boletin | 3 | pide el boletín | C-02 |\n| 02-otra | 1 | no va | C-09 |\n",
};
const pantalla = { descripcion: "## T1\n**Pantalla:** 01-ver-boletin\nHaz la pantalla" };

describe("D2-04: qué es una tarea de pantalla", () => {
  test("por sus archivos o por la marca", () => {
    assert.ok(esPantalla({ archivos: ["public/index.html"] }));
    assert.ok(esPantalla({ archivos: ["src/**/*.tsx"] }));
    assert.ok(esPantalla(pantalla));
    assert.ok(!esPantalla({ archivos: ["src/a.js"], descripcion: "la pantalla de siempre" }));
  });
});

describe("D2-04: el bloque", () => {
  test("una tarea sin pantalla produce el mismo mensaje byte a byte con y sin DESIGN.md", async () => {
    for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
      const antes = (await ejecutarRol(rol, proyecto({}), { archivos: ["src/a.js"] })).mensaje;
      const despues = (await ejecutarRol(rol, proyecto(archivos), { archivos: ["src/a.js"] })).mensaje;
      // El mapa del planner cambia al aparecer DESIGN.md: lo demás tiene que ser igual
      assert.equal(despues.replace(/\n\n## Archivos del proyecto[^]*?fin>>>/, ""), antes.replace(/\n\n## Archivos del proyecto[^]*?fin>>>/, ""));
    }
  });

  for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
    test(`${rol}: una tarea de pantalla lleva tokens, pares, voz, elementos del boceto y lo vetado, en 2 KB`, async () => {
      const r = await ejecutarRol(rol, proyecto(archivos), pantalla);
      for (const re of [/acento #B4471F/, /system-ui/, /8px/, /texto\/fondo ≥ 4\.5/, /De tú, frases cortas/, /2\. label: Documento/, /3\. button: Consultar boletín/, /pide el boletín/, /degradado violeta-azul/]) assert.match(r.mensaje, re);
      assert.doesNotMatch(r.mensaje, /02-otra|leer_skill/);
      const ev = r.eventos.find((e) => e.type === "ciclo:contexto_proyecto");
      assert.ok(ev?.payload.partes.diseno > 0 && ev.payload.partes.diseno <= MAX_BYTES_DISENO);
      assert.ok(ev?.payload.tokens > 0);
    });
  }

  test("nunca pasa de 2 KB y recorta primero lo menos importante", () => {
    const muchos = VALIDO.replace("colors:\n", `colors:\n${Array.from({ length: 200 }, (_, i) => `  extra-${i}: "#111111"`).join("\n")}\n`);
    const r = bloqueDeDiseno(proyecto({ ...archivos, "DESIGN.md": muchos }), pantalla, { turnos: true });
    // El número, escrito a mano: comparar con la constante no diría nada si alguien la sube (E5-03)
    assert.ok(Buffer.byteLength(r.texto) <= 2048, String(Buffer.byteLength(r.texto)));
    assert.match(r.texto, /Colores/);
  });

  test("en el modo por turnos dice dónde leer el detalle", () => {
    assert.match(bloqueDeDiseno(proyecto(archivos), pantalla, { turnos: true }).texto, /leer_skill/);
  });

  test("con un DESIGN.md inválido no hay bloque y queda el aviso", async () => {
    const cwd = proyecto({ ...archivos, "DESIGN.md": VALIDO.replace('  acento: "#B4471F"', '  acento: "#EEEEEE"') });
    const r = await ejecutarRol("coder", cwd, pantalla);
    assert.doesNotMatch(r.mensaje, /Diseño del proyecto/);
    assert.ok(r.eventos.some((e) => e.type === "custom" && /DIS-BLOQUE-OMITIDO.*DIS-PAR-FALLA/.test(e.payload.message)));
  });

  test("sin DESIGN.md no pasa nada; una marca que intenta salir de la carpeta no lee nada", () => {
    assert.deepEqual(bloqueDeDiseno(proyecto({}), pantalla), { texto: "" });
    const r = bloqueDeDiseno(proyecto({ ...archivos, "secreto.html": '<p data-n="1">SECRETO</p>' }), { archivos: ["a.html"], pantalla: "../../../secreto" });
    assert.doesNotMatch(r.texto, /SECRETO/);
  });
});
