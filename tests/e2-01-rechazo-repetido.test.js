// @ts-check
/**
 * E2-01: la pausa dice motivo, archivo y qué hacer; el motivo llega al reintento; el mismo rechazo dos veces seguidas
 * detiene sin gastar el tercero. El caso fijo es la tarea atascada: las pruebas escriben hacia un destino no autorizado.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { proyecto, ejecutarRol } from "./helpers-contexto.js";

const bloque = (/** @type {{ ruta: string, contenido: string }[]} */ archivos) => "```json\n" + JSON.stringify({ archivos }) + "\n```";
const ATASCADA = bloque([{ ruta: "tests/api.test.js", contenido: 'await fetch("https://ejemplo.com/notas");\n' }]);
const BUENA = bloque([{ ruta: "tests/api.test.js", contenido: 'import "node:test";\n' }]);

/** Un modelo que contesta por turnos y guarda lo que recibe. @param {string[]} salidas */
function modelo(salidas) {
  /** @type {any[]} */ const llamadas = [];
  return {
    llamadas,
    llamar: async (/** @type {any} */ p) => {
      llamadas.push(p);
      return { ok: true, output: salidas[Math.min(llamadas.length, salidas.length) - 1], inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
    },
  };
}

describe("E2-01: la tarea atascada", () => {
  test("gasta dos llamadas y no tres, y la pausa dice archivo, motivo y qué hacer", async () => {
    const m = modelo([ATASCADA]);
    const r = await ejecutarRol("qa", proyecto(), {}, { extra: { llamar: m.llamar } });
    assert.equal(m.llamadas.length, 2);
    assert.equal(r.parcial.revision.motivo, "salida_invalida");
    const d = r.parcial.revision.detalle;
    assert.match(d, /tests\/api\.test\.js/);
    assert.match(d, /destino_nuevo/);
    assert.match(d, /localhost|example\.com/);
    assert.match(d, /continuar/);
    assert.match(d, /dos veces|2 veces/);
  });

  test("el motivo llega al reintento, sin el valor", async () => {
    const m = modelo([ATASCADA, BUENA]);
    const r = await ejecutarRol("qa", proyecto(), {}, { extra: { llamar: m.llamar } });
    assert.equal(m.llamadas.length, 2);
    assert.equal(r.parcial.revision, undefined);
    assert.match(m.llamadas[1].userPrompt, /se rechazó[^]*tests\/api\.test\.js[^]*destino_nuevo/i);
    assert.doesNotMatch(m.llamadas[1].userPrompt, /ejemplo\.com/);
    assert.equal(r.parcial.rechazo, null);
  });

  test("al continuar tras la pausa, otra vez lo mismo cuesta una llamada, no dos", async () => {
    const m = modelo([ATASCADA]);
    const cwd = proyecto();
    const primera = await ejecutarRol("qa", cwd, {}, { extra: { llamar: m.llamar } });
    const { qa } = await import("../core/ciclo/nodos.js");
    const estado = { ...primera.estado, ...primera.parcial, revision: null };
    const { crearRecuperador } = await import("../core/recuperacion/recuperador.js");
    const { POR_DEFECTO } = await import("../core/ciclo/config.js");
    const segunda = await qa(estado, /** @type {any} */ ({
      config: POR_DEFECTO, aliasDe: () => "sonnet", llamar: m.llamar, testCmd: "node --test", recuperar: crearRecuperador("archivos"),
      respaldo: { registrar: () => {} }, log: { append: () => {} }, runner: { test: async () => ({ exitCode: 1, stdout: "", stderr: "", durationMs: 1 }) },
    }));
    assert.equal(m.llamadas.length, 3);
    assert.match(segunda.revision?.detalle ?? "", /destino_nuevo/);
  });

  test("el implementador no gasta un tercer intento si el mismo rechazo se repite entre dos ejecuciones", async () => {
    const prueba = { ruta: "tests/a.test.js", contenido: 'import "node:test";\n' };
    const m = modelo([bloque([{ ruta: "src/a.js", contenido: "export const a = 1;\n" }, prueba])]);
    const cwd = proyecto({ "tests/a.test.js": prueba.contenido });
    const una = await ejecutarRol("coder", cwd, {}, { extra: { llamar: m.llamar } });
    assert.equal(una.parcial.revision, undefined, "con algo escrito se ejecutan las pruebas");
    const { coder } = await import("../core/ciclo/nodos.js");
    const { crearRecuperador } = await import("../core/recuperacion/recuperador.js");
    const { POR_DEFECTO } = await import("../core/ciclo/config.js");
    const deps = /** @type {any} */ ({
      config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, implementador: "bloque" } }, aliasDe: () => "sonnet", llamar: m.llamar, testCmd: "node --test",
      recuperar: crearRecuperador("archivos"), respaldo: { registrar: () => {} }, log: { append: () => {} },
    });
    const e2 = { ...una.estado, ...una.parcial };
    const dos = await coder(e2, deps);
    assert.match(m.llamadas[1].userPrompt, /tests\/a\.test\.js[^]*prueba_inmutable/);
    const tres = await coder({ ...e2, ...dos }, deps);
    assert.equal(m.llamadas.length, 2, "no hay tercera llamada");
    assert.match(tres.revision?.detalle ?? "", /tests\/a\.test\.js[^]*prueba_inmutable/);
    // Si la persona continúa, hay un intento más
    await coder({ ...e2, ...dos, ...tres, revision: null }, deps);
    assert.equal(m.llamadas.length, 3);
  });
});
