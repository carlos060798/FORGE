// @ts-check
/**
 * E3-05: una tarea con servidor y pantalla exige una prueba de humo declarada, que decide como las pruebas; los ocho
 * fallos de unión conocidos quedan como regresión fija (tests/fixtures/e3-05/), con la lista de cuáles debe detectar.
 * Quien detecta es la orden de humo del proyecto: Fragua la exige, la ejecuta y protege su archivo, no la escribe.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { sandbox } from "../core/ciclo/nodos.js";
import { estadoInicial } from "../core/ciclo/estado.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";
import { huella } from "../core/ciclo/protocolo-archivos.js";
import { exigeHumo, estadoDeHumo } from "../core/ciclo/humo.js";
import { RunnerLocal } from "../core/sandbox/runner-local.js";
import { proyecto, escribir, ejecutarRol } from "./helpers-contexto.js";

const FIXTURE = fileURLToPath(new URL("./fixtures/e3-05/", import.meta.url));
const FALLOS = JSON.parse(readFileSync(join(FIXTURE, "fallos.json"), "utf8"));
const CONFIG = "humo:\n  orden: node pruebas/humo.mjs\n";
const TAREA = { archivos: ["servidor.js", "public/app.js"] };
const UNITARIA = 'import { test } from "node:test";\ntest("nada de la unión", () => {});\n';

/** La aplicación de notas copiada, con su orden de humo y una prueba unitaria que no mira la unión. */
function app(/** @type {{ archivo: string, buscar: string, poner: string }|null} */ fallo = null) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "e3-05-")));
  cpSync(join(FIXTURE, "notas"), cwd, { recursive: true });
  escribir(cwd, { "package.json": '{"name":"notas","type":"module"}', ".sdd/sdd.config.yaml": CONFIG, "tests/u.test.js": UNITARIA });
  if (fallo) {
    const ruta = join(cwd, fallo.archivo);
    const texto = readFileSync(ruta, "utf8").replace(/\r\n/g, "\n");
    assert.ok(texto.includes(fallo.buscar), `el fallo no se puede introducir: ${fallo.buscar}`);
    writeFileSync(ruta, texto.replace(fallo.buscar, () => fallo.poner));
  }
  return cwd;
}

async function ejecutar(/** @type {string} */ cwd, /** @type {Record<string, any>} */ tarea = TAREA) {
  const estado = { ...estadoInicial(/** @type {any} */ ({ id: "T1", agente: "desarrollador-backend", prompt: "x", ...tarea }), { runId: "r1", cwd }) };
  estado.pruebas = { archivos: [{ ruta: "tests/u.test.js", sha256: huella(readFileSync(join(cwd, "tests/u.test.js"))) }], comando: "node --test tests/u.test.js" };
  const deps = {
    config: POR_DEFECTO, testCmd: "node --test tests/u.test.js",
    runner: new RunnerLocal({ runId: "r1", dirMotor: join(cwd, ".sdd", "motor", "r1"), lenguaje: "javascript", testCmd: "node --test tests/u.test.js", timeoutMs: 60_000 }),
    log: { append: () => {} }, respaldo: { registrar: () => {} },
  };
  return /** @type {any} */ (await sandbox(estado, deps));
}

describe("E3-05: los ocho fallos conocidos, como regresión fija", () => {
  test("son ocho y la lista dice cuáles se deben detectar", () => {
    assert.equal(FALLOS.length, 8);
    assert.equal(FALLOS.filter((/** @type {any} */ f) => f.detecta).length, 8);
  });
  test("la aplicación sin fallos pasa", async () => {
    const r = await ejecutar(app());
    assert.equal(r.ejecuciones[0].categoria, "pass", r.ejecuciones[0].stderrCola);
  });
  for (const f of FALLOS) {
    test(`se detecta: ${f.fallo}`, async () => {
      const r = await ejecutar(app(f));
      assert.equal(r.ejecuciones[0].categoria, f.detecta ? "fail" : "pass");
      if (f.detecta) assert.match(r.ejecuciones[0].puerta, /humo/);
    });
  }
});

describe("E3-05: cuándo es obligatoria", () => {
  const web = () => proyecto({ "public/index.html": "<p></p>", "src/servidor.js": "export {};" });
  test("una tarea de servidor o de pantalla en un proyecto que tiene las dos", () => {
    assert.ok(exigeHumo(web(), { archivos: ["src/servidor.js"] }));
    assert.ok(exigeHumo(web(), { archivos: ["public/app.js"] }));
    assert.ok(exigeHumo(proyecto({}), TAREA));
    assert.ok(!exigeHumo(proyecto({ "public/index.html": "<p></p>" }), { archivos: ["public/app.js"] }), "sin servidor no hay unión");
    assert.ok(!exigeHumo(web(), { archivos: ["src/rapido.js"] }), "ni pantalla ni servidor");
    assert.ok(!exigeHumo(web(), {}), "una tarea sin archivos declarados sigue como siempre");
  });
  test("sin orden declarada se pausa antes de llamar a ningún modelo", async () => {
    for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
      const r = await ejecutarRol(rol, web(), TAREA);
      assert.match(r.parcial.revision?.detalle ?? "", /HUMO-SIN-ORDEN[^]*humo:\n {2}orden:/);
      assert.equal(r.llamadas.length, 0);
    }
  });
  test("sin orden, el cierre tampoco da por buenas unas pruebas verdes", async () => {
    const cwd = app();
    writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "motor:\n  mutacion: no\n");
    const r = await ejecutar(cwd);
    assert.match(r.revision.detalle, /HUMO-SIN-ORDEN/);
  });
  for (const orden of ["sh -c algo", "node a.mjs && node b.mjs"]) {
    test(`una orden que no se puede ejecutar tal cual no vale: ${orden}`, () => {
      const cwd = proyecto({ ".sdd/sdd.config.yaml": `humo:\n  orden: ${orden}\n` });
      assert.match(estadoDeHumo(cwd, TAREA).falta ?? "", /HUMO-SIN-ORDEN/);
    });
  }
  test("el implementador sabe la orden y no puede reescribir su archivo", async () => {
    const cwd = app();
    const r = await ejecutarRol("coder", cwd, { archivos: ["servidor.js", "public/app.js", "pruebas/humo.mjs"] }, {
      extra: { llamar: async () => ({ ok: true, output: '```json\n{"archivos":[{"ruta":"pruebas/humo.mjs","contenido":"process.exit(0)\\n"}]}\n```', inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" }) },
    });
    assert.match(readFileSync(join(cwd, "pruebas/humo.mjs"), "utf8"), /crearServidor/);
    assert.ok(r.eventos.some((e) => e.type === "ciclo:escritura_rechazada" && e.payload.ruta === "pruebas/humo.mjs"));
  });
  test("por turnos tampoco: la herramienta de editar la rechaza", async () => {
    const cwd = app();
    let turno = 0;
    const respuestas = [{ tipo: "uso_herramienta", id: "u1", nombre: "editar", entrada: { ruta: "pruebas/humo.mjs", contenido: "process.exit(0)\n" } }, { tipo: "texto", texto: "fin" }];
    await ejecutarRol("coder", cwd, { archivos: ["servidor.js", "public/app.js", "pruebas/humo.mjs"] }, {
      motor: { implementador: "turnos" },
      extra: {
        admiteHerramientas: () => true,
        conversar: async () => {
          const bloque = respuestas[turno++] ?? respuestas[1];
          return { ok: true, contenido: [bloque], stopReason: bloque.tipo === "uso_herramienta" ? "herramientas" : "fin", inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" };
        },
      },
    });
    assert.ok(turno > 0, "el implementador por turnos no llegó a correr");
    assert.match(readFileSync(join(cwd, "pruebas/humo.mjs"), "utf8"), /crearServidor/);
  });
  test("los mensajes la nombran", async () => {
    const r = await ejecutarRol("qa", app(), TAREA);
    assert.match(r.mensaje, /Prueba de humo[^]*node pruebas\/humo\.mjs/);
  });
});
