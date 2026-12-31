// @ts-check
/**
 * guardian-entrada.js — fuente de `.fragua/guardian/entrada.js`, el punto de entrada del guardián autónomo.
 *
 * Spec 2026-11-29-guardian-autonomo (borrador; ADR-39 en propuesta), tarea T5, y spec 2026-12-03-hooks-y-guardian-neutrales (borrador).
 * Los hooks de Cursor, Copilot, Gemini CLI, Codex, Antigravity, Windsurf y opencode ejecutan (la orden registrada la localiza subiendo
 * desde la carpeta de la sesión; spec 2026-12-02-guardian-correcciones-de-auditoria):
 *
 *   node .fragua/guardian/entrada.js --anfitrion <x> [--memoria | --contexto | --convenciones] [--agente <nombre>] [--salida-json]
 *
 * Solo necesita `node`: ni `fragua` en el PATH ni `node_modules`. Lee el evento de la herramienta por la entrada estándar, lo
 * traduce al contrato y ejecuta el MISMO `pre-tool-guard.js` que Claude Code (`guardian/guardian-anfitrion.js` es la lógica
 * común con `fragua guardian evaluar`). Sin modo es el guardián (antes de la herramienta); `--memoria`, `--contexto` y `--convenciones`
 * son los hooks POSTERIORES (agent-memory.js, context-manager.js, post-write-conventions.js): avisan y registran, nunca bloquean.
 *
 * Salida (adaptador de salida, `adaptarSalida` de `shared/hooks-anfitrion.js`; la semántica de cada herramienta se declara en su perfil):
 *  - la mayoría de las herramientas: 0 permitir, 2 bloquear (motivo por stderr);
 *  - Antigravity: registra y IGNORA un código distinto de 0 (falla abierto), así que un bloqueo es `{"decision":"deny","reason":…}` por la
 *    salida estándar y código 0; un permiso es `{"decision":"allow"}`. NINGÚN camino de bloqueo de este archivo sale con 1 ni con 2 para él;
 *  - con `--salida-json` (la orden registrada de Codex, que en Windows pierde el código 2): un bloqueo es
 *    `hookSpecificOutput.permissionDecision: "deny"` con código 0.
 *
 * Falla cerrado en lo que este archivo controla: si falta un módulo de la copia, si el sello no coincide o si algo lanza, bloquea (con 2,
 * o con el JSON `deny` donde ese es el modo de bloquear) y dice que se ejecute `fragua update`. Por eso este archivo importa SOLO `node:*`
 * de forma estática y carga el resto con `import()` dentro de un `try`: una copia a medias no puede hacer que `node` salga con 1 (que
 * Gemini, Codex, Windsurf y Antigravity tratan como «dejar pasar»). Como la copia dañada puede incluir el propio adaptador de salida,
 * este archivo lleva un mínimo de emergencia (`ANFITRIONES_JSON_DENY`), que una prueba compara con el perfil. Una copia vieja pero
 * íntegra funciona: bloquear por antigüedad pondría al equipo contra un guardián que sí protege. Los hooks posteriores no son una
 * barrera: con la copia dañada avisan y salen con 0.
 *
 * Lo que NO puede hacer: si este archivo no existe o `node` no arranca, no hay nada que decidir. Eso lo cubren `doctor` y,
 * donde la herramienta lo permite, el envoltorio de la orden (`|| exit 2`; no aplica a Antigravity).
 */
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const USO = "Uso: node .fragua/guardian/entrada.js --anfitrion <cursor|copilot|gemini|codex|antigravity|windsurf|opencode> [--memoria|--contexto|--convenciones] [--agente <nombre>] [--salida-json]   (evento JSON por la entrada estándar; 0 permite, 2 bloquea; Antigravity y --salida-json: JSON deny y 0)";

/**
 * Anfitriones cuyo bloqueo es un JSON `deny` con código 0 (mínimo de emergencia para cuando la copia no puede cargar el adaptador de
 * salida). La fuente es `perfil.hooks.bloqueo === "json-deny"` de core/enrutador/perfiles.js; una prueba comprueba que no se separen.
 */
const ANFITRIONES_JSON_DENY = ["antigravity"];

/** Anfitriones cuya orden puede pedir `--salida-json` (mismo mínimo de emergencia; la fuente es `perfil.hooks.bloqueoPorSalida`). */
const ANFITRIONES_CON_SALIDA_JSON = ["codex"];

/** Flag de cada hook posterior → su nombre. */
const MODOS_POSTERIORES = { "--memoria": "memoria", "--contexto": "contexto", "--convenciones": "convenciones" };

/**
 * @param {string[]} argv  argumentos después del script
 * @returns {{ anfitrion: string, cual: string, agente: string|null, salidaJson: boolean, error: string|null }}
 */
function leerArgumentos(argv) {
  let anfitrion = "claude"; let cual = "guardian"; /** @type {string|null} */ let agente = null; /** @type {string|null} */ let error = null;
  let salidaJson = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--anfitrion") { anfitrion = argv[++i] ?? ""; }
    else if (a === "--salida-json") { salidaJson = true; }
    else if (Object.hasOwn(MODOS_POSTERIORES, a)) {
      const modo = /** @type {Record<string, string>} */ (MODOS_POSTERIORES)[a];
      if (cual !== "guardian" && cual !== modo) error = "solo se admite un modo posterior (--memoria, --contexto o --convenciones)";
      cual = modo;
    }
    else if (a === "--agente") { agente = argv[++i] ?? ""; if (agente === "") error = "--agente necesita un nombre"; }
    else { error = `argumento desconocido: ${a}`; }
  }
  return { anfitrion, cual, agente, salidaJson, error };
}

/**
 * Salida mínima, sin cargar nada de la copia: lo mismo que `adaptarSalida` para los anfitriones de JSON `deny` y para el resto.
 * @param {string} anfitrion @param {string} cual @param {number} codigo @param {string} texto @param {boolean} salidaJson
 * @returns {{ codigo: number, stdout: string, stderr: string }}
 */
function salidaDeEmergencia(anfitrion, cual, codigo, texto, salidaJson) {
  const json = ANFITRIONES_JSON_DENY.includes(anfitrion);
  if (cual !== "guardian") return { codigo: json || codigo === 2 ? 0 : codigo, stdout: json ? "{}\n" : "", stderr: texto };
  if (!json && salidaJson && codigo !== 0 && ANFITRIONES_CON_SALIDA_JSON.includes(anfitrion)) {
    const permissionDecisionReason = texto.trim() || "Fragua detuvo esta acción.";
    return { codigo: 0, stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason } }) + "\n", stderr: texto };
  }
  if (!json) return { codigo, stdout: "", stderr: texto };
  if (codigo === 0) return { codigo: 0, stdout: JSON.stringify({ decision: "allow" }) + "\n", stderr: texto };
  return { codigo: 0, stdout: JSON.stringify({ decision: "deny", reason: texto.trim() || "Fragua detuvo esta acción." }) + "\n", stderr: texto };
}

/**
 * La salida que entiende la herramienta: la del adaptador de la copia si carga y conoce el anfitrión, y si no la de emergencia.
 * @param {{ anfitrion: string, salidaJson: boolean }} args @param {string} cual @param {number} codigo @param {string} texto
 */
async function adaptar({ anfitrion, salidaJson }, cual, codigo, texto) {
  try {
    const m = await import("./shared/hooks-anfitrion.js");
    const r = m.adaptarSalida({ anfitrion, cual, codigo, stderr: texto, salidaJson });
    if (r && typeof r.codigo === "number" && typeof r.stdout === "string") return r;
  } catch { /* copia dañada o anfitrión que no conoce: la de emergencia */ }
  return salidaDeEmergencia(anfitrion, cual, codigo, texto, salidaJson);
}

/** @param {{ codigo: number, stdout: string, stderr: string }} r  escribe la salida entera antes de terminar el proceso */
function escribirYSalir(r) {
  const fin = () => process.exit(r.codigo);
  const err = () => (r.stderr ? process.stderr.write(r.stderr.endsWith("\n") ? r.stderr : r.stderr + "\n", fin) : fin());
  if (r.stdout) process.stdout.write(r.stdout, err); else err();
}

/** @param {{ anfitrion: string, salidaJson: boolean }} args @param {string} cual @param {number} codigo @param {string} mensaje */
async function terminar(args, cual, codigo, mensaje) {
  escribirYSalir(await adaptar(args, cual, codigo, mensaje));
}

/**
 * Línea de registro de un bloqueo decidido aquí, antes de llegar al guardián. Se escribe sin cargar nada de la copia (puede ser lo
 * dañado) y solo con un texto fijo, nunca el evento. Sin `.sdd/` no se crea nada; no se escribe a través de una unión o un enlace.
 * Un simulacro (`guardian probar`, `doctor`) va aparte. Si algo falla se omite: el bloqueo no depende del registro.
 * @param {string} raiz @param {string} motivo
 */
function anotarBloqueo(raiz, motivo) {
  try {
    const sdd = join(raiz, ".sdd");
    if (!existsSync(sdd) || lstatSync(sdd).isSymbolicLink()) return;
    const carpeta = join(sdd, "observabilidad");
    mkdirSync(carpeta, { recursive: true });
    if (lstatSync(carpeta).isSymbolicLink()) return;
    const simulacro = (process.env.FRAGUA_SIMULACRO ?? process.env.FORGE_SIMULACRO) === "1";
    const archivo = join(carpeta, simulacro ? "dlq-simulacros.jsonl" : "dlq.jsonl");
    const previo = lstatSync(archivo, { throwIfNoEntry: false });
    if (previo && (previo.isSymbolicLink() || previo.nlink > 1)) return;
    appendFileSync(archivo, JSON.stringify({ ts: new Date().toISOString(), hook: "guardian-entrada", tool: "desconocida", input: null, error: motivo, retryable: false }) + "\n");
  } catch { /* sin registro */ }
}

/** ¿Es `carpeta` la raíz o está dentro de ella? */
function dentroDe(/** @type {string} */ raiz, /** @type {string} */ carpeta) {
  const r = relative(raiz, carpeta);
  return r === "" || (r !== ".." && !r.startsWith(`..${sep}`) && !isAbsolute(r));
}

/** Ruta con enlaces resueltos, o tal como viene si no se puede */
function rutaReal(/** @type {string} */ ruta) {
  try { return realpathSync.native(ruta); } catch { return ruta; }
}

async function main() {
  const dir = dirname(fileURLToPath(import.meta.url));
  const args = leerArgumentos(process.argv.slice(2));
  const cual = args.cual;
  const guardian = cual === "guardian";
  // La raíz de ESTA copia (`<proyecto>/.fragua/guardian/`), para anotar los bloqueos que se deciden aquí
  const anotar = (/** @type {string} */ motivo) => { if (guardian) anotarBloqueo(resolve(dir, "..", ".."), motivo); };
  const bloquea = (/** @type {string} */ motivo, /** @type {string} */ registro) => {
    anotar(registro);
    return guardian
      ? terminar(args, cual, 2, `Fragua detuvo esta acción: ${motivo}`)
      // Un hook posterior nunca bloquea: un 2 haría que la herramienta oculte el resultado (Gemini, Codex) o reintente
      : terminar(args, cual, 0, `Fragua (${cual}): ${motivo}`);
  };

  try {
    if (args.error !== null) { anotar("la orden registrada del guardián trae argumentos que no entiende"); return await terminar(args, cual, guardian ? 2 : 1, `Fragua detuvo esta acción: ${args.error}. ${USO}`); }

    // 1. La copia está entera y es la que se instaló (el sello). Una copia vieja pero íntegra funciona.
    const { verificarCopia } = await import("./shared/sello-guardian.js");
    const v = verificarCopia(dir);
    if (v.estado !== "al-dia" && v.estado !== "vieja") {
      return await bloquea(`el guardián instalado en .fragua/guardian está incompleto o modificado (${v.motivo}). Ejecuta \`fragua update\` para reinstalarlo.`, "copia del guardián incompleta o modificada");
    }

    // 2. Lo que se evalúa
    const { esAnfitrionConocido, evaluarEvento } = await import("./guardian-anfitrion.js");
    if (!esAnfitrionConocido(args.anfitrion)) { anotar("anfitrión desconocido"); return await terminar(args, cual, guardian ? 2 : 1, `Fragua detuvo esta acción: anfitrión desconocido "${args.anfitrion}". ${USO}`); }

    // 3. La raíz del proyecto sale de DÓNDE ESTÁ este archivo (`<proyecto>/.fragua/guardian/`), no del directorio de trabajo
    //    ni del entorno: así las rutas críticas se miden contra el proyecto aunque el hook se lance desde otra carpeta.
    const raiz = realpathSync.native(resolve(dir, "..", ".."));
    // La carpeta de la sesión: las rutas relativas de la acción son suyas (la orden arranca desde una subcarpeta)
    const sesion = rutaReal(process.cwd());
    /** @type {Record<string, string|undefined>} */
    const env = { ...process.env };
    let aviso = "";
    for (const clave of ["FRAGUA_PROYECTO", "FORGE_PROYECTO", "CLAUDE_PROJECT_DIR"]) {
      const valor = env[clave];
      if (!valor) continue;
      // Una subcarpeta del proyecto no es una discrepancia (Gemini CLI pone ahí la carpeta de la sesión)
      if (!dentroDe(raiz, rutaReal(valor))) { aviso = `Fragua: ${clave} (${valor}) no es la carpeta de esta copia del guardián (${raiz}); se mide contra la de la copia.\n`; break; }
    }
    env.CLAUDE_PROJECT_DIR = raiz;
    // La raíz neutra tampoco puede apartar al guardián de su propio proyecto: se fija igual y se quita la forma antigua
    // (si no, FRAGUA_PROYECTO y FORGE_PROYECTO discreparían y se ignorarían las dos).
    const { fijarVariable } = await import("./shared/entorno.js");
    fijarVariable("PROYECTO", raiz, env);
    // La identidad del agente con `--agente` (spec 2026-12-06, Fase 2): entra como identidad neutral (FRAGUA_AGENTE) solo si el
    // entorno no trae ya FRAGUA_AGENTE ni FORGE_AGENTE, y SIEMPRE además en FRAGUA_AGENTE_ARGUMENTO, que el guardián suma a las
    // demás fuentes. Ninguna identidad declarada se pisa: T10 (D4, propuesta) compara todas y rige la más restrictiva.
    if (args.agente !== null) {
      const { leerVariableRestrictiva } = await import("./shared/entorno.js");
      // Ante conflicto entre las dos formas se toma "declarada" (no se pisa): lo más cerrado.
      const yaDeclarada = String(leerVariableRestrictiva("AGENTE", env, "conflicto") ?? "").trim() !== "";
      fijarVariable("AGENTE_ARGUMENTO", args.agente, env);
      if (!yaDeclarada) fijarVariable("AGENTE", args.agente, env);
    }

    let entrada = "";
    try { entrada = readFileSync(0, "utf8"); } catch { /* sin entrada: el JSON vacío se rechaza más abajo */ }
    const evaluar = (/** @type {string} */ cwd) => evaluarEvento({ cual: /** @type {any} */ (cual), anfitrion: args.anfitrion, entrada, dirScripts: dir, env, cwd });
    let r = evaluar(raiz);
    // Desde una subcarpeta el guardián mide además las rutas relativas desde ella: basta que una de las dos lecturas bloquee
    // (CA-003-04). Los hooks posteriores solo corren desde la raíz, donde está `.sdd/`.
    if (guardian && r.codigo === 0 && sesion !== raiz && dentroDe(raiz, sesion)) r = evaluar(sesion);
    return await terminar(args, cual, r.codigo, aviso + r.stderr);
  } catch (e) {
    // Cualquier fallo inesperado (un módulo que no carga, FRAGUA_AGENTE y FORGE_AGENTE en conflicto…) cierra
    return await bloquea(`el guardián de .fragua/guardian no pudo evaluar el evento: ${e instanceof Error ? e.message : String(e)}. Si la copia está dañada, ejecuta \`fragua update\`.`, "el guardián no pudo evaluar el evento");
  }
}

await main();
