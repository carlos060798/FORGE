// @ts-check
/**
 * Spec 2026-12-06-documentacion-experimental-anclada. Las simulaciones que respaldan docs/QUE-ES-FRAGUA.md: cada fila
 * de su tabla es una de estas pruebas, con la orden real de `fragua` y su código de salida. Sin Docker, sin claves y
 * sin modelo (proveedor de pruebas). Incluye lo que Fragua NO hace: un límite también se demuestra.
 *
 * Las aprobaciones de aquí son simuladas, en proyectos desechables: nunca tocan un proyecto ni un perfil reales.
 */
import "./helpers-sin-residuos.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { CLI, ROOT, comprobarFinal, ejecutar, escenario, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };
const RUN = ["run", "--tasks", "tareas.json"];

function carpeta() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-sim-")));
  const dir = join(base, "proyecto");
  mkdirSync(dir, { recursive: true });
  const env = { ...process.env, FORGE_HOME: join(base, "home"), FRAGUA_HOME: join(base, "home"), ...SIN_DOCKER };
  for (const k of ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "FORGE_LLM_PROVIDER", "FRAGUA_LLM_PROVIDER", "OLLAMA_BASE_URL", "NODE_TEST_CONTEXT"]) delete env[k];
  return { dir, env };
}
/** @param {{ dir: string, env: NodeJS.ProcessEnv }} p @param {string[]} args @param {string} [input] */
const fragua = (p, args, input = "") => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: p.dir, env: p.env, input, encoding: "utf8", timeout: 180_000 });
  return { codigo: r.status, stdout: r.stdout ?? "", salida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
};
const conSpec = (/** @type {string|null} */ valor) => {
  const e = escenario({ mutacion: "no" });
  const ruta = join(e.dir, ".sdd", "especificaciones", "s1", "spec.md");
  const escribir = (/** @type {string|null} */ v) => writeFileSync(ruta, `---\nid: s1\n${v === null ? "" : `pruebas_en: ${v}\n`}---\n\n# spec\n`);
  escribir(valor);
  aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  return { e, escribir };
};

afterEach(() => matarPendientes());

describe("lo que sí hace", () => {
  test("S01: instala la metodología en un proyecto vacío", () => {
    const p = carpeta();
    const r = fragua(p, ["init", "--integracion", "claude"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.deepEqual(readdirSync(join(p.dir, ".claude", "commands")).sort(), ["forge.md", "sdd.diseñar.md", "sdd.especificar.md", "sdd.estado.md", "sdd.implementar.md", "sdd.planificar.md", "sdd.tareas.md"]); // 6 del esencial + el diseño de la ruta guiada
    assert.match(readFileSync(join(p.dir, ".sdd", "plantillas", "especificacion.md"), "utf8"), /pruebas_en: equipo/);
  });

  test("S02: instala una variante para otra herramienta (Codex)", () => {
    const p = carpeta();
    const r = fragua(p, ["init", "--integracion", "codex"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(existsSync(join(p.dir, "AGENTS.md")));
    assert.ok(existsSync(join(p.dir, ".agents", "skills")), r.salida);
  });

  test("S03: con la elección «equipo» aprobada, el ciclo completo termina sin Docker", async () => {
    const { e } = conSpec("equipo");
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /sin aislamiento/);
    comprobarFinal(e);
  });

  test("S04: el guardián bloquea imprimir una clave del entorno", () => {
    const p = carpeta();
    const r = fragua(p, ["guardian", "evaluar"], JSON.stringify({ tool_name: "Bash", tool_input: { command: "echo $ANTHROPIC_API_KEY" } }));
    assert.equal(r.codigo, 2, r.salida);
  });

  test("S05: la comprobación de un sitio encuentra un enlace roto", () => {
    const p = carpeta();
    writeFileSync(join(p.dir, "index.html"), '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>x</title></head><body><a href="no-existe.html">ir</a></body></html>\n');
    const r = fragua(p, ["comprobar-sitio"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /no-existe\.html/);
  });

  test("S06: el servidor de herramientas anuncia sus tres herramientas", () => {
    const p = carpeta();
    const peticiones = [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "simulacion", version: "1" } } },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
    ];
    const r = fragua(p, ["mcp"], peticiones.map((x) => JSON.stringify(x)).join("\n") + "\n");
    const respuesta = r.stdout.split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((x) => x.id === 2);
    assert.deepEqual(respuesta?.result.tools.map((/** @type {any} */ t) => t.name).sort(), ["ejecutar_pruebas", "escribir_archivo", "estado", "leer_archivo"], r.salida);
  });
});

describe("cuándo se detiene", () => {
  test("S07: sin proveedor de modelos no llama a ninguno (código 12)", () => {
    const { e } = conSpec("equipo");
    const p = { dir: e.dir, env: { ...carpeta().env, FORGE_HOME: e.home, FRAGUA_HOME: e.home } };
    const r = fragua(p, RUN);
    assert.equal(r.codigo, 12, r.salida);
    assert.ok(!existsSync(join(e.dir, "src")));
  });

  test("S08: si la spec cambia después de aprobarla, no ejecuta nada", async () => {
    const { e, escribir } = conSpec("docker");
    escribir("equipo");
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 1, r.salida);
    assert.ok(!existsSync(join(e.dir, "src")));
  });

  test("S09: si la spec pide Docker y Docker no responde, se detiene (código 4)", async () => {
    const { e } = conSpec("docker");
    const r = await ejecutar(e, RUN, { real: true, env: SIN_DOCKER });
    assert.equal(r.codigo, 4, r.salida);
    assert.ok(!existsSync(join(e.dir, "src")));
  });
});

describe("lo que NO hace", () => {
  test("S10: el guardián no es una barrera: deja pasar una orden codificada", () => {
    const p = carpeta();
    const r = fragua(p, ["guardian", "evaluar"], JSON.stringify({ tool_name: "Bash", tool_input: { command: "echo Y2F0IC5lbnY= | base64 -d | sh" } }));
    assert.equal(r.codigo, 0, "si ahora se bloquea, actualiza docs/QUE-ES-FRAGUA.md: " + r.salida);
  });

  test("S11: en el equipo una prueba puede escribir fuera de su copia", async () => {
    const { RunnerLocal } = await import("../core/sandbox/runner-local.js");
    const p = carpeta();
    const fuera = join(p.dir, "..", "fuera.txt");
    writeFileSync(join(p.dir, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node sonda.cjs" } }));
    writeFileSync(join(p.dir, "sonda.cjs"), `require('fs').writeFileSync(${JSON.stringify(fuera)}, 'escrito');\n`);
    const r = await new RunnerLocal({ runId: "r", dirMotor: join(p.dir, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd: "npm test" }).test(p.dir);
    assert.equal(r.exitCode, 0, r.stderr);
    assert.equal(readFileSync(fuera, "utf8"), "escrito");
  });
});

describe("el documento está atado a estas simulaciones", () => {
  const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8");
  const propio = leer("tests/simulaciones.test.js");
  const ids = [...propio.matchAll(/^\s+test\("(S\d\d):/gm)].map((m) => m[1]);

  test("CA-002-01: cada simulación tiene su fila en docs/QUE-ES-FRAGUA.md y no hay filas de más", () => {
    const filas = [...leer("docs/QUE-ES-FRAGUA.md").matchAll(/^\| (S\d\d) \|/gm)].map((m) => m[1]);
    assert.equal(ids.length, 11);
    assert.deepEqual(filas.sort(), [...ids].sort());
  });

  test("CA-001-01: los documentos de entrada dicen que Fragua es experimental", () => {
    for (const r of ["README.md", "QUICK-START.md", "docs/QUE-ES-FRAGUA.md", "docs/0-INDICE.md", "docs/introduction.md", "docs/PRIMEROS-15-MINUTOS.md", "docs/getting-started.md", "docs/QUIERO-CREAR-ALGO.md", "docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md", "docs/ESTADO-ACTUAL.md", "SUPPORT.md", "SECURITY.md"]) {
      assert.match(leer(r).slice(0, 2500), /\*\*Fragua es experimental\.\*\*/, r);
    }
    for (const r of ["README.en.md", "QUICK-START.en.md"]) assert.match(leer(r).slice(0, 2500), /\*\*Fragua is experimental\.\*\*/, r);
    for (const r of ["package.json", ".claude-plugin/plugin.json"]) assert.match(JSON.parse(leer(r)).description, /^Experimental\./, r);
  });

  test("CA-001-02: las entradas no prometen un contenedor que ya no es lo normal", () => {
    for (const r of ["README.md", "README.en.md", "QUICK-START.md", "QUICK-START.en.md", "docs/PRIMEROS-15-MINUTOS.md"]) {
      assert.doesNotMatch(leer(r), /siempre corre en un contenedor|ciclo de verificación aislado|isolated verification cycle|ciclo verificado en un contenedor|verified cycle in a container|solo si sus pruebas pasan en un contenedor|only if its tests pass in a Docker container/i, r);
    }
  });

  test("CA-003-01: la ayuda de la terminal nombra la aprobación y no dice que Docker sea obligatorio para run", () => {
    const ayuda = fragua(carpeta(), ["help", "--todo"]).salida;
    assert.match(ayuda, /fragua aprobar spec/);
    assert.match(ayuda, /pruebas_en/);
  });
});
