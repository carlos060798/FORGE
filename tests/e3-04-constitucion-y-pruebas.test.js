// @ts-check
/** E3-04: la constitución resumida y la orden de pruebas llegan a los tres roles del motor, dentro del tope y medidas. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { proyecto, ejecutarRol } from "./helpers-contexto.js";
import { resumenDeConstitucion, MAX_BYTES_CONSTITUCION } from "../core/ciclo/contexto-proyecto.js";

const CONSTITUCION = `<!--
INFORME: [VERSION]
-->
# Constitución del Proyecto: Notas

> **Versión:** 1.0.0 | **Ratificada:** 2026-01-01

## Propósito y Misión
Texto largo de propósito que no hace falta.

## Principios Fundamentales

### Principio I: Sin dependencias
El sistema DEBE funcionar sin paquetes externos.

**Razón:** porque sí, texto que se omite.

## Restricciones Arquitectónicas
- NO romper la API pública
- [...]

## Convenciones
- Archivos: kebab-case

## Proceso de Cambios
No hace falta.
`;
const RUTA = ".sdd/memoria/constitucion.md";

describe("E3-04: resumen sin modelo", () => {
  test("se queda con principios, restricciones y convenciones", () => {
    const r = resumenDeConstitucion(CONSTITUCION);
    assert.match(r, /Principio I: Sin dependencias\nEl sistema DEBE funcionar sin paquetes externos\./);
    assert.match(r, /NO romper la API pública/);
    assert.match(r, /kebab-case/);
    assert.doesNotMatch(r, /INFORME|Razón|\[\.\.\.\]|propósito que no hace falta|No hace falta|Ratificada/);
    assert.ok(r.indexOf("Principio I") < r.indexOf("kebab-case"));
  });
  test("una plantilla sin rellenar no aporta nada", () => {
    assert.equal(resumenDeConstitucion("# C\n\n## Principios\n\n### Principio I: [NOMBRE]\n\n[Descripción]\n\n**Razón:** [Por qué]\n"), "");
  });
  test("una enorme se recorta al tope", () => {
    const r = resumenDeConstitucion("## Principios\n" + "- regla larga con tilde á\n".repeat(2000));
    assert.ok(Buffer.byteLength(r) <= MAX_BYTES_CONSTITUCION);
    assert.match(r, /recortada/);
  });
});

describe("E3-04: llega a los tres roles", () => {
  for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
    test(`${rol}: constitución delimitada y orden de pruebas`, async () => {
      const r = await ejecutarRol(rol, proyecto({ [RUTA]: CONSTITUCION }), {});
      assert.match(r.mensaje, /forge-dato:[0-9a-f]+ inicio · constitución[^]*Sin dependencias/);
      assert.match(r.mensaje, /## Comando de pruebas del proyecto\nnode --test/);
      assert.equal(r.mensaje.match(/## Comando de pruebas del proyecto/g)?.length, 1);
      const ev = r.eventos.find((e) => e.type === "ciclo:contexto_proyecto");
      assert.ok(ev?.payload.tokens > 0 && ev.payload.partes.constitucion > 0);
    });
  }
  test("coder por turnos: la orden de pruebas va en el primer mensaje", async () => {
    let mensaje = "";
    await ejecutarRol("coder", proyecto({ [RUTA]: CONSTITUCION }), {}, {
      motor: { implementador: "turnos" },
      extra: {
        admiteHerramientas: () => true,
        conversar: async (/** @type {any} */ q) => {
          mensaje ||= String(q.mensajes[0].contenido);
          return { ok: true, contenido: [{ tipo: "texto", texto: "fin" }], stopReason: "fin", inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
        },
      },
    });
    assert.match(mensaje, /## Comando de pruebas del proyecto\nnode --test/);
  });
  test("con poco tope se recorta o se omite, sin parar la tarea", async () => {
    const r = await ejecutarRol("qa", proyecto({ [RUTA]: CONSTITUCION }), {}, { motor: { contexto_max_bytes: 200 } });
    assert.equal(r.parcial.revision, undefined);
    const ev = r.eventos.find((e) => e.type === "ciclo:contexto_proyecto");
    assert.ok((ev?.payload.bytes ?? 0) <= 200);
  });
});
