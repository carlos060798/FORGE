// @ts-check
/**
 * Spec 2026-12-29-hablar-claro-y-casillas, RF-001: qué lee quien no programa antes de firmar. Sin red ni modelos.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { usarHomeDePrueba } from "./helpers-spec-aprobada.js";
import { leerEjecucion } from "../core/aprobacion-ejecucion.js";
import { aprobarConIdentidad, hashDeArchivo } from "../core/aprobaciones-identidad.js";
import { SECCIONES_DEL_MOTOR } from "../core/config-proyecto.js";
import { PERFILES } from "../core/enrutador/perfiles.js";
import { resumenParaFirmar } from "../core/firma-clara.js";
import { estimar, lineasDeEstimacion } from "../core/gasto/estimacion.js";

usarHomeDePrueba();
const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const REL = ".sdd/especificaciones/s1/spec.md";
const APARTADOS = ["QUÉ SE VA A CONSTRUIR", "QUÉ NO SE VA A HACER", "QUÉ TOCARÁ EN TU EQUIPO", "CUÁNTO PUEDE GASTAR", "QUÉ QUEDA SIN COMPROBAR"];
const SPEC = (cabecera = "") => `${cabecera}# Especificación: Lista de la compra

## 2. Objetivo
Apuntar lo que falta en casa y tacharlo en la tienda.

### Criterios
- **CA-001-01** Al añadir «leche», aparece en la lista.
- **CA-001-02**: Al tacharla, deja de contar.

## 8. Fuera de Alcance (Exclusiones Explícitas)
- ❌ Cuentas de usuario
- ❌ Pagos

## 9. Dependencias
- Ninguna
`;
const TAREA = { id: "T1", titulo: "Añadir a la lista", prompt: "Añadir", agente: "desarrollador-backend", archivos: ["src/lista.js"], cubre_cas: ["CA-001-01", "CA-001-02"] };

/** @param {{ spec?: string, config?: string, tareas?: any[] }} [o] */
function proyecto(o = {}) {
  const d = mkdtempSync(join(tmpdir(), "firma clara ñ "));
  const poner = (/** @type {string} */ r, /** @type {string} */ t) => { mkdirSync(dirname(join(d, r)), { recursive: true }); writeFileSync(join(d, r), t); };
  poner(REL, o.spec ?? SPEC());
  poner(".sdd/especificaciones/s1/plan.md", "# Plan\n");
  poner(".sdd/estado.json", JSON.stringify({ spec_activa: "s1", pipeline_step: "spec" }));
  poner(".sdd/estado-tareas.json", JSON.stringify({ tareas: o.tareas ?? [TAREA] }));
  poner(".sdd/sdd.config.yaml", o.config ?? "ruta: guiado\n");
  poner("package.json", JSON.stringify({ name: "x", type: "module", scripts: { test: "node --test" } }));
  return d;
}
/** @param {string} d @param {Record<string, string>} [env] */
const resumen = (d, env = {}) => resumenParaFirmar({ cwd: d, spec: readFileSync(join(d, REL), "utf8"), lectura: leerEjecucion(d, { firma: true, env }), env });
const apartado = (/** @type {string} */ t, /** @type {string} */ nombre) => t.slice(t.indexOf(nombre)).split("\n\n")[0];

/** @param {string} d @param {string[]} respuestas @param {any} [extra] */
async function firmar(d, respuestas, extra = {}) {
  let visto = ""; const cola = [...respuestas];
  const spec = readFileSync(join(d, REL), "utf8");
  const registro = await aprobarConIdentidad({
    cwd: d, tipo: "spec", id: "s1", artefacto: REL, sha256: String(hashDeArchivo(d, join(d, REL))), stdin: { isTTY: true }, stdout: { isTTY: true },
    leerLinea: async () => String(cola.shift()), escribir: (t) => { visto += t; }, codigo: "ABCDEF", identidad: () => ({ nombre: "Ana", email: "ana@ejemplo.test", usuarioSO: "ana" }),
    enClaro: (lectura) => ({ resumen: resumenParaFirmar({ cwd: d, spec, lectura }), exacto: spec }), ...extra,
  });
  return { registro, visto };
}

describe("el resumen que se lee antes de firmar (RF-001)", () => {
  test("CA-001-02: la estimación sale en «cuánto puede gastar» y el tope se dice una sola vez", () => {
    const d = proyecto();
    const spec = readFileSync(join(d, REL), "utf8");
    const con = (/** @type {Record<string, string>} */ env) => {
      const estimacion = lineasDeEstimacion(estimar(d, { env }), { conTope: false, orden: "fragua aprobar spec --detalle" });
      return apartado(resumenParaFirmar({ cwd: d, spec, lectura: leerEjecucion(d, { firma: true, env }), env, estimacion }), APARTADOS[3]);
    };
    const dinero = con({ FRAGUA_LLM_PROVIDER: "anthropic" });
    assert.match(dinero, /Como mucho 2\.00 USD[\s\S]*Estimación, no es un precio: 1 tarea, entre 3 y 4 llamadas al modelo\. Desglose: fragua aprobar spec --detalle\n[\s\S]*No hay datos para calcular cuánto dinero será\./);
    assert.equal(dinero.match(/2\.00/g)?.length, 1, dinero);
    assert.equal(dinero.match(/[Aa]l llegar/g)?.length, 1, dinero);
    const plan = con({ FRAGUA_LLM_PROVIDER: "suscripcion-claude" });
    assert.match(plan, /De tu suscripción, como mucho 60 llamadas[\s\S]*en el cupo de hoy/);
    assert.equal(plan.match(/600[.]?000 tokens \(trozos/g)?.length, 1, plan);
  });

  test("CA-001-01: responde a las cinco preguntas, con lo que dice la especificación y sin códigos internos", () => {
    const t = resumen(proyecto());
    let antes = -1;
    for (const a of APARTADOS) { assert.ok(t.indexOf(a) > antes, `${a} falta o no está en su sitio\n${t}`); antes = t.indexOf(a); }
    assert.match(apartado(t, APARTADOS[0]), /Lista de la compra[\s\S]*Apuntar lo que falta[\s\S]*Al añadir «leche»[\s\S]*Al tacharla/);
    assert.match(apartado(t, APARTADOS[1]), /Cuentas de usuario[\s\S]*Pagos/);
    assert.match(apartado(t, APARTADOS[2]), /src\/lista\.js/);
    assert.doesNotMatch(t, /CA-\d|--force|spec_activa|sha/i);
    assert.ok(t.split("\n").length <= 45, `demasiado largo: ${t.split("\n").length}`);
  });

  test("CA-001-03: permisos, dónde se ejecuta, red y gasto salen siempre, sin ninguna configuración", () => {
    for (const config of ["ruta: guiado\n", ""]) {
      const t = resumen(proyecto({ config }));
      assert.match(t, /dentro de Docker, separado de tu equipo y sin internet/);
      assert.match(t, /Permisos de la inteligencia artificial/);
      assert.match(t, /TODAVÍA NO ESTÁ ELEGIDO/);
      assert.match(apartado(t, "CUÁNTO PUEDE GASTAR"), /\d+\.\d\d USD/);
    }
  });

  test("CA-001-03: sin aislamiento se dice con todas las letras, y con las órdenes que se ejecutarán", () => {
    const t = resumen(proyecto({ spec: SPEC("---\npruebas_en: equipo\n---\n") }));
    assert.match(t, /EN TU EQUIPO, SIN AISLAMIENTO/);
    assert.match(t, /ejecutará: «/);
    assert.match(t, /node --test/);
    const exige = resumen(proyecto({ spec: SPEC("---\npruebas_en: equipo\n---\n"), config: "sandbox:\n  requerido: true\n" }));
    assert.doesNotMatch(exige, /SIN AISLAMIENTO/);
    assert.match(resumen(proyecto({ config: "sandbox:\n  runtime: aislado-so\n" })), /PUEDE LEER archivos de tu equipo/);
  });

  test("CA-001-03: a quién se envía el proyecto y cuánto puede costar, según el servicio", () => {
    const d = proyecto();
    assert.match(resumen(d, { FRAGUA_LLM_PROVIDER: "anthropic" }), /por internet a Anthropic/);
    assert.match(resumen(d, { FRAGUA_LLM_PROVIDER: "openai", OPENAI_BASE_URL: "https://otro.example/v1" }), /en el servidor otro\.example/);
    assert.match(resumen(d, { FRAGUA_LLM_PROVIDER: "ollama" }), /en tu propio equipo/);
    assert.match(resumen(d, { FRAGUA_LLM_PROVIDER: "ollama", OLLAMA_BASE_URL: "http://10.0.0.9:11434" }), /por internet a .*10\.0\.0\.9/);
    const s = resumen(d, { FRAGUA_LLM_PROVIDER: "suscripcion-claude" });
    assert.match(s, /De tu suscripción, como mucho \d+ llamadas/);
    assert.match(s, /Falta tu permiso/);
    assert.match(resumen(d, { FRAGUA_OTEL: "1", OTEL_EXPORTER_OTLP_ENDPOINT: "https://trazas.example" }), /datos de uso a trazas\.example/);
  });

  // Lo que se firma y no se sabe explicar se nombra: una sección nueva del motor no puede quedar callada
  test("CA-001-03: ningún ajuste cubierto por la firma queda sin decir", () => {
    const VALORES = /** @type {Record<string, [string, RegExp]>} */ ({
      modo: ["modo:\n  riesgo: mvp\n", /Nivel de cuidado del proyecto: mvp/],
      motor: ["motor:\n  max_iteraciones: 9\n", /motor\.max_iteraciones: 9/],
      sandbox: ["sandbox:\n  memoria: 700m\n", /sandbox\.memoria: 700m/],
      presupuesto: ["presupuesto:\n  tope_usd: 1.25\n", /1\.25 USD/],
      protecciones: ["protecciones:\n  no_tocar_archivos:\n    - \"secreto/**\"\n", /no_tocar_archivos: .*secreto/],
      puertas: ["puertas:\n  linter: npm run lint\n", /ejecutará: .*npm run lint/],
      perfiles: ["perfiles:\n  coder_escribir: \"src/**\"\n", /perfiles\.coder_escribir: .*src/],
      llm: ["llm:\n  provider: gemini\n  timeout_s: 77\n", /Google \(Gemini\)[\s\S]*llm\.timeout_s: 77/],
      modelos: ["modelos:\n  sonnet: modelo-raro\n", /modelos\.sonnet: modelo-raro/],
      precios: ["precios:\n  modelo-raro_entrada: 1\n  modelo-raro_salida: 2\n", /precios escritos en el proyecto/],
      integraciones: ["integraciones:\n  github:\n    activa: true\n", /otros servicios configuradas: github/],
      revision: ["revision:\n  modo: informar\n", /Se revisará el código, pero/],
    });
    assert.deepEqual(Object.keys(VALORES).sort(), [...SECCIONES_DEL_MOTOR].sort(), "una sección nueva del motor necesita su caso aquí");
    for (const [seccion, [config, dice]] of Object.entries(VALORES)) assert.match(resumen(proyecto({ config })), dice, seccion);
  });

  test("CA-001-02: lo que falta se dice y lo que no cabe se cuenta", () => {
    const vacia = resumen(proyecto({ spec: "# Cosa\n", tareas: [] }));
    assert.match(vacia, /no dice qué queda fuera/);
    assert.match(vacia, /ninguna condición que se pueda comprobar/);
    assert.match(vacia, /Todavía no hay tareas/);
    const muchos = Array.from({ length: 30 }, (_, i) => `- **CA-001-${String(i + 1).padStart(2, "0")}** Condición ${i + 1}`).join("\n");
    const larga = resumen(proyecto({ spec: `# Cosa\n\n${muchos}\n`, tareas: [{ ...TAREA, archivos: undefined, cubre_cas: ["CA-001-01"], parte_de_codigo_existente: true }] }));
    assert.match(larga, /y 18 condición\(es\) más/);
    assert.match(larga, /29 condición\(es\) no tienen una tarea/);
    assert.match(larga, /1 tarea\(s\) no dicen qué archivos/);
    assert.match(larga, /no se exigirá que las pruebas fallen antes/);
  });

  test("un texto del proyecto no puede pintar ni esconder nada en el terminal", () => {
    const t = resumen(proyecto({ spec: SPEC().replace("Lista de la compra", "Lista\u001b[2J\u202e de la compra") }));
    assert.doesNotMatch(t, /[\u001b\u202e]/);
  });
});

describe("la firma sigue siendo la misma (RF-001)", () => {
  test("CA-001-04 y CA-001-05: «texto» enseña lo exacto sin gastar el intento, y se registra la misma huella que con la vista técnica", async () => {
    const d = proyecto();
    const a = await firmar(d, ["texto", "ABCDEF"]);
    const [antes, despues] = [a.visto.slice(0, a.visto.indexOf("SHA-256")), a.visto.slice(a.visto.indexOf("SHA-256"))];
    assert.match(antes, /QUÉ TOCARÁ EN TU EQUIPO/);
    assert.match(despues, /Tu firma cubre también esto[\s\S]*CA-001-01|CA-001-01[\s\S]*Tu firma cubre también esto/);
    const b = await firmar(d, ["ABCDEF"], { enClaro: undefined });
    assert.equal(a.registro.sha256, b.registro.sha256);
    assert.deepEqual(a.registro.ejecucion, b.registro.ejecucion);
  });

  test("CA-001-05: con el código equivocado, o si algo cambia al preparar el resumen, no se firma", async () => {
    const d = proyecto();
    await assert.rejects(firmar(d, ["texto", "MAL"]), /no coincide/);
    for (const [r, t] of [[REL, "# Otra\n"], [".sdd/sdd.config.yaml", "presupuesto:\n  tope_usd: 1\n"]]) {
      const e = proyecto();
      await assert.rejects(firmar(e, ["ABCDEF"], { enClaro: () => { writeFileSync(join(e, r), t); return { resumen: "", exacto: "" }; } }), /algo cambió/);
      assert.equal(existsSync(join(e, ".sdd/aprobaciones.jsonl")), false);
    }
  });

  /** @param {string} d @param {string[]} args */
  const orden = (d, args) => {
    const env = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", CI: "" };
    for (const k of Object.values(PERFILES).flatMap((p) => p.senalesDeEntorno)) delete env[k];
    return spawnSync(process.execPath, ["--import", "data:text/javascript,process.stdin.isTTY=true;process.stdout.isTTY=true;", CLI, "aprobar", "spec", ...args], { cwd: d, encoding: "utf8", timeout: 120_000, env, input: "MAL\n" });
  };
  test("la orden real: resumen en la ruta guiada; lo de siempre con --detalle y en la técnica", () => {
    const d = proyecto();
    const g = orden(d, []);
    assert.match(g.stdout, /QUÉ SE VA A CONSTRUIR/, g.stderr);
    assert.doesNotMatch(g.stdout, /SHA-256|Configuración que se aplica/);
    assert.equal(g.status, 1);
    for (const [e, args] of /** @type {[string, string[]][]} */ ([[d, ["--detalle"]], [proyecto({ config: "ruta: tecnico\n" }), []]])) {
      const t = orden(e, args);
      assert.match(t.stdout, /SHA-256[\s\S]*Tu firma cubre también esto/, t.stderr);
      assert.match(t.stdout, /Pruebas: aisladas en Docker/);
      assert.doesNotMatch(t.stdout, /QUÉ SE VA A CONSTRUIR/);
    }
  });
});
