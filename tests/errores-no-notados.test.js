// @ts-check
/**
 * Los errores que las pruebas no notaron se enseñan en `run`, `status` y la entrega (spec 2026-12-29-retomar-y-aportar-datos, RF-002).
 * Con el proveedor de pruebas y el Docker falso; el caso de 9 de 40 reproduce el registro de un proyecto Python real.
 */

import "./helpers-sin-residuos.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { lineasDeNoNotados, medicionDe, medicionDelCiclo } from "../core/ciclo/errores-no-notados.js";
import { lineasDeLoNoNotado } from "../core/ciclo/index.js";
import { informeDeEntrega } from "../core/evidencia/entrega.js";
import { registrarVerificacion } from "../core/verificar/registro.js";
import { crearResultado } from "../core/verificar/resultado.js";
import { ejecutar, escenario, escribirGuion, eventos, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";

afterEach(async () => { await matarPendientes(); });

const lugar = (/** @type {string} */ ruta, /** @type {number} */ linea, antes = "x > 0", despues = "x <= 0") => ({ ruta, linea, operador: "comparacion", antes, despues });
/** El caso real: 9 de 40, entre ellos app/datos.py:149. */
const NUEVE = [lugar("app/datos.py", 149), ...[12, 30, 41, 57, 66, 80, 91, 103].map((n) => lugar("app/rutas.py", n))];
const evento = (/** @type {string} */ taskId, /** @type {any} */ payload, type = "ciclo:mutacion", ts = "2026-01-01T00:00:00.000Z") => ({ id: "e", type, ts, taskId, payload });

describe("lo que se dice", () => {
  test("cuántos, en qué archivo y línea, y qué hacer, sin palabras técnicas", () => {
    const l = lineasDeNoNotados(medicionDe({ probadas: 40, detectadas: 31, sobrevivientes: NUEVE }));
    assert.equal(l[0], "Las pruebas no notaron 9 de 40 errores puestos a propósito:");
    assert.ok(l.includes("  app/datos.py:149 — ninguna prueba nota si esta línea cambia"));
    assert.match(String(l.at(-1)), /Qué hacer: pide a tu asistente una prueba que falle si cambia/);
    assert.doesNotMatch(l.join("\n"), /mutaci|mutante|sobreviv|comparacion/i);
    assert.equal(l.length, 1 + 9 + 1);
  });

  test("con --detalle, el cambio que se hizo; sin él, los primeros y cuántos quedan", () => {
    const m = medicionDe({ probadas: 40, detectadas: 31, sobrevivientes: NUEVE });
    assert.ok(lineasDeNoNotados(m, { max: 2, verTodos: "fragua status --detalle los enseña todos" }).includes("  … y 7 más (fragua status --detalle los enseña todos)"));
    const d = lineasDeNoNotados(m, { max: 2, detalle: true }).join("\n");
    assert.match(d, /se cambió «x > 0» por «x <= 0» y todo siguió pasando/);
    assert.match(d, /app\/rutas\.py:103/);
  });

  test("dos cambios en la misma línea son un sitio; el recuento sigue siendo de errores", () => {
    const l = lineasDeNoNotados(medicionDe({ probadas: 4, detectadas: 2, sobrevivientes: [lugar("a.js", 3), lugar("a.js", 3, "1", "2")] }));
    assert.equal(l[0], "Las pruebas no notaron 2 de 4 errores puestos a propósito:");
    assert.equal(l.filter((x) => x.includes("a.js:3")).length, 1);
  });

  test("nada que decir si no se midió o si se notaron todos; el texto del proyecto va limpio", () => {
    assert.deepEqual(lineasDeNoNotados(medicionDe(null)), []);
    assert.deepEqual(lineasDeNoNotados(medicionDe({ probadas: 0, detectadas: 0, sobrevivientes: [] })), []);
    assert.deepEqual(lineasDeNoNotados(medicionDe({ probadas: 5, detectadas: 5, sobrevivientes: [] })), []);
    const sucio = lineasDeNoNotados(medicionDe({ probadas: 1, detectadas: 0, sobrevivientes: [lugar("a\u001b[31m\n.js", 1, `clave = "${"sk-ant-" + "api03-" + "A".repeat(40)}"`)] }), { detalle: true }).join("|");
    assert.doesNotMatch(sucio, /\u001b|A{40}/);
  });

  test("de cada tarea vale la última medición, y de una abortada, ninguna", () => {
    const m = medicionDelCiclo([
      evento("T1", { probadas: 10, detectadas: 1, sobrevivientes: [lugar("a.js", 1)] }), evento("T1", { probadas: 10, detectadas: 9, sobrevivientes: [lugar("a.js", 2)] }),
      evento("T2", { probadas: 5, detectadas: 4, sobrevivientes: [lugar("b.js", 7)] }),
      evento("T3", { probadas: 5, detectadas: 0, sobrevivientes: [lugar("c.js", 1)] }), evento("T3", { motivo: "abortada" }, "task_skipped"),
    ]);
    assert.deepEqual([m?.probadas, m?.detectadas, m?.sobrevivientes.map((s) => `${s.ruta}:${s.linea}`)], [15, 13, ["a.js:2", "b.js:7"]]);
  });
});

describe("run y status", () => {
  test("lo enseñan al terminar la tarea; el resultado y el modo por defecto no cambian", async () => {
    const e = escenario({ mutacionMax: 20 });
    // Unas pruebas que no miran esPar
    const flojas = `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { suma, esPar } from '../src/suma.js';\ntest('suma', () => { assert.equal(suma(2, 3), 5); esPar(4); });\n`;
    escribirGuion(e, { pruebas: { salida: "```json\n" + JSON.stringify({ archivos: [{ ruta: "tests/suma.test.js", contenido: flojas }] }) + "\n```" } });
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 0, r.salida);
    const p = eventos(e).find((x) => x.type === "ciclo:mutacion")?.payload;
    assert.equal(p.modo, "informar");
    assert.ok(p.probadas > p.detectadas);
    const s = p.sobrevivientes[0];
    const frase = `Las pruebas no notaron ${p.probadas - p.detectadas} de ${p.probadas} errores puestos a propósito`;
    for (const salida of [r.salida, (await ejecutar(e, ["status"], { real: true })).salida]) {
      assert.ok(salida.includes(frase), salida);
      assert.ok(salida.includes(`${s.ruta}:${s.linea} — ninguna prueba nota si esta línea cambia`), salida);
      assert.match(salida, /Qué hacer: pide a tu asistente una prueba/);
    }
    assert.match((await ejecutar(e, ["status", "--detalle"], { real: true })).salida, /se cambió «.+» por «.+» y todo siguió pasando/);
  });
});

describe("la entrega", () => {
  const PASA = { veredicto: /** @type {const} */ ("pasa"), codigoPruebas: 0, comando: "npm test", lenguaje: "javascript", imagen: "imagen-de-prueba:1" };
  /** @param {any} datos @param {any[]} suceso */
  function proyecto(datos, suceso) {
    const base = mkdtempSync(join(tmpdir(), "entrega-no-notados-"));
    const dir = join(base, "p");
    const env = { FORGE_HOME: join(base, "h") };
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "events.jsonl"), suceso.map((x) => JSON.stringify(x)).join("\n") + "\n");
    assert.equal(registrarVerificacion(dir, crearResultado(/** @type {any} */ ({ ...PASA, ...datos })), { env }).ok, true);
    return { dir, informe: () => /** @type {any} */ (informeDeEntrega(dir, { env })) };
  }
  const NUEVE_DE_40 = evento("T1", { probadas: 40, detectadas: 31, sobrevivientes: NUEVE });

  test("si la verificación no midió, enseña lo medido al construir y dice que no está firmado", () => {
    const { dir, informe } = proyecto({}, [NUEVE_DE_40, evento("T1", { probadas: 40, detectadas: 0, sobrevivientes: [lugar("despues.py", 1)] }, "ciclo:mutacion", "2999-01-01T00:00:00.000Z")]);
    const t = informe().texto;
    assert.match(t, /## Errores que las pruebas no notaron/);
    assert.match(t, /Las pruebas no notaron 9 de 40 errores puestos a propósito\. Medido al construir\..*no está firmado/);
    assert.match(t, /- `app\/datos\.py:149`: ninguna prueba nota si esta línea cambia\./);
    assert.doesNotMatch(t, /despues\.py/, "lo posterior a la verificación no cambia su informe");
    assert.match(lineasDeLoNoNotado(dir).join("\n"), /despues\.py:1/, "status sí enseña lo último");
  });

  test("si la verificación midió, manda lo suyo", () => {
    const mutacion = { solicitada: true, concluyente: true, veredicto: "medida", minima: null, archivos: ["a.js"], probadas: 5, detectadas: 4, lineaBase: "ok", sobrevivientes: [lugar("a.js", 8)] };
    const t = proyecto({ mutacion }, [NUEVE_DE_40]).informe().texto;
    assert.match(t, /no notaron 1 de 5 errores puestos a propósito\. Medido en esta verificación/);
    assert.match(t, /`a\.js:8`/);
    assert.doesNotMatch(t, /datos\.py/);
  });

  test("una ruta de un equipo no sale en el informe", () => {
    const t = proyecto({}, [evento("T1", { probadas: 2, detectadas: 1, sobrevivientes: [lugar("C:\\Users\\ana\\a.py", 3)] })]).informe().texto;
    assert.doesNotMatch(t, /ana/);
    assert.match(t, /un archivo cuyo nombre no se muestra/);
  });

  test("sin nada medido no se añade la sección", () => {
    assert.doesNotMatch(proyecto({}, []).informe().texto, /## Errores que las pruebas no notaron/);
  });
});
