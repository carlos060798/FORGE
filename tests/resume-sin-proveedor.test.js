// @ts-check
/**
 * Spec 2026-12-29-abrir-y-avisar-antes, HU-003 y CA-001-08: mirar una pausa no necesita proveedor de modelos, y `run` dice cómo
 * ver lo construido. El ciclo corre de verdad con el proveedor de pruebas y el Docker falso; sin red.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const FALSO = join(RAIZ, "tests", "fixtures", "forge-docker-falso.mjs");
const CASA = mkdtempSync(join(tmpdir(), "casa-"));
const bloque = (/** @type {unknown} */ o) => "```json\n" + JSON.stringify(o) + "\n```";

/** @param {string} guion @param {string[]} args @param {string} cwd @param {Record<string, string>} [mas] */
function lanzar(guion, args, cwd, mas = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/_API_KEY$|_BASE_URL$|^NODE_TEST_CONTEXT$|^(FRAGUA|FORGE)_/i.test(k)));
  const r = spawnSync(process.execPath, [guion, ...args], { cwd, encoding: "utf8", timeout: 280_000, env: { ...env, FRAGUA_HOME: CASA, FORGE_HOME: CASA, ...mas } });
  return { codigo: r.status, salida: r.stdout + r.stderr };
}
const eventos = (/** @type {string} */ d) => readFileSync(join(d, ".sdd", "events.jsonl"), "utf8");

/** @param {{ prueba: string, scripts?: Record<string, string>, mas?: Record<string, string> }} o */
function construir(o) {
  const d = mkdtempSync(join(tmpdir(), "pausa-"));
  mkdirSync(join(d, ".sdd"));
  writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "idea" })); // antes de `plan` no hay firma que comprobar
  writeFileSync(join(d, ".sdd", "sdd.config.yaml"), "motor:\n  mutacion: no\n");
  writeFileSync(join(d, "package.json"), JSON.stringify({ name: "x", type: "module", scripts: { test: "node --test", ...o.scripts } }));
  writeFileSync(join(d, "tareas.json"), JSON.stringify([{ id: "T1", agente: "desarrollador-backend", prompt: "Implementa suma(a, b) en src/suma.js" }]));
  for (const [n, t] of Object.entries(o.mas ?? {})) { mkdirSync(dirname(join(d, n)), { recursive: true }); writeFileSync(join(d, n), t); }
  const qa = bloque({ archivos: [{ ruta: "tests/suma.test.js", contenido: o.prueba }] });
  writeFileSync(join(d, ".sdd", "guion.json"), JSON.stringify({ completar: [
    { si: "Descompón la tarea en pasos pequeños", salida: bloque({ pasos: ["escribir suma"], archivosObjetivo: ["src/suma.js"] }) },
    { si: "Escribe las pruebas automáticas de esta tarea ANTES", salida: qa },
    { si: "Implementa lo necesario para que las pruebas dadas pasen", salida: bloque({ archivos: [{ ruta: "src/suma.js", contenido: "export const suma = (a, b) => a + b;\n" }] }) },
    { si: "", salida: qa },
  ] }));
  return { d, ...lanzar(FALSO, ["run", "--tasks", "tareas.json", "--proveedor", "stub", "--force"], d, { FRAGUA_LLM_PROVIDER: "stub", FRAGUA_STUB_GUION: join(d, ".sdd", "guion.json") }) };
}
const PRUEBA = 'import { test } from "node:test";\nimport assert from "node:assert/strict";\ntest("suma", async () => { const { suma } = await import("../src/suma.js"); assert.equal(suma(2, 3), 5); assert.equal(suma(-1, 1), 0); });\n';
const NO_FALLA = 'import { test } from "node:test";\nimport assert from "node:assert/strict";\ntest("nada", () => assert.equal(1, 1));\n';

describe("CA-003: resume sin proveedor", () => {
  test("con una tarea en pausa enseña cuál, por qué y las opciones, y no llama a nadie", { timeout: 600_000 }, () => {
    const p = construir({ prueba: NO_FALLA });
    assert.equal(p.codigo, 3, p.salida);
    const antes = eventos(p.d);
    const r = lanzar(CLI, ["resume"], p.d);
    assert.equal(r.codigo, 3, r.salida);
    assert.match(r.salida, /Tarea T1\. Las pruebas nuevas no sirven todavía\.\s+Por qué: Pasan antes de construir nada/);
    assert.match(lanzar(CLI, ["resume", "--detalle"], p.d).salida, /T1: las pruebas recién escritas pasan sin que exista la implementación/, "lo técnico, con --detalle");
    for (const o of ["continuar", "aceptar", "abortar"]) assert.ok(r.salida.includes(`--decision ${o}`), r.salida);
    assert.match(r.salida, /No se llamó a ningún modelo/);
    assert.match(r.salida, /No hay proveedor de modelos configurado/, "y qué falta para continuar");
    assert.equal(eventos(p.d), antes, "mirar no cambia el registro");

    // Pedir «continuar» sí lo necesita: se detiene como antes, sin cambiar nada
    const c = lanzar(CLI, ["resume", "--decision", "continuar"], p.d);
    assert.equal(c.codigo, 12, c.salida);
    assert.equal(eventos(p.d), antes);
    // Con el proveedor elegido pero sin su clave, también se puede mirar
    const k = lanzar(CLI, ["resume", "--proveedor", "anthropic"], p.d);
    assert.equal(k.codigo, 3, k.salida);
    assert.match(k.salida, /Tarea T1\. [\s\S]*ANTHROPIC_API_KEY/);
    // Un nombre que no existe es un error de configuración: se dice antes que nada, y tampoco cambia nada
    for (const [args, mas] of /** @type {const} */ ([[["resume", "--proveedor", "opnai"], {}], [["resume"], { FRAGUA_LLM_PROVIDER: "opnai" }], [["resume", "--decision", "continuar"], { FRAGUA_LLM_PROVIDER: "opnai" }]])) {
      const x = lanzar(CLI, [...args], p.d, mas);
      assert.equal(x.codigo, 1, x.salida);
      assert.match(x.salida, /Proveedor de modelos desconocido: "opnai"/);
      assert.doesNotMatch(x.salida, /T1: |Tarea T1|\n\s+at /, "ni la pausa ni una traza");
    }
    assert.equal(eventos(p.d), antes);
  });
  test("sin nada en pausa sigue pidiendo el proveedor, con su código", () => {
    const d = mkdtempSync(join(tmpdir(), "pausa-"));
    mkdirSync(join(d, ".sdd"));
    writeFileSync(join(d, "package.json"), "{}");
    assert.equal(lanzar(CLI, ["resume"], d).codigo, 12);
    writeFileSync(join(d, ".sdd", "events.jsonl"), JSON.stringify({ id: "1", type: "task_started", ts: new Date().toISOString(), taskId: "T1", payload: {} }) + "\n");
    assert.equal(lanzar(CLI, ["resume"], d).codigo, 12);
  });
});

describe("CA-001-08: al terminar bien, run dice cómo verlo solo si hay algo que ver", () => {
  test("con «start» o una página lo dice; una biblioteca, no", { timeout: 900_000 }, () => {
    for (const [o, dice] of /** @type {const} */ ([[{ scripts: { start: "node src/servidor.js" } }, true], [{ mas: { "index.html": "<h1>x</h1>" } }, true], [{}, false]])) {
      const r = construir({ prueba: PRUEBA, ...o });
      assert.equal(r.codigo, 0, r.salida);
      assert.match(r.salida, /Pipeline completado/);
      assert.equal(/fragua abrir/.test(r.salida), dice, r.salida);
    }
  });
});

describe("N5, CA-001-05: al terminar bien, run enseña lo pedido frente a lo comprobado", () => {
  test("una fila por criterio; el que no tiene prueba no sale comprobado", { timeout: 300_000 }, () => {
    const r = construir({ prueba: PRUEBA.replace("\"suma\"", "\"CA-001-01 suma\""), mas: {
      ".sdd/estado.json": JSON.stringify({ pipeline_step: "idea", especificacion_activa: "001-suma" }),
      ".sdd/especificaciones/001-suma/spec.md": "# Suma\n\n- **CA-001-01** Al sumar 2 y 3 sale 5.\n- **CA-001-02** Al sumar letras avisa.\n",
    } });
    assert.equal(r.codigo, 0, r.salida);
    const lista = r.salida.slice(r.salida.indexOf("Lo que pediste y lo que se comprobó"));
    assert.match(lista, /✓ COMPROBADO {2}Al sumar 2 y 3 sale 5\.\n +Con: tests\/suma\.test\.js/, r.salida);
    assert.match(lista, /· SIN COMPROBAR {2}Al sumar letras avisa\.\n +Ninguna prueba lo comprueba/);
  });
});
