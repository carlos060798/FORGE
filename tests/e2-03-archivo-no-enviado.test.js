// @ts-check
/** E2-03: no se pide entero un archivo que no se envió entero. Se para antes de llamar, con el motivo. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { proyecto, ejecutarRol } from "./helpers-contexto.js";
import { coder } from "../core/ciclo/nodos.js";
import { crearRecuperador } from "../core/recuperacion/recuperador.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";

const GRANDE = "// relleno\n".repeat(4000); // unos 44 KB

describe("E2-03: archivo que no se envió entero", () => {
  test("un archivo de la tarea recortado detiene sin llamar a ningún modelo", async () => {
    const r = await ejecutarRol("coder", proyecto({ "src/grande.js": GRANDE }), { archivos: ["src/grande.js"] }, { motor: { contexto_max_bytes: 4096 } });
    assert.equal(r.llamadas.length, 0);
    assert.equal(r.parcial.revision?.motivo, "salida_invalida");
    assert.match(String(r.parcial.revision?.detalle), /ARCHIVO-NO-CABE[^]*src\/grande\.js[^]*contexto_max_bytes/);
  });

  test("si cabe entero, se llama como siempre", async () => {
    const r = await ejecutarRol("coder", proyecto({ "src/grande.js": GRANDE }), { archivos: ["src/grande.js", "src/a.js"] });
    assert.equal(r.llamadas.length, 1);
    assert.equal(r.parcial.revision, undefined);
  });

  test("un archivo propio que no cabe tras una ejecución tampoco se pide entero", async () => {
    const cwd = proyecto({ "src/propio.js": GRANDE });
    const base = await ejecutarRol("coder", cwd, {});
    /** @type {any[]} */ const llamadas = [];
    const estado = {
      ...base.estado,
      implementacion: { archivos: [{ ruta: "src/propio.js", sha256: "x" }] },
      ejecuciones: [{ iteracion: 1, categoria: "fail", stdoutCola: "", stderrCola: "falla" }],
    };
    const parcial = await coder(/** @type {any} */ (estado), /** @type {any} */ ({
      config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, implementador: "bloque" } }, aliasDe: () => "sonnet", testCmd: "node --test",
      llamar: async (/** @type {any} */ p) => { llamadas.push(p); return { ok: false, error: "no debía llamarse" }; },
      recuperar: crearRecuperador("archivos"), respaldo: { registrar: () => {} }, log: { append: () => {} },
    }));
    assert.equal(llamadas.length, 0);
    assert.match(String(parcial.revision?.detalle), /ARCHIVO-NO-CABE[^]*src\/propio\.js/);
  });
});
