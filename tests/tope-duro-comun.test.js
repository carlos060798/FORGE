/**
 * Tope duro común (spec 2026-11-27-tope-duro-comun): un solo libro de costos con parada dura
 * para el ciclo, el motor clásico, SessionBudget y los componentes futuros.
 * Sin red ni claves de modelo: proveedor de pruebas y directorios temporales.
 */

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { readFileSync as leer } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import * as libro from "../core/libro-costos.js";
import * as presupuestoCiclo from "../core/ciclo/presupuesto.js";
import { SessionBudget, PRECIOS_POR_PROVEEDOR, precioDe } from "../core/session-budget.js";
import { bus } from "../core/event-bus.js";
import { abrirLibroClasico } from "../core/libro-clasico.js";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const CLI = join(ROOT, "cli", "index.js");
const tmp = (p) => mkdtempSync(join(tmpdir(), p));

// Estado de usuario aislado (la clave del sello vive ahí)
const HOME = tmp("forge-tope-home-");
const antes = { FORGE_HOME: process.env.FORGE_HOME, FRAGUA_HOME: process.env.FRAGUA_HOME, FRAGUA_BUDGET_USD: process.env.FRAGUA_BUDGET_USD, FORGE_BUDGET_USD: process.env.FORGE_BUDGET_USD };
before(() => { process.env.FORGE_HOME = HOME; delete process.env.FRAGUA_HOME; delete process.env.FRAGUA_BUDGET_USD; delete process.env.FORGE_BUDGET_USD; });
after(() => { for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });

const base = (tope = 2, umbral = 1.5) => ({ tope_usd: tope, umbral_degradacion_usd: umbral, gastado_usd: 0, estado: "ok", llamadas: 0, tokens_in: 0, tokens_out: 0 });

// ── HU-001 ───────────────────────────────────────────────────────────────────

describe("HU-001 — un solo libro de costos", () => {
  test("CA-001-01: el ciclo lee del módulo común; no hay una segunda implementación de costoDe", () => {
    for (const nombre of ["costoDe", "registrar", "estadoDe", "puedeLlamar", "ampliar", "trasAbortada", "ErrorConsumo"]) {
      assert.equal(presupuestoCiclo[nombre], libro[nombre], `${nombre} es la misma función en el ciclo y en el módulo común`);
    }
    const definiciones = [];
    const recorrer = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const ruta = join(dir, e.name);
        if (e.isDirectory()) recorrer(ruta);
        else if (e.name.endsWith(".js") && /export (async )?function costoDe\b|function costoDe\(/.test(leer(ruta, "utf8"))) definiciones.push(ruta);
      }
    };
    recorrer(join(ROOT, "core"));
    assert.equal(definiciones.length, 1, `una sola definición de costoDe: ${definiciones.join(", ")}`);
  });

  test("CA-001-02: caracterización — mismos importes y estados que antes de extraer el libro", () => {
    // Valores medidos con core/ciclo/presupuesto.js antes de la extracción
    const llamadas = [
      [{ proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 10000, outputTokens: 1000 }, 0.07500000000000001],
      [{ proveedor: "anthropic", modelo: "claude-sonnet-4-6", inputTokens: 123456, outputTokens: 7890, cacheCreationTokens: 5000, cacheReadTokens: 20000 }, 0.513468],
      [{ proveedor: "openai", modelo: "gpt-4o", inputTokens: 50000, outputTokens: 2000 }, 0.145],
      [{ proveedor: "gemini", modelo: "gemini-3.6-flash", inputTokens: 1000, outputTokens: 100 }, 0.0011250000000000001],
      [{ proveedor: "anthropic", modelo: "modelo-desconocido", inputTokens: 1000, outputTokens: 100 }, 0.015],
      [{ proveedor: "stub", modelo: "stub-sonnet", inputTokens: 1000, outputTokens: 100 }, 0],
    ];
    let p = base();
    let gastado = 0;
    for (const [llamada, esperado] of llamadas) {
      assert.equal(libro.costoDe(llamada), esperado);
      assert.equal(presupuestoCiclo.costoDe(llamada), esperado);
      p = presupuestoCiclo.registrar(p, llamada);
      gastado += esperado;
      assert.equal(p.gastado_usd, gastado);
      assert.equal(p.estado, "ok");
    }
    assert.equal(p.llamadas, 6);
    // Transiciones de estado
    const casiAgotado = presupuestoCiclo.registrar(p, { proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 400_000, outputTokens: 0 }, { precios: { "claude-opus-4-8": { input: 3 / 1_000_000, output: 0 } } });
    assert.equal(casiAgotado.estado, "degradado");
    assert.equal(presupuestoCiclo.registrar(casiAgotado, { proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 200_000, outputTokens: 0 }, { precios: { "claude-opus-4-8": { input: 3 / 1_000_000, output: 0 } } }).estado, "agotado");
  });

  test("CA-001-03: un consumo inválido falla cerrado en todo consumidor, salvo proveedor sin costo", () => {
    const invalidos = [Number.NaN, -1, 1.5, undefined, "10", Infinity];
    const l = new libro.LibroDeSesion({ tope_usd: 2 });
    for (const v of invalidos) {
      assert.throws(() => libro.costoDe({ proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: v, outputTokens: 0 }), libro.ErrorConsumo);
      assert.throws(() => l.registrar({ proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 1, outputTokens: v }), libro.ErrorConsumo);
    }
    assert.equal(l.presupuesto.gastado_usd, 0, "lo rechazado no se anota");
    // Un proveedor sin costo declarado cuenta cero aunque no informe
    assert.doesNotThrow(() => l.registrar({ proveedor: "stub", modelo: "stub-opus", inputTokens: undefined, outputTokens: undefined }));
    assert.equal(l.presupuesto.gastado_usd, 0);
  });
});

// ── HU-005 ───────────────────────────────────────────────────────────────────

describe("HU-005 — contrato para los componentes", () => {
  test("CA-005-01: un consumidor de juguete usa el libro sin ser el ciclo ni el orquestador", () => {
    const juguete = new libro.LibroDeSesion({ tope_usd: 0.1, umbral_degradacion_usd: 0.05 });
    const llamada = { proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 10_000, outputTokens: 0 }; // 0,05 USD
    assert.equal(juguete.puedeLlamar(), true);
    juguete.registrar(llamada);
    assert.equal(juguete.presupuesto.estado, "degradado");
    assert.equal(juguete.puedeLlamar(), true);
    juguete.registrar(llamada);
    assert.equal(juguete.presupuesto.estado, "agotado");
    assert.equal(juguete.puedeLlamar(), false);
    juguete.ampliar(1);
    assert.equal(juguete.puedeLlamar(), true, "solo una ampliación explícita reabre");
  });

  test("CA-005-02: sin tope definido, el libro falla cerrado en vez de gastar sin límite", () => {
    for (const tope of [undefined, null, Number.NaN, -1, "2", Infinity]) {
      assert.throws(() => new libro.LibroDeSesion({ tope_usd: tope }), libro.ErrorSinTope);
    }
    // Y un presupuesto sin tope válido cuenta como agotado, no como «sin límite»
    assert.equal(libro.estadoDe({ ...base(), tope_usd: undefined }), "agotado");
    assert.equal(libro.puedeLlamar({ ...base(), tope_usd: Number.NaN, estado: libro.estadoDe({ ...base(), tope_usd: Number.NaN }) }), false);
  });
});

// ── HU-003 ───────────────────────────────────────────────────────────────────

describe("HU-003 — SessionBudget deja de ser solo una alerta", () => {
  const evento = (extra) => ({ agente: "x", taskId: "t", tokens_input: 0, tokens_output: 0, modelo: "claude-opus-4-8", ...extra });

  test("CA-003-01: valora con el proveedor y el modelo del evento", async () => {
    const sb = new SessionBudget(100);
    // El mismo nombre de modelo es gratis en el stub y cuesta en Anthropic
    await bus.emit("agent:result", evento({ proveedor: "stub", tokens_input: 1_000_000 }));
    assert.equal(sb.costo_usd, 0);
    await bus.emit("agent:result", evento({ proveedor: "anthropic", tokens_input: 1_000_000 }));
    assert.equal(sb.costo_usd, precioDe("anthropic", "claude-opus-4-8").input * 1_000_000);
    const modeloOpenai = Object.keys(PRECIOS_POR_PROVEEDOR.openai)[0];
    const antes = sb.costo_usd;
    await bus.emit("agent:result", evento({ proveedor: "openai", modelo: modeloOpenai, tokens_input: 1_000_000 }));
    assert.equal(sb.costo_usd - antes, PRECIOS_POR_PROVEEDOR.openai[modeloOpenai].input * 1_000_000);
  });

  test("CA-003-02: al alcanzar el tope impide la llamada siguiente; el aviso previo se conserva", async () => {
    const sb = new SessionBudget(0.5, { tope_usd: 1 });
    const avisos = [];
    const escucha = (p) => avisos.push(p);
    bus.on("budget:warning", escucha);
    assert.equal(sb.puedeLlamar(), true);
    // 0,6 USD: por encima del umbral de aviso, por debajo del tope
    await bus.emit("agent:result", evento({ proveedor: "anthropic", precios: undefined, tokens_input: 120_000 }));
    assert.ok(avisos.length >= 1, "el aviso previo sigue emitiéndose");
    assert.equal(sb.puedeLlamar(), true);
    await bus.emit("agent:result", evento({ proveedor: "anthropic", tokens_input: 120_000 }));
    assert.equal(sb.puedeLlamar(), false, "parada dura: ya no se inicia otra llamada");
    assert.deepEqual(sb.estado(), { tope_usd: 1, agotado: true });
  });

  test("CA-003-03: un recuento inválido no corrompe el acumulador ni deja saltarse el tope", async () => {
    const sb = new SessionBudget(100, { tope_usd: 100 });
    await bus.emit("agent:result", evento({ proveedor: "anthropic", tokens_input: 1000 }));
    const antes = sb.costo_usd;
    for (const malo of [Number.NaN, -5_000_000, 2.5, "9", Infinity]) {
      await bus.emit("agent:result", evento({ proveedor: "anthropic", tokens_input: malo, tokens_output: malo }));
    }
    assert.equal(sb.costo_usd, antes, "no baja ni se vuelve NaN");
    assert.ok(Number.isFinite(sb.tokens_input) && sb.tokens_input === 1000);
    assert.equal(sb.puedeLlamar(), false, "un consumo que no se puede contabilizar detiene (falla cerrado)");
  });

  test("CA-003-03 (sin costo): un proveedor sin costo que no informa no detiene", async () => {
    const sb = new SessionBudget(100, { tope_usd: 100 });
    await bus.emit("agent:result", evento({ proveedor: "stub", tokens_input: Number.NaN }));
    assert.equal(sb.puedeLlamar(), true);
  });

  test("CA-003-04: sin umbral configurado, el tope efectivo es 2,00 USD y no 0 ni ilimitado", () => {
    const sb = new SessionBudget();
    assert.equal(sb.tope_usd, 2);
    assert.equal(sb.puedeLlamar(), true);
    const dir = tmp("forge-tope-env-");
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", `import('${new URL("../core/session-budget.js", import.meta.url).href}').then(m=>console.log(m.sessionBudget.tope_usd, m.sessionBudget.puedeLlamar()))`], { cwd: dir, encoding: "utf8", env: { ...process.env, FRAGUA_BUDGET_USD: "", FORGE_BUDGET_USD: "" } });
    assert.equal(r.stdout.trim(), "2 true", r.stderr);
  });
});

// ── HU-004 y HU-002 (libro del motor clásico) ────────────────────────────────

describe("HU-004 — el gasto del clásico sobrevive a la reanudación", () => {
  const proyecto = (yaml) => {
    const dir = tmp("forge-tope-clasico-");
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    if (yaml) writeFileSync(join(dir, ".sdd", "sdd.config.yaml"), yaml);
    return dir;
  };
  const OPUS = { proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 10_000, outputTokens: 0 }; // 0,05 USD

  test("CA-002-02: el tope sale de la misma fuente que el del ciclo (usuario, proyecto solo a la baja, 2,00 por defecto)", () => {
    assert.equal(abrirLibroClasico(proyecto(), { nueva: true }).presupuesto.tope_usd, 2);
    // Un archivo del proyecto no puede subirlo
    assert.equal(abrirLibroClasico(proyecto("presupuesto:\n  tope_usd: 50\n"), { nueva: true }).presupuesto.tope_usd, 2);
    // Pero sí bajarlo
    assert.equal(abrirLibroClasico(proyecto("presupuesto:\n  tope_usd: 0.5\n"), { nueva: true }).presupuesto.tope_usd, 0.5);
    // El usuario lo fija con FRAGUA_BUDGET_USD
    process.env.FRAGUA_BUDGET_USD = "7";
    try { assert.equal(abrirLibroClasico(proyecto("presupuesto:\n  tope_usd: 50\n"), { nueva: true }).presupuesto.tope_usd, 7); }
    finally { delete process.env.FRAGUA_BUDGET_USD; }
  });

  test("CA-004-01: lo gastado se guarda y `resume` parte de ello; una sesión nueva empieza de cero", () => {
    const dir = proyecto();
    const a = abrirLibroClasico(dir, { nueva: true });
    a.registrar(OPUS);
    a.registrar(OPUS);
    const b = abrirLibroClasico(dir, { nueva: false });
    assert.equal(b.presupuesto.gastado_usd, a.presupuesto.gastado_usd);
    assert.equal(b.presupuesto.llamadas, 2);
    assert.equal(abrirLibroClasico(dir, { nueva: true }).presupuesto.gastado_usd, 0);
  });

  test("CA-004-01: reanudar con 1,90 gastados y una llamada de 0,30 deja el libro agotado (escenario 3)", () => {
    const dir = proyecto();
    const a = abrirLibroClasico(dir, { nueva: true });
    a.registrar({ proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 380_000, outputTokens: 0 }); // 1,90
    const b = abrirLibroClasico(dir, { nueva: false });
    assert.equal(b.puedeLlamar(), true);
    b.registrar({ proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 60_000, outputTokens: 0 }); // 0,30
    assert.equal(b.presupuesto.estado, "agotado");
    assert.equal(abrirLibroClasico(dir, { nueva: false }).puedeLlamar(), false, "ni reabriendo el proceso");
  });

  test("CA-004-01: un archivo de gasto fabricado (sin sello válido) no cuenta ni sube el tope", () => {
    const dir = proyecto();
    const a = abrirLibroClasico(dir, { nueva: true });
    a.registrar(OPUS);
    const archivo = join(dir, ".sdd", "gasto-clasico.json");
    const dato = JSON.parse(readFileSync(archivo, "utf8"));
    dato.extra_usd = 1000;
    dato.presupuesto = { ...dato.presupuesto, tope_usd: 1000 };
    writeFileSync(archivo, JSON.stringify(dato));
    const b = abrirLibroClasico(dir, { nueva: false });
    assert.equal(b.presupuesto.tope_usd, 2, "el tope no sale del archivo");
    assert.equal(b.presupuesto.gastado_usd, 0, "un archivo sin sello válido se ignora (empieza de cero, como el ciclo)");
  });

  test("CA-004-02: la ampliación usa la función de ampliar del ciclo y se conserva al reanudar", () => {
    const dir = proyecto();
    const a = abrirLibroClasico(dir, { nueva: true });
    a.registrar({ proveedor: "anthropic", modelo: "claude-opus-4-8", inputTokens: 400_000, outputTokens: 0 }); // 2,00 → agotado
    assert.equal(a.puedeLlamar(), false);
    const b = abrirLibroClasico(dir, { nueva: false, presupuestoExtra: 1 });
    assert.equal(b.presupuesto.tope_usd, 3);
    assert.equal(b.puedeLlamar(), true);
    assert.equal(abrirLibroClasico(dir, { nueva: false }).presupuesto.tope_usd, 3, "la ampliación se guarda");
    assert.deepEqual(libro.ampliar(base(2), 1).tope_usd, 3);
  });
});

// ── HU-002 (orquestador y CLI) ───────────────────────────────────────────────

describe("HU-002 — el motor clásico se detiene en el tope", () => {
  const T = (id, dep) => ({ id, agente: "arquitecto", prompt: `Tarea ${id}`, dependencias: dep ? [dep] : [] });

  function proyecto(tareas, yaml = "") {
    const dir = tmp("forge-tope-run-");
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "code" }));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", scripts: { test: "node --test" } }));
    writeFileSync(join(dir, ".sdd", "estado-tareas.json"), JSON.stringify({ tareas }));
    if (yaml) writeFileSync(join(dir, ".sdd", "sdd.config.yaml"), yaml);
    // La CLI exige la aprobación firmada de la spec en `code`: con la clave del FORGE_HOME temporal de este archivo
    aprobarSpecDePrueba(dir, { FORGE_HOME: HOME });
    return dir;
  }
  /** El proveedor de pruebas responde y declara un millón de tokens de entrada por llamada. */
  function guion(dir) {
    const f = join(dir, "guion.json");
    writeFileSync(f, JSON.stringify({ completar: [{ si: ".", salida: "hecho", inputTokens: 1_000_000, outputTokens: 0 }] }));
    return f;
  }
  const forge = (dir, args, { FRAGUA_BUDGET_USD: tope, ...env } = {}) => {
    const entorno = { ...process.env, FORGE_LLM_PROVIDER: 'stub', ANTHROPIC_API_KEY: '', FORGE_HOME: HOME, ...env };
    delete entorno.FRAGUA_BUDGET_USD; delete entorno.FORGE_BUDGET_USD;
    if (tope !== undefined) entorno.FRAGUA_BUDGET_USD = tope;
    return spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: entorno });
  };
  const tipos = (dir) => readFileSync(join(dir, ".sdd", "events.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  // opus a 1 USD por millón: cada llamada del guion cuesta 1,00 USD
  const PRECIOS = "precios:\n  stub-opus_entrada: 1\n  stub-opus_salida: 1\n";

  test("CA-002-01 / CA-002-04: con el tope alcanzado no se inicia la siguiente llamada; sale con 3 y lo dice", () => {
    const dir = proyecto([T("T1"), T("T2", "T1"), T("T3", "T2")], PRECIOS);
    const r = forge(dir, ["run", "--motor", "clasico"], { FORGE_STUB_GUION: guion(dir), FRAGUA_BUDGET_USD: "1.5" });
    // Tras T1 (1,00) queda holgura; T2 llega a 2,00 > 1,50 y T3 ya no arranca
    assert.equal(r.status, 3, r.stdout + r.stderr);
    const ev = tipos(dir);
    assert.equal(ev.filter((e) => e.type === "task_completed").length, 2);
    assert.equal(ev.filter((e) => e.type === "agent_invoked").length, 2, "la tercera llamada no se hizo");
    const parada = ev.find((e) => e.type === "task_paused");
    assert.ok(parada, "queda constancia de la parada en el registro de eventos");
    assert.equal(parada.taskId, "T3");
    assert.equal(parada.payload.motivo, "presupuesto");
    assert.ok(parada.payload.gastado_usd >= 1.5 && parada.payload.tope_usd === 1.5);
    assert.match(r.stdout, /tope de gasto/);
    assert.match(r.stdout, /2\.00/);
    assert.match(r.stdout, /1\.50/);
    assert.match(r.stdout, /--presupuesto-extra/);
  });

  test("CA-002-01: con tope 0 no se hace ni una llamada", () => {
    const dir = proyecto([T("T1")]);
    const r = forge(dir, ["run", "--motor", "clasico"], { FRAGUA_BUDGET_USD: "0" });
    assert.equal(r.status, 3, r.stdout + r.stderr);
    assert.ok(!tipos(dir).some((e) => e.type === "agent_invoked"));
  });

  test("Escenario 1: con holgura la llamada se hace y su costo queda en el libro común", () => {
    const dir = proyecto([T("T1")], PRECIOS);
    const r = forge(dir, ["run", "--motor", "clasico"], { FORGE_STUB_GUION: guion(dir), FRAGUA_BUDGET_USD: "5" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const reabierto = abrirLibroClasico(dir, { nueva: false });
    assert.equal(reabierto.presupuesto.llamadas, 1);
    assert.equal(reabierto.presupuesto.gastado_usd, 1);
  });

  test("CA-004-01 / CA-004-02: forge resume parte de lo gastado y --presupuesto-extra reabre", () => {
    const dir = proyecto([T("T1"), T("T2", "T1")], PRECIOS);
    const env = { FORGE_STUB_GUION: guion(dir), FRAGUA_BUDGET_USD: "1" };
    const r1 = forge(dir, ["run", "--motor", "clasico"], env);
    assert.equal(r1.status, 3, r1.stdout + r1.stderr);
    // Sin ampliar, reanudar no reinicia el tope
    const r2 = forge(dir, ["resume", "--motor", "clasico", "--decision", "continuar"], env);
    assert.equal(r2.status, 3, r2.stdout + r2.stderr);
    assert.equal(tipos(dir).filter((e) => e.type === "agent_invoked").length, 1, "no se gastó más");
    // Con una ampliación explícita se completa
    const r3 = forge(dir, ["resume", "--motor", "clasico", "--decision", "continuar", "--presupuesto-extra", "5"], env);
    assert.equal(r3.status, 0, r3.stdout + r3.stderr);
    assert.equal(tipos(dir).filter((e) => e.type === "task_completed").length, 2);
  });

  test("CA-002-01: el orquestador con un libro agotado no inicia la tarea (unidad)", async () => {
    const { Orchestrator } = await import("../core/orchestrator.js");
    const { EventLog } = await import("../core/event-log.js");
    const dir = tmp("forge-tope-orq-");
    const log = new EventLog(join(dir, ".sdd", "observabilidad"));
    const l = new libro.LibroDeSesion({ tope_usd: 0 });
    let consultas = 0;
    const registry = { get: () => { consultas++; return { name: "x" }; } };
    const orq = new Orchestrator(registry, null, log, null, { cwd: dir, libro: l });
    const r = await orq.run([{ id: "A", agente: "x", prompt: "p" }], undefined);
    assert.equal(r.ok, false);
    assert.equal(r.presupuestoAgotado?.taskId, "A");
    assert.equal(consultas, 0, "ni siquiera se resuelve el agente");
  });
});
