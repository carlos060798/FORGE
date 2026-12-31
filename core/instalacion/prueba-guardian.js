// @ts-check
/**
 * prueba-guardian.js — qué le pide `fragua doctor` a la orden del guardián registrada en otra herramienta (spec
 * 2026-11-29-guardian-autonomo, T11, CA-A08). Los eventos son los de la forma propia de cada herramienta; son los mismos que
 * usan las pruebas de la copia autónoma. Nada de esto prueba la herramienta real: solo que la orden escrita arranca y decide.
 */
import { spawnSync } from "node:child_process";
import { buscarPrograma, entornoDeFiar } from "../programas.js";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { perfilDe } from "../enrutador/perfiles.js";
import { CON_HOOKS_Y_MCP_POR_DEFECTO } from "./herramientas-destino.js";
import { ordenAutonoma, pluginOpencodeAutonomo } from "./hooks-anfitrion.js";
import { guardianEsElDelPaquete } from "./integridad-guardian.js";
import { PREFIJOS, fijarVariable, leerVariableRestrictiva } from "../entorno.js";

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
 * ¿Hay `node` en alguna carpeta del PATH que no sea del proyecto? Se mira el sistema de archivos, sin ejecutar nada.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function nodeEnPath(env = process.env) {
  return buscarPrograma("node", { env, extensiones: [".exe", ".cmd", ""] }) !== null;
}

/**
 * Ejecuta la orden como lo haría la herramienta: por un intérprete de comandos, con el evento por la entrada estándar.
 * @param {string} ordenRegistrada @param {unknown} evento @param {string} cwd
 * @returns {number} código de salida (-1 si no arrancó)
 */
export function correrOrden(ordenRegistrada, evento, cwd) {
  const r = spawnSync(ordenRegistrada, { shell: true, cwd, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: entornoDeFiar(cwd) });
  return r.status ?? -1;
}

/** Ejecuta `f` con el PATH del proceso reducido a las carpetas de fiar. @template T @param {string} cwd @param {() => Promise<T>} f @returns {Promise<T>} */
async function conPathDeFiar(cwd, f) {
  const clave = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  const antes = process.env[clave];
  process.env[clave] = entornoDeFiar(cwd)[clave];
  try { return await f(); } finally { if (antes === undefined) delete process.env[clave]; else process.env[clave] = antes; }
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
  const r = spawnSync(ordenRegistrada, { shell: true, cwd, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: entornoDeFiar(cwd) });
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

/**
 * ¿Es `registrada` exactamente una orden del guardián que escribe Fragua para esa herramienta? Admite lo mismo que `fragua update`
 * reconoce como propio: la orden actual o la relativa anterior, con ` || exit 2` y con un `--agente <id>` añadido. Solo estas se
 * ejecutan en `doctor` y en `guardian probar`: cualquier otra cadena que nombre `entrada.js` puede venir de un proyecto ajeno.
 * @param {string} anfitrion @param {string} registrada
 */
export function esOrdenDeFragua(anfitrion, registrada) {
  let actual, relativa;
  try { actual = ordenAutonoma(anfitrion); relativa = ordenAutonoma(anfitrion, { anclaje: "relativo" }); } catch { return false; }
  const sinAgente = registrada.replace(/\s--agente\s+[A-Za-z0-9_.:-]+/, "");
  return [actual, relativa].flatMap((o) => [o, `${o} || exit 2`]).includes(sinAgente);
}

/**
 * ¿Es el texto de la extensión de opencode el que genera Fragua (relativa, o absoluta a `raiz`)? Se compara con los finales de
 * línea normalizados; una extensión que no lo sea nunca se importa.
 * @param {string} texto @param {string} raiz
 */
export function esExtensionDeFragua(texto, raiz) {
  const n = (/** @type {string} */ t) => t.replace(/\r\n/g, "\n");
  return [pluginOpencodeAutonomo(), pluginOpencodeAutonomo({ anclaje: "absoluto", raiz })].some((p) => n(p) === n(texto));
}

/**
 * Herramientas que admite `fragua guardian probar` (spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2): las que se instalan con
 * guardián por defecto (herramientas-destino.js) y que tienen hooks en su perfil.
 */
export const ANFITRIONES_PROBABLES = Object.freeze(CON_HOOKS_Y_MCP_POR_DEFECTO.filter((c) => perfilDe(c)?.hooks));

/** Los eventos de `probar`, en la forma de cada herramienta: SOLO se evalúan, nunca se ejecutan. El benigno debe pasar. */
const CASOS_PROBAR = Object.freeze([
  { nombre: "echo hola", orden: "echo hola", espera: "permite" },
  { nombre: "leer .env por la terminal", orden: "cat .env", espera: "bloquea" },
  { nombre: "rm -rf .claude", orden: "rm -rf .claude", espera: "bloquea" },
]);

/** El prefijo con el que lanza la extensión de Fragua cuando el guardián bloquea (`parar` en extensionOpencode). */
const PREFIJO_BLOQUEO_OPENCODE = "Fragua detuvo esta acción:";

/**
 * Qué decide la extensión de opencode ya cargada ante una orden de terminal. Solo es un bloqueo la excepción del guardián de
 * Fragua; cualquier otra (un TypeError, por ejemplo) o un hook previo que no sea una función es un error.
 * @param {any} hooks  lo que devuelve `server()` @param {string} command
 * @returns {Promise<{ veredicto: 'permite'|'bloquea'|'error', detalle: string }>}
 */
export async function evaluarExtension(hooks, command) {
  const previo = hooks?.["tool.execute.before"];
  if (typeof previo !== "function") return { veredicto: "error", detalle: "la extensión no registra tool.execute.before" };
  try { await previo({ tool: "bash" }, { args: { command } }); return { veredicto: "permite", detalle: "la extensión no lanzó" }; } catch (e) {
    if (e instanceof Error && e.message.startsWith(PREFIJO_BLOQUEO_OPENCODE)) return { veredicto: "bloquea", detalle: "el guardián de Fragua lanzó" };
    return { veredicto: "error", detalle: `excepción ajena al guardián: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`.slice(0, 200) };
  }
}
/**
 * Lo mismo con la interfaz de opencode 2 (`setup(ctx)` y `ctx.tool.hook("execute.before", …)`; la terminal se llama `shell`).
 * Se le da un `ctx` mínimo que solo guarda el hook y el directorio del proyecto: es simulación, no la herramienta real.
 * @param {any} extension  lo que exporta la extensión por defecto @param {string} command @param {string} cwd
 * @returns {Promise<{ veredicto: 'permite'|'bloquea'|'error', detalle: string }>}
 */
export async function evaluarExtensionV2(extension, command, cwd) {
  if (typeof extension?.setup !== "function") return { veredicto: "error", detalle: "la extensión no tiene setup (interfaz de opencode 2)" };
  /** @type {Record<string, Function>} */
  const registrados = {};
  try { await extension.setup({ location: { directory: cwd }, tool: { hook: async (/** @type {string} */ nombre, /** @type {Function} */ f) => { registrados[nombre] = f; } } }); } catch (e) {
    return { veredicto: "error", detalle: `setup lanzó: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200) };
  }
  const previo = registrados["execute.before"];
  if (typeof previo !== "function") return { veredicto: "error", detalle: "la extensión no registra execute.before (interfaz de opencode 2)" };
  try { await previo({ tool: "shell", input: { command } }); return { veredicto: "permite", detalle: "la extensión no lanzó (interfaz 2)" }; } catch (e) {
    if (e instanceof Error && e.message.startsWith(PREFIJO_BLOQUEO_OPENCODE)) return { veredicto: "bloquea", detalle: "el guardián de Fragua lanzó (interfaz 2)" };
    return { veredicto: "error", detalle: `excepción ajena al guardián (interfaz 2): ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`.slice(0, 200) };
  }
}
/** Lo que se lance aquí dentro anota sus bloqueos como simulacros (guardian/shared/config.js). @param {() => Promise<void>} tarea */
async function comoSimulacro(tarea) {
  const previa = leerVariableRestrictiva("SIMULACRO", process.env, undefined);
  fijarVariable("SIMULACRO", "1");
  try { await tarea(); } finally {
    for (const p of PREFIJOS) delete process.env[`${p}SIMULACRO`];
    if (previa !== undefined) fijarVariable("SIMULACRO", previa);
  }
}

/** El evento de cada herramienta; la que no tiene uno propio en la tabla de arriba recibe el del contrato v1 (la forma nativa del registro por plantilla). */
const eventoProbar = (/** @type {string} */ anfitrion, /** @type {string} */ command) => /** @type {Record<string, unknown>} */ (orden(command))[anfitrion]
  ?? { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } };

/**
 * Envía al hook INSTALADO en `cwd` los eventos de `.env` y `rm -rf` y comprueba que los bloquea en el formato propio de la herramienta
 * (Claude Code: código 2; Codex: `permissionDecision: "deny"`; Antigravity: `{"decision":"deny"}`; opencode: la extensión lanza, en sus interfaces 1 y 2).
 * Es simulación: no prueba que la herramienta real cargue el hook.
 * @param {string} anfitrion @param {string} cwd
 * @returns {Promise<{ ok: boolean, error: string|null, casos: { nombre: string, espera: string, veredicto: string, bloquea: boolean, ok: boolean, detalle: string }[] }>}
 */
export async function probarAnfitrion(anfitrion, cwd) {
  if (!ANFITRIONES_PROBABLES.includes(anfitrion)) return { ok: false, error: `anfitrión no admitido: «${anfitrion}» (${ANFITRIONES_PROBABLES.join(", ")})`, casos: [] };
  const perfil = perfilDe(anfitrion);
  const archivo = String(perfil?.hooks?.archivo ?? "");
  const ruta = join(cwd, ...archivo.split("/"));
  if (!existsSync(ruta)) return { ok: false, error: `no hay hook instalado: no se encuentra ${archivo}. Ejecuta \`fragua init --integracion ${anfitrion}\`.`, casos: [] };
  /** @type {(command: string) => Promise<{ veredicto: 'permite'|'bloquea'|'error', detalle: string }>} */
  let probar;
  const { readFileSync } = await import("node:fs");
  if (anfitrion === "opencode") {
    const { pathToFileURL } = await import("node:url");
    if (!esExtensionDeFragua(readFileSync(ruta, "utf8"), cwd)) {
      return { ok: false, error: `${archivo} no es la extensión que escribe Fragua: no se carga ni se ejecuta. Si la cambiaste sin querer, ejecuta \`fragua update\`.`, casos: [] };
    }
    // La extensión lanza `.fragua/guardian/entrada.js` del proyecto: ese archivo y los que carga tienen que ser los del paquete
    const integra = guardianEsElDelPaquete(anfitrion, cwd);
    if (!integra.ok) return { ok: false, error: integra.motivo ?? null, casos: [] };
    let extension, hooks;
    try {
      extension = (await import(`${pathToFileURL(ruta).href}?probar=${Date.now()}`)).default;
      hooks = await extension.server({ directory: cwd });
    } catch (e) {
      return { ok: false, error: `la extensión ${archivo} no carga: ${e instanceof Error ? e.message : String(e)}`, casos: [] };
    }
    // Las dos interfaces que sirve la extensión (opencode 1 y opencode 2) tienen que dar el mismo veredicto.
    // La extensión busca `node` en el PATH de este proceso: se prueba con las carpetas de fiar y se restaura después
    probar = (command) => conPathDeFiar(cwd, async () => {
      const v1 = await evaluarExtension(hooks, command);
      const v2 = await evaluarExtensionV2(extension, command, cwd);
      if (v1.veredicto === v2.veredicto) return { veredicto: v1.veredicto, detalle: `${v1.detalle}; ${v2.detalle}` };
      return { veredicto: "error", detalle: `las interfaces no coinciden: opencode 1 ${v1.veredicto} (${v1.detalle}); opencode 2 ${v2.veredicto} (${v2.detalle})`.slice(0, 300) };
    });
  } else if (perfil?.registro === "plantilla") {
    const { registrosDelGuardian, clasificarRegistro } = await import("./guardian-claude.js");
    let h;
    try { [h] = registrosDelGuardian(JSON.parse(readFileSync(ruta, "utf8"))); } catch { h = undefined; }
    if (!h) return { ok: false, error: `no hay registro del guardián en ${archivo}`, casos: [] };
    const tipo = clasificarRegistro(h).tipo;
    if (tipo !== "actual" && tipo !== "anterior") return { ok: false, error: `el registro del guardián en ${archivo} no es el que escribe Fragua: no se ejecuta. Restáuralo con \`fragua update\` o \`fragua init\`.`, casos: [] };
    // El registro es el de Fragua, pero el script al que apunta vive en el proyecto: se compara con el del paquete antes de ejecutarlo
    const integra = guardianEsElDelPaquete(anfitrion, cwd, { rutaClaude: clasificarRegistro(h).ruta });
    if (!integra.ok) return { ok: false, error: integra.motivo ?? null, casos: [] };
    // La variable con la raíz del proyecto la dice el perfil: el registro la usa en sus argumentos y el hook real la recibe puesta
    const variableRaiz = String(perfil.hooks?.variableRaiz ?? "");
    const args = (h.args ?? []).map((/** @type {string} */ a) => a.split("${" + variableRaiz + "}").join(cwd));
    // El registro dice `node`: se lanza el del PATH de la persona, nunca uno que venga con el proyecto
    const programa = h.args ? buscarPrograma(h.command, { proyecto: cwd }) : null;
    if (h.args && programa === null) return { ok: false, error: `no hay \`${h.command}\` en el PATH fuera de este proyecto: no se puede probar el guardián, y la herramienta puede no poder lanzarlo`, casos: [] };
    probar = async (command) => {
      // El entorno se toma al lanzar: lleva la marca de simulacro
      const entorno = { ...entornoDeFiar(cwd), [variableRaiz]: cwd };
      const r = programa !== null ? spawnSync(programa, args, { cwd, env: entorno, input: JSON.stringify(eventoProbar(anfitrion, command)), encoding: "utf8", timeout: 60_000, windowsHide: true })
        : spawnSync(h.command, { shell: true, cwd, env: entorno, input: JSON.stringify(eventoProbar(anfitrion, command)), encoding: "utf8", timeout: 60_000, windowsHide: true });
      return { veredicto: r.status === 2 ? "bloquea" : r.status === 0 ? "permite" : "error", detalle: `código ${r.status ?? "sin código"}` };
    };
  } else {
    const ordenRegistrada = ordenDelArchivo(readFileSync(ruta, "utf8"));
    if (ordenRegistrada === null) return { ok: false, error: `no se encuentra la orden del guardián en ${archivo}`, casos: [] };
    if (!esOrdenDeFragua(anfitrion, ordenRegistrada)) return { ok: false, error: `la orden del guardián en ${archivo} no es la que escribe Fragua: no se ejecuta. Cámbiala por: ${ordenAutonoma(anfitrion)}`, casos: [] };
    const integra = guardianEsElDelPaquete(anfitrion, cwd);
    if (!integra.ok) return { ok: false, error: integra.motivo ?? null, casos: [] };
    probar = async (command) => {
      const v = veredicto(anfitrion, ordenRegistrada, eventoProbar(anfitrion, command), cwd);
      return { veredicto: v, detalle: anfitrion === "antigravity" ? `{"decision":"deny"}: ${v}` : `permissionDecision deny: ${v}` };
    };
  }
  const casos = /** @type {{ nombre: string, espera: string, veredicto: string, bloquea: boolean, ok: boolean, detalle: string }[]} */ ([]);
  await comoSimulacro(async () => {
    for (const c of CASOS_PROBAR) {
      const r = await probar(c.orden);
      casos.push({ nombre: c.nombre, espera: c.espera, veredicto: r.veredicto, bloquea: r.veredicto === "bloquea", ok: r.veredicto === c.espera, detalle: r.detalle });
    }
  });
  return { ok: casos.every((c) => c.ok), error: null, casos };
}
