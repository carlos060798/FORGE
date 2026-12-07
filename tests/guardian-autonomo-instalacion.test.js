// @ts-check
/**
 * Spec 2026-11-29-guardian-autonomo (borrador; ADR-39 en propuesta), tarea T7: `init` y `update` copian el guardián al proyecto
 * y registran la orden autónoma. CA-A01 (con `init` real), CA-A07 (update atómico y migración), CA-A11 (Claude no cambia).
 * Todo con directorios temporales y un HOME falso; sin llamar a un modelo. Nada de esto está probado en una herramienta real.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { PLANTILLAS_HOOKS, ordenLegada } from "../core/instalacion/hooks-anfitrion.js";
import { forge } from "./instalacion-ayudas.js";
import { crearEnlace, noVerificado } from "./helpers-enlaces.js";

const SEIS = ["cursor", "copilot", "gemini", "codex", "windsurf", "opencode"];
const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const rutaHook = (/** @type {string} */ cwd, /** @type {string} */ a) => join(cwd, ...PLANTILLAS_HOOKS[a].ruta.split("/"));
const leer = (/** @type {string} */ ruta) => readFileSync(ruta, "utf8");
const sello = (/** @type {string} */ cwd) => JSON.parse(leer(join(cwd, ".fragua", "guardian", "SELLO.json")));

/** Orden que apunta a entrada.js dentro del JSON que escribe cada herramienta */
function ordenRegistrada(/** @type {string} */ contenido) {
  const hallada = /** @type {string[]} */ ([]);
  const recorrer = (/** @type {any} */ v) => {
    if (typeof v === "string") { if (v.includes("entrada.js") && !v.includes("--memoria")) hallada.push(v); return; }
    if (Array.isArray(v)) v.forEach(recorrer);
    else if (v && typeof v === "object") Object.values(v).forEach(recorrer);
  };
  recorrer(JSON.parse(contenido));
  return hallada[0];
}

/** Entorno sin fragua en el PATH: solo el directorio de node (y lo que Windows exige para arrancar un proceso) */
function entornoSoloNode() {
  const env = /** @type {Record<string,string>} */ ({ PATH: dirname(process.execPath) });
  for (const k of ["SystemRoot", "ComSpec", "TEMP", "TMP", "windir"]) if (process.env[k]) env[k] = /** @type {string} */ (process.env[k]);
  return env;
}
function correr(/** @type {string} */ orden, /** @type {string} */ cwd, /** @type {unknown} */ ev) {
  const r = spawnSync(orden, { shell: true, cwd, input: JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: entornoSoloNode() });
  // La orden de Codex entrega el bloqueo por la salida, con código 0 (spec 2026-12-02-guardian-correcciones-de-auditoria, D4)
  const deniega = /"permissionDecision":"deny"/.test(r.stdout ?? "");
  return { codigo: r.status === 0 && deniega ? 2 : r.status ?? -1, stderr: r.stderr ?? "" };
}
const benigno = (/** @type {string} */ host) => host === "copilot" ? { toolName: "bash", toolArgs: { command: "echo hola" } }
  : host === "cursor" ? { hook_event_name: "beforeShellExecution", command: "echo hola" }
  : host === "windsurf" ? { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command: "echo hola" } }
  : host === "gemini" ? { tool_name: "run_shell_command", tool_input: { command: "echo hola" } }
  : { tool_name: "Bash", tool_input: { command: "echo hola" } };
const peligroso = (/** @type {string} */ host) => host === "copilot" ? { toolName: "bash", toolArgs: { command: "rm -rf .claude" } }
  : host === "cursor" ? { hook_event_name: "beforeShellExecution", command: "rm -rf .claude" }
  : host === "windsurf" ? { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command: "rm -rf .claude" } }
  : host === "gemini" ? { tool_name: "run_shell_command", tool_input: { command: "rm -rf .claude" } }
  : { tool_name: "Bash", tool_input: { command: "rm -rf .claude" } };

describe("CA-A01 con init real: --con-hooks copia el guardián y registra la orden autónoma", () => {
  for (const host of SEIS) {
    test(`${host}: init --integracion ${host} --con-hooks deja .fragua/guardian/ sellado y un hook que no depende de fragua`, () => {
      const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
      const r = forge(cwd, home, "init", "--integracion", host, "--con-hooks");
      assert.equal(r.status, 0, r.salida);
      const dir = join(cwd, ".fragua", "guardian");
      assert.ok(existsSync(join(dir, "entrada.js")), "falta entrada.js");
      assert.ok(existsSync(join(dir, "pre-tool-guard.js")), "falta pre-tool-guard.js");
      const s = sello(cwd);
      assert.ok(s.anfitriones.includes(host), `el sello no nombra a ${host}`);
      assert.ok(Object.keys(s.archivos).length >= 9);
      const contenido = leer(rutaHook(cwd, host));
      assert.ok(contenido.includes(".fragua/guardian/entrada.js"), "el hook no apunta a la copia del proyecto");
      assert.ok(!/fragua guardian evaluar|fragua memoria registrar/.test(contenido), "sigue usando la orden legada");
      assert.ok(!/instalada y en el PATH/.test(r.salida), "no debe pedir `fragua` en el PATH: " + r.salida);
      assert.ok(!existsSync(join(cwd, ".fragua", "guardian.nuevo")), "queda una copia a medias");
    });
  }

  test("la orden registrada por init arranca con solo node en el PATH: 0 para lo benigno y 2 para rm -rf .claude (codex y cursor)", () => {
    for (const host of ["codex", "cursor"]) {
      const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
      assert.equal(forge(cwd, home, "init", "--integracion", host, "--con-hooks").status, 0);
      const orden = ordenRegistrada(leer(rutaHook(cwd, host)));
      assert.ok(orden, "el hook trae una orden que apunta a entrada.js");
      assert.equal(correr(orden, cwd, benigno(host)).codigo, 0, host);
      assert.equal(correr(orden, cwd, peligroso(host)).codigo, 2, host);
    }
  });

  test("con --sin-hooks no se crea .fragua/ (en Codex los hooks van por defecto desde la spec 2026-12-06), y update lo respeta", () => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "codex", "--sin-hooks").status, 0);
    assert.ok(!existsSync(join(cwd, ".fragua")));
    const g = temporal("fragua-t7-");
    assert.equal(forge(g, home, "init", "--integracion", "gemini").status, 0);
    assert.ok(!existsSync(join(g, ".fragua")), "donde no van por defecto, sin --con-hooks no se crea");
    assert.equal(forge(cwd, home, "update", "--sin-hooks").status, 0);
    assert.ok(!existsSync(join(cwd, ".fragua")));
  });

  test("dos integraciones en el mismo proyecto: el sello acumula las dos y las dos órdenes siguen válidas", () => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "cursor", "--con-hooks").status, 0);
    assert.equal(forge(cwd, home, "init", "--integracion", "gemini", "--con-hooks").status, 0);
    const s = sello(cwd);
    assert.ok(s.anfitriones.includes("cursor") && s.anfitriones.includes("gemini"), JSON.stringify(s.anfitriones));
    assert.ok(existsSync(rutaHook(cwd, "cursor")) && existsSync(rutaHook(cwd, "gemini")));
  });
});

describe("CA-A07 update: copia atómica y migración de la orden legada", () => {
  test("update reescribe la copia completa y limpia una copia a medias dejada por una interrupción", () => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "codex", "--con-hooks").status, 0);
    // Interrupción simulada: quedó .fragua/guardian.nuevo con basura y la copia buena sigue en su sitio
    mkdirSync(join(cwd, ".fragua", "guardian.nuevo"), { recursive: true });
    writeFileSync(join(cwd, ".fragua", "guardian.nuevo", "basura.js"), "x");
    writeFileSync(join(cwd, ".fragua", "guardian", "shared", "config.js"), "// alterado\n");
    const r = forge(cwd, home, "update");
    assert.equal(r.status, 0, r.salida);
    assert.ok(!existsSync(join(cwd, ".fragua", "guardian.nuevo")), "la copia a medias no debe quedar");
    assert.ok(!existsSync(join(cwd, ".fragua", "guardian.viejo")));
    const origen = readFileSync(join(import.meta.dirname, "..", "guardian", "shared", "config.js"), "utf8");
    assert.equal(leer(join(cwd, ".fragua", "guardian", "shared", "config.js")), origen, "update debe restaurar el archivo alterado");
    assert.equal(sello(cwd).anfitriones.includes("codex"), true);
  });

  for (const host of SEIS) {
    test(`${host}: un hook con la orden legada que generó Fragua se migra a la autónoma al hacer update`, () => {
      const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
      assert.equal(forge(cwd, home, "init", "--integracion", host, "--con-hooks").status, 0);
      // Se vuelve al estado de una instalación anterior: el hook con la orden legada y sin copia
      const plantilla = PLANTILLAS_HOOKS[host];
      writeFileSync(rutaHook(cwd, host), plantilla.contenido(ordenLegada(host)));
      const r = forge(cwd, home, "update");
      assert.equal(r.status, 0, r.salida);
      const contenido = leer(rutaHook(cwd, host));
      assert.ok(contenido.includes(".fragua/guardian/entrada.js"), "no se migró: " + contenido.slice(0, 200));
      assert.ok(!/fragua guardian evaluar/.test(contenido));
    });
  }

  test("un hook legado que la persona editó se actualiza en su sitio sin perder lo que añadió (fusión no destructiva)", () => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "cursor", "--con-hooks").status, 0);
    const editado = PLANTILLAS_HOOKS.cursor.contenido(ordenLegada("cursor")).replace("}", `, "propio": true }`);
    writeFileSync(rutaHook(cwd, "cursor"), editado);
    const r = forge(cwd, home, "update");
    assert.equal(r.status, 0, r.salida);
    const despues = leer(rutaHook(cwd, "cursor"));
    assert.ok(despues.includes('"propio": true'), "lo que añadió la persona se conserva");
    assert.ok(despues.includes(".fragua/guardian/entrada.js") && !despues.includes("fragua guardian evaluar"), "la orden de Fragua se actualiza, no se duplica");
  });

  test("update repetido no cambia nada (idempotente): mismo hook, mismos hashes", () => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
    assert.equal(forge(cwd, home, "init", "--integracion", "gemini", "--con-hooks").status, 0);
    const antes = leer(rutaHook(cwd, "gemini"));
    const hashes = sello(cwd).archivos;
    assert.equal(forge(cwd, home, "update").status, 0);
    assert.equal(leer(rutaHook(cwd, "gemini")), antes);
    assert.deepEqual(sello(cwd).archivos, hashes);
  });
});

describe("CA-A11: Claude no cambia, y un enlace no se sigue", () => {
  test("init con la integración claude no crea .fragua/ aunque se pida --con-hooks", () => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-");
    const r = forge(cwd, home, "init", "--integracion", "claude");
    assert.equal(r.status, 0, r.salida);
    assert.ok(!existsSync(join(cwd, ".fragua")));
    assert.ok(readdirSync(join(cwd, ".claude", "hooks")).includes("pre-tool-guard.js"));
    assert.ok(!existsSync(join(cwd, ".claude", "hooks", "guardian-entrada.js")));
  });

  test("si .fragua es un enlace, no se escribe a través de él y la instalación no dice que quedó lista", (t) => {
    const cwd = temporal("fragua-t7-"), home = temporal("fragua-t7-h-"), fuera = temporal("fragua-t7-f-");
    const e = crearEnlace(fuera, join(cwd, ".fragua"), "dir");
    if (!e.creado) return noVerificado(t, "esta plataforma no deja crear un enlace simbólico ni unión hacia una carpeta");
    const r = forge(cwd, home, "init", "--integracion", "codex", "--con-hooks");
    assert.deepEqual(readdirSync(fuera), [], "se escribió a través del enlace");
    assert.notEqual(r.status, 0, r.salida);
  });
});
