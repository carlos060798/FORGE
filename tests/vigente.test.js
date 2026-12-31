// @ts-check
/**
 * Lo que el sistema hace hoy, compuesto con las especificaciones cerradas y firmadas (spec 2026-12-30-defectos-y-lo-vigente, HU-002).
 * Un proyecto de ejemplo con varias especificaciones que se cambian y se contradicen. Las firmas son de una persona de mentira.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hashDeArchivo, registrarAprobacion } from "../core/aprobaciones-identidad.js";
import { archivarCambio } from "../core/evidencia/cierre.js";
import { anotarComprobacion, comandoDelProyecto, fotografiar } from "../core/evidencia/constancias.js";
import { componer } from "../core/vigente/componer.js";
import { extraerCriterios } from "../core/evidencia/criterios.js";

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-vigente-")));
process.env.FORGE_HOME = process.env.FRAGUA_HOME = join(base, "home");
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const QUIEN = { email: "a@ejemplo.test", nombre: "A", usuarioSO: "a" };

const proyecto = () => { const d = join(base, `p${++n} ñ`); mkdirSync(join(d, ".sdd"), { recursive: true }); return d; };
const escribirSpec = (/** @type {string} */ d, /** @type {string} */ id, /** @type {string} */ md) => { mkdirSync(join(d, ".sdd", "especificaciones", id), { recursive: true }); writeFileSync(join(d, ".sdd", "especificaciones", id, "spec.md"), md); };
const firmar = (/** @type {string} */ d, /** @type {string} */ id) => registrarAprobacion(d, { tipo: "spec", id, artefacto: `.sdd/especificaciones/${id}/spec.md`, sha256: hashDeArchivo(d, join(d, ".sdd", "especificaciones", id, "spec.md")) ?? "", quien: QUIEN });
/** Cada cierre con su propia fecha: el nombre del archivo la lleva. */
async function cerrar(/** @type {string} */ d, /** @type {string} */ id, { firma = true, forzado = false } = {}) {
  await new Promise((r) => setTimeout(r, 5));
  if (firma) firmar(d, id);
  return archivarCambio(d, { spec_activa: id }, { forzado, evidencia: forzado ? null : { tipo: "verde" } });
}
function fragua(/** @type {string} */ d, /** @type {string[]} */ ...args) {
  const { NODE_TEST_CONTEXT: _o, ...env } = process.env;
  const r = spawnSync(process.execPath, [CLI, "vigente", ...args], { cwd: d, encoding: "utf8", timeout: 120_000, env });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}`, stdout: r.stdout };
}
const vigente = (/** @type {string} */ d) => readFileSync(join(d, ".sdd", "VIGENTE.md"), "utf8");

const SESION = "# Sesión\n\nÁrea: Cuentas\n\n- **CA-001-01** La sesión caduca a los 30 minutos sin uso.\n- **CA-001-02** Tras cinco intentos fallidos la cuenta se bloquea.\n\nÁrea: Avisos\n\n- **CA-002-01** Cada bloqueo manda un correo.\n";
const cambia = (/** @type {string} */ minutos, otras = "") => `# Sesión de ${minutos}\n\n> **Área:** cuentas\n\n- **CA-001-01** La sesión caduca a los ${minutos} minutos sin uso.\n\n## Cambios en lo vigente\n\n- Cambia el criterio 001-01 de \`sesion\` por CA-001-01\n${otras}`;

describe("componer lo vigente", () => {
  test("CA-002-01, 02 y 03: dos cambios sucesivos dejan una sola descripción, por áreas y con su origen", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION);
    await cerrar(d, "sesion");
    escribirSpec(d, "corta", cambia("15", "- Retira el criterio 002-01 de `sesion`\n"));
    await cerrar(d, "corta");
    const r = fragua(d);
    assert.equal(r.codigo, 0, r.salida);
    const v = vigente(d);
    assert.match(v, /## Cuentas\n/);
    assert.equal(v.match(/^## Cuentas$/gim)?.length, 1, "«Cuentas» y «cuentas» son la misma área");
    assert.match(v, /15 minutos sin uso\.[^\n]*\n[^\n]*`corta` CA-001-01/);
    assert.match(v, /cinco intentos[^\n]*\n[^\n]*`sesion` CA-001-02/);
    assert.doesNotMatch(v, /30 minutos/);
    assert.doesNotMatch(v, /manda un correo/);
    assert.doesNotMatch(v, /[Cc]onflictos/);
  });

  test("CA-002-04: dos especificaciones cambian lo mismo; se enseñan las dos y ninguna gana, hasta que otra decide", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION); await cerrar(d, "sesion");
    escribirSpec(d, "corta", cambia("15")); await cerrar(d, "corta");
    escribirSpec(d, "larga", cambia("60")); await cerrar(d, "larga");
    const r = fragua(d);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /1 conflicto/);
    const v = vigente(d);
    const conflictos = v.slice(v.indexOf("## Conflictos sin resolver"), v.indexOf("## Cuentas"));
    for (const t of ["30 minutos", "15 minutos", "60 minutos"]) assert.ok(conflictos.includes(t), t);
    assert.match(v.slice(v.indexOf("## Cuentas")), /15 minutos[^\n]*\n[^\n]*EN CONFLICTO/);
    assert.match(v.slice(v.indexOf("## Cuentas")), /60 minutos[^\n]*\n[^\n]*EN CONFLICTO/);
    assert.equal(fragua(d, "--comprobar").codigo, 0, "está al día aunque haya un conflicto");
    assert.equal(fragua(d, "--comprobar", "--exigir-sin-conflictos").codigo, 1);

    escribirSpec(d, "decision", "# Decisión\n\nÁrea: Cuentas\n\n- **CA-001-01** La sesión caduca a los 20 minutos sin uso.\n\n## Cambios en lo vigente\n\n- Cambia el criterio 001-01 de `corta` por CA-001-01\n- Cambia el criterio 001-01 de `larga` por CA-001-01\n");
    await cerrar(d, "decision");
    assert.equal(fragua(d).codigo, 0);
    assert.doesNotMatch(vigente(d), /[Cc]onflicto|15 minutos|60 minutos/);
    assert.equal(fragua(d, "--comprobar", "--exigir-sin-conflictos").codigo, 0);
  });

  test("CA-002-05: dos requisitos parecidos sin declararse salen como posible contradicción", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION); await cerrar(d, "sesion");
    escribirSpec(d, "otra", "# Otra\n\nÁrea: Cuentas\n\n- **CA-001-01** La sesión caduca a los 90 minutos sin uso.\n- **CA-001-02** El nombre admite tildes.\n"); await cerrar(d, "otra");
    fragua(d);
    const v = vigente(d);
    const posibles = v.slice(v.indexOf("## Posibles contradicciones"), v.indexOf("## Cuentas"));
    assert.match(posibles, /30 minutos[\s\S]*90 minutos/);
    assert.doesNotMatch(posibles, /tildes/);
    assert.doesNotMatch(v, /EN CONFLICTO/, "no se afirma que lo sea");
  });

  test("CA-002-06: borrador, sin firmar, forzado o cambiado después: nada de eso sale, y se dice", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION); await cerrar(d, "sesion");
    escribirSpec(d, "borrador", "# B\n\n- **CA-001-01** Texto en borrador.\n");
    escribirSpec(d, "sinfirma", "# S\n\n- **CA-001-01** Texto sin firmar.\n"); await cerrar(d, "sinfirma", { firma: false });
    escribirSpec(d, "forzada", "# F\n\n- **CA-001-01** Texto forzado.\n"); await cerrar(d, "forzada", { forzado: true });
    // Firmada, pero cambiada antes de cerrar: la firma no es de ese texto
    escribirSpec(d, "movida", "# M\n\n- **CA-001-01** Texto firmado.\n"); firmar(d, "movida");
    escribirSpec(d, "movida", "# M\n\n- **CA-001-01** Texto cambiado sin firmar.\n"); await cerrar(d, "movida", { firma: false });
    // Cerrada y editada después: sigue valiendo lo que se cerró, no lo que dice ahora
    escribirSpec(d, "sesion", SESION.replace("30 minutos", "5 minutos"));
    const r = fragua(d, "--detalle");
    assert.equal(r.codigo, 0, r.salida);
    const v = vigente(d);
    assert.match(v, /30 minutos/);
    assert.doesNotMatch(v, /5 minutos|Texto/);
    for (const [id, porque] of [["borrador", /borrador: no está cerrada/], ["sinfirma", /sinfirma: se cerró sin firma/], ["forzada", /forzada: se cerró a la fuerza/], ["movida", /movida: el texto cerrado no es el que se firmó/], ["sesion", /sesion: cambió después de cerrarse/]]) assert.match(r.salida, /** @type {RegExp} */ (porque), String(id));
  });

  test("CA-002-06: un cierre retocado a mano no cuela otro texto", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION);
    const rel = String(await cerrar(d, "sesion"));
    const c = JSON.parse(readFileSync(join(d, rel), "utf8"));
    writeFileSync(join(d, rel), JSON.stringify({ ...c, documento: SESION.replace("30", "999") }));
    escribirSpec(d, "sesion", SESION.replace("30", "998"));
    const r = fragua(d, "--detalle");
    assert.doesNotMatch(vigente(d), /99\d minutos/);
    assert.match(r.salida, /sesion: [^\n]*no coincide/);
    writeFileSync(join(d, rel), "{roto");
    assert.equal(fragua(d).codigo, 1, "un cierre ilegible detiene: sin él no se sabe qué rige");
  });

  test("con el registro de firmas retocado no se compone nada", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION); await cerrar(d, "sesion");
    appendFileSync(join(d, ".sdd", "aprobaciones.jsonl"), '{"version":2,"tipo":"spec","id":"x","hmac":"00"}\n');
    const r = fragua(d);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /aprobaciones/);
    assert.equal(existsSync(join(d, ".sdd", "VIGENTE.md")), false);
  });

  test("CA-002-07: da siempre lo mismo; desfasado sale con 1, y en otro equipo sin la clave también se comprueba", async () => {
    const d = proyecto();
    assert.equal(fragua(d, "--comprobar").codigo, 0, "sin nada cerrado no hay nada que esté atrasado");
    escribirSpec(d, "sesion", SESION); await cerrar(d, "sesion");
    const falta = fragua(d, "--comprobar");
    assert.equal(falta.codigo, 1);
    assert.match(falta.salida, /fragua vigente/);
    fragua(d);
    const una = vigente(d);
    fragua(d);
    assert.equal(vigente(d), una);
    assert.equal(fragua(d, "--comprobar").codigo, 0);
    writeFileSync(join(d, ".sdd", "VIGENTE.md"), una.replaceAll("\n", "\r\n"));
    assert.equal(fragua(d, "--comprobar").codigo, 0, "los finales de línea de git no cuentan");
    // La integración continua: ni registro de firmas ni clave
    rmSync(join(d, ".sdd", "aprobaciones.jsonl"));
    const casa = { f: process.env.FORGE_HOME, g: process.env.FRAGUA_HOME };
    process.env.FORGE_HOME = process.env.FRAGUA_HOME = join(base, "home-ci");
    try {
      const ci = fragua(d, "--comprobar");
      assert.equal(ci.codigo, 0, ci.salida);
      assert.match(ci.salida, /firma[^\n]*no se puede[^\n]* comprobar aquí/);
      const j = JSON.parse(fragua(d, "--comprobar", "--json").stdout);
      assert.equal(j.alDia, true);
      assert.equal(j.firmas.comprobadas, 0);
    } finally { process.env.FORGE_HOME = casa.f; process.env.FRAGUA_HOME = casa.g; }
    writeFileSync(join(d, ".sdd", "VIGENTE.md"), una.replace("30 minutos", "31 minutos"));
    assert.equal(fragua(d, "--comprobar").codigo, 1);
  });

  test("CA-002-08: con una especificación en borrador se ve cómo quedaría y no se escribe nada", async () => {
    const d = proyecto();
    escribirSpec(d, "sesion", SESION); await cerrar(d, "sesion");
    escribirSpec(d, "corta", cambia("15"));
    const r = fragua(d, "--con", "corta");
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /[Aa]sí quedaría/);
    assert.match(r.salida, /15 minutos/);
    assert.equal(existsSync(join(d, ".sdd", "VIGENTE.md")), false);
    assert.equal(fragua(d, "--con", "noexiste").codigo, 1);
    assert.equal(fragua(d, "--con", "../fuera").codigo, 1);
    assert.equal(fragua(d, "--loquesea").codigo, 1);
  });

  test("CA-002-01: cerrar una especificación con la orden de siempre actualiza lo vigente", async () => {
    const d = proyecto();
    writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "code", spec_activa: "sesion", spec_aprobado: true }));
    escribirSpec(d, "sesion", SESION);
    writeFileSync(join(d, ".sdd", "especificaciones", "sesion", "plan.md"), "# Plan\n");
    writeFileSync(join(d, "package.json"), JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }));
    firmar(d, "sesion");
    assert.equal(anotarComprobacion(d, { antes: fotografiar(d), origen: "verificar", nivel: "aislado", veredicto: "pasa", codigoPruebas: 0, comando: comandoDelProyecto(d) }), null);
    const { NODE_TEST_CONTEXT: _o, ...env } = process.env;
    const r = spawnSync(process.execPath, [CLI, "step", "done"], { cwd: d, encoding: "utf8", timeout: 120_000, env });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /VIGENTE\.md/);
    assert.match(vigente(d), /30 minutos/);
    assert.equal(readdirSync(join(d, ".sdd", "historial", "sesion")).length, 1);
  });
});

describe("reglas de composición", () => {
  const c = (/** @type {string} */ spec, /** @type {string} */ md, /** @type {string} */ cuando) => ({ spec, cuando, documento: md });
  const doc = (/** @type {string} */ req, efectos = "") => `Área: a\n\n- **CA-001-01** ${req}\n${efectos ? `\n## Cambios en lo vigente\n\n${efectos}\n` : ""}`;
  const textos = (/** @type {any} */ r) => r.requisitos.map((/** @type {any} */ x) => x.texto).sort();

  test("un cambio sobre algo que no existe, o sin sustituto, se enseña y no borra nada", () => {
    const r = componer([c("x", doc("Uno."), "1"), c("y", doc("Dos.", "- Retira el criterio 001-09 de `x`\n- Cambia el criterio 001-01 de `x` por CA-009-09\n- Retira el criterio 001-01 de `nadie`\n- Quita lo de antes"), "2")]);
    assert.deepEqual(textos(r), ["Dos.", "Uno."]);
    assert.deepEqual(r.conflictos.map((x) => x.tipo).sort(), ["linea_ilegible", "no_existe", "no_existe", "sin_sustituto"]);
  });

  test("dos que se cambian entre sí no desaparecen las dos", () => {
    const y = c("y", doc("Dos.", "- Cambia el criterio 001-01 de `x` por CA-001-01"), "2");
    const r = componer([c("x", doc("Uno."), "1"), y, c("x", doc("Uno.", "- Cambia el criterio 001-01 de `y` por CA-001-01"), "3")]);
    assert.deepEqual(textos(r), ["Dos.", "Uno."]);
    assert.deepEqual(r.conflictos.map((x) => x.tipo), ["circular"]);
  });

  test("una cambia y otra retira lo mismo: conflicto; dos que lo retiran, no", () => {
    const uno = c("x", doc("Uno."), "1");
    const r = componer([uno, c("y", doc("Dos.", "- Cambia el criterio 001-01 de `x` por CA-001-01"), "2"), c("z", doc("Tres.", "- Retira el criterio 001-01 de `x`"), "3")]);
    assert.deepEqual(r.conflictos.map((x) => x.tipo), ["varias_versiones"]);
    const s = componer([uno, c("y", doc("Dos.", "- Retira el criterio 001-01 de `x`"), "2"), c("z", doc("Tres.", "- Retira el criterio 001-01 de `x`"), "3")]);
    assert.deepEqual(s.conflictos, []);
    assert.deepEqual(textos(s), ["Dos.", "Tres."]);
  });

  test("volver a cerrar una especificación sustituye lo suyo; si toca lo que otra ya cambió, es un conflicto", () => {
    const x1 = c("x", doc("Uno."), "1"); const y = c("y", doc("Dos.", "- Cambia el criterio 001-01 de `x` por CA-001-01"), "2");
    assert.deepEqual(textos(componer([x1, c("x", doc("Uno bis."), "2")])), ["Uno bis."]);
    assert.deepEqual(textos(componer([x1, y, c("x", `${doc("Uno.")}\nOtro párrafo.\n`, "3")])), ["Dos."], "sin cambiar ese requisito, el cambio sigue valiendo");
    const r = componer([x1, y, c("x", doc("Uno bis."), "3")]);
    assert.deepEqual(r.conflictos.map((k) => k.tipo), ["cambio_posterior"]);
    assert.deepEqual(textos(r), ["Dos.", "Uno bis."]);
  });

  test("la forma de nombrar un criterio ajeno no lo convierte en propio", () => {
    assert.deepEqual(extraerCriterios(cambia("15")), ["CA-001-01"]);
    const r = componer([c("x", doc("Uno."), "1"), c("y", "Área: a\n\nVer también CA-005-05.\n\n- **CA-002-02** Dos.\n\n## Cambios en lo vigente\n\n- Retira el criterio CA-001-01 de `x`\n", "2")]);
    assert.deepEqual(r.requisitos.map((q) => q.id), ["CA-002-02"]);
  });

  test("sin área declarada, va aparte y se dice", () => {
    assert.equal(componer([c("x", "- **CA-001-01** Uno.\n", "1")]).requisitos[0].area, null);
  });
});
