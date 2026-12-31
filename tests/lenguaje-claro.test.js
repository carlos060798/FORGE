/**
 * lenguaje-claro.test.js — Ningún motivo de pausa o fallo sin traducir (spec 2026-12-29-hablar-claro-y-casillas, RF-002)
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXPLICACIONES, POR_SALIDA, lineasClaras, lineasDePausa, motivoTecnico, sinCodigos } from "../core/lenguaje-claro.js";
import { lineasDeTareas } from "../core/salida-guiada.js";
import { MOTIVOS } from "../core/ciclo/estado.js";
import { detalleDeEstado } from "../core/ciclo/contratos.js";
import { textoSinSitio } from "../core/gasto/reservas.js";
import { detalleDeAlcance } from "../core/ciclo/alcance.js";
import { GARANTIAS } from "../core/modos/garantia.js";
import { SALIDA, SALIDA_SIN_HERRAMIENTAS } from "../core/engine-cli.js";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const CLI = join(RAIZ, "cli", "index.js");
const INTERNOS = /\bCA-\d{3}-\d{2}\b|\b[A-Z]{2,}(?:-[A-Z]+)+\b|\b[a-z]+_[a-z_]+\b|\bG[0-3]\b|--force|\b(?:[Pp]ipeline|[Gg]uard|step(?! (?:plan|tasks|code|done)))\b/;
const js = (/** @type {string} */ dir) => readdirSync(join(RAIZ, dir), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(RAIZ, dir, f), "utf8"));
/** Todo lo que casa en el código, sin repetir. */
const enElCodigo = (/** @type {string[]} */ textos, /** @type {RegExp[]} */ patrones) => [...new Set(textos.flatMap((t) => patrones.flatMap((p) => [...t.matchAll(p)].flatMap((m) => m.slice(1).filter(Boolean)))))].sort();
const sinEntrada = (/** @type {string[]} */ codigos) => codigos.filter((c) => !Object.hasOwn(EXPLICACIONES, c));

describe("una sola tabla, completa (CA-002-01 y CA-002-02)", () => {
  test("CA-002-02: cada motivo del ciclo y cada nivel de garantía tiene su entrada", () => {
    assert.deepEqual(sinEntrada([...MOTIVOS, ...GARANTIAS]), []);
    for (const m of MOTIVOS) assert.ok(EXPLICACIONES[m].tecnico, `${m}: la ruta técnica conserva su frase`);
  });

  test("CA-002-02: cada código de salida de run y resume, también los nuevos", () => {
    const codigos = [...Object.values(SALIDA), SALIDA_SIN_HERRAMIENTAS].filter((n) => n !== 0);
    assert.deepEqual(codigos.filter((n) => !Object.hasOwn(EXPLICACIONES, /** @type {any} */ (POR_SALIDA)[n] ?? "—")), []);
  });

  test("CA-002-02: cada código que encabeza el detalle de una pausa o detiene el arranque", () => {
    const textos = [...js("core/ciclo"), readFileSync(join(RAIZ, "core/orchestrator.js"), "utf8"), readFileSync(join(RAIZ, "core/arranque.js"), "utf8")];
    const hallados = enElCodigo(textos, [/['"`]((?:PLAN|ALCANCE|ARCHIVO|CONTEXTO|CRITERIO|HUMO|AGENTE|FALTA|NO|COBERTURA|TEC)(?:-[A-Z]+)+)\b/g]);
    assert.ok(hallados.length >= 14, hallados.join(", "));
    assert.deepEqual(sinEntrada(hallados), []);
    // Un prefijo de familia nueva también se ve: todo «XXX-YYY: » que abre un texto
    assert.deepEqual(sinEntrada(enElCodigo(textos, [/`([A-Z]+(?:-[A-Z]+)+): /g]).filter((c) => c !== "DIS-BLOQUE-OMITIDO")), []);
  });

  test("CA-002-02: cada motivoCodigo y cada aviso grave de comprobar y verificar", () => {
    const textos = [...js("core/verificar"), readFileSync(join(RAIZ, "cli/verificar.js"), "utf8")];
    const hallados = enElCodigo(textos, [
      /(?:motivoCodigo|avisoCodigo)(?: =|:) [^,;{}]*?'([a-z_]+)'(?:[^,;{}]*?'([a-z_]+)')?/g, /\bno\('([a-z]+_[a-z_]+)'/g, /rechazo\([^;]*?'([a-z]+_[a-z_]+)'/g,
      /rechazar\([^;]*?'([a-z]+_[a-z_]+)'/g, /codigo: '([a-z]+_[a-z_]+)'/g,
    ]);
    assert.ok(hallados.length >= 25, hallados.join(", "));
    assert.deepEqual(sinEntrada(hallados), []);
  });

  test("CA-002-02: cada parada que nombra el motor existe en la tabla", () => {
    const motor = readFileSync(join(RAIZ, "core/engine-cli.js"), "utf8");
    const hallados = enElCodigo([motor], [/\bparar\('([a-z_A-Z-]+)'/g, /\berr\([^\n]*, '([a-z_]+)'\)/g, /\bclave: '([a-z_]+)'/g, /lineasClaras\('([a-z_]+)'/g, /motivo: '([a-z]+_[a-z_]+)'/g]);
    assert.ok(hallados.length >= 12, hallados.join(", "));
    assert.deepEqual(sinEntrada(hallados), []);
    for (const c of ["nota_exige_persona", "nota_no_valida", "tope_exige_persona", "tarea_cortada", "restos_de_un_corte", "otras_versiones", "intento_anterior"]) assert.ok(hallados.includes(c), c);
    // Una parada sin clave caería en el texto genérico: solo vale para el error que llega de fuera
    const sinClave = motor.split(/\r?\n/).filter((l) => /\berr\(/.test(l) && !/'[\w-]+'\)|\]?\.codigo\)/.test(l) && !/^\s*(?:const |\/\/|\*)|err\(e instanceof Error/.test(l) && !/No se encontró spec\.md/.test(l));
    assert.deepEqual(sinClave, []);
    assert.doesNotMatch(motor, /MOTIVOS_LEGIBLES|MOTIVOS_POR_CODIGO/, "una segunda tabla se desviaría de la primera");
    assert.doesNotMatch(readFileSync(join(RAIZ, "core/verificar/pantalla.js"), "utf8"), /const QUE_HACER/);
  });

  test("CA-002-01 y CA-002-03: ningún texto lleva códigos internos ni propone forzar, y siempre hay qué hacer", () => {
    for (const [codigo, e] of Object.entries(EXPLICACIONES)) {
      for (const parte of [e.que, e.porque, e.hacer]) {
        assert.ok(parte.trim().length >= 5, codigo);
        const sinOrdenes = parte.replace(/suscripcion\.llamadas_dia/g, "").replace(/\.sdd\/[\w.]+/g, "").replace(/process\.exit|package\.json|requirements\.txt/g, "");
        assert.doesNotMatch(sinOrdenes, INTERNOS, `${codigo}: ${parte}`);
      }
    }
  });
});

describe("cómo se dice (CA-002-01)", () => {
  test("una pausa: qué pasó, por qué, el dato que hace falta y qué hacer; el código no sale", () => {
    const l = lineasDePausa({ taskId: "T1", motivo: "salida_invalida", detalle: detalleDeAlcance(["src/otro.js"]) }).join("\n");
    assert.match(l, /Tarea T1\. .*archivos que no estaban en lo acordado[\s\S]*Por qué:[\s\S]*Archivos: src\/otro\.js\n[\s\S]*Qué hacer:/);
    assert.match(lineasDePausa({ taskId: "T1", motivo: "salida_invalida", detalle: "ALCANCE-FUERA: dicho de otra forma, src/otro.js" }).join("\n"), /src\/otro\.js/);
    assert.doesNotMatch(l, INTERNOS);
    for (const m of [...MOTIVOS, "uno_que_no_existe", undefined]) {
      const t = lineasDePausa({ taskId: "T1", motivo: m, detalle: "algo de CA-001-01 (usa --force)" }).join("\n");
      assert.match(t, /Por qué:[\s\S]*Qué hacer:/, String(m));
      assert.doesNotMatch(t, /--force|CA-001|uno_que_no_existe/);
    }
    assert.match(motivoTecnico({ motivo: "sin_progreso" }), /fallan igual varias veces/);
    assert.equal(motivoTecnico({ motivo: "raro" }), "raro");
  });

  test("CA-002-03: de un mensaje que ya existía se quita el consejo de forzar y los códigos, y nada más", () => {
    assert.equal(sinCodigos('Falta la firma (etapa: "code"; --force lo omite, y queda registrado)'), "Falta la firma");
    assert.equal(sinCodigos('No hay plan. Para avanzar sin esa evidencia, dejando constancia de por qué: fragua step code --force --motivo "escribe aquí el motivo".'), "No hay plan.");
    assert.equal(sinCodigos("COBERTURA-CA-SIN-TAREA: CA-001-02 no tiene tarea"), "una condición de la especificación no tiene tarea");
    assert.equal(sinCodigos("Se retiró. No se ejecutó nada, y --force no lo cambia. Quítalo."), "Se retiró. No se ejecutó nada. Quítalo.");
    assert.equal(sinCodigos("Falla src/a_b.js en la línea 3."), "Falla src/a_b.js en la línea 3.");
    assert.deepEqual(lineasClaras("sin_firma", { hacer: "esto." }).at(-1), "  Qué hacer: esto.");
  });

  test("una nota que contradice lo firmado y un tope que no alcanza citan el dato, y no repiten la orden", () => {
    const n = lineasDePausa({ taskId: "T1", motivo: "salida_invalida", detalle: detalleDeEstado("tester", { estado: "contradice_aprobado", motivo: "solo admite enteros" }) }).join("\n");
    assert.match(n, /el dato que diste contradice lo que firmaste[\s\S]*Lo que dice: solo admite enteros\n[\s\S]*Qué hacer:[\s\S]*fragua aprobar spec/);
    assert.doesNotMatch(n, INTERNOS);
    const p = lineasDePausa({ taskId: "T1", motivo: "presupuesto", detalle: textoSinSitio({ usd: 0.5, tope: 2, gastado: 1.8, apartado: 0 }) }).join("\n");
    assert.match(p, /Dato: La siguiente llamada puede costar hasta 0\.50 USD y quedan 0\.20/);
    assert.equal(p.match(/--presupuesto-extra/g)?.length, 1, p);
    assert.match(lineasDePausa({ taskId: "T1", motivo: "salida_invalida", detalle: detalleDeEstado("tester", { estado: "falta_contexto", motivo: "la zona horaria" }) }).join("\n"), /Lo que dice: la zona horaria\n[\s\S]*fragua resume --nota/);
  });

  test("las tareas de status: intentos y situación, sin el motivo interno", () => {
    const base = { iteracion: 2, maxIteraciones: 5, revision: null, siguiente: null };
    const t = lineasDeTareas([
      { ...base, taskId: "T1", resultado: "revision_pendiente", revision: { motivo: "salida_invalida", decision: null } },
      { ...base, taskId: "T2", resultado: "exito", exentaDelRojo: true }, { ...base, taskId: "T3", resultado: "en_curso", siguiente: "implementar" },
      { ...base, taskId: "T4", resultado: "aceptada_por_humano" }, { ...base, taskId: "T5", resultado: "abortada" },
    ]).join("\n");
    const cortada = lineasDeTareas([{ ...base, taskId: "T3", resultado: "en_curso", siguiente: "implementar" }, { ...base, taskId: "T1", revision: { motivo: "pruebas_no_fallan", decision: null } }], { cortadas: ["T3"], quedoCodigo: () => true }).join("\n");
    assert.match(cortada, /T3: se cortó a medias[^\n]*fragua resume\n[^\n]*T1: espera tu decisión\. Las pruebas nuevas no dicen nada/);
    assert.match(t, /T1: espera tu decisión\. El asistente respondió algo que no se puede usar\./);
    assert.match(t, /T2: terminada/);
    assert.match(t, /T3: en marcha \(intento 2 de 5\)/);
    assert.match(t, /T4: la diste por buena tú/);
    assert.match(t, /T5: descartada/);
    assert.match(t, /T2[^\n]*código que ya existía/);
    assert.doesNotMatch(t, INTERNOS);
  });
});

// ── La salida de verdad ──────────────────────────────────────────────────────

const ENTORNO = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, NO_COLOR: "1" };
/** @param {Record<string, unknown>} estado @param {string} [config] @param {string} [spec] */
function proyecto(estado, config = "ruta: guiado\n", spec = "# Demo\n\n- **CA-001-01** Suma dos números.\n") {
  const d = mkdtempSync(join(tmpdir(), "claro-"));
  mkdirSync(join(d, ".sdd", "especificaciones", "demo"), { recursive: true });
  writeFileSync(join(d, "package.json"), JSON.stringify({ type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(d, ".sdd", "sdd.config.yaml"), config);
  writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify({ schemaVersion: "1.0", ...estado }));
  writeFileSync(join(d, ".sdd", "especificaciones", "demo", "spec.md"), spec);
  execFileSync("git", ["init", "-q"], { cwd: d });
  return d;
}
/** @param {string} d @param {string[]} args */
function fragua(d, args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: d, encoding: "utf8", env: { ...ENTORNO, ...env } });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
}
const STUB = { FRAGUA_LLM_PROVIDER: "stub" };

describe("la salida real en cada ruta (CA-002-03, CA-002-04 y CA-002-05)", () => {
  /** @type {[string, Record<string, unknown>, string[], Record<string, string>, number][]} */
  const PARADAS = [
    ["sin tareas", { pipeline_step: "idea" }, ["run"], STUB, 1],
    ["sin proveedor", { pipeline_step: "idea" }, ["run"], {}, 12],
    ["sin firma", { pipeline_step: "code", spec_activa: "demo", spec_aprobado: true }, ["run"], STUB, 1],
    ["otra etapa", { pipeline_step: "idea" }, ["run", "--tasks", '[{"id":"T1","agente":"desarrollador-backend","prompt":"suma"}]'], STUB, 1],
    ["un paso que no toca", { pipeline_step: "spec", spec_activa: "demo" }, ["step", "plan"], {}, 1],
    ["cerrar sin evidencia", { pipeline_step: "code", spec_activa: "demo", spec_aprobado: true }, ["step", "done"], {}, 1],
    ["reiniciar", { pipeline_step: "code", spec_activa: "demo" }, ["reset"], {}, 1],
  ];
  for (const [nombre, estado, args, env, codigo] of PARADAS) {
    test(`${nombre}: en claro, con qué hacer y sin proponer forzar; el mismo código de salida en las tres`, () => {
      const claro = fragua(proyecto(estado), args, env);
      const detalle = fragua(proyecto(estado), [...args, "--detalle"], env);
      const tecnica = fragua(proyecto(estado, "ruta: tecnico\n"), args, env);
      assert.deepEqual([claro.codigo, detalle.codigo, tecnica.codigo], [codigo, codigo, codigo], claro.salida + detalle.salida + tecnica.salida);
      assert.match(claro.salida, /Por qué: [\s\S]*Qué hacer: /);
      assert.doesNotMatch(claro.salida, /--force|\bGuard\b|pipeline/i);
      assert.match(claro.salida, /--detalle/);
      // Con una tarea que estimar, --detalle añade el desglose del gasto en las dos rutas: se comparan ambas con él.
      const igual = nombre === "otra etapa" ? fragua(proyecto(estado, "ruta: tecnico\n"), [...args, "--detalle"], env) : tecnica;
      assert.equal(detalle.salida, igual.salida, "--detalle dice lo mismo que la ruta técnica");
      assert.ok(detalle.salida.includes(tecnica.salida.split("\n").find((l) => l.startsWith("✗")) ?? "✗"), "el error es el de la ruta técnica");
      assert.doesNotMatch(tecnica.salida, /Por qué: /);
    });
  }

  test("CA-002-01: lo que nadie va a construir se dice con sus palabras, no con su número", () => {
    const d = proyecto({ pipeline_step: "idea", spec_activa: "demo" }, undefined, "# Demo\n\n- **CA-001-01** Suma dos números.\n- **CA-001-02** Resta dos números.\n");
    writeFileSync(join(d, ".sdd", "especificaciones", "demo", ".estado-tareas.json"), JSON.stringify({ tareas: { T1: { id: "T1", estado: "pendiente", cubre_cas: ["CA-001-01"], agente: "desarrollador-backend", titulo: "suma" } } }));
    const r = fragua(d, ["run"], STUB);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /nadie va a construir[\s\S]*«Resta dos números\.»/);
    assert.doesNotMatch(r.salida, /CA-001|COBERTURA|--force|Suma dos/);
  });

  test("un mensaje que ya dice qué hacer lo dice una sola vez", () => {
    const r = fragua(proyecto({ pipeline_step: "idea" }), ["run"]);
    assert.equal(r.salida.match(/Qué hacer:/g)?.length, 1, r.salida);
    assert.match(r.salida, /Qué hacer: fragua config set llm\.provider/);
  });

  test("CA-002-04: la ruta técnica conserva la salida para programadores", () => {
    const d = proyecto({ pipeline_step: "idea" }, "ruta: tecnico\n");
    assert.match(fragua(d, ["reset"]).salida, /requiere --force/);
    assert.match(fragua(d, ["run", "--tasks", '[{"id":"T1","agente":"desarrollador-backend","prompt":"suma"}]'], STUB).salida, /solo se ejecuta en la etapa "code".*--force/);
  });

  test("CA-002-01: status dice el paso y qué falta, sin la etapa interna; --detalle la conserva", () => {
    const estado = { pipeline_step: "code", spec_activa: "demo", spec_aprobado: true, avances_forzados: [{ from: "tasks", to: "code", cuando: "2026-01-01T00:00:00.000Z", motivo: "prisa" }] };
    const d = proyecto(estado);
    const claro = fragua(d, ["status"]).salida;
    assert.match(claro, /Paso 4 de 5 — Construir/);
    assert.match(claro, /prisa/, "un paso saltado se dice siempre");
    assert.doesNotMatch(claro, /Paso actual:|--force|tasks|Precondiciones/);
    const detalle = fragua(d, ["status", "--detalle"]).salida;
    assert.match(detalle, /Paso actual:\s+code — Implementación/);
    assert.match(detalle, /tasks → code/);
  });
});
