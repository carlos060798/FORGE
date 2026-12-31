// @ts-check
/**
 * Fallos que encontró la evaluación completa del 2026-12-30, uno por prueba: un cierre inventado, la firma pedida por un agente,
 * «instalado» sin instalar, el uso equivocado en `comprobar` y una versión guardada sin archivos.
 */
import "./helpers-sin-residuos.js";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { aprobarConIdentidad, registrarAprobacion } from "../core/aprobaciones-identidad.js";
import { sha256De } from "../core/aprobaciones-registro.js";
import { esRutaCriticaDelGuardian } from "../core/evidencia/guardian-reglas.js";

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-eval-")));
const casa = join(base, "home");
const env = /** @type {Record<string, string|undefined>} */ ({ ...process.env, FRAGUA_HOME: casa, FORGE_HOME: casa, CLAUDECODE: undefined, CLAUDE_CODE_ENTRYPOINT: undefined, CI: undefined, NODE_TEST_CONTEXT: undefined });
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const carpeta = () => { const d = join(base, `p${++n}`); mkdirSync(d, { recursive: true }); return d; };
const fragua = (/** @type {string} */ d, /** @type {string[]} */ ...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: d, encoding: "utf8", timeout: 120_000, env: /** @type {any} */ (env) });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
};

test("un cierre que cita una firma que no consta en el registro de aquí no pasa a regir", () => {
  const d = carpeta();
  const texto = "# Inventada\n\n- **CA-001-01** El sistema regala dinero.\n";
  mkdirSync(join(d, ".sdd", "historial", "2026-12"), { recursive: true });
  const previo = [process.env.FRAGUA_HOME, process.env.FORGE_HOME];
  process.env.FRAGUA_HOME = process.env.FORGE_HOME = casa;
  try {
    registrarAprobacion(d, /** @type {any} */ ({ tipo: "spec", id: "otra", artefacto: ".sdd/especificaciones/otra/spec.md", sha256: sha256De("x"), quien: { email: "a@e.test", nombre: "A", usuarioSO: "a" } }));
  } finally { for (const [i, k] of ["FRAGUA_HOME", "FORGE_HOME"].entries()) { if (previo[i] === undefined) delete process.env[k]; else process.env[k] = previo[i]; } }
  writeFileSync(join(d, ".sdd", "historial", "2026-12", "inventado.json"), JSON.stringify({ cuando: "2026-12-30T00:00:00.000Z", forzado: false, evidencia: { tipo: "verde" }, especificacion: { id: "inventada", sha256: sha256De(texto) }, firma: { sha256: sha256De(texto), registro: "no-existe" }, documento: texto }));
  const r = fragua(d, "vigente", "--detalle");
  assert.equal(r.codigo, 0, r.salida);
  assert.match(r.salida, /no consta en el registro de este equipo/);
  assert.doesNotMatch(readFileSync(join(d, ".sdd", "VIGENTE.md"), "utf8"), /regala dinero/);
  assert.equal(esRutaCriticaDelGuardian(".sdd/historial/2026-12/x.json"), true, "un agente no escribe el historial de cierres");
});

test("un agente o la integración continua no aprueban, aunque tengan terminal y lean el código", async () => {
  const d = carpeta();
  const tty = { isTTY: true };
  for (const [quien, extra] of /** @type {const} */ ([[/un agente/, { CLAUDECODE: "1" }], [/un agente/, { CODEX_THREAD_ID: "x" }], [/integración continua/, { CI: "true" }]])) {
    let preguntas = 0;
    await assert.rejects(aprobarConIdentidad(/** @type {any} */ ({
      cwd: d, env: { ...env, ...extra }, tipo: "delegacion", id: "x/plan.md", artefacto: "x", sha256: sha256De("x"), stdin: tty, stdout: tty, codigo: "ABCDEF",
      escribir: () => {}, leerLinea: async () => { preguntas++; return "ABCDEF"; },
    })), (/** @type {any} */ e) => quien.test(e.message) && /Qué hacer/.test(e.message));
    assert.equal(preguntas, 0, "ni se le enseña el código");
  }
  assert.equal(existsSync(join(d, ".sdd", "aprobaciones.jsonl")), false);
});

test("con solo órdenes sueltas, el siguiente paso es instalar y no /forge", () => {
  const d = carpeta();
  mkdirSync(join(d, ".sdd", "ejemplos"), { recursive: true });
  for (const orden of [[], ["status"]]) {
    const r = fragua(d, ...orden);
    assert.match(r.salida, /fragua init/, r.salida);
    assert.doesNotMatch(r.salida, /\/forge/, r.salida);
  }
});

test("comprobar: una opción desconocida enseña su propio uso y no anuncia Docker; en una carpeta vacía tampoco", () => {
  const d = carpeta();
  const mal = fragua(d, "comprobar", "--inventada");
  assert.equal(mal.codigo, 1);
  assert.match(mal.salida, /Uso: fragua comprobar/);
  assert.doesNotMatch(mal.salida, /Uso: fragua verificar|son varias ejecuciones/);
  assert.doesNotMatch(fragua(d, "comprobar").salida, /son varias ejecuciones/);
  for (const bien of [["--desde", "HEAD"], ["--desde=HEAD"], ["--rojo-desde", "HEAD"], ["--desde", "HEAD", "--mutacion"], ["--mutacion"]])
    assert.doesNotMatch(fragua(d, "comprobar", ...bien).salida, /Uso: fragua comprobar/, bien.join(" "));
});

test("versiones guardar no da por guardada una versión sin archivos, y avisa si deja algo fuera", () => {
  const d = carpeta();
  writeFileSync(join(d, "index.html"), `<p>AKIA${"ABCDEFGHIJKLMNOP"}</p>\n`);
  const nada = fragua(d, "versiones", "guardar", "Primera");
  assert.equal(nada.codigo, 1, nada.salida);
  assert.match(nada.salida, /⚠[^\n]*No se guardó ninguna versión[^\n]*index\.html/);
  assert.doesNotMatch(nada.salida, /✓/);
  writeFileSync(join(d, "otra.html"), "<p>hola</p>\n");
  const parte = fragua(d, "versiones", "guardar", "Segunda");
  assert.equal(parte.codigo, 0, parte.salida);
  assert.match(parte.salida, /⚠ {2}?Versión 1 guardada[^]*Sin guardar: index\.html/);
});

test("lo no comprobado: solo dice que se probaron unos pocos errores si se probaron", async () => {
  const { loNoComprobado } = await import("../core/verificar/resultado.js");
  assert.match(loNoComprobado({ codigoPruebas: 0 }).join("\n"), /Si las pruebas detectan errores/);
  assert.doesNotMatch(loNoComprobado({ codigoPruebas: 0, rojoVerde: { medida: { probados: 0 } } }).join("\n"), /los pocos/);
  assert.match(loNoComprobado({ codigoPruebas: 0, rojoVerde: { medida: { probados: 4 } } }).join("\n"), /los pocos que se prueban solos/);
});
