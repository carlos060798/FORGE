// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, CA-006-01: ejecutar el conjunto varias veces y obtener tasa de éxito,
 * éxito repetido, consumo y coste. Sin modelo, sin red, sin claves y sin entorno aislado: proveedor de pruebas y uno de mentira.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { EventLog } from "../../core/event-log.js";
import { cargarTareas } from "../../evals/arnes/conjunto.js";
import { calcularMetricas, passHatK, leerEventos } from "../../evals/arnes/metricas.js";
import { medir } from "../../evals/medir.mjs";
import { proveedorDeReferenciaCiclo } from "../../evals/arnes/ciclo.js";
import { tablaMarkdown } from "../../evals/informe.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const MEDIR = join(RAIZ, "evals", "medir.mjs");
const INFORME = join(RAIZ, "evals", "informe.mjs");
const temporal = mkdtempSync(join(tmpdir(), "fragua-medir-test-"));
after(() => rmSync(temporal, { recursive: true, force: true }));

const TAREAS = cargarTareas();
const ESTATICA = "spec-sin-tecnologias";
const EJECUTABLE = "gasto-consumo-invalido";
const SIN_CLAVES = { ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", OLLAMA_BASE_URL: "", FRAGUA_LLM_PROVIDER: "", FORGE_LLM_PROVIDER: "" };

/** @param {string} archivo @param {string[]} args */
function cli(archivo, args) {
  const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
  return spawnSync(process.execPath, [archivo, ...args], { cwd: temporal, encoding: "utf8", timeout: 300_000, env: { ...heredado, ...SIN_CLAVES } });
}

describe("evals/medir — métricas (CA-006-01)", () => {
  test("pass^k es la probabilidad de acertar k intentos seguidos sacados de n", () => {
    assert.equal(passHatK(3, 3, 3), 1);
    assert.equal(passHatK(2, 3, 3), 0);
    assert.equal(passHatK(2, 4, 2), 1 / 6);
    assert.equal(passHatK(0, 3, 1), 0);
    assert.equal(passHatK(1, 1, 2), null, "con menos intentos que k no hay dato");
  });

  test("pass@1, pass^k, tokens por tarea resuelta, coste y acierto de caché", () => {
    const informe = {
      intentosPorTarea: 2, gasto: { usd: 0.5, llamadas: 4, tokensEntrada: 400, tokensSalida: 200 },
      tareas: [
        { id: "a", intentos: [{ estado: "pasa" }, { estado: "pasa" }] },
        { id: "b", intentos: [{ estado: "pasa" }, { estado: "falla" }] },
      ],
    };
    const llamadas = [
      { tarea: "a", inputTokens: 100, outputTokens: 50, cacheReadTokens: 300 },
      { tarea: "a", inputTokens: 100, outputTokens: 50, cacheReadTokens: 300 },
      { tarea: "b", inputTokens: 100, outputTokens: 50 },
      { tarea: "b", inputTokens: 100, outputTokens: 50 },
    ];
    const m = calcularMetricas(informe, llamadas, 2);
    assert.equal(m.k, 2);
    assert.equal(m.pass1, 0.75);
    assert.equal(m.passK, 0.5);
    assert.equal(m.tareasResueltas, 1, "resuelta = las k pasan");
    assert.equal(m.costeUsd, 0.5);
    // Tokens de entrada (incluida la leída de caché) y salida de todas las llamadas, entre los intentos que pasan
    assert.equal(m.tokensPorIntentoResuelto, (400 + 600 + 200) / 3);
    assert.equal(m.aciertoCache, 600 / 1000);
    assert.equal(m.bytesMaxHistorial, null);
    assert.equal(m.compactaciones, null);
    assert.match(m.notas.join(" "), /una llamada por intento/);
  });

  test("sin datos de caché se dice, no se inventa un 0 %", () => {
    const m = calcularMetricas({ intentosPorTarea: 1, gasto: { usd: 0 }, tareas: [{ id: "a", intentos: [{ estado: "falla" }] }] }, [{ tarea: "a", inputTokens: 10, outputTokens: 1 }], 1);
    assert.equal(m.aciertoCache, null);
    assert.equal(m.tokensPorIntentoResuelto, null, "sin intentos resueltos no hay división");
  });

  test("las compactaciones se leen del registro de eventos que escribe el ciclo", () => {
    const registro = new EventLog(join(temporal, "registro-del-ciclo"));
    registro.append("ciclo:compactacion", { iteracion: 0, turno: 5, bytes_antes: 5000, bytes_despues: 900 });
    registro.append("ciclo:turno", { iteracion: 0, turno: 5 });
    registro.append("ciclo:compactacion", { iteracion: 0, turno: 9, bytes_antes: 9000, bytes_despues: 1100 });
    registro.append("ciclo:compactacion_omitida", { iteracion: 1, turno: 3, bytes: 12000, motivo: "sin presupuesto" });
    appendFileSync(registro.logPath, "no es json\n", "utf8");
    const e = leerEventos(registro.logPath);
    assert.equal(e.compactaciones, 2, "las omitidas no cuentan como compactaciones");
    assert.equal(e.bytesMaxHistorial, 12000, "el historial de una omitida también se midió");
    assert.equal(e.lineasIlegibles, 1);
  });
});

describe("evals/medir — ejecución (CA-006-01)", () => {
  test("con el proveedor de pruebas corre entero sin claves, k veces, y escribe el JSON", () => {
    const r = cli(MEDIR, ["--proveedor", "stub", "--k", "2", "--tope", "1", "--solo", `${ESTATICA},${EJECUTABLE}`, "--salida", temporal]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /PRUEBA DEL ARNÉS/);
    assert.match(r.stdout, /Gasto total: 0\.0000 USD/);
    const archivos = readdirSync(temporal).filter((f) => f.endsWith("-stub.json"));
    assert.equal(archivos.length, 1);
    const j = JSON.parse(readFileSync(join(temporal, archivos[0]), "utf8"));
    assert.equal(j.tipo, "prueba_del_arnes");
    assert.equal(j.proveedor, "stub");
    assert.equal(j.tareas.length, 2);
    for (const t of j.tareas) assert.equal(t.intentos.length, 2);
    assert.equal(j.metricas.pass1, 1);
    assert.equal(j.metricas.passK, 1);
    assert.equal(j.metricas.k, 2);
    assert.equal(j.metricas.costeUsd, 0);
    assert.ok(j.metricas.tokensPorIntentoResuelto > 0);
    assert.equal(j.arnes, "evals/arnes (una llamada por intento)");
  });

  test("sin tope no se ejecuta nada", () => {
    for (const args of [["--proveedor", "stub"], ["--proveedor", "stub", "--tope", "0"], ["--proveedor", "stub", "--tope", "x"]]) {
      const r = cli(MEDIR, args);
      assert.equal(r.status, 2, args.join(" ") + r.stdout + r.stderr);
      assert.match(r.stdout + r.stderr, /tope/);
    }
  });

  test("un proveedor caro con un tope bajo se para antes de gastar y lo dice", async () => {
    /** @type {any[]} */
    const pedidas = [];
    const caro = {
      nombre: "ficticio",
      resolveModelId: (/** @type {string} */ a) => `ficticio-${a}`,
      async complete(/** @type {any} */ p) { pedidas.push(p); return { output: "", inputTokens: 1, outputTokens: 1 }; },
    };
    const informe = await medir({
      tareas: TAREAS.filter((t) => t.id === ESTATICA), k: 3, tope: 0.0001, proveedor: caro,
      aislamiento: { disponible: async () => ({ ok: true }), verificar: async () => { throw new Error("no debe llamarse"); } },
    });
    assert.equal(pedidas.length, 0);
    assert.equal(informe.completa, false);
    assert.equal(informe.motivoParada, "tope");
    assert.equal(informe.tipo, "medicion");
    assert.ok(informe.metricas);
  });
});

describe("evals/informe — tabla markdown", () => {
  test("declara arnés, proveedor y modelo, y las métricas", () => {
    const j = {
      tipo: "medicion", fecha: "2026-12-05T00:00:00.000Z", version: "5.0.0", proveedor: "anthropic", modelo: "m-1",
      arnes: "evals/arnes (una llamada por intento)", completa: true, tope: 3,
      metricas: { k: 3, pass1: 0.5, passK: 0.25, tareasResueltas: 1, tareasContadas: 4, tokensPorIntentoResuelto: 1234.5, costeUsd: 0.12, aciertoCache: null, bytesMaxHistorial: null, compactaciones: null, notas: [] },
    };
    const t = tablaMarkdown(j);
    assert.match(t, /\| Arnés \| evals\/arnes/);
    assert.match(t, /\| Modelo \| anthropic \/ m-1 \|/);
    assert.match(t, /\| pass@1 \| 50 % \|/);
    assert.match(t, /\| pass\^3 \| 25 % \|/);
    assert.match(t, /\| Acierto de caché \| sin datos \|/);
    const archivo = join(temporal, "medida.json");
    writeFileSync(archivo, JSON.stringify(j), "utf8");
    const r = cli(INFORME, [archivo]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /pass@1/);
  });

  test("una prueba del arnés lo avisa en la tabla", () => {
    const t = tablaMarkdown({ tipo: "prueba_del_arnes", proveedor: "stub", modelo: "stub", arnes: "x", completa: true, metricas: { k: 1, notas: [] } });
    assert.match(t, /no mide ningún modelo/);
  });
});

// ── C2-02 (CA-006-03): el modo --ciclo ejecuta el ciclo verificado de verdad ─────────────────────────────────────────
describe("evals/medir --ciclo — el ciclo real, con el proveedor de pruebas y un corredor de referencia (sin Docker, sin claves)", () => {
  const COMPACTA = { compactacion_umbral_bytes: 1024, compactacion_conservar_turnos: 1 };
  const UNA = TAREAS.filter((t) => t.id === EJECUTABLE);

  test("historial máximo y compactaciones dejan de ser null y salen de los eventos del ciclo", async () => {
    const informe = await medir({ ciclo: true, tareas: UNA, k: 2, tope: 1, proveedor: proveedorDeReferenciaCiclo(UNA, { lecturas: 4 }), motor: COMPACTA });
    assert.equal(informe.tipo, "prueba_del_arnes_ciclo");
    assert.match(informe.arnes, /ciclo verificado/);
    assert.equal(informe.completa, true, JSON.stringify(informe.tareas));
    const m = informe.metricas;
    assert.equal(m.pass1, 1);
    assert.equal(m.passK, 1);
    assert.equal(typeof m.bytesMaxHistorial, "number");
    assert.ok(m.bytesMaxHistorial > 1024, `bytesMaxHistorial ${m.bytesMaxHistorial}`);
    assert.equal(typeof m.compactaciones, "number");
    assert.ok(m.compactaciones >= 2, `compactaciones ${m.compactaciones}: al menos una por intento`);
    for (const i of informe.tareas[0].intentos) {
      assert.equal(i.ciclo, "exito");
      assert.ok(i.compactaciones >= 1 && i.bytesMaxHistorial > 0);
    }
    assert.ok(!m.notas.some((n) => /no se miden/.test(n)), "ya no dice que no mide el historial");
  });

  test("sin compactar, las compactaciones son 0 (medidas) y el historial se mide en cada turno", async () => {
    const informe = await medir({ ciclo: true, tareas: UNA, k: 1, tope: 1, proveedor: proveedorDeReferenciaCiclo(UNA) });
    assert.equal(informe.metricas.compactaciones, 0);
    assert.ok(informe.metricas.bytesMaxHistorial > 0);
  });

  test("lo que el calificador rechaza no cuenta como acierto aunque el ciclo termine", async () => {
    const proveedor = proveedorDeReferenciaCiclo(UNA, { defectuosa: true });
    const informe = await medir({ ciclo: true, tareas: UNA, k: 1, tope: 1, proveedor });
    const i = informe.tareas[0].intentos[0];
    assert.equal(i.ciclo, "exito", "el corredor de referencia da por buenas las pruebas del ciclo");
    assert.equal(i.estado, "falla", "pero el calificador del arnés rechaza la solución defectuosa");
    assert.equal(informe.metricas.pass1, 0);
  });

  test("las tareas de rol qa no se ejecutan en el ciclo: se declaran omitidas", async () => {
    const qa = TAREAS.filter((t) => t.rol === "qa");
    assert.ok(qa.length > 0);
    const informe = await medir({ ciclo: true, tareas: [...qa, ...UNA], k: 1, tope: 1, proveedor: proveedorDeReferenciaCiclo(UNA) });
    assert.deepEqual(informe.omitidas.map((o) => o.id).sort(), qa.map((t) => t.id).sort());
    assert.equal(informe.tareas.length, 1);
    assert.match(informe.metricas.notas.join(" "), /omitidas/);
    await assert.rejects(medir({ ciclo: true, tareas: qa, k: 1, tope: 1, proveedor: proveedorDeReferenciaCiclo(qa) }), /ninguna tarea/);
  });

  test("con un proveedor real y sin entorno aislado se para antes de llamar al modelo", async () => {
    let llamadas = 0;
    const real = { nombre: "ficticio", admiteHerramientas: true, resolveModelId: (a) => `f-${a}`, async complete() { llamadas++; return { output: "" }; }, async conversar() { llamadas++; return { contenido: [] }; } };
    const informe = await medir({
      ciclo: true, tareas: UNA, k: 1, tope: 1, proveedor: real,
      comprobarEntorno: async () => ({ ok: false, error: "Docker no está en marcha" }),
      aislamiento: { disponible: async () => ({ ok: false, error: "Docker no está en marcha" }), verificar: async () => { throw new Error("no debe llamarse"); } },
    });
    assert.equal(llamadas, 0);
    assert.equal(informe.completa, false);
    assert.equal(informe.motivoParada, "aislamiento");
    assert.equal(informe.tipo, "medicion_ciclo");
  });

  test("por la orden: --ciclo con el proveedor de pruebas corre sin claves y escribe el JSON con cifras", () => {
    const r = cli(MEDIR, ["--proveedor", "stub", "--ciclo", "--k", "1", "--tope", "1", "--solo", EJECUTABLE, "--salida", temporal]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /ciclo verificado/);
    assert.match(r.stdout, /PRUEBA DEL ARNÉS/);
    const archivo = readdirSync(temporal).filter((f) => f.endsWith("-stub.json")).map((f) => ({ f, j: JSON.parse(readFileSync(join(temporal, f), "utf8")) })).find((x) => x.j.tipo === "prueba_del_arnes_ciclo");
    assert.ok(archivo, "hay un JSON de la prueba del ciclo");
    assert.equal(typeof archivo.j.metricas.bytesMaxHistorial, "number");
    assert.equal(typeof archivo.j.metricas.compactaciones, "number");
  });

  test("la tabla dice qué arnés midió", () => {
    const t = tablaMarkdown({ tipo: "prueba_del_arnes_ciclo", proveedor: "stub", modelo: "stub-sonnet", arnes: "evals/arnes/ciclo.js (ciclo verificado)", completa: true, metricas: { k: 1, notas: [], bytesMaxHistorial: 5000, compactaciones: 2 } });
    assert.match(t, /\| Arnés \| evals\/arnes\/ciclo\.js/);
    assert.match(t, /no mide ningún modelo/);
  });
});
