// @ts-check
/**
 * E3-10: al cerrar se compara la revisión verificada con la actual, la evidencia de una revisión anterior queda como
 * histórica y el cambio se archiva con sus decisiones y resultados. Y D2-06: no se firma un diseño sin trazabilidad.
 * Sin Docker y sin modelos.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { anotarComprobacion, constanciaDe, fotografiar, comandoDelProyecto } from "../core/evidencia/constancias.js";
import { aprobarConIdentidad, hashDeArchivo } from "../core/aprobaciones-identidad.js";

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-cierre-")));
const antes = { forge: process.env.FORGE_HOME, fragua: process.env.FRAGUA_HOME };
process.env.FORGE_HOME = process.env.FRAGUA_HOME = join(base, "home");
after(() => {
  for (const [k, v] of [["FORGE_HOME", antes.forge], ["FRAGUA_HOME", antes.fragua]]) {
    if (v === undefined) delete process.env[/** @type {string} */ (k)]; else process.env[/** @type {string} */ (k)] = v;
  }
  rmSync(base, { recursive: true, force: true });
});
let n = 0;

const SPEC_REL = ".sdd/especificaciones/s1/spec.md";
const PLAN_REL = ".sdd/especificaciones/s1/plan.md";
const QUIEN = { email: "dueno@ejemplo.test", nombre: "Dueño", usuarioSO: "dueno" };

function poner(/** @type {string} */ dir, /** @type {string} */ rel, /** @type {string} */ contenido) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), contenido);
}

async function proyecto() {
  const dir = join(base, `p${++n}`);
  poner(dir, ".sdd/estado.json", JSON.stringify({ pipeline_step: "code", spec_activa: "s1", spec_aprobado: true }));
  poner(dir, SPEC_REL, "# spec\n\n- C-01 suma\n");
  poner(dir, PLAN_REL, "# Plan\n\nUn archivo.\n");
  poner(dir, "package.json", JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }));
  poner(dir, "src/calc.js", "export const suma = (a, b) => a + b;\n");
  return dir;
}

const firmar = (/** @type {string} */ dir) => aprobarConIdentidad(/** @type {any} */ ({
  cwd: dir, tipo: "spec", id: "s1", artefacto: SPEC_REL, sha256: hashDeArchivo(dir, join(dir, SPEC_REL)),
  stdin: { isTTY: true }, stdout: { isTTY: true }, leerLinea: async () => "ABCDEF", codigo: "ABCDEF", escribir: () => {}, identidad: () => QUIEN,
}));

/** Un verde como el que deja `fragua verificar --registrar`. */
function verde(/** @type {string} */ dir) {
  const motivo = anotarComprobacion(dir, { antes: fotografiar(dir), origen: "verificar", nivel: "aislado", veredicto: "pasa", codigoPruebas: 0, comando: comandoDelProyecto(dir) });
  assert.equal(motivo, null);
}

function fragua(/** @type {string} */ dir, /** @type {string[]} */ args) {
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", timeout: 120_000, env: heredado });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
}
const paso = (/** @type {string} */ dir) => JSON.parse(readFileSync(join(dir, ".sdd", "estado.json"), "utf8")).pipeline_step;

describe("E3-10: cerrar contra la revisión verificada", () => {
  test("tras editar la especificación se niega con motivo", async () => {
    const dir = await proyecto();
    await firmar(dir);
    verde(dir);
    poner(dir, SPEC_REL, "# spec\n\n- C-01 suma\n- C-02 resta\n");
    const r = fragua(dir, ["step", "done"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /especificación/);
    assert.equal(paso(dir), "code");
  });

  test("tras editar el plan se niega, aunque no haya firma única", async () => {
    const dir = await proyecto();
    verde(dir);
    poner(dir, PLAN_REL, "# Plan\n\nDos archivos.\n");
    const r = fragua(dir, ["step", "done"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /revisión anterior/);
    assert.equal(paso(dir), "code");
  });

  test("con firma única, volver a verificar no basta: hay que volver a firmar", async () => {
    const dir = await proyecto();
    await firmar(dir);
    poner(dir, PLAN_REL, "# Plan\n\nDos archivos.\n");
    verde(dir);
    const r = fragua(dir, ["step", "done"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /el plan \(cambiado\)/);
    assert.match(r.salida, /fragua aprobar spec/);
    const e = fragua(dir, ["status"]);
    assert.match(e.salida, /Siguiente paso: fragua aprobar spec[\s\S]*Cambió desde que firmaste: el plan \(cambiado\)/, "status manda a lo mismo");
    await firmar(dir);
    const bien = fragua(dir, ["step", "done"]);
    assert.equal(bien.codigo, 0, bien.salida);
  });

  test("una constancia de la beta, sin revisión anotada, se sigue aceptando", async () => {
    const dir = await proyecto();
    verde(dir);
    const { sellar } = await import("../core/ciclo/sello.js");
    const ruta = join(dir, ".sdd", "motor", "constancias.json");
    const guardado = JSON.parse(readFileSync(ruta, "utf8"));
    const { sello: _s, revision: _r, ...datos } = guardado.verde;
    writeFileSync(ruta, JSON.stringify({ verde: { ...datos, sello: sellar({ constancia: datos }) } }));
    poner(dir, PLAN_REL, "# Plan\n\nDos archivos.\n");
    const r = fragua(dir, ["step", "done"]);
    assert.equal(r.codigo, 0, r.salida);
  });

  test("la evidencia de una revisión anterior queda como histórica", async () => {
    const dir = await proyecto();
    verde(dir);
    const primero = constanciaDe(dir, "verde").constancia;
    poner(dir, PLAN_REL, "# Plan\n\nDos archivos.\n");
    verde(dir);
    const guardado = JSON.parse(readFileSync(join(dir, ".sdd", "motor", "constancias.json"), "utf8"));
    assert.equal(guardado.historicas?.length, 1);
    assert.equal(guardado.historicas[0].revision, primero?.revision);
    assert.notEqual(guardado.verde.revision, primero?.revision);
  });

  test("al cerrar, el cambio se archiva con la firma, la evidencia, las decisiones y los resultados", async () => {
    const dir = await proyecto();
    await firmar(dir);
    verde(dir);
    const r = fragua(dir, ["step", "done"]);
    assert.equal(r.codigo, 0, r.salida);
    const carpeta = join(dir, ".sdd", "historial", "s1");
    const archivos = readdirSync(carpeta);
    assert.equal(archivos.length, 1);
    const cambio = JSON.parse(readFileSync(join(carpeta, archivos[0]), "utf8"));
    assert.equal(cambio.especificacion.id, "s1");
    const registro = JSON.parse(readFileSync(join(dir, ".sdd", "aprobaciones.jsonl"), "utf8").trim());
    assert.equal(cambio.firma.registro, registro.hmac);
    assert.doesNotMatch(readFileSync(join(carpeta, archivos[0]), "utf8"), new RegExp(QUIEN.email.replace(".", "\.")), "el archivo no copia la identidad");
    assert.equal(cambio.evidencia.tipo, "verde");
    assert.equal(cambio.forzado, false);
    assert.ok(Array.isArray(cambio.decisiones));
    assert.equal(typeof cambio.resultados, "object");
    assert.match(r.salida, /historial/);
  });

  test("un cierre forzado también se archiva y dice que fue forzado", async () => {
    const dir = await proyecto();
    const r = fragua(dir, ["step", "done", "--force", "--motivo", "sin pruebas en este cambio"]);
    assert.equal(r.codigo, 0, r.salida);
    const carpeta = join(dir, ".sdd", "historial", "s1");
    const cambio = JSON.parse(readFileSync(join(carpeta, readdirSync(carpeta)[0]), "utf8"));
    assert.equal(cambio.forzado, true);
    assert.equal(cambio.evidencia, null);
    assert.ok(cambio.decisiones.some((/** @type {any} */ d) => d.tipo === "pipeline_step_forzado"));
  });
});

describe("D2-06: no se firma un diseño sin trazabilidad", () => {
  test("con bocetos y un criterio de pantalla sin boceto, `aprobar spec` no llega a pedir el código", async () => {
    const dir = await proyecto();
    poner(dir, SPEC_REL, "# spec\n\n- C-01 [pantalla] la persona ve el total\n");
    poner(dir, ".sdd/diseno/pantallas/inicio.html", "<main><h1>Inicio</h1></main>\n");
    const r = fragua(dir, ["aprobar", "spec"]);
    assert.notEqual(r.codigo, 0);
    assert.match(r.salida, /DIS-CRITERIO-SIN-BOCETO/);
    assert.doesNotMatch(r.salida, /terminal interactivo/);
  });

  test("sin bocetos todavía, la firma intermedia no se detiene por el diseño", async () => {
    const dir = await proyecto();
    poner(dir, SPEC_REL, "# spec\n\n- C-01 [pantalla] la persona ve el total\n");
    const r = fragua(dir, ["aprobar", "spec"]);
    assert.doesNotMatch(r.salida, /DIS-/);
    assert.match(r.salida, /terminal interactivo/);
  });
});
