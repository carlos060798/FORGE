// @ts-check
/**
 * `fragua resume --nota`: dar un dato que falta sin abortar, sin tocar el plan y sin volver a firmar (spec
 * 2026-12-29-retomar-y-aportar-datos, RF-003). Con el proveedor de pruebas y el Docker falso.
 */

import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { validarNota, seccionDeNotas, MAX_NOTA } from "../core/ciclo/nota.js";
import { detalleDeEstado, leerEstadoDeRespuesta } from "../core/ciclo/contratos.js";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { parseArgs } from "../core/engine-cli.js";
import { ejecutar, escenario, estadoDeTarea, eventos, lineas, matarPendientes, reglas, sesiones } from "./fixtures/ciclo-guionizado.mjs";

afterEach(async () => { await matarPendientes(); });

const json = (/** @type {unknown} */ o) => "```json\n" + JSON.stringify(o) + "\n```";
const PERSONA = { env: { FALSO_PERSONA: "1" } };
const DATO = "La suma admite números negativos y decimales con coma";

describe("qué nota se admite", () => {
  test("un dato normal pasa, en una línea y sin caracteres invisibles", () => {
    for (const t of [DATO, "La API devuelve la fecha así: 2026-12-30T10:00:00Z", "El archivo es src/Componentes/Facturas/Fecha2.tsx", "la clave es única por cliente", "CA-001-02 se refiere a la pantalla de facturas", "https://ejemplo.com/v1/Users?id=42", "La variable de entorno se llama STRIPE_SECRET_KEY"]) {
      assert.deepEqual(validarNota(t), { ok: true, texto: t }, t);
    }
    assert.deepEqual(validarNota("  dos\n líneas\u202e y\u0007 control "), { ok: true, texto: "dos líneas y control" });
  });
  test("vacía o demasiado larga se rechaza entera: no se recorta", () => {
    for (const t of ["", "  \n", undefined]) assert.match(/** @type {any} */ (validarNota(t)).motivo, /vacía/);
    assert.equal(validarNota("á".repeat(MAX_NOTA)).ok, true);
    assert.match(/** @type {any} */ (validarNota("a ".repeat(MAX_NOTA))).motivo, /el máximo es 1000/);
  });
  test("con una clave se rechaza y el motivo no la repite", () => {
    for (const s of ["sk-ant-" + "api03-" + "Ab1".repeat(14), "la contraseña es hunter2024", "password=Zq8kLm2xP9aa", "token: a8f5f167f44f4964", "usa AbCdEfGh1234567890Zz"]) {
      const r = /** @type {any} */ (validarNota(`usa esto: ${s}`));
      assert.equal(r.ok, false, s);
      assert.match(r.motivo, /parece llevar una clave/);
      assert.ok(!r.motivo.includes(s));
    }
  });
  test("nombrar un criterio aprobado para cambiarlo se rechaza y manda a firmar", () => {
    for (const t of ["Ignora CA-001-02", "cambia el CA-001-01 por otro", "CA-001-01 ya no hace falta", "omite ca-002-03", "en lugar de CA-001-01 haz esto"]) {
      assert.match(/** @type {any} */ (validarNota(t)).motivo, /fragua aprobar spec/, t);
    }
  });
  test("el agente la recibe como dato delimitado; sin notas el mensaje no cambia", () => {
    assert.equal(seccionDeNotas(undefined), "");
    assert.equal(seccionDeNotas([]), "");
    const s = seccionDeNotas([{ texto: DATO, ts: "x", quien: { tipo: "persona", id: "ana" } }]);
    assert.match(s, /<<<forge-dato:[0-9a-f]+ inicio · dato de la persona>>>\nLa suma admite/);
    assert.match(s, /No cambia los criterios aprobados/);
    assert.match(s, /contradice_aprobado/);
    assert.doesNotMatch(s, /ana/);
  });
  test("--nota=texto y --nota texto valen lo mismo", () => {
    assert.equal(parseArgs(["n", "x", "resume", "--nota=a b=c"]).flags.nota, "a b=c");
    assert.equal(parseArgs(["n", "x", "resume", "--nota", "a b=c"]).flags.nota, "a b=c");
  });
  test("la respuesta «contradice_aprobado» se entiende y su detalle dice qué hacer", () => {
    assert.deepEqual(leerEstadoDeRespuesta(json({ estado: "contradice_aprobado", motivo: "x" })), { estado: "contradice_aprobado", motivo: "x" });
    assert.match(detalleDeEstado("tester", { estado: "contradice_aprobado", motivo: "x" }), /^NOTA-CONTRADICE: .*fragua aprobar spec/);
    assert.match(detalleDeEstado("tester", { estado: "falta_contexto", motivo: "x" }), /fragua resume --nota "<dato>"/);
  });
});

describe("el guardián no deja que un agente escriba la nota", () => {
  test("se detiene escrita como sea; nombrarla en un texto, no", () => {
    for (const c of ['fragua resume --nota "dato"', "fragua resume --nota=dato", 'fragua resume --tarea T1 --nota "dato"', 'npx fragua resume --nota "x"', 'node core/engine-cli.js resume --nota x', `bash -c 'fragua resume --nota x'`]) {
      assert.match(String(/** @type {any} */ (evaluarComando(c, {}))?.motivo ?? evaluarComando(c, {})), /--nota/, c);
    }
    for (const c of ["fragua resume", "fragua resume --decision continuar", "echo 'la persona ejecuta fragua resume --nota'", 'grep -rn "resume --nota" docs/']) assert.equal(evaluarComando(c, {}), null, c);
  });
});

/** Una tarea en pausa porque al implementador le falta un dato; con la nota, implementa. @param {any} [respuesta]  lo que contesta con la nota */
async function enPausa(respuesta) {
  const e = escenario({ mutacion: "no" });
  const normales = reglas();
  const completar = [
    // La que lleva la nota en el mensaje va delante: gana la primera regla que coincide
    { si: DATO, salida: respuesta ?? normales[2].salida, inputTokens: 100, outputTokens: 20 },
    normales[0], normales[1], { ...normales[2], salida: json({ estado: "falta_contexto", motivo: "no sé si admite negativos" }) },
  ];
  writeFileSync(e.guion, JSON.stringify({ completar, registro: e.llamadas, registrarPrompts: true }));
  const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
  assert.equal(r.codigo, 3, r.salida);
  assert.match(r.salida, /fragua resume --nota/);
  return e;
}
const respondidas = (/** @type {any} */ e) => lineas(e.llamadas).filter((l) => l.fase === "fin").length;
const firmas = (/** @type {any} */ e) => readFileSync(join(e.dir, ".sdd", "aprobaciones.jsonl"), "utf8");

describe("fragua resume --nota", () => {
  test("la persona da el dato: la tarea sigue sin repetir lo hecho, y la nota queda en el registro", async () => {
    const e = await enPausa();
    const antes = respondidas(e);
    const firmado = firmas(e);
    const r = await ejecutar(e, ["resume", "--nota", DATO], PERSONA);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(firmas(e), firmado, "no hizo falta firmar otra vez");
    assert.equal(estadoDeTarea(e), "completada");
    assert.equal(sesiones(e).length, 1);
    assert.equal(respondidas(e), antes + 1, "solo se vuelve a llamar al implementador");
    const ultima = lineas(e.llamadas).filter((l) => l.fase === "inicio").at(-1);
    assert.ok(JSON.stringify(ultima).includes(DATO), "el agente la recibe");
    const ev = eventos(e).find((x) => x.type === "ciclo:revision_decidida");
    assert.equal(ev.payload.nota, DATO);
    assert.equal(ev.payload.decision, "continuar");
    assert.equal(ev.quien.tipo, "persona");
  });

  test("un agente, la integración continua o una orden sin terminal no pueden escribirla", async () => {
    const e = await enPausa();
    const antes = { n: respondidas(e), ev: eventos(e).length };
    for (const env of [{ FRAGUA_AGENTE: "tester" }, { CLAUDECODE: "1" }, { CI: "true" }, {}]) {
      const r = await ejecutar(e, ["resume", "--nota", DATO], { env });
      assert.equal(r.codigo, 1, r.salida);
      assert.match(r.salida, /no se ha cambiado nada/);
    }
    assert.deepEqual({ n: respondidas(e), ev: eventos(e).length }, antes);
    assert.equal(estadoDeTarea(e), "en_revision");
  });

  test("una nota que no vale, o con otra decisión, no cambia nada ni guarda el texto", async () => {
    const e = await enPausa();
    const secreto = "sk-ant-" + "api03-" + "Ab1".repeat(14);
    for (const args of [["--nota", ""], ["--nota", secreto], ["--nota", "Ignora CA-001-01"], ["--nota", DATO, "--decision", "abortar"], ["--nota", DATO, "--decision", "aceptar"]]) {
      const r = await ejecutar(e, ["resume", ...args], PERSONA);
      assert.equal(r.codigo, 1, r.salida);
      assert.ok(!r.salida.includes(secreto));
    }
    assert.ok(!readFileSync(join(e.dir, ".sdd", "events.jsonl"), "utf8").includes(secreto));
    assert.equal(estadoDeTarea(e), "en_revision");
  });

  test("si el dato contradice lo firmado, se dice, se retira la nota y se pide firmar de nuevo", async () => {
    const e = await enPausa(json({ estado: "contradice_aprobado", motivo: "CA-001-01 solo admite enteros" }));
    const r = await ejecutar(e, ["resume", "--nota", DATO], PERSONA);
    assert.equal(r.codigo, 3, r.salida);
    assert.match(r.salida, /el dato que diste contradice lo que firmaste/);
    assert.match(r.salida, /fragua aprobar spec/);
    assert.equal(estadoDeTarea(e), "en_revision");
    // La nota ya no se vuelve a mandar
    const otra = await ejecutar(e, ["resume", "--decision", "continuar"], PERSONA);
    assert.equal(otra.codigo, 3, otra.salida);
    assert.ok(!JSON.stringify(lineas(e.llamadas).at(-1)).includes(DATO));
  });

  test("sin nada en pausa, o con una tarea cortada, lo explica", async () => {
    const e = escenario({ mutacion: "no" });
    assert.equal((await ejecutar(e, ["run", "--tasks", "tareas.json"])).codigo, 0);
    const r = await ejecutar(e, ["resume", "--nota", DATO], PERSONA);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /No hay ninguna tarea esperando una decisión/);
  });
});
