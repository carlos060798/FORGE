// @ts-check
/**
 * E2-04: el veredicto dice qué no se comprobó y quién escribió las pruebas, la mutación separa «tiempo agotado» de
 * «detectado» y avisa de «0 variantes». Con el Docker falso (tests/fixtures/verificar-docker-falso.mjs).
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-nocomp-")));
process.env.FORGE_HOME = join(base, "home");
after(() => rmSync(base, { recursive: true, force: true }));

const { GuardadorArchivos } = await import("../core/ciclo/checkpoint-archivos.js");
const { estadoInicial } = await import("../core/ciclo/estado.js");

const PRUEBAS = `import {test} from "node:test"; import assert from "node:assert";
import {suma} from "../src/calc.js";
test("suma", () => { assert.equal(suma(2, 3), 5); });
`;
let n = 0;
/** @param {{ fuente?: string, pruebas?: string, estado?: Record<string, any> }} [o] */
function proyecto(o = {}) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(join(dir, "tests"), { recursive: true });
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(dir, "src", "calc.js"), o.fuente ?? "export function suma(a, b) { return a + b; }\n");
  writeFileSync(join(dir, "tests", "calc.test.js"), o.pruebas ?? PRUEBAS);
  if (o.estado) { mkdirSync(join(dir, ".sdd"), { recursive: true }); writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify(o.estado)); }
  return dir;
}
/** @param {string} dir @param {string[]} args @param {Record<string, string>} [env] */
function verificar(dir, args = [], env = {}) {
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const e = { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", ...env };
  const correr = (/** @type {string[]} */ extra) => spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args, ...extra], { encoding: "utf8", timeout: 240_000, env: e });
  const j = correr(["--json"]);
  return { codigo: j.status, json: JSON.parse(j.stdout), texto: () => correr([]).stdout };
}

/** Deja un punto de guardado del ciclo que dice haber escrito el archivo de pruebas. */
function puntoDelCiclo(/** @type {string} */ dir, { sellado = true } = {}) {
  const estado = estadoInicial({ id: "T1", agente: "desarrollador-backend", prompt: "suma" }, { runId: "r1", cwd: dir });
  estado.pruebas = { archivos: [{ ruta: "tests/calc.test.js", sha256: createHash("sha256").update(PRUEBAS).digest("hex") }], comando: "npm test" };
  const g = new GuardadorArchivos(join(dir, ".sdd", "motor", "r1"));
  g.guardar(estado.threadId, { nodo: "qa", siguiente: "implementar", estado });
  // Sin sello válido: como si el punto viniera de otro equipo
  if (!sellado) process.env.FORGE_HOME = join(base, "otro-home");
}

describe("la línea «no comprobado»", () => {
  test("un proyecto escrito por otra herramienta pasa, y se dice qué no se comprobó", () => {
    const r = verificar(proyecto());
    assert.equal(r.codigo, 0);
    assert.equal(r.json.veredicto, "pasa");
    const lista = r.json.noComprobado.join("\n");
    for (const re of [/sin el cambio/, /detectan errores/, /puertas/, /quién escribió las pruebas/i, /código de salida del programa/i]) assert.match(lista, re);
    assert.equal(r.json.autorPruebas.estado, "no_se_sabe");
    const texto = r.texto();
    assert.match(texto, /No comprobado:/);
    assert.match(texto, /Pruebas escritas por: no se sabe/);
    assert.doesNotMatch(texto, /completado/i);
  });
  test("tras un avance forzado se dice, y nunca «completado»", () => {
    const dir = proyecto({ estado: { pipeline_step: "done", avances_forzados: [{ from: "tasks", to: "done", motivo: "con prisa", cuando: "2026-12-01" }] } });
    const r = verificar(dir);
    assert.match(r.json.noComprobado.join("\n"), /a la fuerza/);
    assert.doesNotMatch(r.texto(), /completado/i);
  });
  test("sin ejecutar nada, lo primero es que no se ejecutó", () => {
    const r = verificar(proyecto(), [], { FALSO_SIN_DOCKER: "1" });
    assert.equal(r.codigo, 4);
    assert.match(r.json.noComprobado[0], /No se ejecutó ninguna prueba/);
  });
});

describe("quién escribió las pruebas", () => {
  test("declarado: lo dice la persona con --autor-pruebas, sin darlo por comprobado", () => {
    const r = verificar(proyecto(), ["--autor-pruebas", "mi asistente\u001b[31m"]);
    assert.equal(r.json.autorPruebas.estado, "declarado");
    assert.equal(r.json.autorPruebas.quien, "mi asistente[31m");
    assert.match(r.texto(), /Pruebas escritas por: mi asistente.*declarado, sin comprobar/);
  });
  test("verificado: el punto de guardado sellado del ciclo coincide con los archivos", () => {
    const dir = proyecto();
    puntoDelCiclo(dir);
    const r = verificar(dir);
    assert.equal(r.json.autorPruebas.estado, "verificado", JSON.stringify(r.json.autorPruebas));
    assert.doesNotMatch(r.json.noComprobado.join("\n"), /quién escribió las pruebas/i);
  });
  test("si la prueba cambió después, deja de estar verificado", () => {
    const dir = proyecto();
    puntoDelCiclo(dir);
    writeFileSync(join(dir, "tests", "calc.test.js"), PRUEBAS + "// retocada\n");
    assert.equal(verificar(dir).json.autorPruebas.estado, "no_se_sabe");
  });
  test("un registro sin sello válido es solo una declaración", () => {
    const dir = proyecto();
    const home = process.env.FORGE_HOME;
    try {
      puntoDelCiclo(dir, { sellado: false });
      const r = verificar(dir);
      assert.equal(r.json.autorPruebas.estado, "declarado", JSON.stringify(r.json.autorPruebas));
    } finally { process.env.FORGE_HOME = home; }
  });
});

describe("mutación: tiempo agotado aparte y 0 variantes avisadas", () => {
  test("un cambio que agota el tiempo no cuenta como detectado", async () => {
    const { juzgarMedicion } = await import("../core/verificar/mutacion.js");
    // La medición (core/ciclo/mutacion.js) ya los entrega fuera de la puntuación
    const bruto = (agotados) => ({ lineaBase: "ok", probadas: 10 - agotados, detectadas: 10 - agotados, puntuacion: 1, tiempoAgotado: agotados, sobrevivientes: [], candidatas: 10 });
    const m = juzgarMedicion(bruto(3), { minConcluyentes: 3, archivos: ["a.js"] });
    assert.deepEqual([m.detectadas, m.probadas, m.concluyentes, m.tiempoAgotado, m.puntuacion], [7, 7, 7, 3, 1]);
    const casiTodo = juzgarMedicion(bruto(9), { minConcluyentes: 3, archivos: ["a.js"] });
    assert.equal(casiTodo.veredicto, "no_concluyente");
    assert.match(casiTodo.motivos.join(" "), /9 agotaron el tiempo/);
  });
  test("0 variantes: se avisa de que no dice nada de las pruebas", () => {
    const dir = proyecto({ fuente: "export const suma = Math.max;\n", pruebas: `import {test} from "node:test"; import {suma} from "../src/calc.js"; test("x", () => { suma(1, 2); });\n` });
    const r = verificar(dir, ["--mutacion", "--archivos", "src/calc.js"]);
    assert.equal(r.json.mutacion.probadas, 0);
    assert.match(r.json.avisos.join("\n"), /0 variantes/);
    assert.match(r.texto(), /0 variantes/);
  });
});
