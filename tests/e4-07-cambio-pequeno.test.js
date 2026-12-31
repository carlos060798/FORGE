// @ts-check
/**
 * E4-07: recorrido «cambio pequeño». Lo declara la especificación (la persona lo confirma al firmarla), pide menos documentos
 * y no desactiva ninguna garantía; el estado, el resumen de la firma y el informe dicen qué recorrido se usó.
 * «Menos documentos» es una instrucción al asistente (commands/forge.md), no código: aquí no se puede probar que la siga.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { GARANTIAS_QUE_CONSERVA, recorridoDeSpec } from "../core/modos/recorrido.js";
import { estadoCambio, resumenDeCambio } from "../core/estado-local.js";
import { diferenciasDeEjecucion, leerEjecucion } from "../core/aprobacion-ejecucion.js";
import { PipelineStateMachine } from "../core/state-machine.js";
import { informeDeEntrega } from "../core/evidencia/entrega.js";
import { registrarVerificacion } from "../core/verificar/registro.js";
import { crearResultado } from "../core/verificar/resultado.js";
import { validar } from "../core/contrato/validar.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const temporal = () => { const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e407-"))); creadas.push(d); return d; };
const PEQUENO = "# s1\n\nRecorrido: cambio pequeño\n\n- CA-001-01 El total incluye el impuesto.\n";
const COMPLETO = "# s1\n\n- CA-001-01 El total incluye el impuesto.\n";

/** @param {string} spec */
function proyecto(spec) {
  const d = temporal();
  for (const [rel, texto] of Object.entries({ ".sdd/estado.json": JSON.stringify({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true }), ".sdd/especificaciones/s1/spec.md": spec })) {
    mkdirSync(dirname(join(d, rel)), { recursive: true });
    writeFileSync(join(d, rel), texto);
  }
  return d;
}

describe("E4-07: cómo se declara", () => {
  test("solo la línea exacta lo declara; cualquier otra cosa es el recorrido completo", () => {
    assert.equal(recorridoDeSpec(PEQUENO), "pequeno");
    assert.equal(recorridoDeSpec("**Recorrido:** cambio pequeño\r\n"), "pequeno");
    for (const t of [COMPLETO, "> no uses Recorrido: cambio pequeño aquí", "Recorrido: cambio pequeño no", "```\nRecorrido: cambio pequeño\n```", null]) assert.equal(recorridoDeSpec(t), "completo", String(t));
  });
});

describe("E4-07: conserva las garantías", () => {
  test("la lista está escrita, y en el documento", () => {
    assert.deepEqual(GARANTIAS_QUE_CONSERVA.map((g) => g.id), ["firma", "rojo-antes-de-verde", "tope", "guardian", "no-comprobado"]);
    const doc = readFileSync(join(RAIZ, "docs", "CAMINO-LIGERO.md"), "utf8");
    for (const g of GARANTIAS_QUE_CONSERVA) assert.ok(doc.includes(g.texto), g.id);
  });

  test("el guardián, el motor, la firma y las etapas no saben que existe: no pueden relajarse por él", () => {
    const archivos = (/** @type {string} */ d) => readdirSync(join(RAIZ, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    const protegidos = [...archivos("guardian"), ...archivos("core/ciclo"), "core/state-machine.js", "core/aprobaciones-identidad.js", "core/aprobaciones-registro.js", "core/aprobacion-documentos.js", "core/aprobacion-firma.js", "core/libro-costos.js"];
    const con = protegidos.filter((f) => f.endsWith(".js") && /modos\/recorrido|recorridoDeSpec/.test(readFileSync(join(RAIZ, f), "utf8")));
    assert.deepEqual(con, []);
  });

  test("sin la comprobación de la firma no se planifica, igual que en el completo", () => {
    for (const spec of [PEQUENO, COMPLETO]) {
      const d = proyecto(spec);
      const fsm = new PipelineStateMachine(/** @type {any} */ ({ read: () => ({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true }), write() {} }), /** @type {any} */ ({ append() {} }));
      assert.equal(fsm.advance("plan", false, { verificarSpec: () => "no hay firma" }).ok, false, d);
    }
  });

  test("la firma cubre el mismo tope, y quitar o poner la marca obliga a firmar otra vez", () => {
    const d = proyecto(PEQUENO);
    const pequeno = leerEjecucion(d, { firma: true, env: {} });
    const completo = leerEjecucion(proyecto(COMPLETO), { firma: true, env: {} });
    assert.deepEqual(pequeno.huella.firma?.tope, completo.huella.firma?.tope);
    assert.match(pequeno.resumen, /Recorrido: cambio pequeño/);
    assert.doesNotMatch(completo.resumen, /Recorrido:/);
    assert.deepEqual(diferenciasDeEjecucion(pequeno.huella, completo.huella), []); // la marca va en spec.md, que se firma aparte
  });
});

/*
 * Lo mismo ejecutando de verdad: `run` y `verificar` sobre dos proyectos que solo se diferencian en la marca de la
 * especificación, con el Docker falso y el proveedor de pruebas (sin modelo, sin clave y sin red).
 */
const PRUEBA = `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nconst { suma } = await import('../src/suma.js');\ntest('suma', () => { assert.equal(suma(2, 3), 5); });\n`;
const PRUEBA_QUE_NO_FALLA = `import { test } from 'node:test';\ntest('suma', () => {});\n`;
const CODIGO = "export function suma(a, b) { return a + b; }\n";

/** @param {string} spec @param {Record<string, string>} archivos */
function proyectoEjecutable(spec, archivos) {
  const d = proyecto(spec);
  for (const [rel, texto] of Object.entries({
    "package.json": JSON.stringify({ name: "p", type: "module", scripts: { test: "node --test" } }),
    ".sdd/estado.json": JSON.stringify({ pipeline_step: "code", spec_activa: "s1" }),
    ".sdd/sdd.config.yaml": "motor:\n  mutacion: no\n",
    ...archivos,
  })) {
    mkdirSync(dirname(join(d, rel)), { recursive: true });
    writeFileSync(join(d, rel), texto);
  }
  return d;
}

/** @param {string} fixture @param {string[]} args @param {string} d @param {Record<string, string>} [env] */
function orden(fixture, args, d, env = {}) {
  const home = temporal();
  const heredado = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/_API_KEY$|_BASE_URL$|^NODE_TEST_CONTEXT$|^(FRAGUA|FORGE)_(LLM_|STUB|BUDGET|PRESUPUESTO|IMPLEMENTADOR|HOME$|AGENTE$)/i.test(k)));
  return spawnSync(process.execPath, [join(RAIZ, "tests", "fixtures", fixture), ...args], { cwd: d, encoding: "utf8", timeout: 280_000, env: { ...heredado, FRAGUA_HOME: home, FORGE_HOME: home, ...env } });
}

/** Ejecuta el ciclo con las pruebas que «escribe» el agente de pruebas. @param {string} spec @param {string} prueba */
function ciclo(spec, prueba) {
  const bloque = (/** @type {unknown} */ o) => "```json\n" + JSON.stringify(o) + "\n```";
  const qa = bloque({ archivos: [{ ruta: "tests/suma.test.js", contenido: prueba }] });
  const d = proyectoEjecutable(spec, { "tareas.json": JSON.stringify([{ id: "T1", agente: "desarrollador-backend", prompt: "Implementa suma(a, b) en src/suma.js" }]) });
  const guion = join(temporal(), "guion.json");
  writeFileSync(guion, JSON.stringify({ completar: [
    { si: "Descompón la tarea en pasos pequeños", salida: bloque({ pasos: ["escribir suma"], archivosObjetivo: ["src/suma.js"] }) },
    { si: "Escribe las pruebas automáticas de esta tarea ANTES", salida: qa },
    { si: "Implementa lo necesario para que las pruebas dadas pasen", salida: bloque({ archivos: [{ ruta: "src/suma.js", contenido: CODIGO }] }) },
    { si: "", salida: qa }, // cualquier otra petición: el reintento del agente de pruebas
  ] }));
  const r = orden("forge-docker-falso.mjs", ["run", "--tasks", "tareas.json", "--proveedor", "stub", "--force"], d, { FRAGUA_LLM_PROVIDER: "stub", FRAGUA_STUB_GUION: guion });
  const eventos = readFileSync(join(d, ".sdd", "events.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  return {
    codigo: r.status, salida: r.stdout + r.stderr,
    rojos: eventos.filter((e) => e.type === "ciclo:rojo").map((e) => e.payload.resultado),
    implementado: readdirSync(d).includes("src"),
    completadas: eventos.filter((e) => e.type === "task_completed").length,
  };
}

describe("E4-07: ejecutando de verdad, el cambio pequeño exige lo mismo", () => {
  test("rojo antes de verde: con una prueba que falla primero, se completa en los dos", { timeout: 600_000 }, () => {
    for (const spec of [PEQUENO, COMPLETO]) {
      const r = ciclo(spec, PRUEBA);
      assert.equal(r.codigo, 0, r.salida);
      assert.deepEqual(r.rojos, ["fallan"], r.salida);
      assert.equal(r.completadas, 1, r.salida);
    }
  });

  test("rojo antes de verde: con una prueba que ya pasa sin el cambio, se detiene en los dos", { timeout: 600_000 }, () => {
    for (const spec of [PEQUENO, COMPLETO]) {
      const r = ciclo(spec, PRUEBA_QUE_NO_FALLA);
      assert.notEqual(r.codigo, 0, r.salida);
      assert.deepEqual(r.rojos, ["pasan", "pasan"], r.salida);
      assert.equal(r.completadas, 0, r.salida);
      assert.equal(r.implementado, false, r.salida);
    }
  });

  test("el veredicto dice la misma lista de «no comprobado»", { timeout: 600_000 }, () => {
    const [pequeno, completo] = [PEQUENO, COMPLETO].map((spec) => {
      const d = proyectoEjecutable(spec, { "src/suma.js": CODIGO, "tests/suma.test.js": PRUEBA });
      const r = orden("verificar-docker-falso.mjs", ["--cwd", d, "--json"], d);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      return JSON.parse(r.stdout).noComprobado;
    });
    assert.ok(completo.length > 0);
    assert.deepEqual(pequeno, completo);
  });
});

describe("E4-07: el estado y el veredicto lo dicen", () => {
  test("estado-cambio", async () => {
    const esquema = JSON.parse(readFileSync(join(RAIZ, "docs", "contrato", "estado-cambio.schema.json"), "utf8"));
    for (const [spec, valor] of [[PEQUENO, "pequeno"], [COMPLETO, "completo"]]) {
      const e = await estadoCambio(proyecto(spec), { env: {} });
      assert.equal(e.recorrido, valor);
      assert.deepEqual(validar(esquema, e), []);
      assert.equal(/cambio pequeño/.test(resumenDeCambio(e)), valor === "pequeno");
    }
  });

  test("informe de entrega", () => {
    const d = proyecto(PEQUENO), home = temporal();
    const r = registrarVerificacion(d, crearResultado(/** @type {any} */ ({ veredicto: "pasa", codigoPruebas: 0, comando: "npm test", lenguaje: "javascript" })), { env: { FORGE_HOME: home } });
    assert.equal(r.ok, true, JSON.stringify(r));
    const e = /** @type {any} */ (informeDeEntrega(d, { env: { FORGE_HOME: home } }));
    assert.match(e.texto, /Recorrido: cambio pequeño/);
  });
});
