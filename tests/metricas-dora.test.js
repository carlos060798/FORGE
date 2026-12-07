// @ts-check
/**
 * Spec 2026-12-05-metricas-dora-con-datos-propios. Las métricas salen solo de despliegues anotados y de las fechas de
 * confirmación del repositorio; sin dato, «no medido». Repositorios y proyectos temporales; sin red ni modelo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

const CLI = join(ROOT, "cli", "index.js");
const calculo = () => import("../core/dora/calculo.js");

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });

function proyecto() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-dora-")));
  temporales.push(d);
  mkdirSync(join(d, ".sdd"), { recursive: true });
  return d;
}

/** @param {string} cwd @param {string[]} args */
function cli(cwd, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 60_000, input: "", env: { ...process.env, FRAGUA_HOME: join(cwd, "..", "home-dora"), NO_COLOR: "1" } });
  return { codigo: r.status, salida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

/** @param {string} cwd @param {string[]} args @param {string} [fecha] */
function git(cwd, args, fecha) {
  const r = spawnSync("git", ["-c", "user.name=prueba", "-c", "user.email=prueba@example.invalid", "-c", "commit.gpgsign=false", ...args], {
    cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: process.platform === "win32" ? "NUL" : "/dev/null", GIT_CONFIG_NOSYSTEM: "1", ...(fecha ? { GIT_AUTHOR_DATE: fecha, GIT_COMMITTER_DATE: fecha } : {}) },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

/** @param {string} cwd @param {string} nombre @param {string} fecha */
function commit(cwd, nombre, fecha) {
  writeFileSync(join(cwd, nombre), nombre);
  git(cwd, ["add", nombre]);
  git(cwd, ["commit", "-q", "-m", nombre], fecha);
  return git(cwd, ["rev-parse", "HEAD"]);
}

const registro = (/** @type {string} */ cwd) => join(cwd, ".sdd", "despliegues.jsonl");
const AHORA = Date.parse("2026-12-05T12:00:00Z");
/** @param {string} id @param {string} fecha @param {object} [extra] */
const desp = (id, fecha, extra = {}) => ({ tipo: "despliegue", id, fecha, entorno: "produccion", resultado: "ok", ...extra });

describe("HU-002: cálculo", () => {
  test("CA-002-01: sin despliegues en el periodo, las cinco dicen «no medido» y ninguna lleva cifra", async () => {
    const { calcularDora, lineasDora } = await calculo();
    for (const entradas of [[], [desp("viejo", "2025-01-01T00:00:00Z")]]) {
      const r = calcularDora({ entradas, ahora: AHORA, dias: 30, entorno: "produccion", cambios: () => ({ ok: false, motivo: "x" }) });
      assert.equal(Object.keys(r.metricas).length, 5);
      for (const [nombre, m] of Object.entries(r.metricas)) {
        assert.equal(m.medida, false, nombre);
        assert.deepEqual(Object.keys(m).sort(), ["medida", "motivo"], nombre);
      }
      const texto = lineasDora(r).join("\n");
      assert.equal(texto.match(/no medido/g)?.length, 5, texto);
      assert.doesNotMatch(texto, /\b0 ?%|0 despliegues|0\.00/);
    }
  });

  test("CA-002-02 y CA-002-04 a CA-002-06: frecuencia, fallos, recuperación y retrabajo", async () => {
    const { calcularDora } = await calculo();
    const entradas = [
      desp("a", "2026-11-10T00:00:00Z", { incidente: false }),
      desp("b", "2026-11-20T00:00:00Z", { resultado: "fallo", incidente: false }),
      desp("c", "2026-11-25T00:00:00Z", { incidente: true }),
      desp("d", "2026-12-01T00:00:00Z", { incidente: false }),
      desp("otro", "2026-12-02T00:00:00Z", { entorno: "pruebas", resultado: "fallo" }),
      { tipo: "recuperado", id: "b", fecha: "2026-11-20T03:00:00Z" },
      { tipo: "fallo", id: "d", fecha: "2026-12-02T00:00:00Z" },
    ];
    const { metricas, despliegues } = calcularDora({ entradas, ahora: AHORA, dias: 28, entorno: "produccion", cambios: () => ({ ok: false, motivo: "x" }) });
    assert.equal(despliegues, 4);
    assert.deepEqual(metricas.frecuencia_despliegue, { medida: true, despliegues: 4, por_semana: 1 });
    assert.deepEqual(metricas.cambios_fallidos, { medida: true, proporcion: 0.5, fallidos: 2, despliegues: 4 });
    assert.deepEqual(metricas.recuperacion, { medida: true, mediana_ms: 3 * 3_600_000, recuperados: 1, fallidos: 2 });
    assert.deepEqual(metricas.retrabajo, { medida: true, proporcion: 0.25, por_incidente: 1, despliegues: 4 });
  });

  test("CA-002-05 y CA-002-06: sin recuperaciones o con despliegues sin declarar, «no medido»", async () => {
    const { calcularDora } = await calculo();
    const entradas = [desp("a", "2026-12-01T00:00:00Z"), desp("b", "2026-12-02T00:00:00Z", { resultado: "fallo", incidente: true })];
    const { metricas } = calcularDora({ entradas, ahora: AHORA, dias: 30, entorno: "produccion", cambios: () => ({ ok: false, motivo: "x" }) });
    assert.equal(metricas.recuperacion.medida, false);
    assert.equal(metricas.retrabajo.medida, false);
    assert.match(String(metricas.retrabajo.motivo), /1 de 2/);
    const sin = calcularDora({ entradas: [entradas[0]], ahora: AHORA, dias: 30, entorno: "produccion", cambios: () => ({ ok: false, motivo: "x" }) });
    assert.equal(sin.metricas.recuperacion.medida, false);
    assert.equal(sin.metricas.cambios_fallidos.medida, true);
  });

  test("CA-002-03: el tiempo de entrega solo usa rangos comparables", async () => {
    const { calcularDora } = await calculo();
    const entradas = [
      desp("a", "2026-12-01T00:00:00Z", { commit: "a".repeat(40) }),
      desp("b", "2026-12-02T00:00:00Z", { commit: "b".repeat(40) }),
      desp("c", "2026-12-03T00:00:00Z"),
      desp("d", "2026-12-04T00:00:00Z", { commit: "d".repeat(40) }),
    ];
    const hora = 3_600_000;
    /** @type {string[]} */ const pedidos = [];
    const { metricas } = calcularDora({
      entradas, ahora: AHORA, dias: 30, entorno: "produccion",
      cambios: (desde, hasta) => { pedidos.push(`${desde[0]}..${hasta[0]}`); return { ok: true, tiempos: [Date.parse("2026-12-02T00:00:00Z") - 2 * hora, Date.parse("2026-12-02T00:00:00Z") - 4 * hora, Date.parse("2026-12-03T00:00:00Z")] }; },
    });
    assert.deepEqual(pedidos, ["a..b"], "a no tiene anterior; c no tiene commit; d no tiene un anterior comparable");
    assert.deepEqual(metricas.tiempo_entrega, { medida: true, mediana_ms: 3 * hora, cambios: 2, medidos: 1, sin_dato: 3, fechas_incoherentes: 1 });
    const ninguno = calcularDora({ entradas, ahora: AHORA, dias: 30, entorno: "produccion", cambios: () => ({ ok: false, motivo: "no es un repositorio git" }) });
    assert.equal(ninguno.metricas.tiempo_entrega.medida, false);
  });
});

describe("HU-001 y HU-003: la orden", () => {
  test("CA-001-01, CA-002-03 y CA-003-01: registrar, marcar y ver el informe con un repositorio real", () => {
    const cwd = proyecto();
    git(cwd, ["init", "-q"]);
    const ayer = (/** @type {number} */ horas) => new Date(Date.now() - horas * 3_600_000).toISOString().replace(/\.\d+Z$/, "Z");
    const c1 = commit(cwd, "uno.txt", ayer(100));
    commit(cwd, "dos.txt", ayer(60));
    const c3 = commit(cwd, "tres.txt", ayer(52));
    assert.equal(cli(cwd, ["dora", "registrar", "--resultado", "ok", "--commit", c1, "--fecha", ayer(90), "--id", "v1", "--planificado"]).codigo, 0);
    assert.equal(cli(cwd, ["dora", "registrar", "--resultado", "ok", "--commit", "HEAD", "--fecha", ayer(48), "--id", "v2", "--planificado"]).codigo, 0);
    const antes = readFileSync(registro(cwd), "utf8");
    assert.equal(cli(cwd, ["dora", "fallo", "v2", "--fecha", ayer(47)]).codigo, 0);
    assert.equal(cli(cwd, ["dora", "recuperado", "v2", "--fecha", ayer(46)]).codigo, 0);
    assert.ok(readFileSync(registro(cwd), "utf8").startsWith(antes), "solo se añade");
    assert.match(antes, new RegExp(c3), "HEAD se guarda como commit completo");
    const r = cli(cwd, ["dora"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /Tiempo de entrega de un cambio\s+mediana 8\.0 h/);
    assert.match(r.salida, /2 cambios de 1 despliegue/);
    assert.match(r.salida, /50 % \(1 de 2\)/);
    assert.match(r.salida, /Tiempo de recuperación\s+mediana 2\.0 h/);
    assert.match(r.salida, /declarados/);
    assert.match(r.salida, /dora\.dev/);
    const j = JSON.parse(cli(cwd, ["dora", "--json"]).salida);
    assert.equal(j.datos, "declarados");
    assert.equal(j.metricas.cambios_fallidos.proporcion, 0.5);
  });

  test("CA-002-01 y CA-003-02: un proyecto sin registro dice «no medido» también en JSON", () => {
    const cwd = proyecto();
    const r = cli(cwd, ["dora"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(r.salida.match(/no medido/g)?.length, 5, r.salida);
    const j = JSON.parse(cli(cwd, ["dora", "--json"]).salida);
    assert.ok(Object.values(j.metricas).every((/** @type {any} */ m) => m.medida === false && Object.keys(m).length === 2));
    assert.ok(!existsSync(registro(cwd)), "consultar no escribe");
  });

  test("CA-001-02: lo no válido se rechaza sin escribir", () => {
    const cwd = proyecto();
    assert.equal(cli(cwd, ["dora", "registrar", "--resultado", "ok", "--id", "v1"]).codigo, 0);
    const antes = readFileSync(registro(cwd), "utf8");
    const futuro = new Date(Date.now() + 86_400_000).toISOString();
    for (const args of [
      ["registrar"], ["registrar", "--resultado", "quizas"], ["registrar", "--resultado", "ok", "--fecha", "ayer"],
      ["registrar", "--resultado", "ok", "--fecha", "2026-01-01T10:00:00"], ["registrar", "--resultado", "ok", "--fecha", futuro],
      ["registrar", "--resultado", "ok", "--commit", "abcdef1234567"], ["registrar", "--resultado", "ok", "--commit", "--all"],
      ["registrar", "--resultado", "ok", "--id", "v1"], ["registrar", "--resultado", "ok", "--entorno", "a b"],
      ["registrar", "--resultado", "ok", "--planificado", "--por-incidente"], ["registrar", "--resultado", "ok", "--inventado", "1"],
      ["fallo", "no-existe"], ["recuperado", "v1"], ["recuperado", "v1", "--fecha", "2020-01-01T00:00:00Z"],
    ]) {
      const r = cli(cwd, ["dora", ...args]);
      assert.equal(r.codigo, 1, `${args.join(" ")}\n${r.salida}`);
      assert.equal(readFileSync(registro(cwd), "utf8"), antes, args.join(" "));
    }
    const vacio = realpathSync(mkdtempSync(join(tmpdir(), "fragua-dora-vacio-")));
    temporales.push(vacio);
    assert.equal(cli(vacio, ["dora", "registrar", "--resultado", "ok"]).codigo, 1, "fuera de un proyecto");
    assert.ok(!existsSync(join(vacio, ".sdd")));
  });

  test("CA-002-07: una línea ilegible no impide el informe y se cuenta", () => {
    const cwd = proyecto();
    assert.equal(cli(cwd, ["dora", "registrar", "--resultado", "ok"]).codigo, 0);
    appendFileSync(registro(cwd), "esto no es JSON\n{\"tipo\":\"despliegue\"}\n{\"tipo\":\"recuperado\",\"id\":\"nadie\",\"fecha\":\"2026-01-01T00:00:00Z\"}\n");
    const r = cli(cwd, ["dora"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /3 líneas del registro no se entienden/);
    assert.match(r.salida, /Frecuencia de despliegue\s+1 despliegue/);
  });
});
