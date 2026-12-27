// @ts-check
/**
 * CA-001-04 (E5-07): la mutación altera el JavaScript de los <script> en línea de un HTML y deja intacto el resto. Lo que
 * no se puede analizar se dice y no cuenta como aprobado.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { aplicarAlteracion, generarAlteraciones, lenguajeDe, medirMutacion, scriptsSinAnalizar } from "../core/ciclo/mutacion.js";
import { mutacion } from "../core/ciclo/pruebas-confiables.js";
import { juzgarMedicion } from "../core/verificar/mutacion.js";

/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

const HTML = [
  "<!doctype html>",
  "<!-- <script>if (1 > 0) comentario();</script> -->",
  '<p title="<script>x = 1 < 2</script>" onclick="f(1)">a < b && c > 1</p>',
  "<style>p::after { content: '<script>y = 3</script>'; }</style>",
  '<script type="application/json">{"max": 3, "ok": true}</script>',
  '<script type="text/x-template"><li>{{ n > 1 }}</li></script>',
  '<script src="app.js">if (2 > 1) ignorado();</script>',
  "<script>",
  "  function cabe(n) { return n < 10; }",
  "</script>",
  "<SCRIPT TYPE='module'>",
  "  export const tope = 5;",
  "</SCRIPT >",
  "",
].join("\r\n");

const ROTO = "<p>x</p>\n<script>\n  if (a >  {\n</script>\n";

describe("CA-001-04: scripts en línea de un HTML", () => {
  test("solo se altera el JavaScript en línea, y el resto del documento queda igual", () => {
    assert.equal(lenguajeDe("web/index.HTML"), "html");
    const a = generarAlteraciones("index.html", HTML);
    assert.deepEqual(a.map((x) => [x.linea, x.despues]), [
      [9, "function cabe(n) { return null; }"], [9, "function cabe(n) { return n >= 10; }"], [9, "function cabe(n) { return n < 11; }"],
      [12, "export const tope = 6;"],
    ]);
    for (const x of a) {
      const n = aplicarAlteracion(HTML, x);
      assert.equal(n.slice(0, x.inicio), HTML.slice(0, x.inicio));
      assert.equal(n.slice(x.inicio + x.texto.length), HTML.slice(x.fin));
    }
    assert.deepEqual(scriptsSinAnalizar(HTML), []);
  });

  test("un script que no se puede analizar (o sin cerrar) se dice, con su línea", () => {
    assert.deepEqual(generarAlteraciones("index.html", ROTO), []);
    assert.deepEqual(scriptsSinAnalizar(ROTO), [2]);
    assert.deepEqual(scriptsSinAnalizar("<script>let a = 1;"), [1]);
  });

  /** @param {Record<string, string>} archivos */
  function proyecto(archivos) {
    const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-muthtml-")));
    creadas.push(d);
    for (const [r, t] of Object.entries(archivos)) writeFileSync(join(d, r), t);
    return d;
  }
  /** Pasa con el original y falla por aserción si cambia cualquier byte del archivo. */
  const runner = (/** @type {string} */ archivo, /** @type {string} */ original) => ({
    test: async (/** @type {string} */ copia) => (readFileSync(join(copia, archivo), "utf8") === original
      ? { exitCode: 0, stdout: "# pass 1\n" }
      : { exitCode: 1, stdout: "not ok 1 - cabe\n  ---\n  duration_ms: 1\n  code: 'ERR_ASSERTION'\n  ...\n# fail 1\n" }),
  });

  test("se mide, y con un script roto la medición lo dice y no vale", async () => {
    const cwd = proyecto({ "index.html": HTML, "roto.html": ROTO });
    const r = /** @type {any} */ (await medirMutacion({ cwd, archivos: ["index.html"], runner: runner("index.html", HTML), cobertura: null }));
    assert.deepEqual([r.probadas, r.detectadas, r.sinAnalizar], [4, 4, undefined]);

    const solo = /** @type {any} */ (await medirMutacion({ cwd, archivos: ["roto.html"], runner: runner("roto.html", ROTO), cobertura: null }));
    assert.notEqual(solo, null, "no es «nada que alterar»");
    assert.deepEqual([solo.puntuacion, solo.sinAnalizar], [null, [{ ruta: "roto.html", linea: 2 }]]);

    const ambos = /** @type {any} */ (await medirMutacion({ cwd, archivos: ["index.html", "roto.html"], runner: runner("index.html", HTML), cobertura: null }));
    const juicio = juzgarMedicion(ambos, { minima: 0.5, minConcluyentes: 1, archivos: [] });
    assert.equal(juicio.veredicto, "no_concluyente");
    assert.match(juicio.motivos.join(" "), /no se puede analizar.*roto\.html:2/);
  });

  test("la cobertura de node no ve los scripts de un HTML: no por eso se descartan sus cambios", async () => {
    const cwd = proyecto({ "index.html": HTML });
    const informe = { exitCode: 0, stdout: "# start of coverage report\n# file | line % | branch % | funcs % | uncovered lines\n# x.js | 100 | 100 | 100 | \n# end of coverage report\n" };
    const r = /** @type {any} */ (await medirMutacion({ cwd, archivos: ["index.html"], runner: runner("index.html", HTML), cobertura: { formato: "node", test: async () => informe } }));
    assert.equal(r.probadas, 4);
  });

  test("en el ciclo, con exigir, un script sin analizar no da la tarea por buena", async () => {
    const cwd = proyecto({ "index.html": HTML, "roto.html": ROTO });
    const estado = /** @type {any} */ ({ taskId: "T1", cwd, implementacion: { archivos: [{ ruta: "index.html" }, { ruta: "roto.html" }] }, pruebas: { archivos: [] } });
    const deps = /** @type {any} */ ({ config: { motor: { mutacion: "exigir", mutacion_max: 10, mutacion_max_archivos: 5 } }, runner: runner("index.html", HTML), log: { append: () => {} } });
    const { mutacion: m } = /** @type {any} */ (await mutacion(estado, deps));
    assert.equal(m.puntuacion, null);
    assert.match(m.omitida, /roto\.html:2/);
  });
});
