// @ts-check
/**
 * Spec 2026-12-05-segunda-ronda-configuracion-y-forzados. Lo que el archivo de configuración pide para protegerte se
 * cumple o la orden se detiene; lo forzado sigue a la vista; y las pruebas en el equipo no reciben credenciales claras.
 * Sin Docker y sin modelos: el modo antiguo y la aislación se prueban con el proveedor de pruebas.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { CLI, ROOT, ejecutar, escenario, lineas, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { leerConfigCiclo } from "../core/ciclo/config.js";
import { leerModoDelProyecto } from "../core/modos/proyecto.js";
import { leerConfigLlm } from "../core/llm-providers/index.js";
import { entornoSinCredenciales } from "../core/sandbox/runner-local.js";
import { EventLog } from "../core/event-log.js";
import { eventoForzadoValido } from "../core/aprobaciones-identidad.js";

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
afterEach(() => matarPendientes());

function carpeta() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-seg-")));
  temporales.push(d);
  mkdirSync(join(d, ".sdd"));
  return d;
}
/** @param {string} yaml */
function proyecto(yaml) {
  const d = carpeta();
  writeFileSync(join(d, ".sdd", "sdd.config.yaml"), yaml);
  return d;
}
const leer = (/** @type {string[]} */ ...p) => readFileSync(join(ROOT, ...p), "utf8").replace(/\r\n/g, "\n");

describe("CA-001: la sección de revisión mal escrita no queda desactivada en silencio", () => {
  /** @type {[string, string, RegExp][]} */
  const MAL = [
    ["otra mayúscula", "Revision:\n  modo: exigir\n", /línea 1: .*revision/],
    ["todo en mayúsculas", "REVISION:\n  modo: exigir\n", /línea 1: .*revision/],
    ["con tilde", "revisión:\n  modo: exigir\n", /línea 1: .*«revision:»/],
    ["con tilde descompuesta", "revisio\u0301n:\n  modo: exigir\n", /línea 1: .*«revision:»/],
    ["entre comillas y con tilde", "\"revisión\":\n  modo: exigir\n", /línea 1: .*revision/],
    ["en plural", "revisiones:\n  modo: exigir\n", /línea 1: .*«revision:»/],
    ["forma con punto", "revision.modo: exigir\n", /línea 1: .*revision/],
    ["forma con punto y tilde", "revisión.modo: exigir\n", /línea 1: .*revision/],
    ["forma con guion bajo", "revision_modo: exigir\n", /línea 1: .*revision/],
    ["anidada", "proyecto:\n  revision:\n    modo: exigir\n", /línea 3: .*revision/],
    ["anidada con mayúscula y tilde", "proyecto:\n  Revisión:\n    pasos: seguridad\n", /línea 3: .*revision/],
    ["anidada con punto", "proyecto:\n  revision.modo: exigir\n", /línea 2: .*revision/],
    ["anidada entre llaves", "proyecto:\n  revision: { modo: exigir }\n", /línea 2: .*revision/],
    ["con llaves en la primera columna", "revision: { modo: exigir }\n", /línea 1: .*revision/],
    ["repetida", "revision:\n  modo: exigir\nrevision:\n  modo: no\n", /línea 3: .*revision/],
    ["sangrada entera", "motor:\n  mutacion: no\n  revision:\n    modo: exigir\n", /revision/],
    ["lista donde se esperan claves", "revision:\n- modo: exigir\n", /línea 2/],
  ];

  for (const [nombre, yaml, patron] of MAL) {
    test(`CA-001-01: ${nombre} detiene la lectura del ciclo`, () => {
      assert.throws(() => leerConfigCiclo(proyecto(yaml)), patron);
    });
  }

  test("CA-001-01: la detienen también los demás lectores del archivo", () => {
    const d = proyecto("llm:\n  provider: stub\nrevisión:\n  modo: exigir\n");
    assert.throws(() => leerModoDelProyecto(d), /revision/);
    assert.throws(() => leerConfigLlm(d), /revision/);
  });

  /** @type {[string, string, string][]} */
  const CASI = [
    ["modos", "modos:\n  riesgo: mvp\n", "modo"],
    ["sandboxes", "sandboxes:\n  requerido: true\n", "sandbox"],
    ["sand-box", "sand-box:\n  requerido: true\n", "sandbox"],
    ["sándbox", "sándbox:\n  requerido: true\n", "sandbox"],
    ["protección", "protección:\n  no_tocar_archivos:\n    - .env\n", "protecciones"],
    ["proteccion", "proteccion:\n  no_tocar_archivos:\n    - .env\n", "protecciones"],
    ["puerta", "puerta:\n  tipos:\n    comando: npm run tipos\n", "puertas"],
    ["presupuestos", "presupuestos:\n  tope_usd: 0.1\n", "presupuesto"],
    ["revisions entre llaves", "revisions: { modo: exigir }\n", "revision"],
  ];

  for (const [nombre, yaml, seccion] of CASI) {
    test(`CA-001-02: «${nombre}:» detiene y dice que la sección es «${seccion}:»`, () => {
      assert.throws(() => leerConfigCiclo(proyecto(yaml)), new RegExp(`«${seccion}:»`));
    });
  }

  test("CA-001-03: la sección bien escrita y los nombres propios que solo se parecen se leen", () => {
    assert.equal(leerConfigCiclo(proyecto("revision:\n  modo: exigir\n")).revision.modo, "exigir");
    assert.equal(leerConfigCiclo(proyecto("\"revision\":  # comentario\n  modo: informar\n")).revision.modo, "informar");
    for (const yaml of [
      "agentes:\n  revisor:\n    activo: true\n    modelo: alto\n",
      "revisiones: 3\n",
      "puerta: 8080\n",
      "proyecto:\n  revision: 2\n",
      "proyecto:\n  revisiones:\n    minimas: 2\n",
      "mis_revisiones:\n  modo: manual\n",
      "revisor:\n  modo: estricto\n",
      "notas: |\n  revisión:\n    modo: exigir\n",
      "# revisión:\n#   modo: exigir\n",
    ]) assert.equal(leerConfigCiclo(proyecto(yaml)).revision.modo, "no", yaml);
  });

  test("CA-001-03: lo que se distribuye sigue valiendo", () => {
    const archivos = [
      ...readdirSync(join(ROOT, "configuracion-ejemplo")).filter((f) => /^sdd\.config.*\.yaml$/.test(f)).map((f) => ["configuracion-ejemplo", f]),
      ...readdirSync(join(ROOT, "presets")).filter((f) => f.endsWith(".yaml")).map((f) => ["presets", f]),
      ...readdirSync(join(ROOT, "presets", "templates")).map((f) => ["presets", "templates", f, "sdd.config.yaml"]),
    ];
    assert.ok(archivos.length >= 8);
    for (const a of archivos) assert.doesNotThrow(() => leerConfigCiclo(proyecto(leer(...a))), a.join("/"));
    const ejemplo = /```yaml\n(revision:\n[\s\S]*?)```/.exec(leer("docs", "ciclo-verificado.md"));
    assert.ok(ejemplo, "el ejemplo documentado de revisión");
    assert.doesNotThrow(() => leerConfigCiclo(proyecto(ejemplo[1])));
  });

  test("CA-001-04: la orden que valida dice lo mismo", () => {
    const d = proyecto("agentes:\n  a: 1\nrutas:\n  a: 1\ncomportamiento:\n  a: 1\nmemoria:\n  a: 1\nrevisión:\n  modo: exigir\n");
    const home = carpeta();
    const r = spawnSync(process.execPath, [CLI, "config", "validate"], { cwd: d, encoding: "utf8", timeout: 120_000, env: { ...process.env, FORGE_HOME: home, FRAGUA_HOME: home } });
    const salida = `${r.stdout}${r.stderr}`;
    assert.match(salida, /línea 9: /);
    assert.match(salida, /«revision:»/);
    assert.doesNotMatch(salida, /sdd\.config\.yaml válido/);
  });
});

describe("CA-002: el modo antiguo no pasa por encima de la exigencia de aislamiento", () => {
  const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
  const RUN = ["run", "--tasks", "tareas.json"];

  /** Escenario del ciclo cuyas pruebas, si llegan a ejecutarse en el equipo, dejan una marca fuera del proyecto. @param {string} yaml */
  function conExigencia(yaml) {
    const e = escenario({ mutacion: "no" });
    const marca = join(e.base, "ejecutado.txt");
    writeFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), yaml);
    writeFileSync(join(e.dir, "marca.cjs"), `require('fs').writeFileSync(${JSON.stringify(marca)}, 'x');\n`);
    writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node marca.cjs" } }));
    return { e, marca };
  }

  function comprobarDetenido(/** @type {{ codigo: number|null, salida: string }} */ r, /** @type {ReturnType<typeof conExigencia>} */ p) {
    assert.equal(r.codigo, 7, r.salida);
    assert.match(r.salida, /motor clásico .*se retiró/i);
    assert.match(r.salida, /No se ejecutó nada/);
    assert.equal(existsSync(p.marca), false, "las pruebas no se ejecutaron en el equipo");
    assert.equal(lineas(p.e.llamadas).length, 0, "no se llamó a ningún modelo");
  }

  for (const [nombre, yaml, args] of /** @type {[string, string, string[]][]} */ ([
    ["pedido en la orden", "sandbox:\n  requerido: true\n", [...RUN, "--motor", "clasico"]],
    ["pedido en la orden y forzado", "sandbox:\n  requerido: true\n", [...RUN, "--motor", "clasico", "--force"]],
    ["pedido en el archivo", "motor:\n  modo: clasico\nsandbox:\n  requerido: true\n", RUN],
    ["pedido en el archivo y en la orden", "motor:\n  modo: clasico\nsandbox:\n  requerido: true\n", [...RUN, "--motor", "clasico"]],
  ])) {
    test(`CA-002-01: ${nombre}`, async () => {
      const p = conExigencia(yaml);
      const r = await ejecutar(p.e, args, { real: true, env: SIN_DOCKER });
      comprobarDetenido(r, p);
    });
  }

  test("CA-002-01: tampoco al reanudar", async () => {
    const p = conExigencia("sandbox:\n  requerido: true\n");
    writeFileSync(join(p.e.dir, ".sdd", "estado-tareas.json"), JSON.stringify({ tareas: JSON.parse(readFileSync(join(p.e.dir, "tareas.json"), "utf8")) }));
    const log = new EventLog(join(p.e.dir, ".sdd"));
    log.append("task_started", {}, { taskId: "T1" });
    log.append("task_failed", { error: "x" }, { taskId: "T1" });
    const r = await ejecutar(p.e, ["resume", "--motor", "clasico", "--force"], { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 7, r.salida);
    comprobarDetenido(r, p);
  });

  test("CA-002-02: sin Docker no se propone el modo antiguo ni probar en el equipo", async () => {
    const p = conExigencia("sandbox:\n  requerido: true\n");
    const r = await ejecutar(p.e, [...RUN, "--detalle"], { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 4, r.salida);
    assert.match(r.salida, /sandbox\.requerido/);
    assert.doesNotMatch(r.salida, /--motor clasico|motor\.modo: clasico|pruebas_en: equipo/);
    const claro = await ejecutar(p.e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(claro.codigo, 4, claro.salida);
    assert.match(claro.salida, /exige probar el código dentro de Docker/);
    assert.doesNotMatch(claro.salida, /--motor clasico|motor\.modo: clasico|probar en tu equipo|pruebas_en: equipo/);
  });

  test("CA-002-02: fuera de la etapa de código tampoco se propone", async () => {
    const p = conExigencia("sandbox:\n  requerido: true\n");
    writeFileSync(join(p.e.dir, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "idea" }));
    const r = await ejecutar(p.e, [...RUN, "--detalle"], { real: true, env: SIN_DOCKER });
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /etapa "code"/);
    assert.doesNotMatch(r.salida, /--motor clasico|motor\.modo: clasico/);
  });

  test("CA-002-03: sin la exigencia, el modo antiguo tampoco existe (E2-12) y sin Docker no se propone", async () => {
    const p = conExigencia("sandbox:\n  requerido: false\n");
    const r = await ejecutar(p.e, [...RUN, "--motor", "clasico"], { real: true, env: SIN_DOCKER });
    comprobarDetenido(r, p);
    const q = conExigencia("motor:\n  mutacion: no\n");
    const sin = await ejecutar(q.e, [...RUN, "--detalle"], { real: true, env: SIN_DOCKER });
    assert.equal(sin.codigo, 4, sin.salida);
    assert.match(sin.salida, /pruebas_en: equipo/);
    assert.doesNotMatch(sin.salida, /--motor clasico/);
  });
});

describe("CA-003: lo forzado sigue a la vista", () => {
  function nuevo() {
    const d = carpeta();
    const home = carpeta();
    writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "idea" }));
    const env = { ...process.env, FORGE_HOME: home, FRAGUA_HOME: home };
    const fragua = (/** @type {string[]} */ ...args) => {
      const r = spawnSync(process.execPath, [CLI, ...args], { cwd: d, encoding: "utf8", timeout: 120_000, env, input: "" });
      return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
    };
    const estado = () => JSON.parse(readFileSync(join(d, ".sdd", "estado.json"), "utf8"));
    const forzados = () => new EventLog(join(d, ".sdd", "observabilidad")).readAll().filter((x) => x.type === "pipeline_step_forzado");
    return { d, env, fragua, estado, forzados };
  }

  test("CA-003-01: reiniciar no borra lo forzado y deja su propio registro firmado", () => {
    const p = nuevo();
    const motivo = "recuperación tras un corte";
    assert.equal(p.fragua("step", "discovery", "--force", "--motivo", motivo).codigo, 0);
    const r = p.fragua("reset", "--force");
    assert.equal(r.codigo, 0, r.salida);
    const anotados = p.estado().avances_forzados;
    assert.equal(p.estado().pipeline_step, "idea");
    assert.equal(anotados.length, 2, JSON.stringify(anotados));
    assert.equal(anotados[0].motivo, motivo);
    assert.deepEqual({ from: anotados[1].from, to: anotados[1].to }, { from: "discovery", to: "idea" });
    assert.match(anotados[1].motivo, /reinicio/);
    const eventos = p.forzados();
    assert.equal(eventos.length, 2);
    assert.equal(eventoForzadoValido(p.d, eventos[1], p.env), true, "la firma del reinicio vale");
    const estado = p.fragua("status", "--detalle").salida;
    assert.match(estado, /discovery → idea/);
    assert.match(estado, new RegExp(motivo));
  });

  test("CA-003-01: el motivo del reinicio se puede escribir", () => {
    const p = nuevo();
    p.fragua("step", "discovery", "--force", "--motivo", "recuperación tras un corte");
    assert.equal(p.fragua("reset", "--force", "--motivo", "empiezo otra funcionalidad").codigo, 0);
    assert.equal(p.estado().avances_forzados.at(-1).motivo, "reinicio: empiezo otra funcionalidad");
  });

  test("CA-003-01: reiniciar sin que cambie la etapa no inventa un avance", () => {
    const p = nuevo();
    assert.equal(p.fragua("reset", "--force").codigo, 0);
    assert.equal(p.estado().avances_forzados, undefined);
  });

  test("CA-003-02: forzar no exige una persona, no aprueba nada y los documentos lo dicen", () => {
    const p = nuevo();
    // Sin terminal (entrada vacía y salida capturada), como lo pediría un agente
    assert.equal(p.fragua("step", "discovery", "--force", "--motivo", "pedido sin nadie delante").codigo, 0);
    assert.equal(existsSync(join(p.d, ".sdd", "aprobaciones.jsonl")), false);
    const garantias = leer("docs", "GARANTIAS-Y-LIMITES.md");
    assert.match(garantias, /Que forzar o reiniciar lo pida una persona/);
    assert.match(leer("docs", "referencia-cli.md"), /no exige un terminal/);
  });
});

describe("CA-004: credenciales claras que ya no llegan a las pruebas en el equipo", () => {
  const QUITADAS = [
    "SMTP_PASS", "DB_PASS", "REDIS_PASS", "PASSPHRASE", "GPG_PASSPHRASE", "SSH_KEY_PASSPHRASE", "DATABASE_URI", "SQLALCHEMY_DATABASE_URI",
    "MONGO_URL", "JDBC_URL", "SPRING_JDBC_URL", "ConnectionStrings__Default", "CONNECTIONSTRINGS__OTRA", "KUBECONFIG", "NETRC", "PGPASSFILE", "GIT_ASKPASS", "git_askpass",
  ];
  const CONSERVADAS = ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "TEMP", "NO_BYPASS", "COMPASS_DIR", "PASSPORT_MODE", "NETRC_DOCS_DIR", "MONGO_HOST", "JDBC_DRIVER"];

  test("CA-004-01: se quitan, y la carpeta personal y la de datos se conservan", () => {
    const sucio = Object.fromEntries([...QUITADAS, ...CONSERVADAS].map((k) => [k, "valor"]));
    const limpio = entornoSinCredenciales({ ...sucio, PATH: "x" }, "bin");
    assert.deepEqual(QUITADAS.filter((k) => k in limpio), []);
    assert.deepEqual(CONSERVADAS.filter((k) => !(k in limpio)), []);
  });

  test("CA-004-02: el filtro se declara incompleto donde se describe", () => {
    assert.match(leer("docs", "ciclo-verificado.md"), /filtro[^\n]*incompleto/i);
    assert.match(leer("docs", "GARANTIAS-Y-LIMITES.md"), /filtro[^\n]*incompleto/i);
  });
});

describe("CA-005: la documentación del acceso por programa describe el panel como es", () => {
  test("CA-005-01: no dice que el panel responda a cualquier origen", () => {
    assert.doesNotMatch(leer("ui", "server.js"), /setHeader\([^)]*Access-Control-Allow-Origin|"Access-Control-Allow-Origin"\s*:/);
    assert.doesNotMatch(leer("docs", "api-http.md"), /cualquier origen/);
    assert.doesNotMatch(leer("core", "api", "servidor.js"), /Access-Control-Allow-Origin: \*/);
  });
});
