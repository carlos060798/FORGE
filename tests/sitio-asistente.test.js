// @ts-check
/**
 * Spec 2026-12-29-hablar-claro-y-casillas, RF-003: las casillas de una página, respondidas de una vez y con un solo código.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cmdComprobarSitio } from "../cli/comandos/comprobar-sitio.js";
import { CASILLAS_POR_DEFECTO, leerPruebasManuales, marcarCasilla } from "../core/sitio/manuales.js";
import { comprobarSitio } from "../core/sitio/comprobar.js";
import { COMO_MIRARLO, leerHecha, leerVisto } from "../core/sitio/asistente-casillas.js";

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const BUENA = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hola</title></head><body><p>hola</p></body></html>\n';
const N = CASILLAS_POR_DEFECTO.length;
function proyecto() {
  const d = mkdtempSync(join(tmpdir(), "página con tilde "));
  writeFileSync(join(d, "index.html"), BUENA);
  return d;
}
const archivo = (/** @type {string} */ d) => join(d, ".sdd", "sitio", "pruebas-manuales.json");
const estados = (/** @type {string} */ d) => leerPruebasManuales(d, comprobarSitio(d, {}).huella).casillas;
const todoBien = () => Array.from({ length: N }, () => ["sí", "bien"]).flat();

/** @param {string} d @param {string[]} respuestas @param {any} [ctx] @param {string[]} [argv] */
async function responder(d, respuestas, ctx = {}, argv = ["--responder", "--quien", "Ana"]) {
  const cola = [...respuestas]; /** @type {string[]} */ const sal = []; let codigos = 0;
  const codigo = await cmdComprobarSitio(argv, {
    cwd: d, esTerminal: () => true, env: {}, escribir: (t) => sal.push(t),
    leerLinea: async (p) => { sal.push(p); if (cola.length === 0) throw new Error("cerrado"); return String(cola.shift()); },
    confirmar: async () => { codigos++; return true; }, ...ctx,
  });
  return { codigo, texto: sal.join("\n"), codigos, sobran: cola.length };
}

describe("responder las casillas de una vez (RF-003)", () => {
  test("CA-003-01: enseña cada comprobación y cómo mirarla, y con un solo código las confirma todas", async () => {
    const d = proyecto();
    const r = await responder(d, todoBien());
    assert.equal(r.codigo, 0, r.texto);
    assert.equal(r.codigos, 1);
    for (const c of CASILLAS_POR_DEFECTO) { assert.ok(r.texto.includes(c.pregunta)); assert.ok(COMO_MIRARLO[c.id] && r.texto.includes(COMO_MIRARLO[c.id])); }
    assert.deepEqual(estados(d).map((c) => c.estado), Array(N).fill("confirmada"));
    assert.equal((await cmdComprobarSitio(["--exigir-revision"], { cwd: d, escribir: () => {} })), 0);
  });

  test("CA-003-02: «no» y «no lo sé» valen, no cuentan como hechas y lo que está mal conserva lo que se vio", async () => {
    const d = proyecto();
    const r = await responder(d, ["no", "no lo sé", "sí", "no lo sé", "sí", "mal: la foto es de otra web", ...todoBien()].slice(0, 6 + 4));
    assert.equal(r.codigo, 0, r.texto);
    const e = estados(d);
    assert.deepEqual(e.map((c) => c.estado), ["pendiente", "pendiente", "pendiente", "rechazada", "confirmada", "confirmada"]);
    assert.deepEqual(e.slice(0, 3).map((c) => c.dicho), ["no_hecha", "no_se", "no_se"]);
    assert.equal(e[3].visto, "la foto es de otra web");
    /** @type {string[]} */ const sal = [];
    assert.equal(await cmdComprobarSitio(["--exigir-revision"], { cwd: d, escribir: (t) => sal.push(t) }), 1);
    assert.match(sal.join("\n"), /la foto es de otra web/);
    assert.match(sal.join("\n"), /respondiste que no lo sabes/);
  });

  test("CA-003-02: solo pregunta lo que falta; lo ya confirmado y sin cambios no se repite", async () => {
    const d = proyecto();
    await responder(d, ["no", ...todoBien().slice(2)]);
    const r = await responder(d, ["sí", "bien"]);
    assert.equal(r.codigo, 0, r.texto);
    assert.equal(r.sobran, 0);
    assert.ok(estados(d).every((c) => c.estado === "confirmada"));
    const otra = await responder(d, []);
    assert.equal(otra.codigo, 0);
    assert.equal(otra.codigos, 0, "sin nada que responder no se pide código");
  });

  test("CA-003-03: si la página cambia, las respuestas dejan de valer", async () => {
    const d = proyecto();
    await responder(d, ["no", ...todoBien().slice(2)]);
    writeFileSync(join(d, "index.html"), BUENA.replace("hola</p>", "adiós</p>"));
    const e = estados(d);
    assert.equal(e[0].dicho, undefined);
    assert.ok(e.slice(1).every((c) => c.estado === "caducada"));
  });

  for (const [caso, ctx, respuestas] of /** @type {[string, any, string[]|null][]} */ ([
    ["el código no coincide", { confirmar: async () => false }, null],
    ["se cierra el terminal a la mitad", {}, ["sí", "bien", "sí"]],
    ["no se entiende la respuesta", {}, ["quizá", "quizá", "quizá", "quizá", "quizá"]],
  ])) {
    test(`CA-003-03: si ${caso}, no se guarda nada`, async () => {
      const d = proyecto();
      const r = await responder(d, respuestas ?? todoBien(), ctx);
      assert.equal(r.codigo, 1, r.texto);
      assert.match(r.texto, /No se guardó nada/);
      assert.equal(existsSync(archivo(d)), false);
    });
  }

  test("CA-003-03: si la página cambia mientras responde, no se guarda nada", async () => {
    const d = proyecto();
    const r = await responder(d, todoBien(), { confirmar: async () => { writeFileSync(join(d, "index.html"), BUENA.replace("<p>", "<p>otra ")); return true; } });
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /cambió/);
    assert.equal(existsSync(archivo(d)), false);
  });

  for (const orden of [["--responder", "--quien", "Ana"], ["--marcar", CASILLAS_POR_DEFECTO[0].id, "--si", "--quien", "Ana"]]) {
    for (const [caso, ctx, dice] of /** @type {[string, any, RegExp][]} */ ([
      ["un agente con terminal", { env: { CLAUDECODE: "1" } }, /un agente/],
      ["la integración continua", { env: { CI: "true" } }, /integración continua/],
      ["una orden sin terminal", { esTerminal: () => false }, /terminal real/],
    ])) {
      test(`CA-003-04: ${caso} no puede responder con ${orden[0]}, y no se le pregunta nada`, async () => {
        const d = proyecto();
        const r = await responder(d, todoBien(), ctx, orden);
        assert.equal(r.codigo, 1);
        assert.match(r.texto, dice);
        assert.equal(r.codigos, 0);
        assert.equal(r.sobran, 2 * N);
        assert.equal(existsSync(archivo(d)), false);
      });
    }
  }

  test("CA-003-04: la orden real, lanzada por un agente con un terminal simulado, no pregunta", () => {
    const d = proyecto();
    const r = spawnSync(process.execPath, ["--import", "data:text/javascript,process.stdin.isTTY=true;process.stdout.isTTY=true;", CLI, "comprobar-sitio", "--responder"],
      { cwd: d, encoding: "utf8", timeout: 120_000, env: { ...process.env, CLAUDECODE: "1", CI: "" }, input: "Ana\nsí\nbien\n" });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /un agente/);
    assert.equal(existsSync(archivo(d)), false);
  });

  test("CA-003-05: una respuesta suelta posterior borra lo que se vio antes, y las dos formas conviven", async () => {
    const d = proyecto();
    await responder(d, ["sí", "mal: se corta el menú", ...todoBien().slice(2)]);
    const huella = comprobarSitio(d, {}).huella;
    assert.deepEqual(marcarCasilla(d, { id: CASILLAS_POR_DEFECTO[0].id, respuesta: "si", quien: "Ana", huella }), { ok: true });
    const c = estados(d)[0];
    assert.equal(c.estado, "confirmada");
    assert.equal(c.visto, undefined);
  });

  test("lo que la persona escribe se guarda en una línea, sin secretos y acotado; un archivo ilegible no se pisa", async () => {
    const d = proyecto();
    await responder(d, ["sí", `mal: clave sk-ant-api03-${"a".repeat(60)} \u001b[31m${"x".repeat(900)}`, ...todoBien().slice(2)]);
    const visto = String(estados(d)[0].visto);
    assert.ok(visto.length <= 300);
    assert.doesNotMatch(visto, /sk-ant-api03-a|\u001b/);
    const e = proyecto();
    mkdirSync(join(e, ".sdd", "sitio"), { recursive: true });
    writeFileSync(archivo(e), "{roto");
    assert.equal((await responder(e, todoBien())).codigo, 1);
    assert.equal(readFileSync(archivo(e), "utf8"), "{roto");
  });

  test("entiende lo que se escribe normalmente y no adivina lo dudoso", () => {
    assert.deepEqual(["Sí", "s", "NO", "no lo sé", "No sé.", "?", "", "tal vez"].map(leerHecha), ["si", "si", "no", "no_se", "no_se", "no_se", null, null]);
    assert.equal(leerVisto("Bien")?.que, "bien");
    assert.deepEqual(leerVisto("mal, se corta"), { que: "mal", visto: "se corta" });
    assert.equal(leerVisto("bien, pero se corta el menú"), null);
    assert.equal(leerVisto("se ve raro"), null);
    assert.equal(leerVisto("malla"), null);
    assert.equal(leerVisto("no lo sé")?.que, "no_se");
  });

  test("sin --quien pregunta el nombre; con otra acción a la vez, uso incorrecto", async () => {
    const d = proyecto();
    const r = await responder(d, ["", "Ana", ...todoBien()], {}, ["--responder"]);
    assert.equal(r.codigo, 0, r.texto);
    assert.equal(estados(d)[0].quien, "Ana");
    assert.equal((await responder(d, [], {}, ["--responder", "--copia"])).codigo, 2);
  });
});
