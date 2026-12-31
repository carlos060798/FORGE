// @ts-check
/**
 * Spec 2026-12-05-aclaraciones-pendientes-no-se-aprueban. Una especificación con marcas de aclaración pendientes no se
 * aprueba: lo decide el código. Proyectos y estado del usuario temporales. Sin red ni modelo.
 *
 * Sin terminal, `fragua aprobar spec` acaba siempre en error; lo que distingue los casos es POR QUÉ: las marcas se comprueban
 * antes de pedir el terminal, así que una spec limpia llega hasta la exigencia del terminal y una con marcas, no.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

const CLI = join(ROOT, "cli", "index.js");
const modulo = () => import("../core/aclaraciones.js");

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });

/** @param {string} spec @param {string} [config] */
function proyecto(spec, config) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-aclaraciones-")));
  temporales.push(base);
  const cwd = join(base, "proy");
  mkdirSync(join(cwd, ".sdd", "especificaciones", "s1"), { recursive: true });
  writeFileSync(join(cwd, ".sdd", "especificaciones", "s1", "spec.md"), spec);
  writeFileSync(join(cwd, ".sdd", "estado.json"), JSON.stringify({ spec_activa: "s1" }));
  if (config !== undefined) writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), config);
  const env = { ...process.env, FORGE_HOME: join(base, "home"), FRAGUA_HOME: join(base, "home") };
  return { cwd, env };
}

/** @param {{ cwd: string, env: NodeJS.ProcessEnv }} p @param {string[]} args */
function cli(p, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: p.cwd, env: p.env, encoding: "utf8", timeout: 60_000, input: "" });
  return { codigo: r.status, salida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}
const estado = (/** @type {string} */ cwd) => readFileSync(join(cwd, ".sdd", "estado.json"), "utf8");
const sinRegistro = (/** @type {string} */ cwd) => !existsSync(join(cwd, ".sdd", "aprobaciones.jsonl"));

const CON_PENDIENTES = [
  "# spec", "", "## 9. Asunciones", "- [NECESITA_ACLARACION]: no se sabe la moneda", "", "## 11. Preguntas",
  "- [ ] [NECESITA_ACLARACION]: ¿quién puede borrar?", "",
].join("\n");

describe("CA-001: `fragua aprobar` y las aclaraciones pendientes", () => {
  test("CA-001-01 y CA-001-02: con marcas pendientes no se aprueba, no cambia nada y se listan con su línea", () => {
    const p = proyecto(CON_PENDIENTES);
    const antes = estado(p.cwd);
    const r = cli(p, ["aprobar", "spec"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /2 aclaraciones pendientes/);
    assert.match(r.salida, /línea 4: - \[NECESITA_ACLARACION\]: no se sabe la moneda/);
    assert.match(r.salida, /línea 7: - \[ \] \[NECESITA_ACLARACION\]: ¿quién puede borrar\?/);
    assert.doesNotMatch(r.salida, /terminal interactivo/, "se detiene antes de pedir el terminal");
    assert.equal(estado(p.cwd), antes);
    assert.ok(sinRegistro(p.cwd));
  });

  test("CA-001-03: sin marcas pendientes sigue como antes (aquí, hasta exigir un terminal)", () => {
    const p = proyecto("# spec\n\nLa marca `[NECESITA_ACLARACION]` se usa cuando falta un dato.\n");
    const r = cli(p, ["aprobar", "spec"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /terminal interactivo/);
    assert.doesNotMatch(r.salida, /pendiente/);
  });

  test("CA-001-06: la marca del proyecto se suma a la de fábrica", () => {
    const config = "comportamiento:\n  marcador_clarificacion: \"[DUDA]\"\n";
    const propia = cli(proyecto("# spec\n\n- [DUDA]: el plazo\n", config), ["aprobar", "spec"]);
    assert.match(propia.salida, /1 aclaración pendiente/);
    assert.match(propia.salida, /\[DUDA\]: el plazo/);
    const fabrica = cli(proyecto("# spec\n\n- [NECESITA_ACLARACION]: el plazo\n", config), ["aprobar", "spec"]);
    assert.match(fabrica.salida, /1 aclaración pendiente/);
  });

  test("CA-001-07: aprobar por delegación una spec aplica la misma regla", () => {
    const p = proyecto(CON_PENDIENTES);
    const r = cli(p, ["aprobar", "delegacion", "s1/spec.md"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /2 aclaraciones pendientes/);
    assert.ok(sinRegistro(p.cwd));
  });
});

describe("CA-001: qué cuenta como pendiente", () => {
  const lineas = async (/** @type {string} */ texto) => (await modulo()).pendientesDeAclaracion(texto).map((x) => x.linea);

  test("CA-001-04: una cita en código no cuenta; una marca entre comillas que encabeza un punto, sí", async () => {
    assert.deepEqual(await lineas("usa `[NECESITA_ACLARACION]` cuando dudes\n```\n- [NECESITA_ACLARACION]: ejemplo\n```\n~~~md\n[NECESITA_ACLARACION]\n~~~\n"), []);
    assert.deepEqual(await lineas("- `[NECESITA_ACLARACION]`: la moneda\n- [ ] **`[NECESITA_ACLARACION]`**: el plazo\n`[NECESITA_ACLARACION]` es la marca de las dudas\n"), [1, 2]);
  });

  test("CA-001-04: se reconocen las variantes escritas a mano", async () => {
    assert.deepEqual(await lineas("[NECESITA_ACLARACION: la moneda]\n- **[NECESITA ACLARACIÓN]**: x\n\\[NECESITA\\_ACLARACION\\]: y\n<!-- [necesita_aclaracion] -->\n"), [1, 2, 3, 4]);
    assert.deepEqual(await lineas("## 14. Historial de aclaraciones\nnada que necesite aclaración\n"), []);
  });

  test("CA-001-05: un bloque de código sin cerrar no oculta marcas", async () => {
    assert.deepEqual(await lineas("```\n- [NECESITA_ACLARACION]: oculta\n"), [2]);
  });

  test("CA-001-08: si el archivo ya no es el de la huella, no se aprueba", async () => {
    const { motivoDeAclaracionesPendientes } = await modulo();
    const p = proyecto("# spec\n");
    const ruta = join(p.cwd, ".sdd", "especificaciones", "s1", "spec.md");
    assert.match(String(motivoDeAclaracionesPendientes(p.cwd, ruta, "0".repeat(64))), /cambió/);
    assert.match(String(motivoDeAclaracionesPendientes(p.cwd, join(p.cwd, "no-existe.md"), "0".repeat(64))), /no se puede leer/);
  });
});
