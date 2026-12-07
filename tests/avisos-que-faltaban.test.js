// @ts-check
/**
 * Spec 2026-12-05-copia-publica-probada-y-avisos-completos, requisitos 002 y 003: lo que la persona pidió o espera y no está
 * actuando se dice. Sin Docker ni modelos: proveedor de pruebas, un `claude` de mentira que solo responde a `--version` y
 * carpetas temporales con HOME falso.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";

import { CLI, ROOT } from "./instalacion-ayudas.js";
import { ejecutar, escenario, lineas, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { EventLog } from "../core/event-log.js";
import { leerConfigTelemetria } from "../core/telemetria/config.js";
import { crearTelemetria } from "../core/telemetria/index.js";

afterEach(() => matarPendientes());

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
const RUN = ["run", "--tasks", "tareas.json"];

describe("CA-002: una revisión exigida no se salta en el modo clásico", () => {
  /** Escenario cuyas pruebas, si llegan a ejecutarse en el equipo, dejan una marca fuera del proyecto. @param {string} yaml */
  function conRevision(yaml) {
    const e = escenario({ mutacion: "no" });
    const marca = join(e.base, "ejecutado.txt");
    writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), yaml);
    writeFileSync(join(e.dir, "marca.cjs"), `require('fs').writeFileSync(${JSON.stringify(marca)}, 'x');\n`);
    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node marca.cjs" } }));
    return { e, marca };
  }

  function comprobarDetenido(/** @type {{ codigo: number|null, salida: string }} */ r, /** @type {ReturnType<typeof conRevision>} */ p) {
    assert.equal(r.codigo, 7, r.salida);
    assert.match(r.salida, /revision\.modo: exigir/);
    assert.match(r.salida, /No se ejecutó nada/);
    assert.doesNotMatch(r.salida, /Pipeline completado/);
    assert.equal(existsSync(p.marca), false, "las pruebas no se ejecutaron en el equipo");
    assert.equal(lineas(p.e.llamadas).length, 0, "no se llamó a ningún modelo");
  }

  const EXIGIR = "revision:\n  modo: exigir\n";
  for (const [nombre, yaml, args] of /** @type {[string, string, string[]][]} */ ([
    ["pedido en la orden", EXIGIR, [...RUN, "--motor", "clasico"]],
    ["pedido en la orden y forzado", EXIGIR, [...RUN, "--motor", "clasico", "--force"]],
    ["pedido en el archivo", `motor:\n  modo: clasico\n${EXIGIR}`, RUN],
    ["pedido en el archivo y en la orden", `motor:\n  modo: clasico\n${EXIGIR}`, [...RUN, "--motor", "clasico"]],
  ])) {
    test(`CA-002-01: ${nombre}`, async () => {
      const p = conRevision(yaml);
      comprobarDetenido(await ejecutar(p.e, args, { real: true, env: SIN_DOCKER }), p);
    });
  }

  test("CA-002-01: tampoco al reanudar", async () => {
    const p = conRevision(EXIGIR);
    writeFileSync(join(p.e.dir, ".sdd", "estado-tareas.json"), JSON.stringify({ tareas: JSON.parse(readFileSync(join(p.e.dir, "tareas.json"), "utf8")) }));
    const log = new EventLog(join(p.e.dir, ".sdd"));
    log.append("task_started", {}, { taskId: "T1" });
    log.append("task_failed", { error: "x" }, { taskId: "T1" });
    const r = await ejecutar(p.e, ["resume", "--motor", "clasico", "--force"], { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 7, r.salida);
    comprobarDetenido(r, p);
  });

  test("CA-002-02: con informar corre y dice que no se revisa", async () => {
    const p = conRevision("revision:\n  modo: informar\n");
    const r = await ejecutar(p.e, [...RUN, "--motor", "clasico"], { real: true, env: SIN_DOCKER });
    assert.notEqual(r.codigo, 7, r.salida);
    assert.match(r.salida, /revision\.modo: informar/);
    assert.match(r.salida, /no se revisa/);
  });

  test("CA-002-02: sin revisión pedida no cambia nada", async () => {
    for (const yaml of ["motor:\n  mutacion: no\n", "revision:\n  modo: no\n"]) {
      const p = conRevision(yaml);
      const r = await ejecutar(p.e, [...RUN, "--motor", "clasico"], { real: true, env: SIN_DOCKER });
      assert.notEqual(r.codigo, 7, r.salida);
      assert.match(r.salida, /Modo clásico \(--motor clasico\)/);
      assert.doesNotMatch(r.salida, /revision\.modo|no se revisa/);
    }
  });
});

describe("CA-003-01: al instalar con un Claude Code que no entiende el registro", () => {
  const WINDOWS = process.platform === "win32";
  const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

  /** `fragua init` en un proyecto nuevo, con un `claude` de mentira de esa versión delante del PATH. @param {string} version */
  function instalarCon(version) {
    const bin = temporal("fragua-claude-");
    if (WINDOWS) writeFileSync(join(bin, "claude.cmd"), `@echo off\r\necho ${version} (Claude Code)\r\n`);
    else { writeFileSync(join(bin, "claude"), `#!/bin/sh\necho '${version} (Claude Code)'\n`); chmodSync(join(bin, "claude"), 0o755); }
    const home = temporal("fragua-casa-");
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: join(home, "local"), DOCKER_HOST: "tcp://127.0.0.1:1" };
    for (const k of ["CLAUDECODE", "CLAUDE_PROJECT_DIR", "CLAUDE_CONFIG_DIR", "FRAGUA_HOME", "FORGE_HOME", "FRAGUA_PROYECTO", "FORGE_PROYECTO"]) delete env[k];
    const clave = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
    env[clave] = [bin, dirname(process.execPath), join(ROOT, "bin"), ...(WINDOWS ? [join(process.env.SystemRoot ?? "C:\\Windows", "System32")] : ["/usr/bin", "/bin"])].join(delimiter);
    const r = spawnSync(process.execPath, [CLI, "init"], { cwd: temporal("fragua-proy-"), env, encoding: "utf8", input: "", timeout: 180_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return `${r.stdout}${r.stderr}`;
  }

  test("CA-003-01: anterior a la forma que entiende, dice que el guardián no protege y a qué actualizar", () => {
    const s = instalarCon("2.1.100");
    const linea = s.split("\n").find((l) => /⚠/.test(l) && l.includes("2.1.100")) ?? "";
    assert.match(linea, /2\.1\.139/, s);
    assert.match(linea, /no protege/, s);
    assert.match(s, /2\.1\.295/);
  });

  test("CA-003-01: entre las dos versiones sigue diciendo solo lo que falta", () => {
    const s = instalarCon("2.1.200");
    assert.ok(s.split("\n").some((l) => /⚠/.test(l) && l.includes("2.1.200") && l.includes("2.1.295")), s);
    assert.doesNotMatch(s, /no protege/);
  });
});

describe("CA-003-02: un valor que no activa la exportación se dice", () => {
  test("CA-003-02: un valor que no se reconoce deja la exportación apagada y lo explica", async () => {
    for (const valor of ["on", "yes", "2", "verdadero"]) {
      const c = /** @type {any} */ (leerConfigTelemetria({ FRAGUA_OTEL: valor }));
      assert.match(String(c?.problema), /FRAGUA_OTEL/, valor);
      assert.match(c.problema, /\b1\b/);
      assert.match(c.problema, /apagada/);
      const t = crearTelemetria({ comando: "run", cwd: tmpdir(), env: { FRAGUA_OTEL: valor } });
      const r = await /** @type {NonNullable<typeof t>} */ (t).cerrar({ resultado: "ok" });
      assert.equal(r.aviso, true);
      assert.match(r.texto, /Telemetría no enviada: .*FRAGUA_OTEL/);
    }
  });

  test("CA-003-02: sin la variable, o apagada expresamente, no se dice nada", () => {
    for (const env of [{}, { FRAGUA_OTEL: "" }, { FRAGUA_OTEL: "  " }, { FRAGUA_OTEL: "0" }, { FRAGUA_OTEL: "no" }, { FRAGUA_OTEL: "FALSE" }, { FRAGUA_OTEL: "off" }, { FRAGUA_OTEL: "on", OTEL_SDK_DISABLED: "true" }]) {
      assert.equal(leerConfigTelemetria(env), null, JSON.stringify(env));
    }
  });
});
