// @ts-check
/**
 * guardian-anfitrion.js — lógica común para evaluar el evento de una herramienta con el guardián de Fragua.
 *
 * La usan dos puntos de entrada, sin duplicar reglas (spec 2026-11-29-guardian-autonomo, §4.1):
 *  - `fragua guardian evaluar` / `fragua memoria registrar` (cli/comandos/guardian.js), con los scripts del paquete;
 *  - `.fragua/guardian/entrada.js` (guardian/guardian-entrada.js), con los scripts de la copia del proyecto.
 *
 * Solo importa de `node:*` y de `./shared/` (que se copian con ella): en el proyecto no hay `core/` ni `node_modules`.
 * Salida del guardián: 0 permitir, 2 bloquear (también ante JSON inválido, anfitrión desconocido o fallo del propio
 * guardián: falla cerrado). Los hooks posteriores (memoria, contexto, convenciones) no son una barrera: 1 ante un evento
 * inválido, 0 en lo demás. `evaluarYAdaptar` da a esa salida la forma que entiende la herramienta (Antigravity: JSON `deny` y 0).
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { dlqAppend } from "./shared/config.js";
import { agenteActivo, fijarVariable, raizDelProyecto } from "./shared/entorno.js";
import { ANFITRIONES_CON_HOOK, adaptarSalida, traducirEventoV2 } from "./shared/hooks-anfitrion.js";

/**
 * Script que ejecuta cada tipo de hook, dentro de `dirScripts`. `memoria`, `contexto` y `convenciones` son los hooks POSTERIORES a la
 * herramienta (spec 2026-12-03-hooks-y-guardian-neutrales): no son una barrera y nunca bloquean fuera de Claude Code.
 */
export const HOOKS = Object.freeze({ guardian: "pre-tool-guard.js", memoria: "agent-memory.js", contexto: "context-manager.js", convenciones: "post-write-conventions.js" });

/** @typedef {"guardian"|"memoria"|"contexto"|"convenciones"} CualHook */

/**
 * Ejecuta el script del guardián (o de un hook posterior) con un evento ya en la forma del contrato (v2, o v1 si es el nativo de Claude Code).
 * @param {CualHook} cual
 * @param {string} entrada evento JSON
 * @param {{ dirScripts: string, cwd?: string, env?: Record<string,string|undefined>, argumentos?: string[] }} opc  `dirScripts`: carpeta con los scripts
 * @returns {{ codigo: number, stderr: string }}
 */
export function ejecutarHook(cual, entrada, { dirScripts, cwd = process.cwd(), env = process.env, argumentos = [] }) {
  // Falla cerrado: un evento que no se puede leer no se deja pasar (CA-001-03). Los hooks posteriores no son una barrera: 1.
  try { JSON.parse(entrada); } catch {
    if (cual === "guardian") anotarBloqueo("el evento no es un JSON válido", { cwd, env, argumentos });
    return { codigo: cual === "guardian" ? 2 : 1, stderr: "Fragua detuvo esta acción: el evento no es un JSON válido (se espera el contrato de docs/contrato/evento-herramienta.md).\n" };
  }
  const script = join(dirScripts, HOOKS[cual]);
  if (!existsSync(script)) {
    if (cual === "guardian") anotarBloqueo("instalación del guardián incompleta", { cwd, env, argumentos });
    return { codigo: 2, stderr: `Fragua detuvo esta acción: falta ${HOOKS[cual]} (instalación incompleta).\n` };
  }
  // Aquí solo se mira el código de salida: el guardián no puede contestar «ask», tiene que bloquear
  if (cual === "guardian") argumentos = [...argumentos, "--sin-preguntar"];
  const agente = agenteActivo(env);
  // `CLAUDE_AGENT_NAME` solo se rellena si venía vacía: el guardián compara TODAS las identidades (T10, la más restrictiva) y
  // pisarla con la de FRAGUA_AGENTE borraría la de `--agente` o la de Claude Code.
  const r = spawnSync(process.execPath, [script, ...argumentos], { cwd, input: entrada, encoding: "utf8", timeout: 30_000, env: { ...env, ...(agente && String(env.CLAUDE_AGENT_NAME ?? "").trim() === "" ? { CLAUDE_AGENT_NAME: agente } : {}) } });
  // Falla cerrado: si el guardián no pudo ejecutarse, se bloquea
  if (r.error || r.status === null) {
    if (cual === "guardian") anotarBloqueo("el guardián no se pudo ejecutar", { cwd, env, argumentos });
    return { codigo: cual === "guardian" ? 2 : 1, stderr: `No se pudo ejecutar ${HOOKS[cual]}: ${r.error?.message ?? "terminó sin código"}\n` };
  }
  return { codigo: r.status, stderr: r.stderr ?? "" };
}

/**
 * Deja en el registro de bloqueos los que se deciden aquí, antes de llegar al guardián. Solo el motivo: nunca el evento, que no se
 * ha podido leer y podría llevar un secreto. Sin `.sdd/` no se crea nada.
 * @param {string} motivo @param {{ cwd: string, env: Record<string,string|undefined>, argumentos: string[] }} p
 */
function anotarBloqueo(motivo, { cwd, env, argumentos }) {
  const raiz = raizDelProyecto(env) || cwd;
  if (argumentos.includes("--sin-registro") || !existsSync(join(raiz, ".sdd"))) return;
  dlqAppend(raiz, { hook: "guardian-anfitrion", tool: "desconocida", input: null, error: motivo, retryable: false });
}

/**
 * Evalúa el evento que una herramienta mandó a su hook: lo traduce al contrato v2 y ejecuta el guardián (o el hook posterior)
 * por cada evento traducido; basta que uno bloquee. El evento nativo de Claude Code entra tal cual: el guardián lo lee como v1.
 * @param {{ cual: CualHook, anfitrion?: string, entrada: string, dirScripts: string, env?: Record<string,string|undefined>, cwd?: string, argumentos?: string[] }} p
 * @returns {{ codigo: number, stderr: string }}
 */
export function evaluarEvento({ cual, anfitrion = "claude", entrada, dirScripts, env = process.env, cwd = process.cwd(), argumentos = [] }) {
  const texto = entrada.trim();
  if (anfitrion === "claude") return ejecutarHook(cual, texto, { dirScripts, env, cwd, argumentos });
  // FRAGUA_ANFITRION le dice al hook de memoria que no lo lanza Claude Code (no debe escribir en el directorio de Claude)
  const envHijo = { ...env };
  fijarVariable("ANFITRION", anfitrion, envHijo);
  const opc = { dirScripts, env: envHijo, cwd, argumentos };
  // Otra herramienta: se traduce su evento al contrato; basta que uno de los eventos bloquee
  let eventos;
  try { eventos = traducirEventoV2(anfitrion, JSON.parse(texto)); } catch {
    if (cual === "guardian") anotarBloqueo("el evento de la herramienta no se puede traducir", { cwd, env, argumentos });
    return { codigo: cual === "guardian" ? 2 : 0, stderr: "El evento no es un JSON válido.\n" }; // un hook posterior nunca bloquea fuera de Claude Code
  }
  let codigo = 0;
  let stderr = "";
  for (const ev of eventos) {
    const r = ejecutarHook(cual, JSON.stringify(ev), opc);
    stderr += r.stderr;
    if (r.codigo !== 0 && codigo === 0) codigo = r.codigo;
  }
  // Los hooks posteriores solo registran y avisan: un código distinto de 0 haría que la herramienta oculte el resultado (Gemini, Codex) o reintente
  return { codigo: cual !== "guardian" ? 0 : codigo, stderr };
}

/**
 * Evalúa el evento y da a la salida la forma que entiende la herramienta (`adaptarSalida`: con Antigravity un bloqueo es JSON `deny` y
 * código 0). Es lo que usan `.fragua/guardian/entrada.js` y `fragua guardian evaluar`.
 * @param {{ cual: CualHook, anfitrion?: string, entrada: string, dirScripts: string, env?: Record<string,string|undefined>, cwd?: string, argumentos?: string[] }} p
 * @returns {{ codigo: number, stdout: string, stderr: string }}
 */
export function evaluarYAdaptar(p) {
  const r = evaluarEvento(p);
  return adaptarSalida({ anfitrion: p.anfitrion ?? "claude", cual: p.cual, codigo: r.codigo, stderr: r.stderr });
}

/** ¿Es un anfitrión que este módulo sabe traducir? (`claude` va sin traducción). */
export const esAnfitrionConocido = (/** @type {string} */ a) => a === "claude" || ANFITRIONES_CON_HOOK.includes(a);

export { ANFITRIONES_CON_HOOK };
