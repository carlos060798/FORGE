// @ts-check
/**
 * E6-05: `fragua medidas` muestra, desde los registros locales, el tiempo hasta la primera evidencia, la recuperación tras una
 * pausa, los criterios con prueba y los falsos éxitos. No envía nada, no ejecuta nada y no inventa lo que no está anotado.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import { calcularMedidas, cmdMedidas } from "../cli/comandos/medidas.js";
import { ROOT } from "./helpers.js";

const t = (/** @type {number} */ s) => new Date(Date.UTC(2026, 0, 10, 9, 0, s)).toISOString();
const ev = (/** @type {number} */ s, /** @type {string} */ type, payload = {}, taskId = undefined) => ({ id: `${s}`, type, ts: t(s), payload, ...(taskId ? { taskId } : {}) });

/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** @param {Record<string,string>} archivos */
function proyecto(archivos = {}) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-e605-"));
  creadas.push(raiz);
  for (const [n, c] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, n)), { recursive: true });
    writeFileSync(join(raiz, n), c);
  }
  return raiz;
}
const registro = (/** @type {object[]} */ eventos) => ({ ".sdd/events.jsonl": eventos.map((e) => JSON.stringify(e)).join("\n") + "\n{a medias\n" });

describe("calcularMedidas", () => {
  test("sin registros, todo es «sin medir» (null), nunca cero inventado", () => {
    const m = calcularMedidas([]);
    assert.equal(m.primeraEvidencia, null);
    assert.equal(m.pausas, null);
    assert.equal(m.falsosExitos, null);
  });

  test("primera evidencia: del primer registro a la primera ejecución en verde (ciclo o verificar)", () => {
    const m = calcularMedidas([ev(0, "task_started", {}, "T1"), ev(30, "ciclo:ejecucion", { categoria: "fail", exitCode: 1 }), ev(90, "verificar:resultado", { veredicto: "pasa" }), ev(95, "ciclo:ejecucion", { categoria: "pass", exitCode: 0 })]);
    assert.deepEqual(m.primeraEvidencia, { desde: t(0), hasta: t(90), ms: 90_000 });
  });

  test("recuperación: de cada pausa a que esa tarea se completa; las que siguen en pausa se cuentan aparte", () => {
    const m = calcularMedidas([
      ev(0, "task_paused", {}, "T1"), ev(10, "task_paused", {}, "T1"), ev(100, "task_completed", {}, "T1"),
      ev(200, "task_paused", {}, "T2"), ev(500, "task_completed", {}, "T2"),
      ev(600, "task_paused", {}, "T3"),
    ]);
    assert.deepEqual(m.pausas, { total: 3, recuperadas: 2, sinRecuperar: 1, medianaMs: 200_000 });
  });

  test("falsos éxitos: verificaciones del proyecto que fallaron después de dar tareas por completadas", () => {
    const m = calcularMedidas([
      ev(0, "verificar:resultado", { veredicto: "falla" }), // antes de completar nada: no cuenta
      ev(10, "task_completed", {}, "T1"), ev(20, "task_completed", {}, "T2"),
      ev(30, "verificar:resultado", { veredicto: "falla" }), ev(40, "verificar:resultado", { veredicto: "infraestructura" }),
      ev(50, "verificar:resultado", { veredicto: "pasa" }),
      ev(60, "verificar:resultado", { veredicto: "falla" }),
    ]);
    // Dos «falla» y un «pasa»: con cantidades distintas, contar una cosa por la otra no da la misma cifra
    assert.deepEqual(m.falsosExitos, { verificacionesTrasCompletar: 3, fallidas: 2 });
  });
});

describe("fragua medidas", () => {
  const correr = (/** @type {string} */ raiz, /** @type {string[]} */ ...args) => {
    /** @type {string[]} */ const salida = [];
    const codigo = cmdMedidas(["--cwd", raiz, ...args], { escribir: (x) => salida.push(x) });
    return { codigo, texto: salida.join("\n") };
  };

  test("un proyecto sin registros lo dice, sale con 0 y no crea nada", () => {
    const raiz = proyecto();
    const r = correr(raiz);
    assert.equal(r.codigo, 0);
    assert.equal(r.texto.match(/sin medir/g)?.length, 4, r.texto);
    assert.deepEqual(readdirSync(raiz), []);
  });

  test("con registros y especificación, enseña las cuatro medidas y sus límites", () => {
    const raiz = proyecto({
      ...registro([ev(0, "task_started", {}, "T1"), ev(65, "ciclo:ejecucion", { categoria: "pass", exitCode: 0 }), ev(70, "task_completed", {}, "T1")]),
      ".sdd/estado.json": JSON.stringify({ spec_activa: "s1" }),
      ".sdd/especificaciones/s1/spec.md": "# S\n- CA-001-01: uno\n- CA-001-02: dos\n",
      ".sdd/especificaciones/s1/.estado-tareas.json": JSON.stringify({ tareas: [{ id: "T1", cubre_cas: ["CA-001-01", "CA-001-02"] }] }),
      "tests/a.test.js": "// CA-001-01\n",
    });
    const r = correr(raiz);
    assert.equal(r.codigo, 0, r.texto);
    assert.match(r.texto, /primera evidencia: 1 min 5 s/i);
    assert.match(r.texto, /Criterios con prueba citada: 1 de 2/);
    assert.match(r.texto, /Pausas: ninguna/);
    assert.match(r.texto, /no se envía/i);
    const j = JSON.parse(correr(raiz, "--json").texto);
    assert.equal(j.primeraEvidencia.ms, 65_000);
    assert.deepEqual(j.criterios, { especificacion: "s1", conPrueba: 1, total: 2 });
  });

  test("una opción desconocida sale con 2", () => {
    assert.equal(correr(proyecto(), "--enviar").codigo, 2);
  });

  test("está en la CLI y en su ayuda", () => {
    const cli = (/** @type {string[]} */ ...a) => spawnSync(process.execPath, [join(ROOT, "cli", "index.js"), ...a], { cwd: proyecto(), encoding: "utf8", timeout: 60_000 });
    const r = cli("medidas");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /sin medir/);
    assert.match(cli("medidas", "--help").stdout, /fragua medidas/);
  });
});
