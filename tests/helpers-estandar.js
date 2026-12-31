// @ts-check
/**
 * Utilidades de las pruebas del estándar (estandar-agentico.test.js, S1–S13; estandar-ingenieria.test.js, I1–I8).
 *
 * Convención de resultados, para que nada salga verde sin estarlo:
 *   - prueba normal: el repositorio lo cumple hoy;
 *   - `todo`: NO lo cumple; la aserción se ejecuta (y falla) sin tumbar la suite, y el motivo va escrito;
 *   - `skip`: no se puede comprobar sin modelo, sin red o sin una persona.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
export const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

/** El entorno tal como llegó, antes de que una prueba lo cambie. */
const ENTORNO = { ...process.env };

/** Archivos bajo `rel` (rutas relativas con "/"), sin node_modules. @param {string} rel @returns {string[]} */
export function archivos(rel) {
  return readdirSync(join(RAIZ, rel), { withFileTypes: true }).flatMap((e) => {
    if (e.name === "node_modules") return [];
    const r = `${rel}/${e.name}`;
    return e.isDirectory() ? archivos(r) : [r];
  });
}

/** Cabecera (frontmatter) de un Markdown. @param {string} ruta */
export const cabecera = (ruta) => /^---\n([\s\S]*?)\n---/.exec(leer(ruta))?.[1] ?? "";

/**
 * Ejecuta pruebas ya existentes y exige que pasen: el control se da por cumplido con su prueba de verdad, no con su nombre.
 * @param {...string} nombres  archivos de tests/
 */
export function exigirPruebas(...nombres) {
  // Sin la FRAGUA_HOME que ponga quien llama (contrato-publico falla con ella), pero con el estado de la persona apartado
  const casa = temporal("fragua-estandar-casa-");
  const env = { ...ENTORNO, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, APPDATA: casa, XDG_STATE_HOME: casa, XDG_DATA_HOME: casa };
  delete env.NODE_TEST_CONTEXT; // si no, el hijo informa al padre en binario y su código de salida no sirve
  const r = spawnSync(process.execPath, ["--test", ...nombres.map((n) => join("tests", n))], { cwd: RAIZ, env, encoding: "utf8", timeout: 600_000 });
  assert.equal(r.status, 0, `${nombres.join(", ")}:\n${(r.stdout ?? "").slice(-3000)}${(r.stderr ?? "").slice(-1000)}`);
}

/**
 * Lanza el guardián como lo lanza la herramienta, sin la identidad de agente que traiga la sesión que corre la prueba.
 * @param {string} proyecto @param {object} evento @param {Record<string,string>} [extra]
 */
export function guardian(proyecto, evento, extra = {}) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(FRAGUA|FORGE)_(AGENTE|EDITAR_GUARDIAN)$|^CLAUDE_AGENT_NAME$/i.test(k)) delete env[k];
  const r = spawnSync(process.execPath, [join(RAIZ, "guardian", "pre-tool-guard.js")], {
    cwd: proyecto, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: { ...env, CLAUDE_PROJECT_DIR: proyecto, ...extra },
  });
  return r.status;
}

/** @param {string} command */
export const terminal = (command) => ({ tool_name: "Bash", tool_input: { command } });
