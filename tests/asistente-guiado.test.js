// @ts-check
/**
 * Spec 2026-12-04-asistente-guiado-en-cualquier-sistema (brecha C-01). El selector es código puro; el asistente se prueba
 * ejecutando la CLI de verdad con la entrada por una tubería (sin doble del lector) y un perfil de usuario temporal.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PREGUNTAS, PREGUNTA_PROGRAMAS, recomendarModo, personaDeRespuesta } from "../core/modos/selector.js";
import { leerModoDeYaml } from "../core/modos/lector.js";
import { CLI, ROOT } from "./instalacion-ayudas.js";

/** Carpetas temporales de este archivo: se borran al terminar. */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };

function ejecutar(cwd, args, entrada) {
  const home = temporal("fragua-guiado-h-");
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "" };
  delete env.FORGE_HOME; delete env.FORGE_LLM_PROVIDER;
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", input: entrada, timeout: 120_000 });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? ""), home };
}

const lineas = (...l) => l.map((x) => `${x}\n`).join("");
const config = (cwd) => readFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "utf8").replace(/\r\n/g, "\n");
const seccion = (yaml, nombre) => new RegExp(`^${nombre}:[^\\n]*\\n((?:[ \\t#][^\\n]*\\n|\\n)*)`, "m").exec(yaml)?.[1] ?? "";

/** Las 3×3×2×3×2×3 combinaciones de las preguntas 1 a 6. */
function combinaciones() {
  return PREGUNTAS.reduce((previas, p) => previas.flatMap((r) => p.opciones.map((o) => ({ ...r, [p.id]: o.valor }))), [{}]);
}

describe("selector de modo: reglas (CA-002)", () => {
  test("CA-002-01: seis preguntas en orden, con sus opciones y sin jerga", () => {
    assert.deepEqual(PREGUNTAS.map((p) => p.id), ["usuarios", "datos", "pagos", "sesion", "borrado", "esfuerzo"]);
    assert.deepEqual(PREGUNTAS.map((p) => p.opciones.length), [3, 3, 2, 3, 2, 3]);
    for (const p of [...PREGUNTAS, PREGUNTA_PROGRAMAS]) {
      assert.doesNotMatch(`${p.texto} ${p.opciones.map((o) => o.texto).join(" ")}`, /\b(gate|ciclo|ADR|sandbox)\b/i);
      assert.ok(p.opciones.some((o) => o.valor === p.porDefecto), `${p.id}: la opción por defecto existe`);
    }
  });

  test("CA-002-01: la séptima pregunta fija la persona y no entra en la recomendación", () => {
    assert.deepEqual(PREGUNTA_PROGRAMAS.opciones.map((o) => personaDeRespuesta(o.valor)), ["experto", "individual", "guiado"]);
    for (const r of combinaciones().slice(0, 40)) {
      const base = recomendarModo(r);
      for (const o of PREGUNTA_PROGRAMAS.opciones) assert.deepEqual(recomendarModo({ ...r, programas: o.valor }), base);
    }
  });

  test("CA-002-02: «no sé» da la misma salida completa que «sí»", () => {
    for (const r of combinaciones()) {
      for (const id of ["datos", "sesion"]) assert.deepEqual(recomendarModo({ ...r, [id]: "no_se" }), recomendarModo({ ...r, [id]: "si" }));
    }
  });

  test("CA-002-03: sobre las 324 combinaciones, mvp si hay cualquier señal y personal si no hay ninguna", () => {
    const todas = combinaciones();
    assert.equal(todas.length, 324);
    for (const r of todas) {
      const senal = r.usuarios !== "yo" || [r.datos, r.pagos, r.sesion, r.borrado].some((x) => x !== "no");
      assert.equal(recomendarModo(r).modo, senal ? "mvp" : "personal", JSON.stringify(r));
    }
  });

  test("CA-002-03: si las respuestas apuntan más arriba, lo dice y dice qué hacer", () => {
    const r = recomendarModo({ usuarios: "publico", datos: "si", pagos: "si", sesion: "si", borrado: "si", esfuerzo: "mes" });
    assert.equal(r.modo, "mvp");
    assert.match(String(r.fueraDeAlcance), /Fragua no cubre/);
    assert.match(String(r.fueraDeAlcance), /revisión/);
  });

  test("CA-002-04: una frase, nombra las causas y es determinista", () => {
    const r = { usuarios: "yo", datos: "no_se", pagos: "no", sesion: "no", borrado: "no", esfuerzo: "tarde" };
    const a = recomendarModo(r);
    assert.match(a.motivo, /puede que guardes datos de otras personas/);
    assert.equal(a.motivo.split("\n").length, 1);
    assert.deepEqual(recomendarModo(r), a);
    assert.match(recomendarModo({ ...r, datos: "no" }).motivo, /solo lo usarás tú/);
  });

  test("CA-003-01: un mínimo previo (proyecto o detectores) solo sube", () => {
    const nada = { usuarios: "yo", datos: "no", pagos: "no", sesion: "no", borrado: "no", esfuerzo: "tarde" };
    assert.equal(recomendarModo(nada, { minimo: "producto" }).modo, "producto");
    const detectado = recomendarModo(nada, { detectados: [{ dato: "pagos", fuente: "package.json", detalle: "stripe" }] });
    assert.equal(detectado.modo, "mvp");
    assert.match(detectado.motivo, /package\.json/);
  });
});

describe("asistente guiado: la CLI con la entrada por una tubería", () => {
  test("CA-001-01: ningún archivo de la CLI abre la entrada por una ruta del sistema", () => {
    const recorrer = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? recorrer(join(d, n)) : [join(d, n)]));
    for (const f of recorrer(join(ROOT, "cli"))) assert.ok(!readFileSync(f, "utf8").includes("/dev/stdin"), f);
  });

  test("CA-001-01 y CA-003: cada pregunta recibe su línea y todo queda escrito", () => {
    const cwd = temporal("fragua-guiado-");
    // usuarios=yo, datos=no, pagos=no, sesión=no, borrado=no, esfuerzo=tarde, programas=no, confirmar, perfil=guiado, nivel=medio, sesión=rápido
    const r = ejecutar(cwd, ["init", "--guided"], lineas(1, 2, 2, 2, 2, 1, 3, 1, 2, 2, 2));
    assert.equal(r.status, 0, r.salida);
    const yaml = config(cwd);
    assert.equal(leerModoDeYaml(yaml).riesgo, "personal");
    assert.equal(leerModoDeYaml(yaml).declarado, true);
    assert.match(yaml, /^perfil: "?guiado"?$/m);
    // El comentario de la línea se conserva (spec 2026-12-05-recorrido-de-usuario-nuevo, CA-004-03)
    assert.match(seccion(yaml, "sesion"), /^\s+modo: "rapido"(?:\s+#.*)?$/m);
    assert.doesNotMatch(seccion(yaml, "agentes"), /modelo:\s*(alto|opus)\b/);
    assert.equal(JSON.parse(readFileSync(join(r.home, "persona.json"), "utf8")).persona, "guiado");
    const registro = JSON.parse(readFileSync(join(cwd, ".sdd", "selector-modo.json"), "utf8"));
    assert.equal(registro.respuestas.usuarios, "yo");
    assert.equal(registro.elegido, "personal");
    assert.ok(!JSON.stringify(registro).includes("programas"), "la respuesta sobre programar no va al repositorio");
  });

  test("CA-001-02: Enter toma la opción por defecto mostrada, que es la que más protege", () => {
    const cwd = temporal("fragua-guiado-");
    const r = ejecutar(cwd, ["init", "--guided"], lineas("", "", "", "", "", "", "", "", "", "", ""));
    assert.equal(r.status, 0, r.salida);
    const m = leerModoDeYaml(config(cwd));
    assert.equal(m.riesgo, "mvp");
    for (const d of ["personales", "pagos", "auth", "publico", "borrado"]) assert.ok(m.datos.includes(/** @type {any} */ (d)), d);
  });

  for (const [caso, entrada] of /** @type {[string, string][]} */ ([
    ["entrada vacía", ""],
    ["entrada cortada a la mitad", lineas(1, 2, 2)],
    ["tres respuestas no válidas", lineas("x", "9", "0", 1, 1)],
  ])) {
    test(`CA-001-02 y CA-001-03: ${caso}: termina con error, dice qué hacer y no escribe nada`, () => {
      const cwd = temporal("fragua-guiado-");
      const r = ejecutar(cwd, ["init", "--guided"], entrada);
      assert.notEqual(r.status, 0, r.salida);
      assert.match(r.salida, /fragua init/);
      assert.doesNotMatch(r.salida, /silenciosamente|Configuración personalizada aplicada/);
      assert.deepEqual(readdirSync(cwd), []);
    });
  }

  test("CA-003-01: rechazar permite elegir igual o mayor, y los niveles parciales se avisan", () => {
    const cwd = temporal("fragua-guiado-");
    // personal recomendado; «elegir otro» y el tercero de la lista (personal, mvp, producto, plataforma)
    const r = ejecutar(cwd, ["init", "--guided"], lineas(1, 2, 2, 2, 2, 1, 2, 2, 3, 1, 1, 1));
    assert.equal(r.status, 0, r.salida);
    assert.equal(leerModoDeYaml(config(cwd)).riesgo, "producto");
    assert.match(r.salida, /modo no soportado: puertas parciales/);
    assert.doesNotMatch(r.salida, /\d\. Boceto/);
  });

  test("CA-003-01 y CA-003-03: un proyecto que declaraba más no baja y la sección del modo sobrevive", () => {
    const cwd = temporal("fragua-guiado-");
    mkdirSync(join(cwd, ".sdd"));
    writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "modo:\n  riesgo: producto\n  datos: [mensajeria]\n\nperfil: experto\nsesion:\n  modo: \"normal\"\n");
    const r = ejecutar(cwd, ["init", "--guided"], lineas(1, 2, 2, 2, 2, 1, 2, 1, 1, 1, 3));
    assert.equal(r.status, 0, r.salida);
    const yaml = config(cwd);
    const m = leerModoDeYaml(yaml);
    assert.equal(m.riesgo, "producto");
    assert.ok(m.datos.includes(/** @type {any} */ ("mensajeria")), "no se pierde lo declarado");
    assert.match(seccion(yaml, "sesion"), /modo: "prototipo"/);
  });

  test("CA-001-04: sin asistente no se lee la entrada", () => {
    const cwd = temporal("fragua-guiado-");
    const r = ejecutar(cwd, ["init"], lineas(1, 1, 1));
    assert.equal(r.status, 0, r.salida);
    assert.doesNotMatch(r.salida, /¿Quién lo va a usar\?/);
    assert.equal(leerModoDeYaml(config(cwd)).declarado, false);
    assert.ok(!existsSync(join(cwd, ".sdd", "selector-modo.json")));
  });
});
