// @ts-check
/**
 * Qué se propone tras un corte y cómo se sale de él (spec 2026-12-29-retomar-y-aportar-datos, RF-001).
 *
 * El proceso se mata de verdad (SIGKILL) en cada etapa, con el proveedor de pruebas y un Docker falso
 * (tests/fixtures/ciclo-guionizado.mjs). `tests/corte-real.test.js` ya comprueba que retomar no repite nada pagado; aquí se
 * comprueba lo que ve la persona: qué orden se le propone, qué hace `run` y que abortar deja los archivos como estaban.
 */

import "./helpers-sin-residuos.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { estadoCambio } from "../core/estado-local.js";
import { duenoDelCandado } from "../core/ciclo/candado.js";
import { inicioDeProceso } from "../core/ciclo/proceso.js";
import {
  copiasDeMutacion, ejecutar, escenario, escribirGuion, esperar, estadoDeTarea, eventos, gasto, IMPLEMENTACION, lanzar, lineas, matar, matarPendientes,
  puntos, REGLA, sesiones,
} from "./fixtures/ciclo-guionizado.mjs";

afterEach(async () => { await matarPendientes(); });

const RUN = ["run", "--tasks", "tareas.json"];
const SIN_MEDIR = { mutacion: /** @type {const} */ ("no") };
/** El siguiente paso, con la clave del escenario: los puntos de guardado y la sesión van sellados con ella. */
const siguiente = async (/** @type {any} */ e) => {
  const previo = { FORGE_HOME: process.env.FORGE_HOME, FRAGUA_HOME: process.env.FRAGUA_HOME };
  Object.assign(process.env, { FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  try { return (await estadoCambio(e.dir)).siguiente; } finally {
    for (const [k, v] of Object.entries(previo)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
};
const enEjecucion = async (/** @type {any} */ e, /** @type {number} */ n, args = RUN) => {
  const p = lanzar(e, args, { env: { FALSO_PARAR_EN_EJECUCION: String(n) } });
  await esperar(() => lineas(e.docker).some((l) => l.pid === p.pid && l.orden === "run" && l.n === n), { que: `la ejecución ${n}`, proceso: p });
  return p;
};
const enLlamada = async (/** @type {any} */ e, /** @type {'planificador'|'pruebas'|'implementador'} */ rol) => {
  escribirGuion(e, { [rol]: { hasta: join(e.base, "nunca") } });
  const p = lanzar(e, RUN);
  await esperar(() => lineas(e.llamadas).some((l) => l.fase === "inicio" && l.regla === REGLA[rol]), { que: `la llamada a ${rol}`, proceso: p });
  return p;
};
/** Los archivos de la persona que la tarea puede tocar. */
const archivos = (/** @type {any} */ e) => ["src/suma.js", "tests/suma.test.js"].filter((r) => existsSync(join(e.dir, r)));

/** Cada etapa: cómo llegar a ella y qué ha escrito ya la tarea. */
const ETAPAS = /** @type {const} */ ([
  { nombre: "antes de la primera respuesta", llegar: (/** @type {any} */ e) => enLlamada(e, "planificador"), escritos: [] },
  { nombre: "con las pruebas escritas", llegar: (/** @type {any} */ e) => enEjecucion(e, 1), escritos: ["tests/suma.test.js"] },
  { nombre: "con el código a medias", llegar: (/** @type {any} */ e) => enEjecucion(e, 2), escritos: ["src/suma.js", "tests/suma.test.js"] },
  { nombre: "midiendo las pruebas", mide: true, llegar: async (/** @type {any} */ e) => {
    const p = await enEjecucion(e, 3);
    await esperar(() => copiasDeMutacion(e).some((n) => existsSync(join(e.temporal, n, "copia"))), { que: "la copia de la medición", proceso: p });
    return p;
  }, escritos: ["src/suma.js", "tests/suma.test.js"] },
]);

describe("tras un corte se propone retomar, no empezar de nuevo", () => {
  for (const etapa of ETAPAS) {
    test(`${etapa.nombre}: el siguiente paso es fragua resume, run no abre otra sesión y resume termina`, async () => {
      const e = escenario("mide" in etapa ? {} : SIN_MEDIR);
      const p = await etapa.llegar(e);
      const viva = await siguiente(e);
      assert.equal(viva.accion, "esperar", "con el proceso en marcha no se propone retomar");
      assert.notEqual(viva.orden, "fragua resume");
      await matar(p);
      assert.deepEqual(archivos(e), etapa.escritos);

      const s = await siguiente(e);
      assert.equal(s.accion, "retomar");
      assert.equal(s.orden, "fragua resume");
      assert.match(s.texto, /T1 se cortó a medias/);
      assert.match(s.texto, /fragua resume --decision abortar/);

      escribirGuion(e);
      const antes = { gasto: gasto(e).length, llamadas: lineas(e.llamadas).length };
      const r = await ejecutar(e, RUN);
      assert.equal(r.codigo, 3, r.salida);
      assert.match(r.salida, /T1 se cortó a medias/);
      assert.match(r.salida, /fragua resume/);
      assert.equal(sesiones(e).length, 1, "no se abre otra sesión");
      assert.deepEqual({ gasto: gasto(e).length, llamadas: lineas(e.llamadas).length }, antes, "no se llamó a ningún modelo");
      assert.equal((await ejecutar(e, [...RUN, "--force"])).codigo, 3, "--force tampoco la abre");

      const fin = await ejecutar(e, ["resume"]);
      assert.equal(fin.codigo, 0, fin.salida);
      assert.equal(estadoDeTarea(e), "completada");
      assert.notEqual((await siguiente(e)).accion, "retomar");
    });
  }

  test("al cerrar: terminada pero sin anotar; retomar la cierra sin llamar a ningún modelo", async () => {
    const e = escenario(SIN_MEDIR);
    assert.equal((await ejecutar(e, RUN)).codigo, 0);
    // Lo que deja un corte entre el último punto de guardado y la anotación de que la tarea terminó
    const registro = join(e.dir, ".sdd", "events.jsonl");
    const todas = readFileSync(registro, "utf8").split("\n").filter(Boolean);
    const corte = todas.findIndex((l) => JSON.parse(l).type === "task_completed");
    writeFileSync(registro, todas.slice(0, corte).join("\n") + "\n");
    assert.equal(puntos(e).at(-1)?.siguiente, null);

    assert.equal((await siguiente(e)).orden, "fragua resume");
    const antes = lineas(e.llamadas).length;
    const r = await ejecutar(e, ["resume"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(estadoDeTarea(e), "completada");
    assert.equal(lineas(e.llamadas).length, antes);
  });

  test("la orden fragua, status y doctor dicen lo mismo, también en la ruta técnica", async () => {
    const e = escenario(SIN_MEDIR);
    await matar(await enEjecucion(e, 1));
    for (const args of [[], ["status"], ["doctor", "--sin-ping"]]) {
      const r = await ejecutar(e, args, { real: true });
      assert.match(r.salida, /fragua resume/, `fragua ${args.join(" ")}: ${r.salida}`);
      assert.doesNotMatch(r.salida, /pide \/sdd\.implementar/);
    }
    assert.match((await ejecutar(e, ["status"], { real: true })).salida, /T1: .*se cortó a medias/);
    writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), `ruta: tecnico\n${readFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), "utf8")}`);
    assert.match((await ejecutar(e, ["doctor", "--sin-ping"], { real: true })).salida, /En tu terminal: fragua resume/);
  });
});

describe("abortar lo cortado deja los archivos como estaban", () => {
  test("lo que no existía desaparece, lo que existía vuelve, y después run empieza de cero", async () => {
    const e = escenario(SIN_MEDIR);
    mkdirSync(join(e.dir, "src"));
    writeFileSync(join(e.dir, "src", "suma.js"), "export const suma = () => 0;\nexport const esPar = () => null;\n");
    const p = await enEjecucion(e, 2);
    assert.equal(readFileSync(join(e.dir, "src", "suma.js"), "utf8"), IMPLEMENTACION);
    await matar(p);

    const r = await ejecutar(e, ["resume", "--decision", "abortar"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /T1: abortada; los archivos se restauraron/);
    assert.equal(readFileSync(join(e.dir, "src", "suma.js"), "utf8"), "export const suma = () => 0;\nexport const esPar = () => null;\n");
    assert.deepEqual(archivos(e), ["src/suma.js"]);
    assert.notEqual((await siguiente(e)).orden, "fragua resume");
    const nuevo = await ejecutar(e, RUN);
    assert.equal(nuevo.codigo, 0, nuevo.salida);
    assert.equal(estadoDeTarea(e), "completada");
  });

  test("continuar o aceptar algo cortado explica que no espera una decisión y no cambia nada", async () => {
    const e = escenario(SIN_MEDIR);
    await matar(await enEjecucion(e, 1));
    for (const d of ["continuar", "aceptar"]) {
      const r = await ejecutar(e, ["resume", "--decision", d]);
      assert.equal(r.codigo, 1);
      assert.match(r.salida, /T1 no espera una decisión: se cortó a medias/);
    }
    assert.equal(estadoDeTarea(e), "en_progreso");
  });

  test("con la sesión viva en otra terminal, ni abortar ni run cambian nada", async () => {
    const e = escenario(SIN_MEDIR);
    const p = await enEjecucion(e, 1);
    for (const args of [["resume", "--decision", "abortar"], ["resume"], RUN]) {
      const r = await ejecutar(e, args);
      assert.equal(r.codigo, 1, r.salida);
      assert.match(r.salida, new RegExp(`ya está en curso en otro proceso \\(pid ${p.pid}\\)`));
    }
    assert.deepEqual(archivos(e), ["tests/suma.test.js"]);
    assert.equal(estadoDeTarea(e), "en_progreso");
    await matar(p);
  });
});

describe("una sesión viva y un número de proceso reutilizado", () => {
  const candado = (/** @type {any} */ e, /** @type {object} */ dato) => writeFileSync(join(e.dir, ".sdd", "motor", "proyecto.lock"), JSON.stringify(dato));

  test("el mismo número en otro proceso, que empezó después, no parece la sesión", async () => {
    const e = escenario(SIN_MEDIR);
    await matar(await enEjecucion(e, 1));
    const inicio = inicioDeProceso(process.pid);
    assert.ok(inicio, "este sistema dice cuándo empezó un proceso");
    // El sistema dio a ESTE proceso el número de la sesión cortada, que había empezado una hora antes
    candado(e, { pid: process.pid, ts: Date.now() - 1000, inicio: Number(inicio) - 3_600_000 });
    assert.equal(duenoDelCandado(join(e.dir, ".sdd", "motor", "proyecto.lock")), null);
    assert.equal((await siguiente(e)).accion, "retomar");
    escribirGuion(e);
    assert.equal((await ejecutar(e, ["resume"])).codigo, 0);
  });

  test("un candado de una versión anterior, sin la hora de inicio, se compara con su marca de tiempo", async () => {
    const e = escenario(SIN_MEDIR);
    await matar(await enEjecucion(e, 1));
    candado(e, { pid: process.pid, ts: Number(inicioDeProceso(process.pid)) - 600_000 });
    assert.equal((await siguiente(e)).accion, "retomar");
    candado(e, { pid: process.pid, ts: Date.now() });
    assert.equal((await siguiente(e)).accion, "esperar");
  });
});

describe("un proyecto que ya estaba en el bucle puede salir", () => {
  /** Como lo dejaba la versión anterior: sesión A cortada con código a medias y sesión B abierta con `run` y pausada por un motivo falso. */
  async function bucle() {
    const e = escenario(SIN_MEDIR);
    await matar(await enEjecucion(e, 2));
    // La versión anterior no miraba si había algo cortado: se oculta el registro mientras `run` decide
    const registro = join(e.dir, ".sdd", "events.jsonl");
    const texto = readFileSync(registro, "utf8");
    writeFileSync(registro, "");
    const r = await ejecutar(e, RUN);
    assert.equal(r.codigo, 3, r.salida);
    writeFileSync(registro, texto + readFileSync(registro, "utf8"));
    assert.equal(sesiones(e).length, 2);
    assert.equal(estadoDeTarea(e), "en_revision");
    return { e, r };
  }

  test("la pausa dice el motivo verdadero y abortar restaura también lo de la sesión cortada", async () => {
    const { e, r } = await bucle();
    assert.match(r.salida, /un intento anterior de esta tarea se cortó/);
    const s = await siguiente(e);
    assert.equal(s.accion, "decidir_revision");
    assert.match(s.texto, /intento anterior/);
    const a = await ejecutar(e, ["resume", "--decision", "abortar"]);
    assert.equal(a.codigo, 0, a.salida);
    assert.deepEqual(archivos(e), [], a.salida);
    const nuevo = await ejecutar(e, RUN);
    assert.equal(nuevo.codigo, 0, nuevo.salida);
    assert.equal(estadoDeTarea(e), "completada");
  });

  test("también si ya abortó con la versión anterior, que dejaba los restos", async () => {
    const { e } = await bucle();
    // La versión anterior solo miraba la sesión B: con la A apartada, abortar hace lo mismo que hacía ella
    const [a1] = sesiones(e).sort();
    const motor = join(e.dir, ".sdd", "motor");
    renameSync(join(motor, a1), join(e.base, a1));
    assert.equal((await ejecutar(e, ["resume", "--decision", "abortar"])).codigo, 0);
    renameSync(join(e.base, a1), join(motor, a1));
    assert.equal(estadoDeTarea(e), "omitida");
    assert.deepEqual(archivos(e), ["src/suma.js", "tests/suma.test.js"], "quedaron los de la sesión A");
    const s = await siguiente(e);
    assert.equal(s.orden, "fragua resume --decision abortar");
    assert.match(s.texto, /restos/);
    assert.equal((await ejecutar(e, RUN)).codigo, 3);
    const a = await ejecutar(e, ["resume", "--decision", "abortar"]);
    assert.equal(a.codigo, 0, a.salida);
    assert.deepEqual(archivos(e), [], a.salida);
    assert.equal((await ejecutar(e, RUN)).codigo, 0);
  });

  test("un archivo que otra tarea cambió después no se pisa: se dice cuál", async () => {
    const { e } = await bucle();
    // Otra tarea, en una sesión posterior, dejó su versión de src/suma.js
    const posterior = join(e.dir, ".sdd", "motor", "run-29991231235959-1", "respaldo", "T2");
    mkdirSync(posterior, { recursive: true });
    writeFileSync(join(posterior, "manifiesto.json"), JSON.stringify({ entradas: [{ ruta: "src/suma.js", existia: false }] }));
    const a = await ejecutar(e, ["resume", "--decision", "abortar"]);
    assert.equal(a.codigo, 0, a.salida);
    assert.match(a.salida, /src\/suma\.js/);
    assert.deepEqual(archivos(e), ["src/suma.js"]);
  });

  test("un respaldo dañado se dice y no impide abortar", async () => {
    const e = escenario(SIN_MEDIR);
    await matar(await enEjecucion(e, 1));
    const [sesion] = sesiones(e);
    writeFileSync(join(e.dir, ".sdd", "motor", sesion, "respaldo", "T1", "manifiesto.json"), "{");
    const a = await ejecutar(e, ["resume", "--decision", "abortar"]);
    assert.equal(a.codigo, 0, a.salida);
    assert.match(a.salida, /no se pudo leer su respaldo/);
    assert.equal(estadoDeTarea(e), "omitida");
    assert.ok(readdirSync(join(e.dir, ".sdd", "motor", sesion, "respaldo", "T1")).length > 0, "el respaldo se conserva");
  });
});
