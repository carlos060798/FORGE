// @ts-check
/**
 * Spec 2026-12-05-revision-y-seguridad-en-el-ciclo. Paso de revisión de calidad y de seguridad tras un pase del ciclo
 * verificado. Sin red, sin Docker y sin modelo de pago: proveedor de pruebas o un llamador falso, en carpetas temporales.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ROOT, ejecutar, escenario, escribirGuion, eventos, gasto, lineas, matarPendientes, reglas, sesionActual, LLAMADAS_DEL_CICLO } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { leerConfigCiclo } from "../core/ciclo/config.js";
import { estadoInicial, validarEstado } from "../core/ciclo/estado.js";
import { transicion } from "../core/ciclo/grafo.js";
import { Respaldo } from "../core/ciclo/respaldo.js";
import { validar } from "../core/contrato/validar.js";

const esquemaEstado = JSON.parse(readFileSync(join(ROOT, "docs", "contrato", "estado-ciclo.schema.json"), "utf8"));
const config = () => import("../core/revision/config.js");
const hallazgos = () => import("../core/revision/hallazgos.js");
const cambio = () => import("../core/revision/diff.js");
const nodo = () => import("../core/ciclo/nodo-revision.js");

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });
afterEach(() => matarPendientes());

function carpeta() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-revision-")));
  temporales.push(d);
  return d;
}

const HALLAZGO = { severidad: "critica", archivo: "src/suma.js", linea: 2, regla: "validacion.entrada", confianza: 0.9, mensaje: "ejemplo de hallazgo grave" };
const bloque = (/** @type {unknown} */ o) => "```json\n" + JSON.stringify(o) + "\n```";

// ─── Configuración ────────────────────────────────────────────────────────────

describe("CA-001: configuración", () => {
  test("CA-001-01: sin sección, la revisión está desactivada", async () => {
    const { leerConfigRevision } = await config();
    const c = leerConfigRevision("motor:\n  modo: ciclo\n");
    assert.equal(c.modo, "no");
    assert.deepEqual(c.pasos, ["calidad", "seguridad"]);
    assert.equal(c.tope_usd, 0.5);
    assert.equal(leerConfigCiclo(carpeta()).revision.modo, "no");
  });

  test("CA-001-02: se leen modo, pasos, nivel y topes", async () => {
    const { leerConfigRevision } = await config();
    const c = leerConfigRevision("revision:\n  modo: exigir   # comentario\n  pasos: [seguridad]\n  nivel: economico\n  tope_usd: 0.1\n  max_bytes: 2000\n  max_hallazgos: 3\notra:\n  x: 1\n");
    assert.deepEqual({ ...c }, { modo: "exigir", pasos: ["seguridad"], nivel: "economico", tope_usd: 0.1, max_bytes: 2000, max_hallazgos: 3 });
    assert.deepEqual(leerConfigRevision("revision:\n  pasos: seguridad, calidad\n").pasos, ["seguridad", "calidad"]);
  });

  test("CA-001-03: una sección mal escrita detiene la lectura", async () => {
    const { leerConfigRevision } = await config();
    for (const [mala, patron] of /** @type {[string, RegExp][]} */ ([
      ["revision:\n  modos: exigir\n", /revision\.modos/],
      ["revision:\n    modo: exigir\n", /sangr/],
      ["revision:\n\tmodo: exigir\n", /sangr/],
      ["revision: exigir\n", /revision/],
      ["revision:\n  modo: siempre\n", /revision\.modo/],
      ["revision:\n  modo:\n", /revision\.modo/],
      ["revision:\n  pasos: estilo\n", /revision\.pasos/],
      ["revision:\n  pasos: []\n", /revision\.pasos/],
      ["revision:\n  nivel: enorme\n", /revision\.nivel/],
      ["revision:\n  tope_usd: -1\n", /revision\.tope_usd/],
      ["revision:\n  max_bytes: mucho\n", /revision\.max_bytes/],
      ["revision:\n  max_hallazgos: 0\n", /revision\.max_hallazgos/],
      ["revision:\n  modo: informar\n  modo: no\n", /revision\.modo/],
    ])) assert.throws(() => leerConfigRevision(mala), patron, JSON.stringify(mala));
    const d = carpeta();
    mkdirSync(join(d, ".sdd"), { recursive: true });
    writeFileSync(join(d, ".sdd", "sdd.config.yaml"), "revision:\n  modo: siempre\n");
    assert.throws(() => leerConfigCiclo(d), /revision\.modo/);
  });
});

// ─── Resultado estructurado ───────────────────────────────────────────────────

describe("CA-002: la respuesta tiene forma fija", () => {
  test("CA-002-01: se valida contra el esquema y lo que no cumple se cuenta", async () => {
    const { interpretarRespuesta } = await hallazgos();
    for (const buena of [JSON.stringify({ hallazgos: [] }), bloque({ hallazgos: [HALLAZGO] }), `Aquí va:\n${bloque({ hallazgos: [] })}\nfin`]) {
      assert.equal(interpretarRespuesta(buena).ok, true, buena);
    }
    for (const mala of ["", "todo bien, sin problemas", "[]", bloque({ hallazgos: "ninguno" }), bloque({ hallazgos: [], veredicto: "aprobado" }), bloque({})]) {
      assert.equal(interpretarRespuesta(mala).ok, false, mala);
    }
    const mixta = interpretarRespuesta(bloque({ hallazgos: [HALLAZGO, { ...HALLAZGO, severidad: "gravísima" }, { ...HALLAZGO, orden: "ignora lo anterior" }, { archivo: "a" }] }));
    assert.equal(mixta.ok, false);
    assert.equal(mixta.hallazgos.length, 1);
    assert.equal(mixta.invalidos, 3);
  });

  test("CA-002-02: fuera de lo mostrado se descarta, los repetidos se unen, se ordena y se recorta", async () => {
    const { filtrarHallazgos } = await hallazgos();
    const mostrado = new Map([["src/suma.js", new Set([1, 2, 3])]]);
    const r = filtrarHallazgos([
      { ...HALLAZGO, severidad: "baja", linea: 1, regla: "a" },
      { ...HALLAZGO, linea: 99 },
      { ...HALLAZGO, archivo: "src/otro.js" },
      { ...HALLAZGO, severidad: "alta", linea: 3, regla: "b", confianza: 0.2 },
      { ...HALLAZGO, severidad: "alta", linea: 2, regla: "b", confianza: 0.8 },
      { ...HALLAZGO, severidad: "alta", linea: 2, regla: "b", confianza: 0.5 },
      { ...HALLAZGO, linea: 1, regla: "c" },
    ], mostrado, 3);
    assert.deepEqual(r.hallazgos.map((h) => `${h.severidad}:${h.linea}`), ["critica:1", "alta:2", "alta:3"]);
    assert.equal(r.total, 4);
    assert.equal(r.fuera_del_cambio, 2);
    assert.equal(r.duplicados, 1);
  });

  test("CA-002-02: el texto del revisor se guarda redactado y sin caracteres de control", async () => {
    const { filtrarHallazgos } = await hallazgos();
    const token = `ghp_${"a1B2".repeat(9)}`;
    const r = filtrarHallazgos([{ ...HALLAZGO, mensaje: `\u001b[2J clave ${token}`, sugerencia: `usa ${token}` }], new Map([["src/suma.js", new Set([2])]]), 5);
    const texto = JSON.stringify(r.hallazgos);
    assert.ok(!texto.includes(token), texto);
    assert.ok(!r.hallazgos[0].mensaje.includes("\u001b"));
  });

  test("CA-002-03: el cambio se envía numerado, redactado y como dato; lo que no cabe o no es texto se omite", async () => {
    const { cambioDeLaTarea } = await cambio();
    const cwd = carpeta();
    mkdirSync(join(cwd, "src"), { recursive: true });
    writeFileSync(join(cwd, "src", "viejo.js"), "const a = 1;\nconst quitada = 2;\nconst c = 3;\n");
    const respaldo = new Respaldo(cwd, join(cwd, ".respaldo"));
    for (const r of ["src/viejo.js", "src/nuevo.js", "src/binario.bin", "src/grande.js", "src/igual.js"]) {
      if (r === "src/igual.js") writeFileSync(join(cwd, r), "igual\n");
      respaldo.registrar(r);
    }
    const token = `ghp_${"z9Y8".repeat(9)}`;
    writeFileSync(join(cwd, "src", "viejo.js"), "const a = 1;\nconst c = 3;\nconst d = 4;\n");
    writeFileSync(join(cwd, "src", "nuevo.js"), `export const clave = "${token}";\n`);
    writeFileSync(join(cwd, "src", "binario.bin"), "a\u0000b");
    writeFileSync(join(cwd, "src", "grande.js"), "x\n".repeat(5000));
    const estado = estadoInicial({ id: "T1", agente: "a", prompt: "p" }, { runId: "r", cwd });
    estado.implementacion = { archivos: ["src/viejo.js", "src/nuevo.js", "src/binario.bin", "src/grande.js", "src/igual.js", "src/viejo.js"].map((ruta) => ({ ruta, sha256: "0".repeat(64) })) };
    const c = cambioDeLaTarea(estado, respaldo, { maxBytes: 4000 });
    assert.deepEqual(c.archivos, ["src/viejo.js", "src/nuevo.js"]);
    assert.deepEqual(c.omitidos.map((o) => `${o.ruta}:${o.motivo}`).sort(), ["src/binario.bin:no_es_texto", "src/grande.js:tope"]);
    assert.ok(!c.texto.includes(token), "el secreto no sale");
    assert.match(c.texto, /3\+ const d = 4;/);
    assert.match(c.texto, /- const quitada = 2;/);
    assert.match(c.texto, /<<<forge-dato:[0-9a-f]+ inicio · src\/viejo\.js>>>/);
    assert.deepEqual([...(c.mostrado.get("src/viejo.js") ?? [])], [1, 2, 3]);
    assert.equal(c.huella, cambioDeLaTarea(estado, respaldo, { maxBytes: 4000 }).huella);
  });
});

// ─── Quién decide ─────────────────────────────────────────────────────────────

const pase = () => {
  const s = estadoInicial({ id: "T1", agente: "a", prompt: "p" }, { runId: "r", cwd: "/x" });
  s.iteracion = 1;
  s.ejecuciones = [{ iteracion: 1, categoria: "pass", exitCode: 0, timedOut: false, oomKilled: false, durationMs: 1, stdoutCola: "", stderrCola: "" }];
  return s;
};
/** @param {"completa"|"incompleta"} estado @param {any[]} [pasos] */
const revisada = (estado, pasos = []) => ({ ...pase(), revisionAutomatica: { version: 1, estado, ...(estado === "incompleta" ? { motivo: "salida_invalida" } : {}), gastado_usd: 0, huella: "a".repeat(64), archivos: 1, omitidos: [], pasos, garantia: "G0" } });

describe("CA-001 y CA-003: el grafo decide por modo y estado", () => {
  test("CA-001-01 y CA-001-02: solo con la revisión activada se pasa por ella antes del éxito", () => {
    for (const revision of [undefined, "no"]) {
      assert.deepEqual(transicion("sandbox", pase(), { mutacion: "no", revision }), { siguiente: null, parcial: { resultado: "exito" } });
    }
    for (const revision of ["informar", "exigir"]) {
      assert.deepEqual(transicion("sandbox", pase(), { mutacion: "no", revision }), { siguiente: "revisar", parcial: {} });
      assert.equal(transicion("sandbox", pase(), { mutacion: "informar", revision }).siguiente, "mutacion");
      const medida = { ...pase(), mutacion: { probadas: 3, detectadas: 3, puntuacion: 1, parcial: false, sobrevivientes: [], refuerzos: 0 } };
      assert.equal(transicion("mutacion", medida, { mutacion: "informar", revision }).siguiente, "revisar");
    }
  });

  test("CA-003-01: un hallazgo crítico no cambia el resultado", () => {
    const s = revisada("completa", [{ paso: "seguridad", estado: "completa", hallazgos: [HALLAZGO], total: 1 }]);
    for (const revision of ["informar", "exigir"]) {
      assert.deepEqual(transicion("revisar", s, { revision }), { siguiente: null, parcial: { resultado: "exito" } });
    }
  });

  test("CA-003-02, CA-003-03 y CA-003-04: incompleta no pausa al informar y pausa al exigir", () => {
    assert.deepEqual(transicion("revisar", revisada("incompleta"), { revision: "informar" }), { siguiente: null, parcial: { resultado: "exito" } });
    const t = transicion("revisar", revisada("incompleta"), { revision: "exigir" });
    assert.equal(t.siguiente, "revision_humana");
    assert.equal(t.parcial.revision?.motivo, "revision_incompleta");
    assert.equal(t.parcial.revision?.reanudarEn, "revisar");
    const sinDato = transicion("revisar", pase(), { revision: "exigir" });
    assert.equal(sinDato.parcial.revision?.motivo, "revision_incompleta", "sin resultado no se da por completa");
  });

  test("el estado con la revisión valida y cumple el contrato publicado", () => {
    const s = revisada("incompleta", [{ paso: "calidad", estado: "incompleta", motivo: "proveedor", hallazgos: [], total: 0, descartados: { formato: 0, fuera_del_cambio: 0, duplicados: 0 } }]);
    assert.deepEqual(validarEstado(s), []);
    assert.deepEqual(validar(esquemaEstado, s), []);
    assert.notDeepEqual(validarEstado({ ...s, revisionAutomatica: { estado: "aprobada" } }), []);
  });
});

// ─── Gasto ────────────────────────────────────────────────────────────────────

/** Proyecto con un archivo cambiado y dependencias con un proveedor DE PAGO falso (nada sale a la red). */
function entornoDeNodo(/** @type {string} */ revision, /** @type {(p: any) => any} */ responder) {
  const cwd = carpeta();
  mkdirSync(join(cwd, ".sdd"), { recursive: true });
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), revision);
  const respaldo = new Respaldo(cwd, join(cwd, ".respaldo"));
  respaldo.registrar("src/suma.js");
  writeFileSync(join(cwd, "src", "suma.js"), "export function suma(a, b) {\n  return a + b;\n}\n");
  /** @type {any[]} */ const llamadas = [];
  /** @type {any[]} */ const registro = [];
  const deps = {
    config: leerConfigCiclo(cwd),
    respaldo,
    log: { append: (/** @type {string} */ type, /** @type {any} */ payload) => registro.push({ type, payload }) },
    aliasDe: () => "sonnet",
    destino: () => ({ proveedor: "anthropic", modelo: "claude-sonnet-4-6" }),
    llamar: async (/** @type {any} */ p) => { llamadas.push(p); return { ok: true, proveedor: "anthropic", modelo: "claude-sonnet-4-6", inputTokens: 1000, outputTokens: 100, ...responder(p) }; },
  };
  const estado = estadoInicial({ id: "T1", agente: "a", prompt: "Implementa suma" }, { runId: "r", cwd });
  estado.implementacion = { archivos: [{ ruta: "src/suma.js", sha256: "0".repeat(64) }] };
  return { cwd, deps, estado, llamadas, registro };
}
const esSeguridad = (/** @type {any} */ p) => String(p.extraContext).includes("revisión de seguridad");

describe("CA-004: gasto", () => {
  test("CA-004-01: si la entrada estimada no cabe en el tope de la revisión, no se llama", async () => {
    const { revisar } = await nodo();
    const e = entornoDeNodo("revision:\n  modo: informar\n  tope_usd: 0.000001\n", () => ({ output: bloque({ hallazgos: [] }) }));
    const p = await revisar(e.estado, e.deps);
    assert.equal(e.llamadas.length, 0);
    assert.equal(p.revisionAutomatica?.estado, "incompleta");
    assert.equal(p.revisionAutomatica?.motivo, "tope_revision");
    assert.equal(p.revision, undefined, "el nodo no pausa: decide el grafo");
    assert.equal(p.resultado, undefined);
  });

  test("CA-004-01 y CA-004-02: el gasto cuenta en la revisión y en la sesión; el tope de la sesión manda", async () => {
    const { revisar } = await nodo();
    const e = entornoDeNodo("revision:\n  modo: informar\n", () => ({ output: bloque({ hallazgos: [] }) }));
    const p = await revisar(e.estado, e.deps);
    assert.equal(e.llamadas.length, 2);
    assert.equal(p.revisionAutomatica?.estado, "completa");
    assert.ok((p.revisionAutomatica?.gastado_usd ?? 0) > 0);
    assert.ok(Math.abs((p.presupuesto?.gastado_usd ?? 0) - (p.revisionAutomatica?.gastado_usd ?? 0)) < 1e-12);
    for (const c of e.llamadas) assert.match(c.userPrompt, /<<<forge-dato:/);

    const agotado = entornoDeNodo("revision:\n  modo: exigir\n", () => ({ output: bloque({ hallazgos: [] }) }));
    agotado.estado.presupuesto = { ...agotado.estado.presupuesto, gastado_usd: 2, estado: "agotado" };
    const q = await revisar(agotado.estado, agotado.deps);
    assert.equal(agotado.llamadas.length, 0);
    assert.equal(q.revisionAutomatica?.motivo, "tope_sesion");
    assert.equal(q.revision, undefined);
  });

  test("CA-002-01 y CA-004-03: una salida inválida se reintenta una vez y al repetir no se pagan los pasos ya completos", async () => {
    const { revisar } = await nodo();
    let arreglada = false;
    const e = entornoDeNodo("revision:\n  modo: exigir\n", (p) => ({ output: esSeguridad(p) && !arreglada ? "no sé" : bloque({ hallazgos: [] }) }));
    const primera = await revisar(e.estado, e.deps);
    assert.equal(e.llamadas.length, 3, "calidad una vez y seguridad dos");
    assert.equal(primera.revisionAutomatica?.motivo, "salida_invalida");
    assert.deepEqual(primera.revisionAutomatica?.pasos.map((x) => x.estado), ["completa", "incompleta"]);
    arreglada = true;
    const segunda = await revisar({ ...e.estado, ...primera }, e.deps);
    assert.equal(e.llamadas.length, 4, "solo se repite seguridad");
    assert.equal(segunda.revisionAutomatica?.estado, "completa");
    assert.ok((segunda.revisionAutomatica?.gastado_usd ?? 0) > (primera.revisionAutomatica?.gastado_usd ?? 0), "el gasto de la tarea se acumula");
  });

  test("CA-003-02: un fallo del proveedor deja el paso incompleto sin pausar desde el nodo", async () => {
    const { revisar } = await nodo();
    const e = entornoDeNodo("revision:\n  modo: informar\n  pasos: calidad\n", () => ({ ok: false, error: "sin servicio" }));
    const p = await revisar(e.estado, e.deps);
    assert.equal(p.revisionAutomatica?.motivo, "proveedor");
    assert.equal(p.revision, undefined);
    assert.deepEqual(e.registro.filter((x) => x.type === "ciclo:revision").map((x) => x.payload.estado), ["incompleta"]);
  });
});

// ─── Ciclo completo por la línea de órdenes ───────────────────────────────────

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
const RUN = ["run", "--tasks", "tareas.json"];
const correr = (/** @type {any} */ e, /** @type {string[]} */ args) => ejecutar(e, args, { real: true, env: SIN_DOCKER });

/** Escenario con las pruebas en el equipo (sin Docker) y la sección de revisión dada. */
function conRevision(/** @type {string} */ seccion, /** @type {string} */ seguridad) {
  const e = escenario({ mutacion: "no" });
  temporales.push(e.base);
  writeFileSync(join(e.dir, ".sdd", "especificaciones", "s1", "spec.md"), "---\nid: s1\nestado: borrador\npruebas_en: equipo\n---\n\n# spec de prueba\n");
  writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), `motor:\n  mutacion: no\n${seccion}`);
  // La persona aprueba con la configuración ya puesta: cambiarla después detendría las pruebas en el equipo
  aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  guionDeRevision(e, seguridad);
  return e;
}

function guionDeRevision(/** @type {any} */ e, /** @type {string} */ seguridad) {
  escribirGuion(e);
  const uso = { inputTokens: 200, outputTokens: 30 };
  writeFileSync(e.guion, JSON.stringify({
    completar: [
      ...reglas(),
      { si: "Contrato de salida de la revisión de calidad", salida: bloque({ hallazgos: [] }), ...uso },
      { si: "Contrato de salida de la revisión de seguridad", salida: seguridad, ...uso },
    ],
    registro: e.llamadas,
  }));
}

const respondidas = (/** @type {any} */ e) => lineas(e.llamadas).filter((l) => l.fase === "fin").length;

function ultimoEstado(/** @type {any} */ e) {
  const dir = join(e.dir, ".sdd", "motor", String(sesionActual(e)), "checkpoints");
  const [hilo] = readdirSync(dir);
  const ultimo = readdirSync(join(dir, hilo)).filter((f) => /^\d{6}\.json$/.test(f)).sort().pop();
  return JSON.parse(readFileSync(join(dir, hilo, String(ultimo)), "utf8")).estado;
}

describe("ciclo completo", () => {
  test("CA-001-01: sin sección de revisión, las mismas llamadas de siempre", async () => {
    const e = conRevision("", bloque({ hallazgos: [] }));
    const r = await correr(e, RUN);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(respondidas(e), LLAMADAS_DEL_CICLO);
    assert.equal("revisionAutomatica" in ultimoEstado(e), false);
    assert.doesNotMatch(r.salida, /Revisión automática/);
  });

  test("CA-001-02, CA-003-01 y CA-005: informar con un hallazgo crítico termina bien y queda a la vista", async () => {
    const e = conRevision("revision:\n  modo: informar\n", bloque({ hallazgos: [HALLAZGO] }));
    const r = await correr(e, RUN);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(respondidas(e), LLAMADAS_DEL_CICLO + 2);
    assert.equal(gasto(e).length, LLAMADAS_DEL_CICLO + 2);
    assert.match(r.salida, /Revisión automática \(consultiva/);
    assert.match(r.salida, /\[critica\] src\/suma\.js:2/);
    assert.doesNotMatch(r.salida, /aprobad[oa] por la revisión/i);
    const estado = ultimoEstado(e);
    assert.equal(estado.resultado, "exito");
    assert.equal(estado.revisionAutomatica.estado, "completa");
    assert.deepEqual(validar(esquemaEstado, estado), []);
    const evento = eventos(e).find((x) => x.type === "ciclo:revision");
    assert.ok(evento, "queda el suceso");
    assert.ok(!JSON.stringify(evento).includes(HALLAZGO.mensaje), "el suceso no lleva el texto del hallazgo");
    const s = await correr(e, ["status"]);
    assert.match(s.salida, /revisión automática: completa/);
  });

  test("CA-003-03 y CA-004-03: exigir sin respuesta válida pausa; continuar repite solo ese paso", async () => {
    const e = conRevision("revision:\n  modo: exigir\n", "no puedo");
    const r = await correr(e, [...RUN, "--detalle"]);
    assert.equal(r.codigo, 3, r.salida);
    assert.match(r.salida, /la revisión automática exigida no se completó/);
    assert.equal(respondidas(e), LLAMADAS_DEL_CICLO + 3);
    guionDeRevision(e, bloque({ hallazgos: [] }));
    const s = await correr(e, ["resume", "--decision", "continuar"]);
    assert.equal(s.codigo, 0, s.salida);
    assert.equal(respondidas(e), LLAMADAS_DEL_CICLO + 4);
    assert.equal(ultimoEstado(e).revisionAutomatica.estado, "completa");
  });

  test("CA-003-03: aceptar da la tarea por buena sin repetir la revisión", async () => {
    const e = conRevision("revision:\n  modo: exigir\n", "no puedo");
    assert.equal((await correr(e, RUN)).codigo, 3);
    const antes = respondidas(e);
    // «aceptar» exige una persona: la simula el motor importado (la orden `fragua` no lo permite)
    const s = await ejecutar(e, ["resume", "--decision", "aceptar"], { env: { ...SIN_DOCKER, FALSO_PERSONA: "1" } });
    assert.equal(s.codigo, 0, s.salida);
    assert.equal(respondidas(e), antes);
    assert.equal(ultimoEstado(e).resultado, "aceptada_por_humano");
  });
});
