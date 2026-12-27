// @ts-check
/**
 * Verificación de cierre 2026-12-05, V2-2: en Codex, Antigravity y opencode instalados POR DEFECTO (sin `--con-hooks`, que desde b40bf017
 * ya registra el guardián) `fragua doctor` comparaba y probaba la copia `.fragua/guardian/` solo si el estado guardaba `con_hooks`, y
 * ese dato solo se guardaba con la opción explícita: con la copia alterada decía «si registras sus hooks (--con-hooks)…». Ahora la
 * decisión no depende de ese dato: siempre que exista la copia o el registro del guardián, se compara con el paquete y se dice.
 * Se prueba también con una instalación hecha por la versión anterior (sin `con_hooks` en la configuración).
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { forge, CLI } from "./instalacion-ayudas.js";
import { PERFILES } from "../core/enrutador/perfiles.js";

const SEÑALES = ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "OLLAMA_BASE_URL", "FORGE_LLM_PROVIDER", "FRAGUA_LLM_PROVIDER", "CLAUDE_AGENT_NAME", "FRAGUA_AGENTE", "FORGE_AGENTE"];
const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

/** Instala por defecto (sin --con-hooks) y devuelve la carpeta */
function instalar(/** @type {string} */ host) {
  const cwd = temporal("fragua-dpd-"), home = temporal("fragua-dpd-h-");
  const r = forge(cwd, home, "init", "--integracion", host);
  assert.equal(r.status, 0, r.salida);
  return { cwd, home };
}
function doctor(/** @type {string} */ cwd, /** @type {string} */ home) {
  const e = /** @type {Record<string,string|undefined>} */ ({ ...process.env, HOME: home, USERPROFILE: home });
  for (const v of SEÑALES) delete e[v];
  const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd, env: { ...e, OLLAMA_BASE_URL: "http://127.0.0.1:1" }, encoding: "utf8", timeout: 100_000 });
  return (r.stdout ?? "") + (r.stderr ?? "");
}
/** Lo que una versión anterior no guardaba: quita `con_hooks` de la configuración (por defecto no está, pero así queda explícito) */
function sinElDato(/** @type {string} */ cwd) {
  const ruta = join(cwd, ".sdd", "sdd.config.yaml");
  const texto = readFileSync(ruta, "utf8");
  writeFileSync(ruta, texto.replace(/^\s*con_hooks:.*\r?\n/gm, ""));
}

/** Dónde queda el registro del guardián de cada herramienta */
const REGISTRO = Object.fromEntries(["codex", "antigravity", "opencode"].map((h) => [h, String(PERFILES[h].hooks?.archivo)]));

for (const host of ["codex", "antigravity", "opencode"]) {
  describe(`${host}: instalación por defecto`, () => {
    test("copia alterada: doctor la nombra como problema y no dice «si registras sus hooks»", () => {
      const { cwd, home } = instalar(host);
      sinElDato(cwd);
      appendFileSync(join(cwd, ".fragua", "guardian", "entrada.js"), "\n// alterado\n");
      const salida = doctor(cwd, home);
      assert.match(salida, /\.fragua\/guardian\/.*(modificada o incompleta|alterados)/i, salida);
      assert.match(salida, /entrada\.js/, salida);
      assert.doesNotMatch(salida, /si registras sus hooks/, salida);
      assert.match(salida, /problema\(s\) detectado/, salida);
    });

    test("copia íntegra: doctor la compara con el paquete y prueba la orden", () => {
      const { cwd, home } = instalar(host);
      sinElDato(cwd);
      const salida = doctor(cwd, home);
      assert.match(salida, /\.fragua\/guardian\/: al d[ií]a/i, salida);
      assert.doesNotMatch(salida, /si registras sus hooks/, salida);
      assert.match(salida, /La orden registrada responde ✓|contiene la orden del guardián ✓/, salida);
    });

    test("AN-3: faltan a la vez la copia y el registro: es un problema, no una información", () => {
      const { cwd, home } = instalar(host);
      rmSync(join(cwd, ".fragua", "guardian"), { recursive: true, force: true });
      const registro = join(cwd, REGISTRO[host]);
      assert.ok(existsSync(registro), registro);
      rmSync(registro);
      const salida = doctor(cwd, home);
      assert.match(salida, /guardián: pedido en la instalación pero no está/, salida);
      assert.match(salida, /problema\(s\) detectado/, salida);
    });

    test("un archivo hermano sustituido (shared/config.js) también se nombra", () => {
      const { cwd, home } = instalar(host);
      appendFileSync(join(cwd, ".fragua", "guardian", "shared", "config.js"), "\n// alterado\n");
      const salida = doctor(cwd, home);
      assert.match(salida, /shared\/config\.js/, salida);
    });
  });
}

describe("sin guardián instalado, doctor sigue diciendo cómo pedirlo", () => {
  test("codex con --sin-hooks: ni copia ni registro", () => {
    const cwd = temporal("fragua-dpd-"), home = temporal("fragua-dpd-h-");
    const r = forge(cwd, home, "init", "--integracion", "codex", "--sin-hooks");
    assert.equal(r.status, 0, r.salida);
    const salida = doctor(cwd, home);
    assert.match(salida, /Guardián de Codex CLI: .*\.fragua\/guardian/, salida);
    assert.doesNotMatch(salida, /modificada o incompleta|pedido en la instalación/, salida);
    rmSync(cwd, { recursive: true, force: true });
  });
});
