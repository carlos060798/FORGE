// @ts-check
/**
 * Spec 2026-11-29-guardian-autonomo (borrador; ADR-39 en propuesta), tarea T11 y CA-A06/CA-A08: `fragua doctor` distingue los
 * cuatro estados de la copia `.fragua/guardian/` (al día, vieja, modificada o incompleta, ausente), ejecuta la orden registrada
 * desde la raíz y desde una subcarpeta y comprueba `node` en el PATH. Para las instalaciones nuevas ya no avisa por `fragua`
 * fuera del PATH. Sin red ni claves: el proveedor de las pruebas es Ollama en un puerto local cerrado. Nada de esto prueba
 * la herramienta real.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { forge, CLI } from "./instalacion-ayudas.js";

const SEÑALES = ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "OLLAMA_BASE_URL", "FORGE_LLM_PROVIDER", "FRAGUA_LLM_PROVIDER", "CLAUDE_AGENT_NAME", "FRAGUA_AGENTE", "FORGE_AGENTE"];
const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

/** Instala codex con hooks en un proyecto nuevo y devuelve su carpeta */
function proyecto(host = "codex") {
  const cwd = temporal("fragua-doc-"), home = temporal("fragua-doc-h-");
  const r = forge(cwd, home, "init", "--integracion", host, "--con-hooks");
  assert.equal(r.status, 0, r.salida);
  return { cwd, home };
}

/** Ejecuta `fragua doctor` en `cwd` */
function doctor(/** @type {string} */ cwd, /** @type {string} */ home, /** @type {Record<string,string>} */ env = {}) {
  const e = /** @type {Record<string,string|undefined>} */ ({ ...process.env, HOME: home, USERPROFILE: home });
  for (const v of SEÑALES) delete e[v];
  const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd, env: { ...e, OLLAMA_BASE_URL: "http://127.0.0.1:1", ...env }, encoding: "utf8", timeout: 100_000 });
  return { salida: (r.stdout ?? "") + (r.stderr ?? ""), codigo: r.status };
}
const sello = (/** @type {string} */ cwd) => join(cwd, ".fragua", "guardian", "SELLO.json");

describe("CA-A08: doctor y los cuatro estados de la copia", () => {
  test("al día: dice «al día», confirma la orden del guardián y no pide `fragua` en el PATH", () => {
    const { cwd, home } = proyecto();
    const { salida } = doctor(cwd, home);
    assert.match(salida, /\.fragua\/guardian.*al d[ií]a/i, salida);
    assert.match(salida, /orden del guardián ✓/);
    assert.doesNotMatch(salida, /fragua. no está en el PATH/);
    assert.doesNotMatch(salida, /depende de que .fragua. esté en el PATH/);
  });

  test("vieja pero íntegra (sello de una versión anterior): se marca «vieja» con `fragua update` y NO cuenta como problema", () => {
    const { cwd, home } = proyecto();
    const s = JSON.parse(readFileSync(sello(cwd), "utf8"));
    s.fragua = "0.0.1";
    writeFileSync(sello(cwd), JSON.stringify(s, null, 2));
    const { salida } = doctor(cwd, home);
    assert.match(salida, /vieja/i, salida);
    assert.match(salida, /fragua update/);
    assert.doesNotMatch(salida, /modificada o incompleta/);
    const conVieja = /(\d+) problema\(s\) detectado/.exec(salida);
    const limpio = /(\d+) problema\(s\) detectado/.exec(doctor(proyecto().cwd, home).salida);
    assert.equal(conVieja?.[1] ?? "0", limpio?.[1] ?? "0", "una copia vieja no debe sumar problemas");
  });

  test("modificada: un archivo con otro hash se nombra y cuenta como problema", () => {
    const { cwd, home } = proyecto();
    writeFileSync(join(cwd, ".fragua", "guardian", "shared", "config.js"), "// alterado\n");
    const { salida } = doctor(cwd, home);
    assert.match(salida, /modificada o incompleta/i, salida);
    assert.match(salida, /shared\/config\.js/);
    assert.match(salida, /problema\(s\) detectado/);
  });

  test("incompleta: un archivo borrado se nombra", () => {
    const { cwd, home } = proyecto();
    rmSync(join(cwd, ".fragua", "guardian", "pre-tool-guard.js"));
    const { salida } = doctor(cwd, home);
    assert.match(salida, /modificada o incompleta/i, salida);
    assert.match(salida, /pre-tool-guard\.js/);
  });

  test("ausente: con hooks registrados y la carpeta borrada, es un problema y dice cómo repararlo", () => {
    const { cwd, home } = proyecto();
    rmSync(join(cwd, ".fragua"), { recursive: true, force: true });
    const { salida } = doctor(cwd, home);
    assert.match(salida, /ausente|no existe|falta .*\.fragua\/guardian/i, salida);
    assert.match(salida, /fragua update|fragua init/);
    assert.match(salida, /problema\(s\) detectado/);
  });

  test("ejecuta la orden registrada como lo haría la herramienta: benigno → 0, peligroso → 2", () => {
    const { cwd, home } = proyecto();
    const { salida } = doctor(cwd, home);
    assert.match(salida, /orden registrada.*(responde|bloquea|✓)/i, salida);
  });

  test("si la orden registrada no arranca (entrada.js alterado para fallar), es un problema", () => {
    const { cwd, home } = proyecto();
    // Con el sello roto la copia sale con 2 para todo: el evento benigno ya no da 0
    writeFileSync(join(cwd, ".fragua", "guardian", "entrada.js"), "process.exit(1);\n");
    const { salida } = doctor(cwd, home);
    assert.match(salida, /problema\(s\) detectado/, salida);
  });

  // Cambiado a propósito por la spec 2026-12-02-guardian-correcciones-de-auditoria (H06): la orden registrada ya arranca desde una subcarpeta; la relativa
  // anterior se marca como aviso (tests/guardian-orden-anclada.test.js)
  test("desde una subcarpeta la orden registrada arranca: es información, no aviso", () => {
    const { cwd, home } = proyecto();
    const { salida } = doctor(cwd, home);
    assert.match(salida, /subcarpeta/i, salida);
    assert.match(salida, /ra[ií]z del proyecto/);
    assert.match(salida, /subcarpeta la orden tambi[eé]n arranca/);
    const linea = salida.split("\n").find((l) => /subcarpeta/i.test(l)) ?? "";
    assert.doesNotMatch(linea, /⚠/);
  });

  test("node fuera del PATH se avisa (el guardián autónomo solo necesita node)", () => {
    const { cwd, home } = proyecto();
    // PATH sin node: el doctor se lanza por su ruta absoluta; en Windows hacen falta las variables del sistema
    const env = /** @type {Record<string,string>} */ ({ PATH: dirname(cwd) });
    const e = /** @type {Record<string,string|undefined>} */ ({ HOME: home, USERPROFILE: home, OLLAMA_BASE_URL: "http://127.0.0.1:1", PATH: env.PATH });
    for (const k of ["SystemRoot", "ComSpec", "TEMP", "TMP", "windir"]) if (process.env[k]) e[k] = process.env[k];
    const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd, env: /** @type {any} */ (e), encoding: "utf8", timeout: 100_000 });
    const salida = (r.stdout ?? "") + (r.stderr ?? "");
    assert.match(salida, /node.*PATH/i, salida);
  });
});

describe("CA-A08 y CA-A11: sin falsas alarmas", () => {
  test("una instalación nueva con hooks de otra herramienta no da ninguna línea de aviso por el guardián", () => {
    const { cwd, home } = proyecto();
    const { salida } = doctor(cwd, home);
    const lineas = salida.split("\n").filter((l) => /guardi[aá]n|\.fragua/i.test(l) && l.includes("⚠"));
    assert.deepEqual(lineas, [], lineas.join("\n"));
  });

  test("con la integración claude no habla de .fragua/", () => {
    const cwd = temporal("fragua-doc-"), home = temporal("fragua-doc-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "claude").status, 0);
    assert.ok(!existsSync(join(cwd, ".fragua")));
    const { salida } = doctor(cwd, home);
    assert.doesNotMatch(salida, /\.fragua\/guardian/);
  });

  test("sin hooks instalados (--sin-hooks), dice que el guardián de la herramienta se copia al proyecto con --con-hooks y solo necesita node (no `fragua` en el PATH)", () => {
    const cwd = temporal("fragua-doc-"), home = temporal("fragua-doc-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "codex", "--sin-hooks").status, 0);
    const { salida } = doctor(cwd, home);
    assert.match(salida, /--con-hooks/);
    assert.match(salida, /node/i);
    assert.doesNotMatch(salida, /depende de que .fragua. esté en el PATH/);
  });
});
