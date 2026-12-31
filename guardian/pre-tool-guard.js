#!/usr/bin/env node
/**
 * pre-tool-guard.js — El guardián de Fragua: el hook «antes de usar una herramienta» de cada herramienta de código
 *
 * Bloquea operaciones destructivas o fuera del proyecto antes de que se ejecuten. Lo lanzan el registro de la herramienta
 * (`.claude/settings.json` o el plugin) y `guardian-anfitrion.js` con el evento de las demás ya traducido al contrato.
 *
 * Es una RED DE SEGURIDAD, no un límite: la defensa principal son las denegaciones y el aislamiento de la herramienta
 * (SECURITY.md). Falla CERRADO: si no puede leer el evento o no puede cargar sus módulos, bloquea.
 *
 * Protocolo:
 *   - Lee el evento JSON desde stdin
 *   - Exit 0  → permitir
 *   - Exit 2  → bloquear (el motivo va por stderr; `guardian-anfitrion.js` y `entrada.js` le dan la forma de cada herramienta)
 *
 * Opciones que solo pone `plugin-hook.js`: `--plugin` (protege además los archivos del plugin cuando vive fuera del proyecto) y
 * `--sin-registro` (no anota bloqueos ni auditoría: ya lo hace el guardián que registra el proyecto, o no hay `.sdd/`). Ninguna
 * cambia qué se bloquea salvo para AÑADIR.
 *
 * Spec 2026-11-06-guardian-endurecido (informe SEGURIDAD-CIBER C-01 a C-07, C-13).
 */

import { createInterface } from "node:readline";
import { existsSync, mkdirSync, appendFileSync, readdirSync, readFileSync, realpathSync, lstatSync, readlinkSync, writeFileSync } from "node:fs";
import { join, resolve, dirname, basename, relative, isAbsolute } from "node:path";
import { hostname, homedir } from "node:os";
import { fileURLToPath } from "node:url";

const DEL_PLUGIN = process.argv.includes("--plugin");
const SIN_REGISTRO = process.argv.includes("--sin-registro");

/** Salida de emergencia: sin módulos no hay análisis, y sin análisis no se deja pasar nada. */
function fallarCerrado(motivo) {
  try { process.stderr.write(`Fragua detuvo esta acción: el guardián no pudo evaluarla (${motivo}).\n`); } catch { /* nada más que hacer */ }
  if (!SIN_REGISTRO) anotarSinModulos();
  process.exit(2);
}

/**
 * Registro de `fallarCerrado`, sin los módulos del guardián (pueden ser lo que falta o lo anterior) y antes de saber la raíz con
 * ellos. Solo un texto fijo. Sin `.sdd/` no se crea nada; no se escribe a través de una unión o un enlace; si algo falla se omite.
 */
function anotarSinModulos() {
  try {
    const raiz = String(process.env.CLAUDE_PROJECT_DIR ?? "").trim() || raizPorUbicacion() || process.cwd();
    const sdd = join(raiz, ".sdd");
    if (!existsSync(sdd) || lstatSync(sdd).isSymbolicLink()) return;
    const carpeta = join(sdd, "observabilidad");
    mkdirSync(carpeta, { recursive: true });
    if (lstatSync(carpeta).isSymbolicLink()) return;
    const simulacro = (process.env.FRAGUA_SIMULACRO ?? process.env.FORGE_SIMULACRO) === "1";
    const archivo = join(carpeta, simulacro ? "dlq-simulacros.jsonl" : "dlq.jsonl");
    const previo = lstatSync(archivo, { throwIfNoEntry: false });
    if (previo && (previo.isSymbolicLink() || previo.nlink > 1)) return;
    appendFileSync(archivo, JSON.stringify({ ts: new Date().toISOString(), hook: "pre-tool-guard", tool: "desconocida", input: null, error: "el guardián no pudo evaluar la acción", retryable: false }) + "\n");
  } catch { /* sin registro */ }
}

/** @type {any} */
let M;
try {
  M = {
    ...(await import("./shared/protegidos.js")),
    ...(await import("./shared/guardian-reglas.js")),
    ...(await import("./shared/contrato.js")),
    ...(await import("./shared/config.js")),
    ...(await import("./shared/entorno.js")),
    ...(await import("./shared/escritura-confinada.js")),
    ...(await import("./shared/permiso-subir.js")),
  };
} catch (e) {
  fallarCerrado(`faltan o no cargan sus módulos: ${String(/** @type {any} */ (e)?.message ?? e).slice(0, 160)}`);
}
const { AGENTES_SOLO_LECTURA, agenteActivo, clasificarConfiguracionProtegida, esConfiguracionProtegida, evaluarComando, esRutaCriticaDelGuardian, esSecreto, motivoDestinoProtegido,
  globTocaSecretos, motivoEscrituraDeEstado, motivoParcheSobreEstado, leerVariableRestrictiva, raizDelProyecto, leerForgeConfig, leerNivelEjecucion, dlqAppend,
  normalizarNombreAgente, motivoSoloLectura, esLecturaSensible, buscarSecretoEnTexto, PATRONES_DE_SECRETO, identidadesDelAgente, agenteDelEvento, eventoDelContrato,
  aRutaDeWindows, esRutaCriticaOContenedora, esConfiguracionPersonalDeHerramienta, motivoReemplazoDeEstado, esArchivoPersonalDeArranque,
  camposDeHerramienta, motivoServidoresDeclarados, esConfiguracionDelMotor, textoResultante, motivoCambioDeProteccion, motivoParcheSobreProteccion, MARCA_DE_ESTADO,
  motivoDecisionDePersona, esCredencialPorNombre, anadirConfinado, subidaDeRama, permiteSubir, textoSinDatosCitados, motivoBorradoDeDatos } = M;

/**
 * E1-05 (P5): ¿es `.sdd/estado.json`? Comparado normalizado (minúsculas, `..` resueltos, sin punto o espacio final ni flujo
 * `::$DATA`): en Windows `.sdd/estado.json.` es el mismo archivo. Con un shared/ anterior a la función, se normaliza aquí.
 * @param {string} rel
 */
const esElEstadoDelProyecto = typeof M.esEstadoDelProyecto === "function" ? M.esEstadoDelProyecto : (/** @type {string} */ rel) => {
  /** @type {string[]} */ const segs = [];
  for (const s of String(rel).replace(/\\/g, "/").toLowerCase().split("/").map((x) => x.replace(/:.*$/s, "").replace(/[ .]+$/, "") || x)) {
    if (s === "" || s === ".") continue;
    if (s === ".." && segs.length > 0 && segs[segs.length - 1] !== "..") segs.pop(); else segs.push(s);
  }
  return segs.join("/") === ".sdd/estado.json";
};

// Un shared/ instalado antes de estas funciones dejaría sin efecto la protección de Grep o el anclaje al proyecto: falla cerrado
if (typeof globTocaSecretos !== 'function' || typeof motivoEscrituraDeEstado !== 'function' || typeof raizDelProyecto !== 'function' || typeof identidadesDelAgente !== 'function' || typeof agenteDelEvento !== 'function' || typeof eventoDelContrato !== 'function' || typeof motivoParcheSobreEstado !== 'function' || typeof leerVariableRestrictiva !== 'function') fallarCerrado('shared/ está desactualizado respecto al hook; ejecuta "fragua update"');
// Lo mismo para las reglas del endurecimiento (spec 2026-11-29-guardian-endurecimiento): sin ellas no hay lista blanca, ni lectura sensible, ni patrones comunes
if (typeof normalizarNombreAgente !== 'function' || typeof motivoSoloLectura !== 'function' || typeof esLecturaSensible !== 'function' || typeof buscarSecretoEnTexto !== 'function' || !Array.isArray(PATRONES_DE_SECRETO)) fallarCerrado('shared/guardian-reglas.js es anterior al endurecimiento del guardián; ejecuta "fragua update"');
// Y para las rutas de Windows (Git Bash, UNC) y los comodines (spec 2026-11-30-guardian-endurecimiento-windows)
if (typeof aRutaDeWindows !== 'function' || typeof esRutaCriticaOContenedora !== 'function') fallarCerrado('shared/guardian-reglas.js es anterior al endurecimiento para Windows; ejecuta "fragua update"');
// Y para la configuración personal de las herramientas y el reemplazo del estado (spec 2026-12-04-guardian-cierre-de-seguridad)
if (typeof esConfiguracionPersonalDeHerramienta !== 'function' || typeof motivoReemplazoDeEstado !== 'function') fallarCerrado('shared/guardian-reglas.js es anterior al cierre de seguridad del 2026-12-04; ejecuta "fragua update"');
// Y para los archivos que arrancan la sesión y las herramientas externas (spec 2026-12-04-guardian-escapes-y-otras-ordenes)
if (typeof esArchivoPersonalDeArranque !== 'function' || typeof camposDeHerramienta !== 'function' || typeof motivoServidoresDeclarados !== 'function') fallarCerrado('shared/guardian-reglas.js es anterior a las reglas de escapes, archivos de arranque y herramientas externas; ejecuta "fragua update"');
// Y para la protección que no se baja: la configuración del proyecto y la carpeta de estado de la persona (ADR-66)
if (typeof esConfiguracionDelMotor !== 'function' || typeof textoResultante !== 'function' || typeof motivoCambioDeProteccion !== 'function' || typeof motivoParcheSobreProteccion !== 'function' || typeof MARCA_DE_ESTADO !== 'string') fallarCerrado('shared/guardian-reglas.js es anterior a la protección de la configuración y del estado de usuario; ejecuta "fragua update"');

// Y para la decisión de la persona al subir, publicar y desplegar, y los nombres de archivo de credenciales
if (typeof motivoDecisionDePersona !== 'function' || typeof esCredencialPorNombre !== 'function') fallarCerrado('shared/guardian-reglas.js es anterior a las reglas de credenciales y de publicación; ejecuta "fragua update"');

// Y para lo que borra datos (spec 2026-12-29-guardian-borrado-de-datos)
if (typeof motivoBorradoDeDatos !== 'function') fallarCerrado('shared/guardian-reglas.js es anterior a las reglas de borrado de datos; ejecuta "fragua update"');

/**
 * Carpeta del proyecto: la que da el anfitrión (CLAUDE_PROJECT_DIR) o, si no la da, el directorio de trabajo. Las rutas
 * críticas, el nivel de ejecución y el registro se miden contra ella, no contra la carpeta desde la que se lanzó la herramienta.
 */
/**
 * Si el hook está instalado en `<proyecto>/.claude/hooks/` o en `<proyecto>/.fragua/guardian/`, la raíz es el proyecto donde está, no el
 * directorio de trabajo de quien lo lanza (CA-W05, H8 del barrido V1). null si corre desde otra carpeta (el código fuente del paquete).
 */
function raizPorUbicacion() {
  try {
    const dir = dirname(fileURLToPath(import.meta.url));
    const padre = dirname(dir);
    if (basename(dir) === "hooks" && basename(padre) === ".claude") return dirname(padre);
    if (basename(dir) === "guardian" && basename(padre) === ".fragua") return dirname(padre);
  } catch { /* sin ubicación: se usa el entorno o el directorio de trabajo */ }
  return null;
}

const RAIZ = resolve(raizDelProyecto() ?? raizPorUbicacion() ?? process.cwd());

const FORGE_CONFIG = leerForgeConfig(RAIZ);

const rl = createInterface({ input: process.stdin, terminal: false });
let raw = "";
rl.on("line", (l) => (raw += l + "\n"));
rl.on("close", () => {
  try { main(raw.trim()); } catch (e) { fallarCerrado(`error interno: ${String(/** @type {any} */ (e)?.message ?? e).slice(0, 160)}`); }
});

// ── Helper: bloquear con DLQ ─────────────────────────────────────────────────

/**
 * Escribe el motivo en stderr, registra en DLQ y sale con código 2.
 * @param {string} mensaje  — texto visible para el usuario
 * @param {{ tool?: string, input?: unknown, hook?: string }} meta
 */
function bloquear(mensaje, meta = {}) {
  process.stderr.write(mensaje + "\n");
  if (!SIN_REGISTRO) dlqAppend(RAIZ, {
    hook: meta.hook ?? "pre-tool-guard",
    tool: meta.tool ?? "unknown",
    input: meta.input ?? null,
    error: redactarSecretos(mensaje).slice(0, 300),
    retryable: false,
  });
  process.exit(2);
}

// ── Rutas REALES (hallazgo N3, ADR-38) ───────────────────────────────────────
// Una unión de Windows (`mklink /J`) o un enlace simbólico dentro del proyecto que apunte a `.claude` hace que
// `src/junc/settings.json` sea, de verdad, `.claude/settings.json`. Por eso las rutas se miden con la carpeta real de la parte
// que ya existe, contra la carpeta real del proyecto (los dos lados se normalizan igual: nombres 8.3, mayúsculas, uniones).

const MAX_ENLACES = 20;
let avisoDeRutaDado = false;
/** Avisa una sola vez de que una ruta no se pudo resolver y se usa su forma textual (menos fiable). */
function avisarRutaTextual(motivo) {
  if (avisoDeRutaDado) return;
  avisoDeRutaDado = true;
  try { process.stderr.write(`⚠️  [pre-tool-guard] no se pudo resolver la ruta real (${motivo}): se usa la ruta tal como viene.\n`); } catch { /* sin stderr */ }
}

/**
 * Ruta absoluta con los enlaces resueltos: sube por `dirname` hasta la carpeta existente más cercana, la resuelve con
 * `realpathSync.native` y le vuelve a añadir lo que aún no existe. Un enlace colgante (cuyo destino no existe todavía) se sigue
 * con `readlink`, porque escribir a través de él crea el destino. Si algo falla, devuelve la ruta textual.
 * @param {string} absoluta  @param {number} [vueltas]
 */
function rutaReal(absoluta, vueltas = 0) {
  if (vueltas > MAX_ENLACES) { avisarRutaTextual('demasiados enlaces encadenados'); return absoluta; }
  const resto = [];
  let actual = absoluta;
  for (;;) {
    try {
      return resto.length === 0 ? realpathSync.native(actual) : join(realpathSync.native(actual), ...resto.reverse());
    } catch (e) {
      const codigo = /** @type {any} */ (e)?.code;
      if (codigo !== "ENOENT" && codigo !== "ENOTDIR") { avisarRutaTextual(String(codigo ?? /** @type {any} */ (e)?.message ?? e).slice(0, 60)); return absoluta; }
      // ¿Es un enlace colgante? Se sigue su destino, que aún no existe pero será el archivo que se cree
      try {
        if (lstatSync(actual).isSymbolicLink()) {
          const destino = resolve(dirname(actual), readlinkSync(actual));
          return rutaReal(resto.length === 0 ? destino : join(destino, ...resto.reverse()), vueltas + 1);
        }
      } catch { /* no existe ni como enlace: se sube */ }
      const padre = dirname(actual);
      if (padre === actual) return absoluta;
      resto.push(basename(actual));
      actual = padre;
    }
  }
}

/** Carpeta real del proyecto: se calcula una vez; si no se puede, la textual (con aviso). */
const RAIZ_REAL = (() => {
  try { return realpathSync.native(RAIZ); } catch (e) { avisarRutaTextual(`proyecto: ${String(/** @type {any} */ (e)?.code ?? e).slice(0, 60)}`); return RAIZ; }
})();

/** Directorio de trabajo de la herramienta, si el evento lo trae (absoluto): las rutas relativas y los `cd` se miden desde él */
let cwdDelEvento = null;
const NOMBRE_DEL_EQUIPO = (() => { try { return hostname(); } catch { return ""; } })();

/** Carpeta personal del usuario (la real), o null si no se puede saber: contra ella se mide la configuración personal de las herramientas (S-04) */
const CASA = (() => { try { const c = homedir(); return c ? c : null; } catch { return null; } })();
/** `~/x` y `~\x` son la carpeta personal (la shell lo expande; una herramienta de escritura puede no hacerlo, y entonces no se pierde nada) */
const enCasa = (/** @type {string} */ ruta) => (CASA !== null && /^~[\\/]/.test(ruta) ? join(CASA, ruta.slice(2)) : ruta);

/** Ruta absoluta y real de `ruta` (relativa al cwd del evento o al cwd real, o absoluta). En Windows entiende `/c/…` y `\\localhost\c$\…`. */
const absolutaReal = (/** @type {unknown} */ ruta) => rutaReal(resolve(cwdDelEvento ?? process.cwd(), aRutaDeWindows(enCasa(String(ruta)), { equipo: NOMBRE_DEL_EQUIPO })));

// ── La carpeta de estado de la persona (spec 2026-12-05-proteccion-que-no-se-baja, ADR-66) ───────────────────
// Las mismas raíces que core/estado-usuario.js, calculadas aquí porque la copia instalada del guardián solo lleva shared/.
const RAICES_DE_ESTADO = (() => {
  /** @type {{ ruta: string, solo: boolean }[]}  `solo`: cuenta esa ruta exacta, no lo de dentro */
  const raices = [];
  const anadir = (/** @type {string} */ ruta, solo = false) => raices.push({ ruta, solo });
  const datos = String(process.env.LOCALAPPDATA ?? "").trim();
  const bases = [datos !== "" && isAbsolute(datos) ? datos : null, CASA !== null ? join(CASA, "AppData", "Local") : null];
  for (const base of bases) if (base !== null) for (const n of ["fragua", "forge"]) anadir(join(base, n));
  if (CASA !== null) for (const n of [".fragua", ".forge"]) { anadir(join(CASA, n, "integraciones")); anadir(join(CASA, n, "copias")); anadir(join(CASA, n, "persona.json")); anadir(join(CASA, n), true); }
  for (const variable of ["FRAGUA_HOME", "FORGE_HOME"]) {
    const dada = String(process.env[variable] ?? "").trim();
    if (dada === "") continue;
    anadir(join(resolve(dada), "integraciones"));
    anadir(join(resolve(dada), "copias"));
    anadir(join(resolve(dada), "persona.json"));
    anadir(resolve(dada), true);
  }
  // Un proyecto que viviera dentro de una de ellas no quedaría entero protegido
  return raices.map((r) => ({ ...r, ruta: rutaReal(r.ruta) })).filter((r) => r.solo || !contieneRuta(r.ruta, RAIZ_REAL));
})();

/** @param {string} carpeta @param {string} ruta */
function contieneRuta(carpeta, ruta) {
  const r = relative(carpeta, ruta);
  return r === "" || (r !== ".." && !/^\.\.[\\/]/.test(r) && !isAbsolute(r));
}

/** La ruta con la marca de la carpeta de estado, o null si no cae en ella. @param {string} absolutaYReal */
function enEstadoDeUsuario(absolutaYReal) {
  for (const raiz of RAICES_DE_ESTADO) {
    const r = relative(raiz.ruta, absolutaYReal);
    if (r !== "" && (raiz.solo || !contieneRuta(raiz.ruta, absolutaYReal))) continue;
    return [MARCA_DE_ESTADO, "fragua", basename(raiz.ruta), ...r.split(/[\\/]/).filter(Boolean)].join("/");
  }
  return null;
}

/** Ruta relativa al proyecto y con `/`, sea relativa o absoluta, de aquí o de fuera. Una ruta relativa se resuelve desde el cwd real; los enlaces, por su destino. */
function relativoAlProyecto(ruta) {
  const rel = relativoTalComoViene(ruta);
  // Fuera de Windows la barra invertida no separa carpetas: `src\junc\settings.json` es un solo nombre y la ruta por un enlace hacia
  // `.claude` no se veía. Una herramienta puede normalizarla antes de escribir, así que se mide también con barras normales y, si esa
  // forma es crítica, un secreto o configuración protegida, manda ella. En Windows las dos formas ya son la misma ruta.
  if (process.platform !== "win32" && String(ruta).includes("\\")) {
    const normal = relativoTalComoViene(String(ruta).replace(/\\/g, "/"));
    if (normal !== "" && (esRutaCriticaOContenedora(normal) || esSecreto(normal) || esLecturaSensible(normal) || esConfiguracionProtegida(normal))) return normal;
  }
  return rel;
}

/** @param {unknown} ruta */
function relativoTalComoViene(ruta) {
  // Antes que nada: lo que cae de verdad en la carpeta de estado de la persona se nombra con su marca (ADR-66)
  const estado = enEstadoDeUsuario(absolutaReal(ruta));
  if (estado !== null) return estado;
  const rel = relative(RAIZ_REAL, absolutaReal(ruta)).replace(/\\/g, "/");
  // CA-W05: una ruta RELATIVA que sube con `..` y cae fuera del proyecto (`../../.claude/settings.json`) puede ser, desde el directorio de
  // trabajo de la herramienta (que el hook no siempre conoce), una ruta crítica de este proyecto: si el resto lo es, se mide como tal
  const dada = aRutaDeWindows(String(ruta), { equipo: NOMBRE_DEL_EQUIPO });
  if (!isAbsolute(dada) && /^(\.\.[\\/])+/.test(dada) && (rel === ".." || rel.startsWith("../") || isAbsolute(rel))) {
    const resto = dada.replace(/\\/g, "/").replace(/^(\.\.\/)+/, "");
    if (esRutaCriticaOContenedora(resto) || esSecreto(resto) || esLecturaSensible(resto)) return resto;
  }
  // S-04 (spec 2026-12-04-guardian-cierre-de-seguridad): fuera del proyecto, la configuración personal de una herramienta de código
  // (`~/.claude/settings.json`, `~/.codex/config.toml`, sus hooks, agentes, comandos y skills) se mide como la del proyecto
  if (CASA !== null) {
    const casaReal = rutaReal(CASA);
    const fuera = rel === ".." || rel.startsWith("../") || isAbsolute(rel);
    const enLaCasa = relative(casaReal, absolutaReal(ruta)).replace(/\\/g, "/");
    if (enLaCasa !== "" && enLaCasa !== ".." && !enLaCasa.startsWith("../") && !isAbsolute(enLaCasa)) {
      if (fuera && esConfiguracionPersonalDeHerramienta(enLaCasa)) return enLaCasa;
      // CA-004-02: lo que arranca la sesión de la persona se mide como `~/…` (también si el proyecto es su propia carpeta personal)
      if ((fuera || relative(casaReal, RAIZ_REAL) === "") && esArchivoPersonalDeArranque(`~/${enLaCasa}`)) return `~/${enLaCasa}`;
    }
  }
  return rel;
}

/** ¿Cae fuera del proyecto? (`relative` en vez de `startsWith`: `C:\proyecto-malo` no es hijo de `C:\proyecto`) */
function fueraDelProyecto(ruta) {
  const rel = relative(RAIZ_REAL, absolutaReal(ruta));
  return rel === ".." || rel.startsWith(".." + "\\") || rel.startsWith("../") || isAbsolute(rel);
}

// ── El propio plugin (spec 2026-12-02-guardian-correcciones-de-auditoria, CA-001-06) ─────────────────────────
// Instalado como plugin, el guardián vive FUERA del proyecto y las rutas críticas no lo cubren. Si el proyecto y el plugin no se
// contienen (no se está desarrollando el plugin), sus carpetas del guardián no las escribe ni las borra el agente.
const PLUGIN_REAL = rutaReal(resolve(dirname(fileURLToPath(import.meta.url)), ".."));
const contiene = (/** @type {string} */ carpeta, /** @type {string} */ ruta) => {
  const r = relative(carpeta, ruta);
  return r === "" || (r !== ".." && !/^\.\.[\\/]/.test(r) && !isAbsolute(r));
};
const CARPETAS_DEL_PLUGIN = !DEL_PLUGIN || contiene(PLUGIN_REAL, RAIZ_REAL) || contiene(RAIZ_REAL, PLUGIN_REAL)
  ? []
  : ["guardian", "core", "hooks", ".claude-plugin"].map((c) => join(PLUGIN_REAL, c));
/** @param {string} absolutaYReal */
const esDelPlugin = (absolutaYReal) => CARPETAS_DEL_PLUGIN.some((c) => contiene(c, absolutaYReal));

// ── Comandos prohibidos — segunda línea: el análisis por argv (shared/guardian-reglas.js) es la primera ──
const PROHIBIDOS = [
  // Eliminación masiva
  /rm\s+-rf?\s+\/(?!\w)/,           // rm -rf /  (raíz)
  /rm\s+-rf?\s+~(?:\s|$)/,          // rm -rf ~
  /rm\s+-rf?\s+\.\s*$/,             // rm -rf .  (cwd)
  /rm\s+-rf?\s+\.\./,               // rm -rf ..
  /Remove-Item\s+.*-Recurse.*-Force\s+[/\\]/, // PowerShell rm raíz

  // Git destructivo remoto
  /git\s+push\s+.*--force(?!-with-lease)/,   // push --force (no --force-with-lease)
  /git\s+push\s+-f\b/,
  /git\s+push\s+\w+\s+:\w+/,        // git push origin :rama (borrar rama remota)

  // Git destructivo local irreversible
  /git\s+reset\s+--hard/,
  /git\s+clean\s+.*-[xf]{1,3}d/,
  /git\s+reflog\s+expire/,
  /git\s+gc\s+.*--prune=now/,

  // Base de datos o esquema enteros; el resto de borrados de datos los juzga `motivoBorradoDeDatos`
  /DROP\s+DATABASE\b/i,
  /DROP\s+SCHEMA\b/i,

  // Credenciales en git config
  /git\s+config\s+.*password/i,
  /git\s+config\s+.*credential.*store/i,

  // Operaciones fuera del workspace — acceso a rutas de sistema
  /rm\s+.*\/etc\//,
  /rm\s+.*\/usr\//,
  /rm\s+.*\/bin\//,
  /rm\s+.*C:\\Windows\\/i,
  /rm\s+.*C:\\Program Files\\/i,

  // Permisos inseguros
  /chmod\s+777\b/,                             // chmod 777 (todos los permisos)
  /chmod\s+-R\s+777\b/,                        // chmod -R 777 (recursivo)
];

// ── Operaciones que requieren confirmación explícita (avisan; NO cortan el resto de comprobaciones) ──
const ADVERTENCIAS = [
  { re: /git\s+push\b/,              msg: "git push — sube código al remoto" },
  { re: /git\s+merge\b/,             msg: "git merge — modifica historial" },
  { re: /git\s+rebase\b/,            msg: "git rebase — reescribe historial" },
  { re: /git\s+reset\b/,             msg: "git reset — descarta cambios" },
  { re: /git\s+branch\s+-D\b/,       msg: "git branch -D — borra rama local" },
  { re: /npm\s+publish\b/,           msg: "npm publish — publica al registro público" },
  { re: /terraform\s+apply\b/,       msg: "terraform apply — modifica infraestructura real" },
  { re: /terraform\s+destroy\b/,     msg: "terraform destroy — destruye infraestructura" },
  { re: /kubectl\s+delete\b/,        msg: "kubectl delete — elimina recursos de k8s" },
  { re: /helm\s+uninstall\b/,        msg: "helm uninstall — elimina release de k8s" },
];

// ── Patrones de secrets hardcodeados ──────────────────────────────────────
// La lista vive en la fuente única de reglas (PATRONES_DE_SECRETO, shared/guardian-reglas.js): el hook ya no tiene copia propia.

// ── Cómo hacerlo bien (spec 2026-12-28-beta4-tanda-4, CA-003-01) ──
// La primera que casa con el motivo; la última vale para todo lo demás. No invita a repetir la orden de otra forma para colarla
const REESCRITURAS = [
  [/^DROP\s/i, "se perdería la base de datos o el esquema entero, con todas sus tablas. Haz antes una copia, o usa una migración que conserve los datos; si de verdad hay que borrarlo, lo ejecuta la persona en su terminal."],
  [/--nota/, "di a la persona qué dato falta y dale la orden para que la escriba ella: fragua resume --nota \"<dato>\"."],
  [/aceptar/, "usa --decision continuar o --decision abortar; aceptar lo ejecuta la persona en su terminal."],
  [/cambio de carpeta/, "escribe el destino con una ruta literal (sin variables) o desde la carpeta del proyecto, sin cambiar antes de carpeta."],
  [/sustitución|comilla invertida/, "escribe el nombre del archivo tal cual; para buscar un texto que lleve $( ) o comillas invertidas, ponlo entre comillas simples en grep o rg."],
  [/secreto|credencial|clave|entorno|variable/i, "usa .env.example para saber qué variables hacen falta y pásalas por el entorno, sin leerlas ni mostrarlas."],
  [/push|espejo|forzad/i, "usa la forma que no pierde trabajo (sin --force, git revert en lugar de reset) o pide a la persona que la ejecute."],
  [/borrado|borra|find que/, "borra solo una carpeta concreta de dentro del proyecto, nombrada entera y sin comodines al principio (por ejemplo, rm -rf dist)."],
  [/intérprete/, "para leer usa cat, grep o la herramienta de lectura; para cambiar un archivo del proyecto, la herramienta de edición."],
  [/guardián|configuración|estado|spec_aprobado/, "no toques esos archivos: di a la persona qué cambio hace falta y que lo haga ella; la etapa avanza con fragua step."],
  [/force|forzad|push|reset|clean|reflog|historial|rama/i, "usa la forma que no pierde trabajo (sin --force, git revert en lugar de reset) o pide a la persona que la ejecute."],
  [/./, "di a la persona qué necesitas y por qué; ella decide si lo ejecuta."],
];
const comoHacerlo = (/** @type {string} */ motivo) => `Cómo hacerlo bien: ${/** @type {[RegExp, string]} */ (REESCRITURAS.find(([re]) => /** @type {RegExp} */ (re).test(motivo)))[1]}`;

/** Tapa lo que parezca un secreto antes de escribirlo en un registro (C-09). */
function redactarSecretos(texto) {
  let t = String(texto);
  for (const { re } of PATRONES_DE_SECRETO) t = t.replace(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"), "[REDACTADO]");
  return t;
}

/** Los primeros `n` caracteres de un comando, sin secretos (se corta ANTES de redactar: un comando enorme no se recorre entero). */
const vistaSinSecretos = (texto, n = 120) => redactarSecretos(String(texto).slice(0, n * 4)).slice(0, n);

/**
 * Textos que una herramienta de escritura propone escribir: `content`, `new_string`, `new_source` (NotebookEdit; texto o lista
 * de líneas) y `edits[].new_string` (MultiEdit). `conAnteriores` añade también `old_string`, para las reglas que miran lo que
 * se nombra (ADR, estado.json) y no solo lo que se escribe.
 * @param {any} entrada @param {boolean} [conAnteriores]
 * @returns {string[]}
 */
function textosPropuestos(entrada, conAnteriores = false) {
  const texto = (/** @type {unknown} */ v) => typeof v === "string" ? v : (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string") ? v.join("\n") : undefined);
  const edits = Array.isArray(entrada?.edits) ? entrada.edits : [];
  return [
    entrada?.content, entrada?.new_string, entrada?.new_source,
    ...edits.map((/** @type {any} */ e) => e?.new_string),
    ...(conAnteriores ? [entrada?.old_string, ...edits.map((/** @type {any} */ e) => e?.old_string)] : []),
  ].map(texto).filter((s) => s !== undefined && s !== "");
}

/** Nombre del primer patrón de secreto que aparece en estos textos, o null. */
function secretoEn(textos) {
  for (const t of textos) { const nombre = buscarSecretoEnTexto(t); if (nombre) return nombre; }
  return null;
}

/**
 * Política mínima de WebFetch (hallazgo N8b): ni archivos locales ni el propio equipo ni los metadatos de la nube.
 * Devuelve el motivo si la URL no se permite, o null. Límite: no resuelve nombres (un DNS que apunte a 127.0.0.1 no se ve)
 * ni mira redirecciones; es una red de seguridad, no un cortafuegos.
 * @param {unknown} crudo
 * @returns {{ motivo: string, destino: string } | null}
 */
function motivoUrlNoPermitida(crudo) {
  const t = String(crudo ?? "").trim();
  if (t === "") return { motivo: "no trae una URL", destino: "(sin URL)" };
  if (/^file:/i.test(t)) return { motivo: "pide un archivo local (file://)", destino: "file:" };
  /** @type {URL} */ let u;
  try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : "https://" + t); } catch { return { motivo: "no es una URL que se pueda analizar", destino: "(URL ilegible)" }; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { motivo: `usa un esquema que no se permite («${u.protocol}»)`, destino: u.protocol };
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  const destino = host;
  if (host === "localhost" || host.endsWith(".localhost")) return { motivo: "apunta al propio equipo (localhost)", destino };
  if (host === "metadata.google.internal") return { motivo: "apunta a los metadatos de la nube", destino };
  // IPv6: bucle local, sin especificar o IPv4 dentro de IPv6 (`::ffff:7f00:1` es 127.0.0.1)
  let ipv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ? host : null;
  if (host.includes(":")) {
    if (host === "::1" || host === "::" || /^(0{1,4}:){7}0{0,3}[01]$/.test(host)) return { motivo: "apunta al propio equipo ([::1])", destino };
    const m = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
    if (m) { const a = parseInt(m[1], 16), b = parseInt(m[2], 16); ipv4 = `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`; }
    else if (/^fe80:/.test(host)) return { motivo: "apunta a una dirección de enlace local", destino };
  }
  if (ipv4 !== null) {
    if (/^127\./.test(ipv4)) return { motivo: "apunta al propio equipo (127.*)", destino };
    if (/^0\./.test(ipv4)) return { motivo: "apunta al propio equipo (0.0.0.0)", destino };
    if (/^169\.254\./.test(ipv4)) return { motivo: "apunta a los metadatos de la nube o a una dirección de enlace local (169.254.*)", destino };
  }
  return null;
}

// ── Agentes read-only que NO pueden modificar archivos ────────────────────
// La lista vive en la fuente única de reglas (shared/guardian-reglas.js → core/evidencia/guardian-reglas.js)
// Un shared/guardian-reglas.js instalado antes de existir la lista dejaría vacío este conjunto y apagaría la guarda: falla cerrado
if (!Array.isArray(AGENTES_SOLO_LECTURA)) fallarCerrado('shared/guardian-reglas.js está desactualizado respecto al hook; ejecuta "fragua update"');
const READ_ONLY_AGENTS = new Set(AGENTES_SOLO_LECTURA);

/**
 * ADR de `.sdd/arquitectura/ADR-NN-*.md` (ADR-16): solo los aceptados y solo los términos
 * que declaran en la sección "## Patrones prohibidos", uno por línea y entre comillas
 * invertidas. No se deduce nada del texto libre. (La vía heredada de `.sdd/adrs/` se retiró: C-13.)
 */
function cargarPatronesDeArquitectura(cwd) {
  try {
    const dir = join(cwd, '.sdd', 'arquitectura');
    if (!existsSync(dir)) return [];
    const patrones = [];
    for (const f of readdirSync(dir)) {
      if (!/^ADR-\d+.*\.md$/.test(f)) continue;
      let texto = '';
      try { texto = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n'); } catch { continue; }
      if (!/^>\s*Estado:\s*aceptada\b/m.test(texto)) continue;
      const seccion = texto.match(/^##\s+Patrones prohibidos\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
      if (!seccion) continue;
      for (const m of seccion[1].matchAll(/^\s*[-*]\s+`([^`\n]+)`/gm)) {
        const termino = m[1].trim().toLowerCase();
        if (termino.length > 2 && termino.length < 50) patrones.push(termino);
      }
    }
    return [...new Set(patrones)];
  } catch { return []; }
}

function verificarViolacionADR(contenido, patrones) {
  const contenidoLower = contenido.toLowerCase();
  return patrones.find(p => contenidoLower.includes(p)) ?? null;
}

const OPCIONES_REGLAS = {
  aRelativa: (/** @type {string} */ r) => relativoAlProyecto(r),
  // `r` viene medida contra el proyecto: contra él se vuelve absoluta para saber si cae en el plugin
  protegidaConfig: (/** @type {string} */ r) => esConfiguracionProtegida(r) || esDelPlugin(resolve(RAIZ_REAL, r)),
  existe: (/** @type {string} */ r) => existsSync(resolve(RAIZ_REAL, r)),
};

/**
 * Para una escritura, edición o parche sobre la configuración de un proyecto: ¿cambia las exigencias de protección? (ADR-66)
 * @param {string} dada  la ruta tal como viene @param {any} entrada @param {boolean} traducido  evento de otra herramienta (formato 2)
 * @returns {string|null}
 */
function motivoProteccion(dada, entrada, traducido) {
  const relativo = relativoAlProyecto(dada);
  const propuesto = textosPropuestos(entrada).join("\n");
  if (traducido && /^\*\*\* (Add|Update|Delete) File:/m.test(propuesto)) return motivoParcheSobreProteccion(propuesto, OPCIONES_REGLAS.aRelativa, (r) => existsSync(absolutaReal(r)));
  if (!esConfiguracionDelMotor(relativo)) return null;
  const ruta = absolutaReal(dada);
  if (!existsSync(ruta)) return null;
  /** @type {string} */ let antes;
  try {
    const b = readFileSync(ruta);
    antes = b.length >= 2 && b[0] === 0xff && b[1] === 0xfe ? b.subarray(2).toString("utf16le") : b.toString("utf8");
  } catch { return motivoCambioDeProteccion(relativo, "", null); }
  return motivoCambioDeProteccion(relativo, antes, textoResultante(antes, entrada));
}

/** Contenido de un archivo, o null si no existe; si existe y no se puede leer, cadena vacía no: se devuelve el nombre de los campos para fallar cerrado */
function leerSiExiste(/** @type {string} */ ruta) {
  if (!existsSync(ruta)) return null;
  try { return readFileSync(ruta, "utf8"); } catch { return "spec_aprobado"; }
}

/**
 * E1-05: contenido de `.sdd/estado.json` cuando la ruta dada lo nombra con otra forma (`estado.json.`, `::$DATA`). Node no lee el
 * archivo por esas formas, pero Windows sí escribe en él: se lee también la ruta canónica del proyecto.
 * @param {string} ruta
 */
function leerEstadoNombrado(ruta) {
  return leerSiExiste(absolutaReal(ruta)) ?? leerSiExiste(join(RAIZ, ".sdd", "estado.json"));
}

/**
 * Herramientas externas (`mcp__*`) y desconocidas: lo que los nombres de sus campos dejan ver se juzga con las reglas de órdenes, secretos
 * y archivos (spec 2026-12-04-guardian-escapes-y-otras-ordenes, CA-005-01). Sin las reglas de configuración de calidad ni la lista de
 * órdenes de un agente de solo lectura: no se sabe qué hace la herramienta, y un campo `command` no siempre es una terminal.
 * @param {any} campos  lo que da `camposDeHerramienta`
 * @param {{ toolName: string, entrada: any, nivel: string, agentName: string|undefined|null, agenteSoloLectura: boolean, editaGuardian: boolean }} ctx
 */
function juzgarExterna(campos, ctx) {
  const no = (/** @type {string} */ porque, /** @type {unknown} */ input) => bloquear(`Fragua detuvo esta acción: ${porque}`, { tool: ctx.toolName, input });
  for (const orden of campos.ordenes) {
    const input = { command: vistaSinSecretos(orden, 200) };
    if (ctx.nivel === "sandbox") no(`CircuitBreaker activo: nivel sandbox — ${ctx.toolName} no ejecuta órdenes tras fallos consecutivos.`, input);
    const veredicto = evaluarComando(orden, OPCIONES_REGLAS);
    if (veredicto && !(ctx.editaGuardian && /guardián/.test(veredicto.motivo))) no(`la orden que recibe la herramienta no se permite (${veredicto.motivo}).\nOrden bloqueada: ${redactarSecretos(veredicto.segmento)}`, input);
    const secreto = buscarSecretoEnTexto(orden);
    if (secreto) no(`la orden incluye una contraseña o clave secreta escrita directamente (${secreto}).`, { tool: ctx.toolName });
    const borrado = motivoBorradoDeDatos(orden);
    if (borrado?.nivel === "persona") no(`la orden borra datos, no se puede deshacer y lo decide una persona.\nSe perdería: ${redactarSecretos(borrado.pierde)}.\nCómo seguir: ${borrado.seguir}. Si de verdad hay que borrarlo, pídele que la ejecute ella en su terminal.`, input);
    const decide = motivoDecisionDePersona(orden);
    if (decide) no(`${decide} lo decide una persona. Pídele que ejecute la orden en su terminal.`, input);
  }
  for (const dada of campos.rutas) {
    if (/^(?!file:)[a-z][a-z0-9+.-]+:\/\//i.test(dada)) continue;   // una dirección de red no es un archivo
    const ruta = dada.replace(/^file:\/\/(\/(?=[A-Za-z]:))?/i, "");
    const relativo = relativoAlProyecto(ruta);
    const input = { file_path: relativo };
    if (esSecreto(ruta) || esSecreto(relativo)) no(`"${relativo}" es un archivo de secretos.`, input);
    // La regla por nombre solo decide la lectura: una herramienta que cambia el archivo puede escribirlo
    if ((esLecturaSensible(ruta) || esLecturaSensible(relativo)) && !(campos.cambia && (esCredencialPorNombre(ruta) || esCredencialPorNombre(relativo)))) no(`"${relativo}" guarda credenciales (nube, npm, red o claves SSH).`, input);
    if (!campos.cambia) continue;
    if (!ctx.editaGuardian && ((campos.quita ? esRutaCriticaOContenedora(relativo) : esRutaCriticaDelGuardian(relativo)) || esDelPlugin(absolutaReal(ruta)))) {
      no(`"${relativo}" es parte del guardián. Un agente no lo modifica; el dueño del proyecto lo edita a mano.`, input);
    }
    if (campos.borra && /^(\.\.(\/\.\.)*)?$/.test(relativo)) no("borraría el proyecto entero o una carpeta que lo contiene.", input);
    const dePersona = motivoDestinoProtegido(ruta, OPCIONES_REGLAS.aRelativa, undefined);
    if (dePersona && /estado de tu usuario/.test(dePersona)) no(`"${relativo}" es ${dePersona}.`, input);
    // La configuración del proyecto: moverla o borrarla, o escribirla cambiando sus exigencias de protección
    const proteccion = campos.quita && esConfiguracionDelMotor(relativo) && existsSync(absolutaReal(ruta))
      ? "mover o borrar .sdd/sdd.config.yaml, donde están las exigencias de protección (sandbox: y modo:)" : motivoProteccion(ruta, ctx.entrada, false);
    if (proteccion) no(`${proteccion}.`, input);
    if (esArchivoPersonalDeArranque(ruta) || esArchivoPersonalDeArranque(relativo)) no(`"${relativo}" arranca tu sesión o configura tus herramientas. Un agente no lo escribe.`, input);
    const estado = motivoEscrituraDeEstado(relativo, campos.contenidos.join("\n"))
      ?? ((campos.reemplaza || campos.destinos.includes(dada)) && esElEstadoDelProyecto(relativo)
        ? motivoReemplazoDeEstado(relativo, leerEstadoNombrado(ruta)) : null);
    if (estado) no(`${estado}.`, input);
    if (ctx.agenteSoloLectura) no(`el agente "${ctx.agentName}" solo puede leer, y esta herramienta cambia archivos.`, input);
    const secreto = secretoEn(campos.contenidos);
    if (secreto) no(`lo que se va a escribir incluye una contraseña o clave secreta (${secreto}).`, input);
  }
}

function main(raw) {
  /** @type {any} */
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    // Falla cerrado: si el hook no entiende el evento, no puede decir que sea seguro
    bloquear("Fragua detuvo esta acción: el guardián no pudo leer el evento de la herramienta (JSON ilegible).", { tool: "desconocida", input: null });
    return;
  }
  if (event === null || typeof event !== "object" || Array.isArray(event)) {
    bloquear("Fragua detuvo esta acción: el evento de la herramienta no tiene la forma esperada.", { tool: "desconocida", input: null });
    return;
  }

  // CA-W05: el directorio de trabajo de la herramienta (Claude Code lo manda como `cwd`): las rutas relativas y los `cd` se miden desde él
  if (typeof event.cwd === "string" && isAbsolute(event.cwd)) {
    try { cwdDelEvento = realpathSync.native(event.cwd); } catch { /* no existe: se usa el directorio de trabajo del hook */ }
  }

  marcarEjecucion();

  // El evento se lee con el contrato (v2, o v1 con los nombres heredados): lo que decide las reglas es una palabra del vocabulario
  // (`herr`), no el nombre que la herramienta le da a su función. N10: un evento sin herramienta no se analiza ni se deja pasar,
  // y el nombre v1 se compara sin distinguir mayúsculas ni espacios sobrantes. `toolName` es solo el nombre para mensajes y registros.
  const lectura = eventoDelContrato(event);
  if (lectura.ok === false) {
    bloquear(`Fragua detuvo esta acción: ${lectura.motivo}`, { tool: "desconocida", input: null });
    return;
  }
  const toolName = lectura.nativa;
  let herr = lectura.herramienta;
  let modo = lectura.modo;
  let toolInput = lectura.entrada;
  // CA-W02 (H2 del barrido V1): una herramienta sin palabra en el vocabulario (`Monitor`, `Shell`, una nueva o una externa `mcp__*`) no se
  // deja pasar sin mirar: sus campos con nombre reconocido se juzgan más abajo (`juzgarExterna`). Una que no es externa se evalúa además
  // como terminal si trae una orden, como escritura si trae una ruta y contenido, y como lectura si trae solo una ruta. Sin campos
  // reconocidos pasa (límite declarado: el guardián no sabe lo que hace).
  const externa = herr === null ? camposDeHerramienta(toolName, toolInput) : null;
  if (externa && !/^mcp__/i.test(toolName)) {
    const ti = toolInput;
    // Con varios campos candidatos, primero los nombres de siempre
    const primero = (/** @type {string[]} */ nombres) => nombres.map((k) => ti[k]).find((v) => typeof v === "string" && v.trim() !== "");
    const orden = primero(["command", "cmd", "script"]) ?? externa.ordenes[0];
    const ruta = primero(["file_path", "path", "notebook_path"]) ?? externa.rutas[0];
    if (orden !== undefined) { toolInput = { ...ti, command: orden }; herr = "terminal"; modo = undefined; }
    else if (ruta !== undefined && (externa.contenidos.length > 0 || Array.isArray(ti.edits))) { toolInput = { ...ti, file_path: ruta, content: externa.contenidos[0] ?? "" }; herr = "escribir"; modo = undefined; }
    else if (ruta !== undefined) { toolInput = { ...ti, file_path: ruta }; herr = "leer"; modo = undefined; }
  }
  // T10 (D4, propuesta): si las fuentes de identidad discrepan (FRAGUA_AGENTE, FORGE_AGENTE, CLAUDE_AGENT_NAME, `--agente`), rige la
  // más restrictiva: basta que UNA nombre a un agente de solo lectura para aplicar sus guardas. Sin ninguno, vale la de siempre.
  // N4: `Revisor`, ` REVISOR ` o `forge:revisor` son el mismo agente que `revisor`
  const nombreSoloLectura = identidadesDelAgente(process.env, agenteDelEvento(event)).find((n) => READ_ONLY_AGENTS.has(normalizarNombreAgente(n)));
  const agentName = nombreSoloLectura ?? (agenteActivo() || agenteDelEvento(event));
  const agenteSoloLectura = nombreSoloLectura !== undefined;
  // Lo fija el dueño en el entorno con el que lanza su herramienta (FRAGUA_ o FORGE_EDITAR_GUARDIAN); el agente no puede. Si las
  // dos formas discrepan, no permite.
  const editaGuardian = String(leerVariableRestrictiva("EDITAR_GUARDIAN", process.env, "") ?? "") === "1";

  // ── CircuitBreaker: el nivel se evalúa ANTES de cualquier salida con exit(0) ──
  const nivel = leerNivelEjecucion(RAIZ);

  // AG-01: Advertir si la variable de identidad del agente no está disponible.
  if (!agentName && (herr === "escribir" || herr === "editar")) {
    // El evento con la forma nativa (contrato v1) es el de Claude Code, la única herramienta que define CLAUDE_AGENT_NAME: a las
    // demás no se les nombra una variable ajena (H17)
    const nativo = lectura.formato === 1;
    process.stderr.write(
      `⚠️  [pre-tool-guard] FRAGUA_AGENTE${nativo ? " (o CLAUDE_AGENT_NAME)" : ""} no disponible: no se sabe qué agente escribe, así que no se aplica el límite de los agentes de solo lectura. El resto de las reglas sigue activo.\n` +
      `   Vías: define FRAGUA_AGENTE con el nombre del agente activo al lanzar la herramienta${nativo ? ", usa una versión que exponga CLAUDE_AGENT_NAME en los hooks," : ""}\n` +
      `   o registra el hook con --agente <nombre> al final de su orden.\n`
    );
  }

  // ── Herramientas externas y desconocidas: sus órdenes y rutas, con las mismas reglas (CA-005-01, CA-005-02) ──
  if (externa) juzgarExterna(externa, { toolName, entrada: lectura.entrada, nivel, agentName, agenteSoloLectura, editaGuardian });

  // ── 0. Herramientas que escriben: permisos por agente + rutas protegidas + secrets ─
  const isWriteTool = herr === "escribir" || herr === "editar";
  if (isWriteTool) {
    const destinoCrudo = String(toolInput?.file_path ?? toolInput?.path ?? toolInput?.notebook_path ?? '');
    const destino = destinoCrudo.replace(/\\/g, '/');
    const esArtefactoSdd = /(^|\/)\.sdd\//.test(destino);

    if (nivel === 'sandbox' && destinoCrudo !== '' && fueraDelProyecto(destinoCrudo)) {
      bloquear(`CircuitBreaker nivel sandbox — escritura fuera del proyecto bloqueada: ${destinoCrudo}`, { tool: toolName, input: { file_path: destinoCrudo } });
    }

    if (destinoCrudo !== '') {
      const relativo = relativoAlProyecto(destinoCrudo);

      // 0a. El propio guardián, su registro, su nivel y .git: reescribirlos apagaría todos los controles (C-01)
      if (esRutaCriticaDelGuardian(relativo) && !editaGuardian) {
        bloquear(
          `Fragua detuvo esta acción: "${relativo}" es parte del guardián (hooks, registro de hooks, nivel de ejecución o .git). ` +
          `Un agente no la modifica; el dueño del proyecto la edita a mano.`,
          { tool: toolName, input: { file_path: relativo }, hook: "pre-tool-guard" }
        );
      }

      // 0a''. El plugin que trae este guardián, cuando vive fuera del proyecto
      if (esDelPlugin(absolutaReal(destinoCrudo)) && !editaGuardian) {
        bloquear(`Fragua detuvo esta acción: "${relativo}" es parte del plugin que trae el guardián. Un agente no lo modifica.`, { tool: toolName, input: { file_path: relativo } });
      }

      // 0a'. .sdd/estado.json: no se escriben a mano spec_aprobado ni pipeline_step (aprobación de la spec y etapa del pipeline), y un
      // parche no lo borra, lo mueve ni lo vuelve a crear (H07)
      const propuesto = textosPropuestos(toolInput, true).join("\n");
      const esElEstado = esElEstadoDelProyecto(relativo);
      const motivoEstado = motivoEscrituraDeEstado(relativo, propuesto)
        ?? (esElEstado ? motivoParcheSobreEstado(propuesto, OPCIONES_REGLAS.aRelativa, (r) => existsSync(absolutaReal(r))) : null)
        // S-05: la herramienta de escritura reemplaza el archivo entero; si el que hay guarda la aprobación o la etapa, no se reemplaza
        // Un parche que cambia líneas (`*** Update File`, de las herramientas que parchean) no es un reemplazo: lo juzga la regla de arriba.
        // Solo se reconoce en un evento traducido (formato 2): la herramienta de escritura nativa siempre reemplaza el archivo entero.
        ?? (esElEstado && herr === "escribir" && !(lectura.formato === 2 && /^\*\*\* Update File:/m.test(propuesto))
          ? motivoReemplazoDeEstado(relativo, leerEstadoNombrado(destinoCrudo)) : null);
      if (motivoEstado) {
        bloquear(`Fragua detuvo esta acción: ${motivoEstado}.`, { tool: toolName, input: { file_path: relativo } });
      }

      // 0a''. Las exigencias de protección de la configuración del proyecto no las cambia un agente (ADR-66)
      const proteccion = motivoProteccion(destinoCrudo, toolInput, lectura.formato === 2);
      if (proteccion) bloquear(`Fragua detuvo esta acción: ${proteccion}.`, { tool: toolName, input: { file_path: relativo } });

      // 0b. Secretos y nombres cortos 8.3 que apuntan a otro archivo
      const motivo = motivoDestinoProtegido(destinoCrudo, OPCIONES_REGLAS.aRelativa, undefined);
      if (motivo && !/guardián/.test(motivo)) {
        bloquear(`Fragua detuvo esta acción: "${relativo}" es ${motivo}. Un agente no lo escribe.`, { tool: toolName, input: { file_path: relativo } });
      }

      // 0c. Configuración de calidad protegida (tipos, linter, seguridad, cobertura)
      const { protegida, herramienta } = clasificarConfiguracionProtegida(relativo);
      // Crear el tsconfig.json que aún no existe no relaja nada de lo que había (CA-002-05); cambiar el que existe, sí
      const nuevo = herr === "escribir" && basename(relativo) === "tsconfig.json" && !existsSync(absolutaReal(destinoCrudo));
      if (protegida && !nuevo) {
        bloquear(
          `Fragua detuvo esta acción: "${relativo}" es configuración protegida (${herramienta}). ` +
          `Un agente no la modifica; pídele el cambio al dueño del proyecto.`,
          { tool: toolName, input: { file_path: relativo }, hook: "pre-tool-guard" }
        );
      }

      // 0d. La declaración de servidores sigue editable (decisión del dueño), pero no se escribe entera si declara como servidor una
      // orden que no se dejaría ejecutar (CA-005-03)
      const declarado = herr === "escribir" ? motivoServidoresDeclarados(relativo, String(toolInput?.content ?? ""), OPCIONES_REGLAS) : null;
      if (declarado && !(editaGuardian && /guardián/.test(declarado))) {
        bloquear(`Fragua detuvo esta acción: en "${relativo}", ${declarado}.`, { tool: toolName, input: { file_path: relativo } });
      }
    }

    const patronesArquitectura = esArtefactoSdd ? [] : cargarPatronesDeArquitectura(RAIZ);
    if (patronesArquitectura.length > 0) {
      const contenidoPropuesto = textosPropuestos(toolInput).join('\n');
      const violacion = verificarViolacionADR(contenidoPropuesto, patronesArquitectura);
      if (violacion) {
        bloquear(JSON.stringify({
          action: 'block',
          message: `Violación de ADR: el contenido contiene "${violacion}" que está marcado como prohibido en un ADR registrado. Revisa .sdd/arquitectura/ antes de continuar.`
        }), { tool: toolName, input: { file_path: destinoCrudo } });
      }
    }

    // Agentes read-only no pueden modificar archivos
    if (agenteSoloLectura) {
      bloquear(
        `Fragua detuvo esta acción: el agente "${agentName}" solo puede leer, no modificar archivos.\n` +
        `Si necesitas que este agente escriba código, cambia su rol en la configuración.`,
        { tool: toolName, input: { file_path: destinoCrudo } }
      );
    }

    // Editar (también varias veces) sobre archivo inexistente → bloquear con mensaje útil; un cuaderno no se comprueba
    if (herr === "editar" && modo !== "cuaderno") {
      const filePath = String(toolInput?.file_path ?? toolInput?.path ?? "");
      if (filePath && filePath !== "(desconocido)" && !existsSync(filePath)) {
        bloquear(
          `Fragua detuvo esta acción: el archivo "${filePath}" no existe.\n` +
          `Usa Write para crear archivos nuevos, o verifica la ruta antes de editar.`,
          { tool: toolName, input: { file_path: filePath } }
        );
      }
    }

    // write-safety — solo al escribir un archivo entero
    if (herr === "escribir" && FORGE_CONFIG.guardrails.write_safety) {
      const filePath = String(toolInput?.file_path ?? toolInput?.path ?? "");
      if (filePath && existsSync(filePath)) {
        process.stderr.write(`⚠️  [write-safety] El archivo "${filePath}" ya existe y será sobreescrito.\n`);
      }
    }

    // Detectar secrets en el contenido que se va a escribir
    // (content, new_string, new_source y edits[].new_string; el hallazgo N6 dejaba sin mirar MultiEdit y NotebookEdit)
    const contenido = String(toolInput?.content ?? toolInput?.new_string ?? "");
    const secretoEscrito = secretoEn(textosPropuestos(toolInput));
    if (secretoEscrito) {
      // En el registro va la ruta y la clase de secreto, nunca lo que se iba a escribir
      bloquear(
        `Fragua detectó que el archivo a escribir incluye una contraseña o clave secreta (${secretoEscrito}).\n` +
        `Para proteger tu seguridad, usa variables de entorno en lugar de escribir credenciales en el código.\n` +
        `Ejemplo: usa process.env.MI_CLAVE en vez de escribir el valor directamente.`,
        { tool: toolName, input: { file_path: redactarSecretos(toolInput?.file_path ?? toolInput?.path ?? toolInput?.notebook_path ?? "") } }
      );
    }

    // verify-imports opt-in
    if (FORGE_CONFIG.guardrails.verify_local_imports && contenido) {
      const filePath = String(toolInput?.file_path ?? toolInput?.path ?? "");
      if (filePath && /\.[jt]sx?$/.test(filePath)) {
        const fileDir = dirname(resolve(filePath));
        const importRe = /from\s+['"](\.[./\\][^'"]+)['"]/g;
        let m;
        while ((m = importRe.exec(contenido)) !== null) {
          const importPath = m[1];
          const candidatos = /\.\w+$/.test(importPath)
            ? [importPath]
            : [importPath, importPath + ".js", importPath + ".ts", importPath + "/index.js", importPath + "/index.ts"];
          const existe = candidatos.some((c) => existsSync(resolve(fileDir, c)));
          if (!existe) {
            process.stderr.write(
              `⚠️  [verify-imports] Import relativo no encontrado: "${importPath}"\n` +
              `   Archivo: ${filePath}\n` +
              `   (Advertencia — no bloquea. Desactiva con guardrails.verify_local_imports: false)\n`
            );
          }
        }
      }
    }

    if (agentName) {
      logAgentToolAttempt(agentName, toolName, String(toolInput?.file_path ?? toolInput?.path ?? toolInput?.notebook_path ?? "(desconocido)"));
    }
    process.exit(0);
  }

  // ── Lectura de secretos con la herramienta Read (C-04: la lectura de .env ya no es libre) ──
  if (herr === "leer") {
    const objetivo = String(toolInput?.file_path ?? toolInput?.path ?? toolInput?.notebook_path ?? "");
    if (objetivo && (esSecreto(objetivo) || esSecreto(relativoAlProyecto(objetivo)))) {
      bloquear(
        `Fragua detuvo esta acción: "${relativoAlProyecto(objetivo)}" contiene secretos y un agente no lo lee. ` +
        `Usa ".env.example" para ver qué variables hacen falta.`,
        { tool: toolName, input: { file_path: relativoAlProyecto(objetivo) } }
      );
    }
    // N8: credenciales de nube, npm, red y claves SSH. Solo para LEER: un .npmrc del proyecto se puede escribir
    if (objetivo && (esLecturaSensible(objetivo) || esLecturaSensible(relativoAlProyecto(objetivo)))) {
      bloquear(
        `Fragua detuvo esta acción: "${relativoAlProyecto(objetivo)}" guarda credenciales (nube, npm, red o claves SSH) y un agente no las lee.`,
        { tool: toolName, input: { file_path: relativoAlProyecto(objetivo) } }
      );
    }
    process.exit(0);
  }

  // ── Grep sobre secretos (spec guardian-cierre-c07, CA-003-03): su path o su glob no pueden apuntar a un .env ──
  // Límite declarado: un Grep sobre una carpeta, sin glob que nombre el .env, no se puede distinguir de uno legítimo.
  if (herr === "buscar" && modo !== "nombre") {
    const rutas = [toolInput?.path, toolInput?.file_path].filter((x) => typeof x === "string" && x !== "");
    const rutaSecreta = rutas.find((o) => esSecreto(o) || esSecreto(relativoAlProyecto(o)));
    const glob = typeof toolInput?.glob === "string" ? toolInput.glob : "";
    if (rutaSecreta !== undefined || globTocaSecretos(glob)) {
      bloquear(
        `Fragua detuvo esta acción: "${rutaSecreta !== undefined ? relativoAlProyecto(rutaSecreta) : glob}" apunta a archivos de secretos y un agente no los lee. ` +
        `Usa ".env.example" para ver qué variables hacen falta.`,
        { tool: toolName, input: { path: rutaSecreta ?? null, glob } }
      );
    }
    // N8: tampoco credenciales (nube, npm, red, SSH) por su ruta o por su glob
    const sensible = rutas.find((o) => esLecturaSensible(o) || esLecturaSensible(relativoAlProyecto(o)));
    if (sensible !== undefined || esLecturaSensible(glob)) {
      bloquear(
        `Fragua detuvo esta acción: "${sensible !== undefined ? relativoAlProyecto(sensible) : glob}" apunta a credenciales (nube, npm, red o claves SSH) y un agente no las lee.`,
        { tool: toolName, input: { path: sensible ?? null, glob } }
      );
    }
    process.exit(0);
  }

  // Glob solo lista nombres, pero un patrón que nombra credenciales (`**/.ssh/*`, `.aws/credentials`) tampoco se admite (N8).
  // Límite: un Glob que no las nombra (`**/*`) no se puede distinguir de uno legítimo.
  if (herr === "buscar") {
    const objetivos = [toolInput?.pattern, toolInput?.path].filter((x) => typeof x === "string" && x !== "");
    const sensible = objetivos.find((o) => esLecturaSensible(o) || esSecreto(o));
    if (sensible !== undefined) {
      bloquear(`Fragua detuvo esta acción: "${sensible}" apunta a archivos de credenciales o secretos y un agente no los lista.`, { tool: toolName, input: { pattern: toolInput?.pattern ?? null, path: toolInput?.path ?? null } });
    }
    process.exit(0);
  }

  // ── WebFetch (N8b): sin file://, sin el propio equipo, sin metadatos de la nube. WebSearch y las direcciones que reciben las
  // herramientas externas NO se evalúan (límite documentado) ──
  if (herr === "web") {
    const candidatas = [toolInput?.url, toolInput?.uri, ...(Array.isArray(toolInput?.urls) ? toolInput.urls : [])].filter((x) => typeof x === "string" && x.trim() !== "");
    // Gemini (`web_fetch`) lleva las URL dentro del texto de `prompt`
    if (candidatas.length === 0 && typeof toolInput?.prompt === "string") candidatas.push(...(toolInput.prompt.match(/\b(?:https?|file):\/\/[^\s'"<>)\]]+/gi) ?? []));
    if (candidatas.length === 0) candidatas.push("");
    for (const url of candidatas) {
      const no = motivoUrlNoPermitida(url);
      if (no) {
        bloquear(
          `Fragua detuvo esta acción: WebFetch a "${no.destino}" no se permite desde un agente (${no.motivo}). ` +
          `Pide el recurso a mano si de verdad lo necesitas.`,
          { tool: toolName, input: { url: no.destino } }
        );
      }
    }
    process.exit(0);
  }

  // Solo inspeccionamos Bash y PowerShell para el resto
  if (herr !== "terminal") {
    process.exit(0);
  }

  const cmd = String(toolInput?.command ?? "").trim();
  if (!cmd) process.exit(0);

  // Auditoría de Bash/PowerShell por agente
  if (agentName) {
    logAgentToolAttempt(agentName, toolName, cmd);
  }

  // ── 1. CircuitBreaker: el nivel manda antes que cualquier otra cosa ─────
  if (nivel === 'sandbox') {
    bloquear(
      `CircuitBreaker activo: nivel sandbox — ${toolName} bloqueado tras fallos consecutivos. Resuelve los errores antes de continuar.`,
      { tool: toolName, input: { command: vistaSinSecretos(cmd, 200) } }
    );
  } else if (nivel === 'confirmado') {
    process.stderr.write(`[forge] Nivel confirmado — ${toolName} irrestricto activo\n`);
  }

  // La terminal que va a ejecutar la orden, cuando el evento lo dice: el modo declara PowerShell, y en el contrato v1 nativo la otra
  // terminal es de tipo Unix (también en Windows). En un evento traducido de otra herramienta, o de una que no está en el vocabulario,
  // no se sabe, y la orden se juzga con las reglas de todas (spec 2026-12-04-guardian-escapes-y-otras-ordenes, CA-001-01).
  const dialecto = modo === "powershell" ? "powershell" : (lectura.formato === 1 && lectura.herramienta === "terminal" ? "posix" : undefined);

  // ── 2. Agentes de solo lectura: lista BLANCA por la shell (C-06, N4, ADR-38) ─────
  // Solo pasan las órdenes de lectura y de prueba conocidas; lo que no está en la lista bloquea. Un comando que supera
  // el máximo de texto se bloquea y el motivo lo dice.
  const motivoNoLee = agenteSoloLectura ? motivoSoloLectura(cmd, { dialecto }) : null;
  if (motivoNoLee) {
    bloquear(
      `Fragua detuvo esta acción: el agente "${agentName}" solo puede leer; este comando no es de solo lectura (${motivoNoLee}).\n` +
      `Comando bloqueado: ${vistaSinSecretos(cmd, 120)}`,
      { tool: toolName, input: { command: vistaSinSecretos(cmd, 200) } }
    );
  }

  // ── 3. Análisis por argv: banderas en cualquier orden, ; && | $(…) bash -c, rutas protegidas ──
  const veredicto = evaluarComando(cmd, { ...OPCIONES_REGLAS, dialecto });
  if (veredicto && !(editaGuardian && /guardián/.test(veredicto.motivo))) {
    bloquear(
      `Fragua evitó esta acción (${veredicto.motivo}).\n` +
      `${comoHacerlo(veredicto.motivo)}\n` +
      `Comando bloqueado: ${redactarSecretos(veredicto.segmento)}`,
      { tool: toolName, input: { command: vistaSinSecretos(cmd, 200) } }
    );
  }

  // ── 4. Segunda línea: las regex de siempre sobre el texto completo ──────
  // Los patrones de búsqueda y los mensajes de commit no se ejecutan: no cuentan (CA-002-04)
  const mirado = typeof textoSinDatosCitados === "function" ? textoSinDatosCitados(cmd) : cmd;
  for (const re of PROHIBIDOS) {
    const parte = re.exec(mirado);
    if (parte) {
      bloquear(
        `Fragua evitó esta acción porque podría borrar o dañar archivos importantes de forma irreversible.\n` +
        `Parte que saltó: ${vistaSinSecretos(parte[0], 80)}\n` +
        `${comoHacerlo(parte[0])}\n` +
        `Comando bloqueado: ${vistaSinSecretos(cmd, 120)}`,
        { tool: toolName, input: { command: vistaSinSecretos(cmd, 200) } }
      );
    }
  }

  // ── 5. Secrets hardcodeados en el comando ──────────────────────────────
  const secretoEnComando = buscarSecretoEnTexto(cmd);
  if (secretoEnComando) {
    // La orden no se guarda: lleva el secreto
    bloquear(
      `Fragua detectó que este comando incluye una contraseña o clave secreta escrita directamente (${secretoEnComando}).\n` +
      `Para proteger tu seguridad, usa variables de entorno en lugar de escribir credenciales en el código.\n` +
      `Ejemplo: usa process.env.MI_CLAVE en vez de escribir el valor directamente.`,
      { tool: toolName }
    );
  }

  // ── 5a. Borrar datos: lo decide una persona, sabiendo qué se perdería (spec 2026-12-29-guardian-borrado-de-datos) ──
  const borrado = motivoBorradoDeDatos(cmd, { dialecto });
  if (borrado?.nivel === "persona") {
    const pierde = redactarSecretos(borrado.pierde);
    if (puedePreguntar(event, lectura.formato)) {
      preguntar(`Fragua: esta orden borra datos y no se puede deshacer. Se perdería: ${pierde}. Antes de aceptar: ${borrado.seguir}. Orden: ${vistaSinSecretos(cmd, 200)}`);
      return; // sin process.exit: la respuesta se escribe entera antes de terminar con código 0
    }
    bloquear(
      `Fragua detuvo esta acción: borra datos, no se puede deshacer y lo decide una persona.\n` +
      `Se perdería: ${pierde}.\n` +
      `Cómo seguir: ${borrado.seguir}. Si de verdad hay que borrarlo, no repitas la orden de otra forma: pide a la persona que la ejecute ella en su terminal.\n` +
      `Orden: ${vistaSinSecretos(cmd, 200)}`,
      { tool: toolName, input: { command: vistaSinSecretos(cmd, 200) } }
    );
  }

  // ── 5b. Subir, publicar y desplegar: lo decide una persona (estándar S3) ──
  const decide = motivoDecisionDePersona(cmd, { dialecto });
  if (decide && !subidaConPermiso(toolInput)) {
    if (puedePreguntar(event, lectura.formato)) {
      preguntar(`Fragua: esto va a ${decide}; lo decides tú. Orden: ${vistaSinSecretos(cmd, 200)}`);
      return; // sin process.exit: la respuesta se escribe entera antes de terminar con código 0
    }
    bloquear(
      `Fragua detuvo esta acción: ${decide} lo decide una persona.\n` +
      `No la repitas de otra forma: pide a la persona que la ejecute ella en su terminal.\n` +
      (/^git\s+push\b/.test(cmd) ? `Para ramas de trabajo, ella puede dar un permiso estrecho: fragua permitir subir (docs/hooks.md).\n` : "") +
      `Orden: ${vistaSinSecretos(cmd, 200)}`,
      { tool: toolName, input: { command: vistaSinSecretos(cmd, 200) } }
    );
  }

  // ── 6. Advertencias: avisan, pero ya no cortan la evaluación (C-02) ────
  if (borrado) process.stderr.write(`Atención: esto borra ${redactarSecretos(borrado.pierde)}. Cómo hacerlo sin sorpresas: ${borrado.seguir}.\n`);
  for (const { re, msg } of ADVERTENCIAS) {
    if (re.test(mirado)) {
      process.stderr.write(
        `Atención: esto va a realizar una acción que no se puede deshacer fácilmente (${msg}).\n` +
        `Revisa el comando antes de confirmar: ${vistaSinSecretos(cmd, 120)}\n`
      );
      break;
    }
  }

  process.exit(0);
}

/**
 * Deja la fecha de la última ejecución para que `doctor` distinga «registrado» de «nunca ha corrido aquí» (CA-003-02). Sin
 * `.sdd/` no crea nada, los simulacros no cuentan, no escribe a través de enlaces y un fallo aquí nunca cambia el veredicto.
 */
function marcarEjecucion() {
  if (SIN_REGISTRO || leerVariableRestrictiva("SIMULACRO", process.env, "0") === "1") return;
  try {
    const sdd = join(RAIZ, ".sdd");
    if (!existsSync(sdd) || lstatSync(sdd).isSymbolicLink()) return;
    const carpeta = join(sdd, "observabilidad");
    mkdirSync(carpeta, { recursive: true });
    if (lstatSync(carpeta).isSymbolicLink()) return;
    const archivo = join(carpeta, "guardian-marca.json");
    const previo = lstatSync(archivo, { throwIfNoEntry: false });
    if (previo && (previo.isSymbolicLink() || previo.nlink > 1)) return;
    writeFileSync(archivo, JSON.stringify({ ts: new Date().toISOString() }) + "\n");
  } catch { /* sin marca */ }
}

/** Campos de la herramienta de terminal que no cambian qué orden corre ni dónde */
const CAMPOS_INOCUOS = new Set(["command", "description", "timeout", "run_in_background", "dangerouslyDisableSandbox"]);

/**
 * ¿Cubre esta orden el permiso estrecho de subida que concedió la persona (ADR-94)? Solo la forma exacta `git push <remoto>
 * <rama>`. Cada subida permitida deja una línea; si no se puede anotar, no se permite.
 * @param {any} entrada
 */
function subidaConPermiso(entrada) {
  try {
    const forma = typeof subidaDeRama === "function" && typeof permiteSubir === "function" ? subidaDeRama(String(entrada?.command ?? "").trim()) : null;
    if (!forma || Object.keys(entrada).some((k) => !CAMPOS_INOCUOS.has(k))) return false;
    const permiso = permiteSubir({ proyecto: RAIZ_REAL, cwd: cwdDelEvento ?? process.cwd(), ...forma });
    if (!permiso) return false;
    // Con --sin-registro lo anota el guardián que registra el proyecto
    if (SIN_REGISTRO) return true;
    const linea = { ts: new Date().toISOString(), permiso: "subir", remoto: forma.remoto, rama: forma.rama, patron: permiso.patron, caduca: permiso.caduca };
    return anadirConfinado(RAIZ, join(RAIZ, ".sdd", "observabilidad", "guardian-permisos.jsonl"), JSON.stringify(linea) + "\n").ok === true;
  } catch { return false; }
}

/** Pide a la persona que decida en la propia herramienta. Solo si `puedePreguntar`. @param {string} motivo */
function preguntar(motivo) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: motivo } }) + "\n");
}

/**
 * ¿Puede contestarse «ask» (que la persona decida en la propia herramienta)? Solo al hook de Claude Code lanzado por ella, que lee
 * la respuesta, y en un modo que pregunta. En cualquier otro caso se bloquea: un «ask» que nadie lee dejaría pasar la acción.
 * `--sin-preguntar` lo pone quien lanza este archivo como proceso aparte y solo mira el código de salida.
 * @param {any} event @param {number} formato
 */
function puedePreguntar(event, formato) {
  return !process.argv.includes("--sin-preguntar") && formato === 1 && event.hook_event_name === "PreToolUse"
    && ["default", "acceptEdits", "plan"].includes(event.permission_mode);
}

/**
 * Registra intentos de tool por agente para auditoría (sin secretos: C-09)
 */
function logAgentToolAttempt(agentName, toolName, target) {
  if (SIN_REGISTRO) return;
  try {
    const auditDir = join(RAIZ, '.sdd', 'observabilidad');
    const auditFile = join(auditDir, 'agent-tool-audit.jsonl');

    const record = {
      timestamp: new Date().toISOString(),
      agent: agentName,
      tool: toolName,
      cmd_preview: redactarSecretos(target).slice(0, 120),
      pid: process.pid
    };

    // Sin salir del proyecto por una unión o un enlace (tanda 3, V2-4); si no se puede, se omite sin decir nada: la auditoría no bloquea
    anadirConfinado(RAIZ, auditFile, JSON.stringify(record) + '\n');
  } catch {
    // Silenciosamente ignorar fallos de auditoría (no bloquear ejecución)
  }
}
