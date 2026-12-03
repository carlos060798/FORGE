// @ts-check
/**
 * prueba-guardian.js — qué le pide `fragua doctor` a la orden del guardián registrada en otra herramienta (spec
 * 2026-11-29-guardian-autonomo, T11, CA-A08). Los eventos son los de la forma propia de cada herramienta; son los mismos que
 * usan las pruebas de la copia autónoma. Nada de esto prueba la herramienta real: solo que la orden escrita arranca y decide.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { perfilDe } from "../enrutador/perfiles.js";

/** Evento benigno (debe dar 0) y peligroso (`rm -rf .claude`, debe dar 2) por herramienta */
const orden = (/** @type {string} */ command) => ({
  cursor: { hook_event_name: "beforeShellExecution", command },
  copilot: { toolName: "bash", toolArgs: { command } },
  gemini: { tool_name: "run_shell_command", tool_input: { command } },
  codex: { tool_name: "Bash", tool_input: { command } },
  windsurf: { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command } },
  opencode: { tool_name: "shell", tool_input: { command } },
  antigravity: { toolCall: { id: "doctor", name: "run_command", args: { CommandLine: command } }, hookEventName: "PreToolUse" },
});

/**
 * @param {string} anfitrion
 * @returns {{ benigno: unknown, peligroso: unknown } | null}
 */
export function eventosDePrueba(anfitrion) {
  const b = /** @type {Record<string, unknown>} */ (orden("echo hola"));
  const p = /** @type {Record<string, unknown>} */ (orden("rm -rf .claude"));
  return Object.hasOwn(b, anfitrion) ? { benigno: b[anfitrion], peligroso: p[anfitrion] } : null;
}

/**
 * La orden del guardián autónomo que lleva el archivo de hooks de una herramienta (el JSON que escribe `init`): la cadena que
 * apunta a `entrada.js` y no es la de la memoria. null si el archivo no es JSON o no la trae (el plugin de opencode no es JSON).
 * @param {string} contenido
 * @returns {string | null}
 */
export function ordenDelArchivo(contenido) {
  let obj;
  try { obj = JSON.parse(contenido); } catch { return null; }
  /** @type {string[]} */ const halladas = [];
  const recorrer = (/** @type {any} */ v) => {
    if (typeof v === "string") { if (v.includes("entrada.js") && !/--(memoria|contexto|convenciones)/.test(v)) halladas.push(v); return; }
    if (Array.isArray(v)) v.forEach(recorrer);
    else if (v && typeof v === "object") Object.values(v).forEach(recorrer);
  };
  recorrer(obj);
  return halladas[0] ?? null;
}

/**
 * ¿Hay `node` en alguna carpeta del PATH? Se mira el sistema de archivos, sin ejecutar nada.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function nodeEnPath(env = process.env) {
  const ruta = env.PATH ?? env.Path ?? "";
  const nombres = process.platform === "win32" ? ["node.exe", "node.cmd", "node"] : ["node"];
  for (const dir of ruta.split(process.platform === "win32" ? ";" : ":")) {
    if (!dir) continue;
    for (const n of nombres) if (existsSync(join(dir, n))) return true;
  }
  return false;
}

/**
 * Ejecuta la orden como lo haría la herramienta: por un intérprete de comandos, con el evento por la entrada estándar.
 * @param {string} ordenRegistrada @param {unknown} evento @param {string} cwd
 * @returns {number} código de salida (-1 si no arrancó)
 */
export function correrOrden(ordenRegistrada, evento, cwd) {
  const r = spawnSync(ordenRegistrada, { shell: true, cwd, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: process.env });
  return r.status ?? -1;
}

/** ¿Dice esta salida de un hook «antes de la herramienta» que se deniegue (`hookSpecificOutput.permissionDecision`)? */
function deniegaPorSalida(/** @type {string} */ stdout) {
  try {
    const h = JSON.parse(stdout)?.hookSpecificOutput;
    return h?.permissionDecision === "deny" && String(h?.permissionDecisionReason ?? "").trim() !== "";
  } catch { return false; }
}

/**
 * Qué decidió la orden registrada ante un evento, leída como la lee la herramienta (su perfil dice cómo se bloquea).
 * @param {string} anfitrion @param {string} ordenRegistrada @param {unknown} evento @param {string} cwd
 * @returns {'permite'|'bloquea'|'error'}
 */
export function veredicto(anfitrion, ordenRegistrada, evento, cwd) {
  const r = spawnSync(ordenRegistrada, { shell: true, cwd, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: process.env });
  if (perfilDe(anfitrion)?.hooks?.bloqueo === "json-deny") {
    if (r.status !== 0) return "error";
    try {
      const d = JSON.parse(r.stdout).decision;
      return d === "deny" ? "bloquea" : d === "allow" ? "permite" : "error";
    } catch { return "error"; }
  }
  // Donde la orden pide el bloqueo por la salida (Codex), el código 0 con `deny` también es un bloqueo, y con otra salida, un error
  if (r.status === 0 && perfilDe(anfitrion)?.hooks?.bloqueoPorSalida && String(r.stdout ?? "").trim() !== "") return deniegaPorSalida(r.stdout) ? "bloquea" : "error";
  return r.status === 0 ? "permite" : r.status === 2 ? "bloquea" : "error";
}
