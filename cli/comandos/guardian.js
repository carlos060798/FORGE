// @ts-check
/**
 * guardian.js — `fragua guardian evaluar`, `fragua memoria registrar|consultar` y `fragua indice indexar|consultar`.
 *
 * Punto de entrada neutral al guardián y a la memoria de agentes (plan docs/PLAN-AGNOSTICO.md, F3):
 * leen el evento JSON (contrato en docs/contrato/evento-herramienta.md) por la entrada estándar y
 * ejecutan EXACTAMENTE los mismos scripts que los hooks de Claude Code, sin duplicar reglas.
 * La identidad del agente sale de FRAGUA_AGENTE / FORGE_AGENTE (respaldo: CLAUDE_AGENT_NAME).
 * Salida del guardián: 0 permitir, 2 bloquear (también ante JSON inválido, anfitrión desconocido o fallo del propio
 * guardián: falla cerrado), 1 solo por subcomando desconocido. La memoria no es una barrera: 1 ante uso incorrecto.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { PLUGIN_DIR } from "./comun.js";
import { ANFITRIONES_CON_HOOK, esAnfitrionConocido, evaluarEvento, ejecutarHook as ejecutarHookEn } from "../../guardian/guardian-anfitrion.js";
import { adaptarSalida } from "../../core/instalacion/hooks-anfitrion.js";
import { INTEGRACION_POR_DEFECTO } from "../../core/instalacion/herramientas-destino.js";
import { ANFITRIONES_PROBABLES } from "../../core/instalacion/prueba-guardian.js";
import { fijarVariable, raizDelProyecto, raizPorMarcas } from "../../guardian/shared/entorno.js";

/**
 * Ejecuta el script del guardián o de la memoria del PAQUETE (`guardian/`). La lógica vive en
 * guardian/guardian-anfitrion.js y la comparte `.fragua/guardian/entrada.js` (spec 2026-11-29-guardian-autonomo).
 * @param {"guardian"|"memoria"} cual
 * @param {string} entrada evento JSON
 * @param {{ cwd?: string, env?: Record<string,string|undefined> }} [opc]
 * @returns {{ codigo: number, stderr: string }}
 */
export function ejecutarHook(cual, entrada, { cwd = process.cwd(), env = process.env } = {}) {
  return ejecutarHookEn(cual, entrada, { dirScripts: join(PLUGIN_DIR, "guardian"), cwd, env });
}

/** `--anfitrion codex` y `--anfitrion=codex`; sin la opción, el de por defecto. @param {string[]} args */
function anfitrionPedido(args) {
  const i = args.findIndex((a) => a === "--anfitrion" || a.startsWith("--anfitrion="));
  if (i === -1) return INTEGRACION_POR_DEFECTO;
  return args[i].includes("=") ? args[i].slice(args[i].indexOf("=") + 1) : (args[i + 1] ?? "");
}

/** @param {string[]} args  p. ej. ["evaluar"] o ["probar", "--anfitrion", "codex"] @returns {number|Promise<number>} */
export function cmdGuardian(args) {
  const USO = "Uso: fragua guardian evaluar [--anfitrion " + ANFITRIONES_CON_HOOK.join("|") + "]   (evento JSON por la entrada estándar; 0 permite, 2 bloquea)   |   fragua guardian probar --anfitrion " + ANFITRIONES_PROBABLES.join("|");
  if (args[0] === "probar") return cmdProbar(args);
  if (args[0] !== "evaluar") { console.error(USO); return 1; }
  const anfitrion = anfitrionPedido(args);
  // Falla cerrado: un anfitrión que no se reconoce no se evalúa «sin reglas», se bloquea (CA-002-03)
  if (!esAnfitrionConocido(anfitrion)) { console.error(`Fragua detuvo esta acción: anfitrión desconocido "${anfitrion}". ${USO}`); return 2; }
  return correr("guardian", anfitrion);
}

/**
 * `fragua guardian probar --anfitrion <herramienta>` (las de ANFITRIONES_PROBABLES): envía al hook instalado un evento de `.env` y otro de
 * `rm -rf` (solo se evalúan) y exige el bloqueo en el formato de la herramienta, y que `echo hola` pase. 0 si responde así; 1 si no.
 * @param {string[]} args
 * @returns {Promise<number>}
 */
async function cmdProbar(args) {
  const anfitrion = anfitrionPedido(args);
  const { probarAnfitrion } = await import("../../core/instalacion/prueba-guardian.js");
  const r = await probarAnfitrion(anfitrion, process.cwd());
  if (r.error) { console.error(`✗ ${r.error}`); return 1; }
  for (const c of r.casos) {
    const dice = c.espera === "permite" ? (c.ok ? "permitido" : "NO permitido") : (c.ok ? "bloqueado" : "NO bloqueado");
    console.log(`${c.ok ? "✓" : "✗"} ${c.nombre}: ${dice} (${c.detalle})`);
  }
  console.log(r.ok ? `El guardián instalado para ${anfitrion} deja pasar el caso benigno y bloquea los dos peligrosos (simulación: no prueba que la herramienta cargue el hook).` : `El guardián instalado para ${anfitrion} NO responde como debe en todos los casos.`);
  return r.ok ? 0 : 1;
}

/**
 * Ejecuta un script de consulta del PAQUETE (`guardian/<archivo>`) con el directorio de trabajo del proyecto actual y sus
 * argumentos tal cual. Es la puerta neutral que usan las skills (`fragua indice …`, `fragua memoria consultar …`): ninguna
 * necesita saber dónde está el paquete ni de qué herramienta de código se llama (spec 2026-12-02-skills-conformes, R003).
 * @param {string} archivo
 * @param {string[]} args
 * @returns {number} código de salida del script
 */
function ejecutarScriptDelPaquete(archivo, args) {
  const r = spawnSync(process.execPath, [join(PLUGIN_DIR, "guardian", archivo), ...args], { cwd: process.cwd(), stdio: "inherit" });
  return r.status ?? 1;
}

/** @param {string[]} args  p. ej. ["indexar", "--dir", "src/"] o ["consultar", "--stats"] */
export function cmdIndice(args) {
  const USO = "Uso: fragua indice indexar [archivo...|--dir <carpeta>]   |   fragua indice consultar [--archivo <ruta> --tipo exports|imports | --buscar <texto> | --stats]";
  if (args[0] === "indexar") return ejecutarScriptDelPaquete("ast-indexer.js", args.slice(1));
  if (args[0] === "consultar") return ejecutarScriptDelPaquete("ast-query.js", args.slice(1));
  console.error(USO);
  return 1;
}

/** @param {string[]} args  p. ej. ["registrar"] o ["consultar", "--agente", "arquitecto"] */
export function cmdMemoria(args) {
  const USO = "Uso: fragua memoria registrar [--anfitrion " + ANFITRIONES_CON_HOOK.join("|") + "]   (evento JSON posterior a la herramienta por la entrada estándar)" +
    "\n     fragua memoria consultar --agente <nombre> [--ultimas N | --buscar <texto> | --archivo <ruta> | --stats]";
  if (args[0] === "consultar") return ejecutarScriptDelPaquete("query-memory.js", args.slice(1));
  if (args[0] !== "registrar") { console.error(USO); return 1; }
  const i = args.indexOf("--anfitrion");
  const anfitrion = i === -1 ? INTEGRACION_POR_DEFECTO : (args[i + 1] ?? "");
  if (!esAnfitrionConocido(anfitrion)) { console.error(`Anfitrión desconocido: "${anfitrion}". ${USO}`); return 1; }
  return correr("memoria", anfitrion);
}

function correr(/** @type {"guardian"|"memoria"} */ cual, anfitrion = INTEGRACION_POR_DEFECTO) {
  let entrada = "";
  try { entrada = readFileSync(0, "utf8"); } catch { /* sin entrada */ }
  // Sin variable que fije el proyecto (FRAGUA_PROYECTO o la del anfitrión), se mide desde la raíz del proyecto (el ancestro con
  // .sdd, .fragua, .claude o .git) y no desde el subdirectorio en que se lanzó la orden (spec 2026-12-01, CA-H07).
  /** @type {Record<string, string|undefined>} */
  const env = { ...process.env };
  /** @type {Record<string, string|undefined>|null} */
  let envDesdeAqui = null;
  if (raizDelProyecto(env) === null) {
    const raiz = raizPorMarcas(process.cwd());
    if (raiz !== null) {
      fijarVariable("PROYECTO", raiz, env);
      // La raíz por marcas puede ser un ancestro que no es este proyecto (un repositorio que lo contiene, una carpeta suelta con
      // marcas más arriba): medidas solo contra él, las rutas críticas de la carpeta de trabajo dejaban de serlo. El guardián
      // se evalúa además con la carpeta de trabajo como raíz, y basta que una de las dos lecturas bloquee.
      let aqui = process.cwd();
      try { aqui = realpathSync.native(aqui); } catch { /* se compara tal cual */ }
      let arriba = raiz;
      try { arriba = realpathSync.native(raiz); } catch { /* se compara tal cual */ }
      if (cual === "guardian" && aqui !== arriba) { envDesdeAqui = { ...process.env }; fijarVariable("PROYECTO", aqui, envDesdeAqui); }
    }
  }
  const dirScripts = join(PLUGIN_DIR, "guardian");
  let crudo = evaluarEvento({ cual, anfitrion, entrada, dirScripts, env });
  if (envDesdeAqui !== null && crudo.codigo === 0) crudo = evaluarEvento({ cual, anfitrion, entrada, dirScripts, env: envDesdeAqui, argumentos: ["--sin-registro"] }); // sin registro: no se crea `.sdd/` en una carpeta que no tiene marcas
  // La salida con la forma que entiende la herramienta: con Antigravity un bloqueo es JSON `deny` por stdout y código 0
  const r = adaptarSalida({ anfitrion, cual, codigo: crudo.codigo, stderr: crudo.stderr });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  return r.codigo;
}
