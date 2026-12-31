// @ts-check
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, join, dirname, relative, resolve } from "node:path";
import { homedir } from "node:os";
import { generarAgentsMd } from "../../core/agents-md.js";
import { PRODUCTO, PRODUCTO_ANTIGUO } from "../../core/nombres.js";
import { detectStack } from "../../core/stack-detector.js";
import { avisoDeLenguaje } from "../../core/lenguaje-admitido.js";
import { crearArchivo, ErrorEnlace, escribirArchivo } from "../../core/escritura-segura.js";
import { PERFILES, perfilDe } from "../../core/enrutador/perfiles.js";
import { CON_HOOKS_Y_MCP_POR_DEFECTO, INTEGRACION_POR_DEFECTO, resolverIntegracion, validarCarpetaSkills } from "../../core/instalacion/herramientas-destino.js";
import { PERFIL_POR_DEFECTO, PERFILES as PERFILES_DE_INSTALACION, SKILLS_DE_RUTA, AGENTES_DE_RUTA, COMANDOS_DE_RUTA, agentesActivos, incluyeAgente, incluyeComando, incluyeSkill, resolverPerfil } from "../../core/instalacion/perfiles.js";
import { nombreDeSkill } from "../../core/instalacion/skills-de-comandos.js";
import { adaptarAgentsMd, adaptarAgentsMdVarias } from "../../core/instalacion/adaptar-anfitrion.js";
import { agentesPropios, avisosDeSkillsRepetidas, avisosPropios, carpetasDeSkills, comandosPropios, guardadas, necesitaVariante, resolverHerramientas, variantePorSkill, varianteDeRol } from "../../core/instalacion/plan-instalacion.js";
import { nombresDe, ordenDe } from "../../core/instalacion/invocacion.js";
import { pasosConPlantilla, primeraOrden, PUERTA } from "../../core/instalacion/puerta-de-entrada.js";
import { DOCUMENTOS_DE_USUARIO, reescribirEnlaces } from "../../core/instalacion/documentos-usuario.js";
import { combinarConfig } from "../../core/instalacion/plantillas-config.js";
import { marcasDelProyecto, pendientesDeAclaracion } from "../../core/aclaraciones.js";
import { specActivaDeEstado } from "../../core/aprobaciones-identidad.js";
import { rutasDeRestos } from "../../core/instalacion/retirados.js";
import { anadirLineasLocales } from "../../core/instalacion/gitignore.js";
import { ARCHIVO_DE_CADA_COPIA, anadirLineasDeCopias, lineasDeCopias } from "../../core/instalacion/gitattributes.js";
import { fusionarSettings, migrarSettings } from "../../core/instalacion/fusionar-settings.js";
import { ANFITRIONES_CON_MEMORIA, ANFITRIONES_GUARDIAN_HIJO, PLANTILLAS_HOOKS, fusionarHooks, hookAutonomo, ordenLegada } from "../../core/instalacion/hooks-anfitrion.js";
import { SOLO_DEL_AUTONOMO, SOLO_DEL_PLUGIN, copiaCoincideConPaquete, instalarGuardianAutonomo, verificarGuardianAutonomo } from "../../core/instalacion/guardian-autonomo.js";
import { planMcp } from "../../core/instalacion/mcp-anfitrion.js";
import { diagnosticoSinOrden, fraguaEnPath, lanzadorDelProyecto } from "../../core/instalacion/orden-fragua.js";
import { planPuente } from "../../core/instalacion/puentes.js";
import { FORMATOS_NATIVOS } from "../../core/instalacion/agentes-nativos.js";
import { avisoDeSubcarpeta, rutaDeLaGuia } from "../../core/instalacion/guia.js";
import { nombreNormal, piezasQueFaltan, rutaEnDisco } from "../../core/instalacion/nombres-unicode.js";
import { VERSION_CON_ARGS, VERSION_QUE_BLOQUEA_ANTE_FALLOS, esVersionAnterior, plantillaGlobal, versionDeClaudeCode } from "../../core/instalacion/guardian-claude.js";
import { ordenesQueFaltan } from "../../core/instalacion/senal-entorno.js";
import { PLUGIN_DIR, c, info, nota, aviso, fijarVistaCorta, vistaCorta, titulo, error, raices, PROYECTO, sinEscribir, CARPETAS_GLOBALES_ENLAZABLES, fijarRaices, raizPara, paso, cerrarSiFalto, crearDir, crearNuevo, escribirSeguro, leerSeguro, copyMd, copyDir, copiarSeguro, pluginVersion, ejecutableEnPath, carpetaPropiaDe } from "./comun.js";
import { yamlGet } from "./config.js";
import { asistenteGuiado, ErrorAsistente } from "./asistente.js";
import { preguntarHerramienta, preguntarTipo, preguntarViaYGuiar } from "./preguntar-via.js";
import { ErrorModo, leerModoDeYaml } from "../../core/modos/lector.js";
import { leerModoDelProyecto } from "../../core/modos/proyecto.js";
import { leerPuertas } from "../../core/puertas/config.js";
import { detectarDisparadores } from "../../core/modos/detectores.js";
import { guardarPersona, leerEstadoDeModo, leerPersona } from "../../core/modos/estado.js";
import { guardarRuta, leerRuta, normalizarRuta, RUTAS } from "../../core/estado-local.js";
import { escribirModoEnYaml, subirUmbralesEnYaml } from "../../core/modos/escritura.js";
import { CODIGOS_SALIDA_MODO, MARCAS, PERSONAS, RIESGOS, RIESGOS_NO_SOPORTADOS, rangoRiesgo } from "../../core/modos/tabla.js";
import { resolverModo } from "../../core/modos/resolver.js";
import { CHECKLIST_DEL_BOCETO } from "../../core/modos/graduacion.js";

// ─── Banner ─────────────────────────────────────────────────────────────────────

export function banner() {
  console.log("");
  console.log("  ╔══════════════════════════════════════════════════════╗");
  console.log("  ║                                                      ║");
  // Neutro: lo ve quien instala para Codex, Cursor o cualquier otra herramienta, no solo quien usa Claude Code
  const rotulo = `${PRODUCTO} — Desarrollo guiado por especificaciones`;
  console.log(`  ║${rotulo.padStart(Math.floor((54 + rotulo.length) / 2)).padEnd(54)}║`);
  console.log("  ║                                                      ║");
  console.log("  ╚══════════════════════════════════════════════════════╝");
  console.log("");
}

// ─── Fuentes de la metodología (neutrales) ──────────────────────────────────────

/** Sin `.md` y en NFC: el nombre puede llegar del paquete con la eñe en dos caracteres (core/instalacion/nombres-unicode.js) */
const quitarMd = (/** @type {string} */ n) => nombreNormal(n.slice(0, -3));
const nombresDeComandos = () => readdirSync(join(PLUGIN_DIR, "commands")).filter((x) => x.endsWith(".md")).map(quitarMd);
const leerMd = (/** @type {string} */ carpeta) => readdirSync(join(PLUGIN_DIR, carpeta)).filter((x) => x.endsWith(".md")).sort()
  .map((f) => ({ nombre: quitarMd(f), texto: readFileSync(join(PLUGIN_DIR, carpeta, f), "utf8") }));

// ─── Integración por herramienta y perfil (specs 2026-10-13-instalacion-agnostica y 2026-12-03-instalador-invertido) ────

/** Opciones de la línea de comandos: `--integracion`, `--perfil`, `--carpeta-skills`, `--con-hooks`, `--sin-hooks`, `--con-mcp`, `--modo`, `--ruta` y los alias ocultos `--perfil` y `--persona` (las fija `main`). */
export const OPCIONES_INSTALACION = { integracion: /** @type {string|null} */ (null), perfil: /** @type {string|null} */ (null), carpetaSkills: /** @type {string|null} */ (null), conHooks: false, sinHooks: false, conMcp: false, detalle: false, modo: /** @type {string|null} */ (null), persona: /** @type {string|null} */ (null), ruta: /** @type {string|null} */ (null) };

// ─── Modo de riesgo y persona al instalar (spec 2026-12-04-modos-en-init-y-diagnostico) ────

/** Nombre nuevo de cada plantilla de modo y de cada perfil de instalación (siguen funcionando como alias). */
const MODO_DE_PRESET = Object.freeze({ lean: "personal", startup: "mvp", enterprise: "producto" });
const PERFIL_DE_PERSONA = Object.freeze({ guiado: "esencial", individual: "esencial", experto: "completo", equipo: "completo" });
/** La ruta que significa cada alias antiguo (J-04). */
const rutaDePersona = (/** @type {string|null|undefined} */ p) => (p === "experto" || p === "equipo" ? "tecnico" : "guiado");
/** La ruta pedida en la línea de órdenes (`--ruta` o su alias `--persona`); null si no se pidió ninguna. */
const rutaPedidaEnLinea = () => {
  const { ruta, persona } = OPCIONES_INSTALACION;
  return ruta !== null ? normalizarRuta(ruta) : persona !== null ? rutaDePersona(persona) : null;
};
/** Piezas que añade la ruta guiada (diseño). La técnica no añade ninguna: instala el perfil completo, que ya las trae. */
function ponerPiezasDeRuta(inst, ruta, activos) {
  inst.agentesActivos = [...new Set([...activos, ...(AGENTES_DE_RUTA[ruta] ?? [])])];
  inst.skillsExtra = SKILLS_DE_RUTA[ruta] ?? [];
  inst.comandosExtra = COMANDOS_DE_RUTA[ruta] ?? [];
}

/** El modo que declara un preset del paquete; null si no existe o no declara ninguno. */
function modoDePreset(preset) {
  if (!preset || !Object.hasOwn(MODO_DE_PRESET, preset)) return null;
  const m = leerModoDeYaml(readFileSync(join(PLUGIN_DIR, "presets", `${preset}.yaml`), "utf8"));
  return m.declarado ? m.riesgo : null;
}

/**
 * Valida `--modo` y `--persona` ANTES de escribir nada; ante cualquier problema termina diciendo qué pasó y qué hacer.
 * Nunca deja bajar: ni bajo lo declarado, lo registrado o el preset (salida 9), ni bajo lo que exigen las señales (8).
 */
function validarModoYPersona(global, guided, preset) {
  const { modo, persona, ruta } = OPCIONES_INSTALACION;
  if (modo === null && persona === null && ruta === null) return;
  const mal = CODIGOS_SALIDA_MODO.CONFIGURACION;
  if (ruta !== null) {
    if (normalizarRuta(ruta) === null) error(`--ruta «${ruta}» no es válida. Valores: ${RUTAS.join(", ")}. No se ha escrito nada.\n  Qué hacer: fragua init --ruta ${RUTAS[0]}.`, mal);
    if (guided) error("--guided ya pregunta la ruta. Qué hacer: usa --guided solo, o --ruta sin él.", mal);
    if (persona !== null && rutaDePersona(persona) !== normalizarRuta(ruta)) error("--ruta y --persona dicen cosas distintas. Qué hacer: usa solo --ruta.", mal);
  }
  // El «Boceto» existe en la tabla de modos pero no se ofrece al instalar: no se anuncia como valor válido
  const validos = RIESGOS.filter((r) => r !== "prototipo").join(", ");
  if (guided) error("--guided ya pregunta el modo y la ruta. Qué hacer: usa --guided solo, o --modo/--ruta sin él.", mal);
  if (persona !== null && !PERSONAS.includes(/** @type {any} */ (persona))) {
    error(`--persona «${persona}» no es válida. Valores: ${PERSONAS.join(", ")}. Qué hacer: elige uno, por ejemplo fragua init --persona individual.`, mal);
  }
  if (modo === null) return;
  if (!RIESGOS.includes(/** @type {any} */ (modo))) {
    error(`--modo ${modo ? `«${modo}» no es válido` : "necesita un valor"}. Valores: ${validos}. Qué hacer: elige uno, por ejemplo fragua init --modo personal.`, mal);
  }
  if (global) error("--modo es del proyecto y --global no toca ninguno. Qué hacer: ejecuta fragua init --modo " + modo + " en la carpeta del proyecto.", mal);
  if (modo === "prototipo") error("El modo «Boceto» (prototipo) todavía no se ofrece al instalar: los detectores de riesgo son mínimos (docs/DETECTORES-DE-RIESGO.md). Qué hacer: usa fragua init --modo personal.", mal);

  let leido;
  try { leido = leerModoDelProyecto(PROYECTO); } catch (e) {
    if (!(e instanceof ErrorModo)) throw e;
    error(`${e.message} Qué hacer: corrige la sección «modo:» de .sdd/sdd.config.yaml y repite.`, e.salida);
    return;
  }
  const previos = [leido.declarado ? leido.riesgo : null, leerEstadoDeModo(PROYECTO)?.riesgo ?? null, modoDePreset(preset)].filter((x) => x !== null);
  const minimo = previos.sort((a, b) => rangoRiesgo(b) - rangoRiesgo(a))[0];
  if (minimo !== undefined && rangoRiesgo(modo) < rangoRiesgo(minimo)) {
    error(`init no baja el modo: este proyecto (o el preset pedido) está en «${minimo}» y pides «${modo}». No se ha escrito nada.\n  Qué hacer: para bajar, edita modo.riesgo en .sdd/sdd.config.yaml y, si el motor ya lo había registrado, fírmalo en tu terminal: fragua aprobar modo ${modo} --motivo "escribe aquí el motivo".`, CODIGOS_SALIDA_MODO.BAJADA_SIN_APROBAR);
  }
  const r = resolverModo({ riesgo: modo, datos: leido.datos }, detectarDisparadores(PROYECTO));
  if (r.riesgoNoDeclarado.length) {
    const senales = r.riesgoNoDeclarado.map((d) => `${d.dato} (${d.fuente}: ${d.detalle})`).join(", ");
    error(`Con «${modo}» el riesgo queda sin declarar: hay señales de ${senales}. No se ha escrito nada.\n  Qué hacer: fragua init --modo ${r.riesgoEfectivo}, o quita lo que lo dispara.`, CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO);
  }
}

/**
 * `--preset` y `--template` se validan antes de escribir nada: un valor que no existe, o la opción sin valor, no deja una
 * instalación a medias (spec 2026-12-04-instalacion-que-bloquea-de-verdad, CA-004-01).
 */
function validarPlantillas(preset, template) {
  for (const [opcion, valor, validos] of /** @type {const} */ ([["--preset", preset, Object.keys(MODO_DE_PRESET)], ["--template", template, TEMPLATES_DISPONIBLES]])) {
    if (valor === null || validos.includes(valor)) continue;
    error(`${opcion} ${valor === "" || valor.startsWith("-") ? "necesita un valor" : `«${valor}» no existe`}. Valores: ${validos.join(", ")}. No se ha escrito nada.\n  Qué hacer: repite con uno de ellos, por ejemplo fragua init ${opcion} ${validos[0]}.`, CODIGOS_SALIDA_MODO.CONFIGURACION);
  }
}

/** Lo que dice la instalación sobre las opciones antiguas (siguen funcionando, ya no salen en la ayuda). */
function avisarAlias(preset) {
  const perfil = OPCIONES_INSTALACION.perfil;
  if (preset && Object.hasOwn(MODO_DE_PRESET, preset)) info(`--preset ${preset} sigue funcionando en esta versión; el nombre nuevo para el nivel de exigencia es --modo ${MODO_DE_PRESET[preset]} (--preset además copia su plantilla de agentes).`);
  if (perfil === "esencial" || perfil === "completo") info(`--perfil ${perfil} sigue funcionando en esta versión (es un alias); el nombre nuevo es --ruta ${perfil === "completo" ? "tecnico" : "guiado"}.`);
  const { persona } = OPCIONES_INSTALACION;
  if (persona !== null) info(`--persona se retira en una versión posterior (hoy es un alias): usa --ruta ${rutaDePersona(persona)}.`);
}

/** Lo que dejó la instalación en esta ejecución, por herramienta, para el resumen final. */
export const instalado = /** @type {Record<string, { skills: number, generadas: number, roles: number, comandos: number, nativos: number, nativosOmitidos: string[], destino: string, hooks: string, mcp: string }>} */ ({});

/** ¿Se instala este agente? Por el perfil, porque el proyecto lo activa o porque ya estaba (nada instalado se queda viejo). */
const quiereAgente = (inst, nombre, proteger, destino) => incluyeAgente(inst.perfil, nombre, inst.agentesActivos) || (!proteger && existsSync(destino));
/** Lo mismo para una skill propia del paquete. */
const quiereSkill = (inst, nombre, proteger, destino) => incluyeSkill(inst.perfil, nombre, inst.skillsExtra) || (!proteger && existsSync(destino));

/**
 * Agentes que activa la configuración que quedará en el proyecto: la del preset pedido o la que ya hay, más los que activa la
 * plantilla (que se aplica encima). En global no hay proyecto que leer.
 */
function activosDelProyecto(global, { preset = null, template = null } = {}) {
  if (global) return [];
  const delPaquete = (/** @type {string[]} */ ...partes) => {
    const ruta = join(PLUGIN_DIR, "presets", ...partes);
    return existsSync(ruta) ? agentesActivos(readFileSync(ruta, "utf8")) : [];
  };
  if (preset && Object.hasOwn(MODO_DE_PRESET, preset)) return delPaquete(`${preset}.yaml`);
  const dePlantilla = template && TEMPLATES_DISPONIBLES.includes(template) ? delPaquete("templates", template, "sdd.config.yaml") : [];
  const ruta = join(PROYECTO, ".sdd", "sdd.config.yaml");
  const yaml = existsSync(ruta) ? leerSeguro(ruta) : null;
  return [...new Set([...(yaml === null ? [] : agentesActivos(yaml)), ...dePlantilla])];
}

/** Archivos ajenos que no se pisaron en esta ejecución. */
const omitidas = /** @type {string[]} */ ([]);

const cuentaDe = (/** @type {string} */ clave) => (instalado[clave] ??= { skills: 0, generadas: 0, roles: 0, comandos: 0, nativos: 0, nativosOmitidos: [], destino: "", hooks: "", mcp: "" });

/** Integración, perfil y carpeta guardados en `.sdd/sdd.config.yaml` (sección `instalacion`). */
export function leerInstalacionGuardada() {
  const ruta = join(PROYECTO, ".sdd", "sdd.config.yaml");
  if (!existsSync(ruta)) return {};
  const crudo = leerSeguro(ruta);
  if (crudo === null) return {};
  // Con fin de línea CRLF el `\r` impide que `yamlGet` lea el valor: se normaliza antes
  const yaml = crudo.replace(/\r\n/g, "\n");
  return {
    integracion: yamlGet(yaml, "instalacion.integracion") ?? undefined,
    integraciones: yamlGet(yaml, "instalacion.integraciones") ?? undefined,
    perfil: yamlGet(yaml, "instalacion.perfil") ?? undefined,
    carpeta: yamlGet(yaml, "instalacion.carpeta_skills") ?? undefined,
    // El proyecto (no confiable) solo puede activar el registro; la ruta del archivo sale siempre de la tabla
    conHooks: yamlGet(yaml, "instalacion.con_hooks") === "true",
    // Quien pidió no registrar ganchos no los recibe después en un `update` (E1-11, A7)
    sinHooks: yamlGet(yaml, "instalacion.sin_hooks") === "true",
    conMcp: yamlGet(yaml, "instalacion.con_mcp") === "true",
    tipo: yamlGet(yaml, "instalacion.tipo") === "pagina" ? "pagina" : undefined,
  };
}

/** Herramientas instaladas en este proyecto: las guardadas o, sin configuración, las que digan sus carpetas. */
export function herramientasDelProyecto() {
  const claves = guardadas(leerInstalacionGuardada());
  if (claves.length) return claves.filter((c) => perfilDe(c));
  return resolverHerramientas({ opcion: null, guardada: {}, global: false, existe: (r) => existsSync(join(process.cwd(), ...r.split("/"))) }).claves;
}

/**
 * Dice qué quedó instalado de lo que Fragua ya no instala (spec 2026-12-05-aviso-de-restos-retirados). Solo mira si está:
 * no borra, no mueve y no cuenta como problema. `global`: las carpetas personales en vez del proyecto.
 */
export function avisarRestos({ global = false } = {}) {
  const carpetaGenerica = global ? null : leerInstalacionGuardada().carpeta ?? null;
  const restos = rutasDeRestos({ global, carpetaGenerica })
    .filter((r) => existsSync(r.startsWith("~/") ? personal(r) : resolve(PROYECTO, r)));
  if (!restos.length) return;
  aviso(["Restos de una versión anterior que Fragua ya no instala (no se borra nada):", ...restos.map((r) => `     - ${r}`)].join("\n"),
    "quítalos a mano si no los usas; si alguno es tuyo, déjalo. Qué los sustituye: MIGRACION-5.0.md, sección 8.");
}

/** Los perfiles de las herramientas de este proyecto. */
export const perfilesDelProyecto = () => herramientasDelProyecto().map((c) => PERFILES[c]).filter(Boolean);

/** `~/x` → carpeta personal. */
const personal = (/** @type {string} */ r) => join(homedir(), ...r.replace(/^~\//, "").split("/"));

/** Carpeta de comandos o agentes de una herramienta, en el proyecto o en la carpeta personal. null: no la tiene. */
function carpetaDe(perfil, tipo, global) {
  if (global) { const r = perfil.rutasGlobales?.[tipo]; return r ? personal(r) : null; }
  const r = tipo === "comandos" ? perfil.comandos.carpeta : perfil.agentes.carpeta;
  return r ? join(PROYECTO, ...r.split("/")) : null;
}

/**
 * Qué se instala: opción de la línea de comandos > configuración guardada > carpetas detectadas > el valor por compatibilidad.
 * Una clave, perfil o carpeta inválidos paran la ejecución ANTES de escribir nada.
 * @param {boolean} global
 * @param {{ actualizar?: boolean }} [opc]
 */
function resolverInstalacion(global, { actualizar = false } = {}) {
  const { integracion: oi, perfil: op, carpetaSkills: oc, conHooks: och, sinHooks: osh, conMcp: ocm } = OPCIONES_INSTALACION;
  if (och && osh) error("--con-hooks y --sin-hooks se excluyen: elige una.");
  const guardada = global ? {} : leerInstalacionGuardada();
  const r = resolverHerramientas({ opcion: oi, guardada, global, existe: (ruta) => existsSync(join(PROYECTO, ...ruta.split("/"))) });
  for (const clave of r.claves) {
    const ri = resolverIntegracion(clave);
    if (!ri.ok) error(ri.error);
  }
  const rp = resolverPerfil(op ?? guardada.perfil ?? PERFIL_POR_DEFECTO);
  if (!rp.ok) error(rp.error);
  const perfil = /** @type {any} */ (rp).perfil;
  if (global) {
    for (const clave of r.claves) {
      const p = PERFILES[clave];
      if (!p.global.admitido) error(`--global no admite ${p.nombre}: ${p.global.motivo}.`);
    }
  }
  const generica = r.claves.find((c) => PERFILES[c].skills.proyecto === null) ?? null;
  if (oc !== null && generica === null) error("--carpeta-skills solo se usa con --integracion generica.");

  /** @type {string|null} */ let carpeta = null;
  if (generica !== null) {
    // La carpeta guardada en el proyecto (no confiable) solo vale dentro del proyecto; la de la línea
    // de comandos puede estar también bajo la carpeta personal
    const v = validarCarpetaSkills(oc ?? guardada.carpeta, { proyecto: PROYECTO, personal: homedir(), soloProyecto: oc === null });
    if (!v.ok) error(v.error);
    carpeta = /** @type {any} */ (v).ruta;
    // Una carpeta bajo la personal, fuera del proyecto, necesita su propia raíz de escritura
    if (relative(PROYECTO, /** @type {string} */ (carpeta)).startsWith("..")) {
      // Solo llega aquí desde --carpeta-skills (la guardada en el proyecto ya se rechazó arriba). La raíz de
      // escritura es la propia carpeta y debe existir para fijarse como raíz.
      mkdirSync(/** @type {string} */ (carpeta), { recursive: true });
      raices?.push({ raiz: /** @type {any} */ (v).raiz });
    }
  }
  // Lo que ya estaba instalado se puede actualizar sin preguntar; lo nuevo protege los archivos ajenos. `update` es, por
  // definición, sobre lo instalado. En global, está instalado si ya está la skill o el comando de entrada.
  let previas = actualizar ? [...r.claves] : r.previas;
  if (global && !actualizar) previas = r.claves.filter((c) => {
    const p = PERFILES[c];
    const cmd = carpetaDe(p, "comandos", true);
    return (cmd && existsSync(join(cmd, `forge${p.comandos.extension ?? ".md"}`))) || existsSync(join(personal(p.rutasGlobales?.skills ?? "~/.x"), "forge", "SKILL.md"));
  });
  return {
    claves: r.claves, previas, origen: r.origen, perfil, carpeta, global,
    // --con-hooks / --sin-hooks de la línea de comandos mandan sobre lo guardado
    conHooks: osh ? false : (och || Boolean(guardada.conHooks)), sinHooks: osh || (!och && Boolean(guardada.sinHooks)),
    conMcp: ocm || Boolean(guardada.conMcp),
    explicita: oi !== null || op !== null || oc !== null || och || osh || ocm,
    // `perfilFijado`: la línea de comandos o la configuración guardada dijeron el perfil (si no, es el de por defecto y `update` mira lo ya instalado)
    perfilFijado: (op ?? guardada.perfil ?? null) !== null,
  };
}

/** ¿El destino queda fuera del proyecto? Entonces se protege siempre, aunque la configuración diga que ya hubo instalación. */
const fuera = (/** @type {string} */ ruta) => relative(PROYECTO, ruta).startsWith("..");

/** ¿Se protegen los archivos ajenos de este destino? */
function protege(inst, claves, ruta) {
  if (!claves.some((c) => inst.previas.includes(c))) return true;
  return !inst.global && fuera(ruta);
}

/** Escribe un artefacto generado; un archivo ajeno distinto no se pisa sin avisar. true si quedó como se quería. */
function escribirArtefacto(destino, contenido, proteger) {
  // Si ya está con el mismo nombre en la otra forma Unicode, se escribe ese y no se deja uno repetido al lado
  destino = join(dirname(destino), rutaEnDisco(dirname(destino), basename(destino)) ?? basename(destino));
  let existe = false;
  try { lstatSync(destino); existe = true; } catch { /* no existe */ }
  if (existe) {
    let actual = null;
    try { actual = readFileSync(destino, "utf8"); } catch { /* ilegible: lo dirá la escritura */ }
    if (actual === contenido) return true;
    if (proteger) { aviso(`Ya existe y no es de ${PRODUCTO}, no se pisa: ${destino}`, "si quieres la versión de Fragua, mueve ese archivo y repite.", null); omitidas.push(destino); return false; }
  }
  if (crearDir(dirname(destino)) === undefined) return false;
  return escribirSeguro(destino, contenido);
}

/** Copia una carpeta de skill archivo a archivo. `transformar(texto)` adapta `SKILL.md`; null: se copia tal cual. */
function copiarCarpetaSkill(src, dest, proteger, transformar) {
  for (const e of readdirSync(src, { withFileTypes: true })) {
    const o = join(src, e.name), d = join(dest, e.name);
    if (e.isDirectory()) { copiarCarpetaSkill(o, d, proteger, transformar); continue; }
    const texto = e.name === "SKILL.md" ? transformar(readFileSync(o, "utf8")) : null;
    if (proteger) {
      let existe = false;
      try { lstatSync(d); existe = true; } catch { /* no existe */ }
      if (existe) {
        let igual = false;
        try { igual = texto === null ? readFileSync(d).equals(readFileSync(o)) : readFileSync(d, "utf8") === texto; } catch { /* ilegible: no se pisa */ }
        if (!igual) { aviso(`Ya existe y no es de ${PRODUCTO}, no se pisa: ${d}`, "si quieres la versión de Fragua, mueve ese archivo y repite.", null); omitidas.push(d); continue; }
      }
    }
    if (crearDir(dirname(d)) === undefined) continue;
    if (texto === null) copiarSeguro(o, d); else escribirSeguro(d, texto);
  }
}

/** Lo que la nota de anfitrión necesita saber de esta instalación: el guardián y, en global, la carpeta personal de agentes. */
const datosDeNota = (inst, perfil, conHooks) => ({
  ...(conHooks === undefined ? {} : { conHooks }),
  ...(inst.global ? { carpetaDeAgentesNativos: perfil.rutasGlobales?.agentes ?? null } : {}),
});

/** Las skills (propias, de comandos y roles) de una carpeta, generadas con el perfil que la gobierna. */
function instalarSkills(inst, grupo) {
  const destino = inst.global ? personal(grupo.carpeta) : (inst.carpeta !== null && PERFILES[grupo.claves[0]].skills.proyecto === null ? inst.carpeta : join(PROYECTO, ...grupo.carpeta.split("/")));
  const nombres = grupo.claves.map((c) => PERFILES[c].nombre).join(", ");
  titulo(`Copiando skills para ${nombres}...`);
  const cuentas = grupo.claves.map(cuentaDe);
  for (const c of cuentas) c.destino = destino;
  if (crearDir(destino) === undefined) return;
  const proteger = protege(inst, grupo.claves, destino);
  const comandos = nombresDeComandos();
  const p = grupo.perfil;
  // Las rutas `.claude/skills/` y `.claude/agents/` del texto pasan a las carpetas de esta herramienta (solo si caen dentro del proyecto)
  const relativa = (r) => { if (inst.global) return grupo.carpeta; const x = relative(PROYECTO, r).replaceAll("\\", "/"); return x === "" || x.startsWith("..") ? null : x; };
  const rutaSkills = relativa(destino);
  const ctx = { comandos, modo: /** @type {const} */ ("proyecto"), carpetaSkills: rutaSkills, rutas: { skills: rutaSkills, agentes: p.agentes.carpeta ?? rutaSkills }, ...datosDeNota(inst, p, grupo.claves.length === 1 ? guardianRegistrado(inst, grupo.claves[0]) : undefined) };
  const adaptar = (md) => (necesitaVariante(md, p) ? variantePorSkill(md, p, ctx).contenido : null);
  const sumar = (campo) => { for (const c of cuentas) c[campo]++; };

  const propias = join(PLUGIN_DIR, "skills");
  for (const e of readdirSync(propias, { withFileTypes: true })) {
    if (e.isFile() && e.name.endsWith(".md") && p.sustituciones.textoNativo) {
      if (quiereSkill(inst, quitarMd(e.name), proteger, join(destino, e.name)) && copiarSeguro(join(propias, e.name), join(destino, e.name))) sumar("skills");
      continue;
    }
    if (!e.isDirectory() || !existsSync(join(propias, e.name, "SKILL.md"))) continue;
    if (!quiereSkill(inst, e.name, proteger, join(destino, e.name))) continue;
    copiarCarpetaSkill(join(propias, e.name), join(destino, e.name), proteger, adaptar);
    sumar("skills");
  }
  if (grupo.conGeneradas) {
    const generadas = join(PLUGIN_DIR, "skills-generadas");
    for (const comando of comandos.filter((x) => incluyeComando(inst.perfil, x, inst.comandosExtra))) {
      const nombre = nombreDeSkill(comando);
      if (!existsSync(join(generadas, nombre, "SKILL.md"))) {
        aviso(`Falta la skill generada de ${comando}: ejecuta 'node scripts/generar-skills.mjs'`, "reinstala el paquete (en el repositorio: node scripts/generar-skills.mjs).");
        sinEscribir.push(join(generadas, nombre));
        continue;
      }
      copiarCarpetaSkill(join(generadas, nombre), join(destino, nombre), proteger, adaptar);
      sumar("generadas");
    }
  }
  if (grupo.conRoles) {
    // Agentes como roles: una skill `rol-<agente>` por agente
    for (const a of leerMd("agents")) {
      const v = varianteDeRol(a.nombre, a.texto, p, ctx);
      if (v.errores.length) { aviso(`Rol omitido (${a.nombre}): ${v.errores.join("; ")}`, "ese agente no estará en esta herramienta; avisa del fallo si lo necesitas."); continue; }
      const nombre = v.ruta.split("/").at(-2) ?? `rol-${a.nombre}`;
      if (!quiereAgente(inst, a.nombre, proteger, join(destino, nombre))) continue;
      if (escribirArtefacto(join(destino, nombre, "SKILL.md"), v.contenido, proteger)) sumar("roles");
    }
  }
  // Quien además lee esta carpeta y tenía la suya de antes: lo viejo queda duplicado; no se borra, se dice
  for (const clave of grupo.claves) {
    const p2 = PERFILES[clave];
    const propia = inst.global ? p2.rutasGlobales?.skills : p2.skills.proyecto;
    if (!propia || propia === grupo.carpeta) continue;
    const dir = inst.global ? personal(propia) : join(PROYECTO, ...propia.split("/"));
    if (existsSync(join(dir, "forge", "SKILL.md"))) aviso(`${p2.nombre} lee también ${grupo.carpeta}/: las skills de ${propia}/ quedan duplicadas. Bórralas si no son tuyas.`, "borra las duplicadas si no son tuyas.");
  }
  const c = cuentas[0];
  info(`Skills instaladas en ${destino}: ${c.skills} propias${grupo.conGeneradas ? ` + ${c.generadas} de comandos` : ""}${grupo.conRoles ? ` + ${c.roles} roles` : ""}`);
}

/** Comandos y agentes en el formato propio de la herramienta, donde su perfil los tiene. */
function instalarComandosYAgentes(inst, clave) {
  const p = PERFILES[clave];
  const cuenta = cuentaDe(clave);
  const todos = nombresDeComandos();
  const dirComandos = carpetaDe(p, "comandos", inst.global);
  if (dirComandos && p.comandos.carpeta) {
    const elegidos = leerMd("commands").filter((c) => incluyeComando(inst.perfil, c.nombre, inst.comandosExtra));
    for (const v of comandosPropios(p, elegidos, todos, { conHooks: guardianRegistrado(inst, clave), ...datosDeNota(inst, p) })) {
      const destino = join(dirComandos, ...v.ruta.slice(p.comandos.carpeta.length + 1).split("/"));
      if (escribirArtefacto(destino, v.contenido, protege(inst, [clave], destino))) cuenta.comandos++;
    }
    info(`Comandos de ${p.nombre} instalados (${cuenta.comandos} archivos) en ${dirComandos}`);
  }
  const dirAgentes = carpetaDe(p, "agentes", inst.global);
  if (dirAgentes && p.agentes.carpeta && p.agentes.formato) {
    const { archivos, omitidos } = agentesPropios(p, leerMd("agents"), todos);
    for (const v of archivos) {
      const destino = join(dirAgentes, ...v.ruta.slice(p.agentes.carpeta.length + 1).split("/"));
      const proteger = protege(inst, [clave], destino);
      const nombre = (v.ruta.split("/").at(-1) ?? "").replace(/\.[a-z]+$/, "").replace(/\.agent$/, "");
      if (!quiereAgente(inst, nombre, proteger, destino)) continue;
      if (escribirArtefacto(destino, v.contenido, proteger)) cuenta.nativos++;
    }
    cuenta.nativosOmitidos = omitidos.filter((o) => incluyeAgente(inst.perfil, o.split(":")[0], inst.agentesActivos));
    if (cuenta.nativos) info(`Agentes nativos de ${p.nombre}: ${cuenta.nativos} en ${dirAgentes}`);
    if (cuenta.nativosOmitidos.length) aviso(`Agentes nativos no generados (${cuenta.nativosOmitidos.length}): ${cuenta.nativosOmitidos.map((o) => o.split(":")[0]).join(", ")}. Motivo en el módulo agentes-nativos.js.`, "pídelos como skill rol-<agente>, que hace el mismo trabajo en la misma conversación.", null);
  }
}

// ─── Guardián ───────────────────────────────────────────────────────────────────

/**
 * Lo que los textos instalados pueden afirmar sobre el guardián de una herramienta: lo que de verdad quedó registrado en esta
 * ejecución (por eso el guardián se instala antes que los textos). Con `--sin-hooks` no se sabe: el archivo ya escrito no se borra.
 * @returns {boolean|undefined}
 */
const guardianRegistrado = (inst, clave) => (inst.sinHooks ? undefined : Boolean(cuentaDe(clave).hooks));

/** Copia el guardián dentro de la carpeta de hooks de una herramienta que registra por plantilla propia. */
function copiarHooksDelPaquete(hooksDest) {
  titulo("Instalando hooks del guardián...");
  const hooksSrc = join(PLUGIN_DIR, "guardian");
  crearDir(hooksDest);
  // Los hooks importan ./shared/config.js y los wrappers .sh delegan en los .js:
  // hay que copiar ambos, no solo los .js del primer nivel.
  // Los archivos que son solo de la copia autónoma (`.fragua/guardian`, spec guardian-autonomo) no se copian aquí.
  const soloDelAutonomo = new Set([...SOLO_DEL_AUTONOMO, ...SOLO_DEL_PLUGIN]);
  for (const entry of readdirSync(hooksSrc, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      // `shared/` se copia archivo a archivo para poder saltar los que son solo del autónomo
      const subcarpeta = readdirSync(join(hooksSrc, entry.name), { withFileTypes: true });
      if (subcarpeta.some((e) => soloDelAutonomo.has(`${entry.name}/${e.name}`))) {
        for (const e of subcarpeta) {
          if (soloDelAutonomo.has(`${entry.name}/${e.name}`)) continue;
          if (e.isDirectory()) copyDir(join(hooksSrc, entry.name, e.name), join(hooksDest, entry.name, e.name));
          else copiarSeguro(join(hooksSrc, entry.name, e.name), join(hooksDest, entry.name, e.name));
        }
      } else {
        copyDir(join(hooksSrc, entry.name), join(hooksDest, entry.name));
      }
    } else if (soloDelAutonomo.has(entry.name)) {
      continue;
    } else if (entry.name.endsWith(".js") || entry.name.endsWith(".sh") || entry.name === "package.json") {
      copiarSeguro(join(hooksSrc, entry.name), join(hooksDest, entry.name));
    }
  }
  // shared/protegidos.js reexporta core/, que no existe en el proyecto: se sustituye por la fuente (sin dependencias)
  copiarSeguro(join(PLUGIN_DIR, "core", "evidencia", "protegidos.js"), join(hooksDest, "shared", "protegidos.js"));
  copiarSeguro(join(PLUGIN_DIR, "core", "evidencia", "guardian-reglas.js"), join(hooksDest, "shared", "guardian-reglas.js"));
  // Los hooks son ESM. `guardian/package.json` (`"type": "module"`) se copia con ellos: sin él, en un proyecto con
  // `"type": "commonjs"` (lo que escribe `npm init -y`) Node los carga como CommonJS, fallan con «Cannot use import statement
  // outside a module» y el guardián (que falla cerrado) bloquea todo. El package.json del proyecto no se toca.
  info(`Hooks instalados (${hooksDest})`);
}

export { CON_HOOKS_Y_MCP_POR_DEFECTO };
export const porDefecto = (/** @type {any} */ inst, /** @type {string} */ clave) => !inst.global && !inst.sinHooks && CON_HOOKS_Y_MCP_POR_DEFECTO.includes(clave);

/** El guardián de una herramienta: copia donde dice su perfil y registro según su forma. */
function instalarGuardian(inst, clave, { actualizar = false } = {}) {
  const p = PERFILES[clave];
  if (inst.sinHooks) return;
  if (!p.guardianPorDefecto && !inst.conHooks && !porDefecto(inst, clave)) return;
  if (!p.hooks) { aviso(`--con-hooks: ${p.nombre} no tiene adaptador de hook; el guardián no queda registrado (ver docs/ANFITRIONES.md).`, "nada que ejecutar: en esa herramienta las reglas solo se piden. Detalle en docs/ANFITRIONES.md."); return; }
  if (inst.global && !p.guardianGlobal) { info(`--global: el guardián de ${p.nombre} se registra por proyecto (fragua init --integracion ${clave} --con-hooks), no en la carpeta personal.`); return; }
  if (p.registro === "plantilla") {
    const base = carpetaPropiaDe(p, inst.global);
    copiarHooksDelPaquete(join(base, ...p.copiaDelGuardian.split("/").slice(1)));
    cuentaDe(clave).hooks = p.hooks.archivo;
    if (!actualizar || p.registrarEnUpdate) copiarSettings(p, base, { global: inst.global });
    else migrarSettingsInstalado(p, base, { global: inst.global });
    return;
  }
  registrarHookAutonomo(clave);
}

/**
 * Copia el guardián al proyecto (`.fragua/guardian/`, con sello) y registra su orden autónoma en el hook «antes de usar una
 * herramienta» (spec 2026-11-29-guardian-autonomo, T7; ADR-39 en propuesta). Un archivo de hooks que ya existe se FUSIONA sin
 * quitar nada de la persona; solo el que no se puede interpretar se deja intacto y se dice.
 */
function registrarHookAutonomo(clave) {
  const p = PERFILES[clave];
  const plantilla = PLANTILLAS_HOOKS[clave];
  const destino = join(PROYECTO, ...plantilla.ruta.split("/"));
  const hook = hookAutonomo(clave);

  if (!copiarGuardianAutonomo(clave)) return; // sin copia no se registra una orden que apuntaría a nada

  let existe = false;
  try { lstatSync(destino); existe = true; } catch { /* no existe */ }
  const actual = existe ? leerSeguro(destino) : null;
  if (existe && actual === null) { sinEscribir.push(destino); return; }
  const normal = actual === null ? null : actual.replace(/\r\n/g, "\n");
  const anotar = (mensaje) => { cuentaDe(clave).hooks = plantilla.ruta; info(mensaje); if (p.hooks?.aprobacionHumana) aviso(`${p.nombre}: ${p.hooks.aprobacion}`, "haz esa aprobación en tu herramienta antes de contar con el guardián.", null); };
  if (normal === hook.contenido) { anotar(`Guardián ya registrado en ${plantilla.ruta} (${plantilla.nombre}).`); return; }
  if (normal === plantilla.contenido(ordenLegada(clave))) {
    // Lo escribió Fragua con la orden que exigía `fragua` en el PATH: se pasa a la autónoma
    if (escribirSeguro(destino, hook.contenido)) anotar(`Guardián migrado en ${plantilla.ruta}: ya no depende de \`fragua\` en el PATH (${plantilla.nombre}). ${hook.nota}`);
    return;
  }
  const r = actual === null ? { texto: hook.contenido, cambiado: true } : fusionarHooks(clave, actual, hook.orden);
  if (r.error) {
    aviso(`--con-hooks: ${plantilla.ruta} ya existe y no se modifica: ${r.error}. Añade tú esta orden al hook de ${plantilla.nombre} antes de usar una herramienta: ${hook.orden}`, "añade esa orden al archivo y repite fragua doctor.");
    // E1-07 (P8): el guardián no quedó registrado; la orden no termina con 0
    sinEscribir.push(destino);
    return;
  }
  if (!r.cambiado) { anotar(`Guardián ya registrado en ${plantilla.ruta} (${plantilla.nombre}).`); return; }
  if (actual === null) {
    if (crearDir(dirname(destino)) === undefined || !crearNuevo(destino, r.texto)) return;
    anotar(`Guardián registrado en ${plantilla.ruta} (${plantilla.nombre}). ${hook.nota}`);
  } else {
    if (!escribirSeguro(destino, r.texto)) return;
    vistaCorta()?.anadidos.add(`la configuración de ${p.nombre}`);
    anotar(`Guardián añadido a tu ${plantilla.ruta} sin quitar lo que tenías (${plantilla.nombre}). ${hook.nota}`);
  }
  aviso(p.hooks?.tipo === "plugin"
    ? "Requiere `node` en el PATH de la herramienta. Sin probar en una instalación real de la herramienta."
    : "Requiere `node` en el PATH de la herramienta; la orden busca el guardián subiendo desde la carpeta desde la que ella lance el hook (dentro del proyecto). Sin probar en una instalación real de la herramienta.", "comprueba con fragua doctor y, en la herramienta, que una orden peligrosa se bloquea.", null);
}

/**
 * Escribe `.fragua/guardian/` (atómico: se arma en `.fragua/guardian.nuevo/` y se mueve) conservando en el sello las
 * herramientas de instalaciones anteriores. No escribe a través de un enlace en `.fragua`.
 * @param {string} clave
 * @returns {boolean} true si la copia quedó en su sitio
 */
function copiarGuardianAutonomo(clave) {
  const base = join(PROYECTO, ".fragua");
  try {
    if (existsSync(base) || lstatExiste(base)) {
      if (lstatSync(base).isSymbolicLink() || !lstatSync(base).isDirectory()) throw new ErrorEnlace(`.fragua es un enlace o no es una carpeta: no se escribe a través de él (${base})`);
    }
    const guardian = join(base, "guardian");
    if (existsSync(guardian) && lstatSync(guardian).isSymbolicLink()) throw new ErrorEnlace(`.fragua/guardian es un enlace: no se escribe a través de él (${guardian})`);
    /** @type {string[]} */ let previos = [];
    try { previos = JSON.parse(readFileSync(join(guardian, "SELLO.json"), "utf8")).anfitriones ?? []; } catch { /* sin copia previa o ilegible: se escribe una nueva */ }
    const anfitriones = [...new Set([...previos.filter((x) => typeof x === "string"), clave])].sort();
    const memoria = anfitriones.some((a) => ANFITRIONES_CON_MEMORIA.includes(a));
    // La copia que ya está al día (íntegra, igual a la del paquete y con estas herramientas) no se reescribe: update es idempotente
    if (previos.includes(clave) && verificarGuardianAutonomo(PROYECTO).estado === "al-dia" && copiaCoincideConPaquete(PROYECTO)) return true;
    const r = instalarGuardianAutonomo({ proyecto: PROYECTO, anfitriones, memoria });
    info(`Guardián copiado en .fragua/guardian/ (${r.archivos} archivos, sello de Fragua ${r.sello.fragua}).`);
    return true;
  } catch (e) {
    aviso(`No se pudo copiar el guardián a .fragua/guardian/: ${e instanceof Error ? e.message : e}. El hook no se registra.`, "libera la carpeta .fragua (enlace o permisos) y repite fragua init.");
    sinEscribir.push(".fragua/guardian");
    return false;
  }
}

/** @param {string} ruta */
function lstatExiste(ruta) { try { lstatSync(ruta); return true; } catch { return false; } }

// ─── Servidor MCP ───────────────────────────────────────────────────────────────

/** Declara el servidor de Fragua en la herramienta (con `--con-mcp`, o por defecto en `CON_HOOKS_Y_MCP_POR_DEFECTO` salvo `--sin-hooks`), fusionando sin pisar y sin escribir secretos. */
function instalarMcp(inst, clave) {
  if (!inst.conMcp && !porDefecto(inst, clave)) return;
  const p = PERFILES[clave];
  // Con Fragua instalada solo en el proyecto, el servidor se declara con una ruta relativa: no depende del PATH
  const local = lanzadorDelProyecto(PROYECTO, PLUGIN_DIR);
  const plan = planMcp(clave, { transporte: "stdio", ...(local ? { lanzador: { command: "node", args: [local] } } : {}) });
  if (inst.global || !plan.confirmado || !plan.ruta) {
    aviso(inst.global ? `--global: la declaración MCP de ${p.nombre} no se escribe en tu carpeta personal; fragmento:` : `${p.nombre}: dialecto MCP sin confirmar, no se escribe ningún archivo. Fragmento para pegar a mano:`, "copia el fragmento de abajo en la configuración MCP de tu herramienta.");
    console.log(plan.fragmento);
    return;
  }
  const destino = join(PROYECTO, ...plan.ruta.split("/"));
  let existe = false;
  try { lstatSync(destino); existe = true; } catch { /* no existe */ }
  const previo = existe ? leerSeguro(destino) : null;
  if (existe && previo === null) { sinEscribir.push(destino); return; }
  const r = plan.fusionar(previo);
  if (r.error) { aviso(`--con-mcp: ${plan.ruta} no se modifica: ${r.error}`, "corrige ese archivo y repite fragua init --con-mcp."); return; }
  if (r.cambiado) {
    if (crearDir(dirname(destino)) === undefined || !escribirSeguro(destino, r.texto)) return;
    if (existe) vistaCorta()?.anadidos.add(`la configuración de ${p.nombre}`);
    info(`Servidor MCP «fragua» declarado en ${plan.ruta} (${p.nombre}).`);
  } else info(`Servidor MCP «fragua» ya declarado en ${plan.ruta} (${p.nombre}).`);
  cuentaDe(clave).mcp = plan.ruta;
  const antes = "tenlo en cuenta antes de usar el servidor MCP.";
  for (const a of plan.avisos) aviso(a, antes, null); // si falta la orden «fragua», la vista corta lo dice con el aviso final
  for (const a of r.avisos) aviso(a, antes, a.startsWith("se actualizó") ? null : undefined);
  if (plan.aprobacion) aviso(`Aprobación pendiente: ${plan.aprobacion}`, "apruébalo en tu herramienta.", null); // lo dice lineasDelGuardian
}

// ─── Todo lo de las herramientas elegidas ───────────────────────────────────────

/**
 * Instala o actualiza lo propio de cada herramienta (el núcleo neutral, `.sdd/`, va aparte). Primero el guardián de cada una
 * (los textos que se escriben después dicen lo que quedó registrado), luego las skills (una vez por carpeta) y, por herramienta,
 * comandos, agentes y MCP.
 */
function copiarNucleo(inst, { actualizar = false } = {}) {
  // `update` sin perfil fijado: si ya hay comandos fuera del esencial, es una instalación completa y no se dejan viejos
  if (actualizar && !inst.perfilFijado) {
    const completo = inst.claves.some((c) => {
      const dir = carpetaDe(PERFILES[c], "comandos", inst.global);
      return dir !== null && perfilYaInstalado(dir) === "completo";
    });
    if (completo) {
      inst.perfil = "completo";
      info("Esta instalación ya tiene comandos fuera del camino principal: se actualizan todos.");
    }
  }
  for (const clave of inst.claves) paso(`guardián de ${clave}`, () => instalarGuardian(inst, clave, { actualizar }));
  if (!inst.global) paso("copias del guardián sin conversión de fin de línea", () => marcarCopiasDelGuardian(inst));
  for (const grupo of carpetasDeSkills(inst.claves, { global: inst.global, carpetaGenerica: inst.carpeta })) paso("copiar las skills", () => instalarSkills(inst, grupo));
  for (const clave of inst.claves) {
    paso(`comandos y agentes de ${clave}`, () => instalarComandosYAgentes(inst, clave));
    paso(`MCP de ${clave}`, () => instalarMcp(inst, clave));
  }
  paso("avisos de las herramientas", () => avisarDeLasHerramientas(inst));
}

/**
 * Marca en el `.gitattributes` del proyecto (`-text`) las copias del guardián que hay, para que Git no les cambie el fin de línea: la
 * comprobación de integridad las compara byte a byte con el paquete y un clon con `core.autocrlf=true` las dejaba distintas (verificación
 * de cierre 2026-12-05, V2-3; razones y límites en core/instalacion/gitattributes.js). Solo en repositorios de Git, sin pisar lo escrito por la
 * persona y sin decir nada si no hay nada que hacer. Lo hacen `init` y `update`.
 */
function marcarCopiasDelGuardian(inst) {
  if (!dentroDeUnRepositorio(PROYECTO)) return;
  const carpetas = [...new Set(inst.claves.map((c) => PERFILES[c]).filter((p) => p.hooks).map((p) => p.copiaDelGuardian))]
    .filter((c) => ARCHIVO_DE_CADA_COPIA[c] && existsSync(join(PROYECTO, ...c.split("/"), ARCHIVO_DE_CADA_COPIA[c])));
  if (carpetas.length === 0) return;
  const ruta = join(PROYECTO, ".gitattributes");
  let existe = false;
  try { lstatSync(ruta); existe = true; } catch { /* no existe */ }
  const actual = existe ? leerSeguro(ruta) : null;
  if (existe && actual === null) { sinEscribir.push(ruta); return; }
  const r = anadirLineasDeCopias(actual, lineasDeCopias(carpetas));
  if (!r.cambiado) return;
  if (existe) vistaCorta()?.anadidos.add(".gitattributes");
  if (existe ? escribirSeguro(ruta, r.texto) : crearNuevo(ruta, r.texto)) info(`.gitattributes: ${r.anadidas.length} línea(s) añadidas para que Git no cambie el fin de línea de la copia del guardián (${carpetas.join(", ")}).`);
}

/** Skills que alguna herramienta leerá dos veces y lo que otras no activan o leen de más (spec 2026-12-05-herramientas-al-dia, REQ-004). */
function avisarDeLasHerramientas(inst) {
  if (inst.global) return;
  for (const a of avisosDeSkillsRepetidas(inst.claves, { carpetaGenerica: inst.carpeta })) aviso(a, "si te estorban, instala sin una de esas herramientas.");
  const existe = (r) => existsSync(join(PROYECTO, ...r.split("/")));
  for (const clave of inst.claves) for (const a of avisosPropios(clave, inst.claves, existe)) aviso(a, "tenlo en cuenta al usar esa herramienta.",
    / carga además, por defecto, /.test(a) ? { que: `${PERFILES[clave].nombre} usará también el guardián puesto para otra herramienta en este proyecto; juntos no están probados.`, hacer: "lo explica fragua doctor --detalle." } : undefined);
}

/**
 * Perfil que ya tiene una instalación existente, deducido de los comandos presentes: si hay alguno fuera del perfil
 * esencial, es una instalación completa. Devuelve null si no hay nada que deducir. Lo usa `update` cuando ni la línea de
 * comandos ni la configuración fijan un perfil (revisión independiente 2026-11-10, hallazgo 1).
 * @param {string} dirComandos
 * @returns {"completo"|null}
 */
function perfilYaInstalado(dirComandos) {
  try {
    // Solo cuentan los comandos del catálogo del plugin: uno propio de la persona no vuelve «completa» la instalación
    const catalogo = new Set(nombresDeComandos());
    const nombres = readdirSync(dirComandos).filter((n) => n.endsWith(".md")).map(quitarMd);
    return nombres.some((n) => catalogo.has(n) && !incluyeComando("esencial", n, COMANDOS_DE_RUTA.guiado)) ? "completo" : null;
  } catch { return null; }
}

/** Lo que quedó de verdad en el disco del diseño de la ruta guiada, en todas las herramientas; avisa de lo que falte. */
function disenoEnDisco(inst, orden) {
  const piezas = { comandos: COMANDOS_DE_RUTA.guiado, agentes: AGENTES_DE_RUTA.guiado, skills: SKILLS_DE_RUTA.guiado };
  const faltan = inst.claves.map((clave) => piezasQueFaltan({ comandos: carpetaDe(PERFILES[clave], "comandos", inst.global), agentes: carpetaDe(PERFILES[clave], "agentes", inst.global), skills: cuentaDe(clave).destino || null }, piezas));
  // Un archivo de la persona que no se pisó tampoco es algo que Fragua instalara (ya se avisó al encontrarlo)
  const ajenas = omitidas.map((r) => nombreNormal(basename(r) === "SKILL.md" ? basename(dirname(r)) : basename(r)));
  const esAjena = (n) => ajenas.some((a) => [n, nombreDeSkill(n), `rol-${n}`].includes(a) || a.startsWith(`${n}.`));
  const queda = (tipo) => piezas[tipo].filter((n) => !faltan.some((f) => f[tipo].includes(n)) && !esAjena(n));
  const nombres = [...new Set(faltan.flatMap((f) => [...f.comandos.map((n) => `/${n}`), ...f.agentes, ...f.skills]))];
  if (nombres.length) aviso(`Del diseño no se instaló: ${nombres.join(", ")}.`, `repite ${orden}; si sigue igual, reinstala el paquete de Fragua.`);
  return [`${queda("agentes").length} agentes`, `${queda("skills").length} skills`, ...queda("comandos").map((n) => `/${n}`)];
}

/** Guarda integraciones y perfil en `.sdd/sdd.config.yaml` (sección `instalacion`). */
function guardarInstalacion(inst) {
  const ruta = join(PROYECTO, ".sdd", "sdd.config.yaml");
  if (!existsSync(ruta)) return;
  const yaml = leerSeguro(ruta);
  if (yaml === null) return;
  const carpeta = inst.carpeta ? (relative(PROYECTO, inst.carpeta).startsWith("..") ? inst.carpeta : relative(PROYECTO, inst.carpeta).replaceAll("\\", "/")) : null;
  // Sin preguntar otra vez (un update, o init sin nadie delante) se conserva lo elegido
  const tipo = inst.tipo ?? leerInstalacionGuardada().tipo;
  const bloque = [
    "instalacion:",
    `  integracion: "${inst.claves[0]}"`,
    `  perfil: "${inst.perfil}"`,
    ...(inst.claves.length > 1 ? [`  integraciones: "${inst.claves.join(",")}"`] : []),
    ...(carpeta ? [`  carpeta_skills: ${JSON.stringify(carpeta)}`] : []),
    ...(inst.conHooks ? ["  con_hooks: true"] : []),
    ...(inst.sinHooks ? ["  sin_hooks: true"] : []),
    ...(inst.conMcp ? ["  con_mcp: true"] : []),
    ...(tipo === "pagina" ? ['  tipo: "pagina"'] : []),
    "",
  ].join("\n");
  const normal = yaml.replace(/\r\n/g, "\n");
  const sin = normal.replace(/^instalacion:[^\n]*\n(?:[ \t]+[^\n]*\n?)*/m, "");
  const nuevo = sin.replace(/\n*$/, "\n\n") + bloque;
  if (nuevo !== normal) escribirSeguro(ruta, nuevo);
}

/**
 * Lo que pasa si el guardián falla en Codex y Antigravity. Es la misma frase en SECURITY.md, README.md, docs/hooks.md y
 * docs/ANFITRIONES.md (la comprueba tests/textos-verdad-docs.test.js): la herramienta deja pasar, pero la orden registrada no.
 */
const FRASE_FALLA_ABIERTA_CON_ORDEN = "La herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar node, la acción pasa.";

/** Qué se instaló, qué no y cómo invocar la primera skill, por herramienta. */
function resumenInstalacion(inst, tipo = "programa", ruta = /** @type {"guiado"|"tecnico"} */ ("guiado")) {
  for (const clave of inst.claves) {
    const p = PERFILES[clave];
    const n = cuentaDe(clave);
    console.log("");
    titulo(`${PRODUCTO} para ${p.nombre} — ${inst.perfil === "completo" ? "todo instalado" : "camino principal"}`);
    const faltan = inst.perfil === "completo" ? null : "el resto de comandos, agentes y skills. Para instalarlo: fragua update --ruta tecnico";
    if (p.cubreRoles && p.comandos.formato === "md") {
      const lista = inst.perfil === "completo" ? "todos los comandos, agentes, skills" : `los comandos del camino principal, ${n.nativos} agentes, ${n.skills} skills`;
      // Solo se dice lo que de verdad quedó: sin ganchos registrados no hay guardián, y con --global no hay AGENTS.md
      const ganchos = n.hooks ? `hooks, ${archivoDeHooks(p) || "su configuración"} y ` : "";
      const agentes = inst.global ? "sin AGENTS.md (--global no toca ningún proyecto)" : "AGENTS.md";
      info(`Instalado: ${lista}, ${ganchos}${p.instrucciones.archivo} en ${p.skills.proyecto?.split("/")[0]}/; ${agentes}.`);
      nota(`No instalado: ${faltan ?? "nada omitido."}`);
      if (!n.hooks) nota("No instalado: hooks (guardián, memoria de agentes). Sin el guardián, las reglas de AGENTS.md se piden, no se imponen.");
    } else {
      const comandos = n.comandos ? `${n.comandos} comandos en ${inst.global ? p.rutasGlobales?.comandos : `${p.comandos.carpeta}/`}, ` : "";
      const instrucciones = inst.global ? "sin AGENTS.md (--global no toca ningún proyecto)." : "AGENTS.md.";
      info(`Instalado: ${n.skills} skills propias, ${n.generadas} skills de comandos y ${n.roles} roles (los agentes, como skills rol-*) en ${n.destino}; ${comandos}${instrucciones}`);
      if (n.hooks) {
        info(`Hooks registrados en ${n.hooks}: guardián${p.hooks?.posteriores.length ? ` y, tras la herramienta, ${p.hooks.posteriores.join(", ")}` : ""}. Sin probar en la herramienta real salvo lo que diga docs/ANFITRIONES.md.`);
        nota(`${p.hooks?.fallaAbierto ? (ANFITRIONES_GUARDIAN_HIJO.includes(clave) ? FRASE_FALLA_ABIERTA_CON_ORDEN : "Falla abierto: la herramienta deja pasar la acción si el hook falla o agota su tiempo, y también si `node` no arranca; solo el código 2 bloquea.") : p.hooks?.fallaAbierto === false ? "Falla cerrado según su documentación." : "No está confirmado si falla abierto o cerrado."}`);
      } else {
        nota("No instalado: hooks (guardián, memoria de agentes). Sin el guardián, las reglas de AGENTS.md se piden, no se imponen (--con-hooks lo registra donde la herramienta lo admite).");
      }
      if (p.agentes.formato) info(`Agentes nativos de ${p.nombre}: ${n.nativos} en ${inst.global ? p.rutasGlobales?.agentes ?? "(sin carpeta personal confirmada)" : `${p.agentes.carpeta}/`} (${FORMATOS_NATIVOS[p.agentes.formato]?.nota ?? "formato propio"}).`);
      else nota("Agentes nativos: no se generan para esta herramienta (formato sin confirmar); los roles rol-* hacen el mismo trabajo.");
      if (n.nativosOmitidos.length) nota(`  Sin versión nativa (siguen como rol-*): ${n.nativosOmitidos.length} agente(s).`);
      if (faltan) nota(`No instalado: ${faltan}`);
      nota(n.nativos
        ? `Delegación entre agentes: hay agentes nativos de ${p.nombre} (según su documentación; delegar en ellos no está probado con un modelo). Donde no se delegue, el rol rol-* se carga en la misma conversación y lo paralelo pasa a secuencial.`
        : "Delegación entre agentes: sin subagentes, un rol se carga y se ejecuta en la misma conversación; lo paralelo pasa a secuencial.");
    }
    if (n.mcp) info(`MCP: servidor «fragua» declarado en ${n.mcp}.`);
    else if (!inst.conMcp) nota(`MCP: no declarado. Para conectar el servidor de Fragua: fragua init --integracion ${clave} --con-mcp`);
    nota(`Cómo invocar: ${p.invocacion}. Primera orden: ${tipo === "pagina" ? primeraOrden("guiado", p) : `${primeraOrden(ruta, p)} "describe tu idea aquí"; ${PUERTA[ruta].resumen}`}.`);
  }
  if (omitidas.length) aviso(`${omitidas.length} archivo(s) ya existían y no se pisaron.`, "mira arriba cuáles son; muévelos y repite si quieres los de Fragua.");
  console.log("");
}

// ─── settings.json (no sobreescribe) ────────────────────────────────────────────

/**
 * Código de salida cuando la instalación terminó pero el guardián no quedó registrado (distinto de 0 y de 1, que es
 * «algo no se pudo escribir»). Propuesta: 3; el valor definitivo es decisión del dueño (spec 2026-11-29-instalacion-y-primer-paso-2a, CA-I06).
 */
export const CODIGO_SALIDA_INSTALACION_INCOMPLETA = 3;

/** Se pone a true cuando `copiarSettings` no pudo dejar registrado el guardián en el `settings.json` de Claude Code. */
let guardianSinRegistrar = false;

/** Se pone a true cuando en esta ejecución cambió algo que Fragua había escrito en un settings.json. */
let settingsMigrado = false;

/** Guarda una copia exacta del settings.json antes de cambiarlo, sin pisar otra. Devuelve su ruta, o null si no pudo. */
function guardarCopiaPrevia(dest, texto) {
  for (let i = 1; i <= 20; i++) {
    const ruta = `${dest}.copia-previa${i > 1 ? `-${i}` : ""}`;
    try { if (crearArchivo(raizPara(ruta), ruta, texto)) return ruta; } catch { /* ocupado por algo que no es un archivo, o sin permiso: se prueba otro nombre */ }
  }
  return null;
}

/**
 * Pasa al registro actual lo que escribió una versión anterior de Fragua, dejando antes una copia exacta: sin copia no se
 * cambia nada (spec 2026-12-04-instalacion-que-bloquea-de-verdad, CA-002).
 * @returns {string|null} el contenido que queda en el archivo, o null si había que cambiarlo y no se pudo
 */
function migrarRegistroAnterior(dest, previo, global) {
  const m = migrarSettings(previo, { global });
  if (!m.cambiado) return previo;
  const copia = guardarCopiaPrevia(dest, previo);
  if (copia === null) {
    aviso(`No se cambia ${dest}: no se pudo guardar una copia previa junto a él (${dest}.copia-previa).`, "libera ese nombre o borra copias antiguas, y repite la orden.");
    sinEscribir.push(dest);
    return null;
  }
  if (!escribirSeguro(dest, m.texto)) return null;
  settingsMigrado = true;
  vistaCorta()?.anadidos.add("la configuración de tu asistente (con una copia previa al lado)");
  info(`${m.guardian ? "Registro del guardián pasado a la forma actual" : `Órdenes de ${PRODUCTO} ancladas en tu carpeta personal`} en ${dest}. La versión anterior quedó en ${copia}`);
  return m.texto;
}

/** El nombre del archivo donde una herramienta registra sus hooks, el que dice su perfil (vacío si no tiene hooks). @param {any} p */
const archivoDeHooks = (p) => (p?.hooks?.archivo ? basename(p.hooks.archivo) : "");

/** `update` no añade ganchos: solo pasa a la forma actual lo que escribió una versión anterior. */
function migrarSettingsInstalado(p, carpetaPropia, { global }) {
  const dest = join(carpetaPropia, archivoDeHooks(p));
  let estado;
  try { estado = lstatSync(dest); } catch { return; }
  if (estado.isSymbolicLink()) { aviso(`${dest} es un enlace: no se revisa ni se cambia.`, "ejecuta fragua doctor; si dice que el registro del guardián es el anterior, cámbialo a mano."); return; }
  const previo = leerSeguro(dest);
  if (previo === null) { sinEscribir.push(dest); return; }
  migrarRegistroAnterior(dest, previo, global);
}

/** Si se puede saber la versión de Claude Code y es anterior a la que garantiza el bloqueo, se dice; si no, cuál hace falta. */
function avisarVersionDeClaude() {
  const version = versionDeClaudeCode(PROYECTO);
  const minima = VERSION_QUE_BLOQUEA_ANTE_FALLOS;
  if (version !== null && esVersionAnterior(version, VERSION_CON_ARGS)) {
    aviso(`Tu Claude Code es la ${version}, anterior a la ${VERSION_CON_ARGS}: no entiende el registro que escribe Fragua y el guardián no protege.`, `actualiza Claude Code a la ${minima} o posterior y comprueba con fragua doctor.`);
  } else if (version !== null && esVersionAnterior(version, minima)) {
    aviso(`Tu Claude Code es la ${version}: el guardián solo detiene la acción ante cualquier fallo suyo desde la ${minima}.`, "actualiza Claude Code y comprueba con fragua doctor.");
  } else if (version === null) {
    const vista = vistaCorta();
    if (vista) vista.claudeDesde = minima;
    nota(`El guardián necesita Claude Code ${minima} o posterior para detener la acción ante cualquier fallo suyo (compruébalo con: claude --version).`);
  }
}

/**
 * Registra los hooks de Fragua en el archivo de hooks de la carpeta propia de la herramienta: si no existe lo crea de la plantilla; si existe, pasa al
 * registro actual lo que escribió una versión anterior y añade los que falten sin tocar nada de la persona
 * (core/instalacion/fusionar-settings.js). Si existe y no se puede leer, no lo toca y deja marcado que el guardián no quedó
 * registrado.
 */
function copiarSettings(p, carpetaPropia, { global = false } = {}) {
  // El archivo y la plantilla del paquete los dice el perfil de la herramienta
  const nombre = archivoDeHooks(p);
  const dest = join(carpetaPropia, nombre);
  const src = join(PLUGIN_DIR, ...String(p.hooks?.plantillaPaquete ?? "").split("/"));
  if (!nombre || !p.hooks?.plantillaPaquete || !existsSync(src)) {
    aviso(`No se encontró ${nombre || "el archivo de hooks"} de plantilla en ${src} — se omite`, "reinstala Fragua: le falta una plantilla.");
    guardianSinRegistrar = true;
    return;
  }
  // Los ganchos se instalan en la carpeta propia de la herramienta (`hooks/`); en global, además, anclados en la carpeta personal
  const delProyecto = JSON.parse(readFileSync(src, "utf8"));
  const plantilla = global ? plantillaGlobal(delProyecto) : delProyecto;
  let existe = false;
  try { lstatSync(dest); existe = true; } catch { /* no existe */ }
  let previo = null;
  if (existe) {
    previo = leerSeguro(dest);
    if (previo === null) { guardianSinRegistrar = true; sinEscribir.push(dest); return; }
    previo = migrarRegistroAnterior(dest, previo, global);
    if (previo === null) return;
  }
  const r = fusionarSettings(previo, plantilla);
  if (r.error) {
    aviso(`${nombre} en ${carpetaPropia} no se pudo fusionar y no se modifica: ${r.error}`, `Corrígelo y vuelve a ejecutar, o añade a mano los hooks de: ${src}`);
    guardianSinRegistrar = true;
    return;
  }
  if (previo === null) {
    if (crearNuevo(dest, r.texto)) info(`Settings de seguridad instalados (${dest})`);
    else guardianSinRegistrar = true;
  } else if (r.cambiado) {
    if (escribirSeguro(dest, r.texto)) {
      vistaCorta()?.anadidos.add(`la configuración de ${p.nombre}`);
      info(`Hooks de ${PRODUCTO} añadidos a tu ${nombre} existente (${dest}); tus permisos y hooks se conservan`);
    } else guardianSinRegistrar = true;
  } else {
    info(`${nombre} ya tiene los hooks de ${PRODUCTO} (${dest})`);
  }
  if (!guardianSinRegistrar) avisarVersionDeClaude();
}

// ─── Estructura .sdd/ del proyecto ──────────────────────────────────────────────

const HOOKS_README = `# Hooks personalizados de Fragua

Coloca aquí tus scripts ejecutables para integrar tu flujo de trabajo con Fragua.

## Hooks por fase

- \`antes_constitucion.sh\`    \`despues_constitucion.sh\`
- \`antes_especificar.sh\`     \`despues_especificar.sh\`
- \`antes_aclarar.sh\`         \`despues_aclarar.sh\`
- \`antes_planificar.sh\`      \`despues_planificar.sh\`
- \`antes_tareas.sh\`          \`despues_tareas.sh\`
- \`antes_analizar.sh\`        \`despues_analizar.sh\`
- \`antes_implementar.sh\`     \`despues_implementar.sh\`
- \`antes_cada_tarea.sh\`      \`despues_cada_tarea.sh\`  (recibe T_ID como arg)
- \`antes_verificar.sh\`       \`despues_verificar.sh\`
- \`antes_importar.sh\`

Recuerda dar permiso de ejecución a tus hooks en sistemas Unix:
\`chmod +x .sdd/hooks/tu-hook.sh\`
`;

/** El núcleo neutral, el mismo para cualquier herramienta. */
function configurarSdd(perfil = PERFIL_POR_DEFECTO) {
  titulo("Configurando estructura .sdd/ del proyecto...");

  const sub = [
    "memoria",
    "especificaciones",
    "cambios",
    "arquitectura",
    join("dominio", "definiciones"),
    "hooks",
    "plantillas",
  ];
  for (const d of sub) {
    crearDir(join(PROYECTO, ".sdd", d));
  }

  // Plantillas
  copyMd(join(PLUGIN_DIR, "plantillas"), join(PROYECTO, ".sdd", "plantillas"));
  info("Plantillas copiadas a .sdd/plantillas/");

  // Config (no sobreescribe)
  const configDest = join(PROYECTO, ".sdd", "sdd.config.yaml");
  if (!existsSync(configDest)) {
    const origen = PERFILES_DE_INSTALACION[perfil].configuracion;
    if (crearNuevo(configDest, readFileSync(join(PLUGIN_DIR, "configuracion-ejemplo", origen)))) {
      info("Configuración por defecto copiada (.sdd/sdd.config.yaml)");
    }
  } else {
    aviso("Configuración ya existe — no se sobreescribe", "nada si quieres conservarla; para partir de cero, muévela y repite fragua init.", null);
    vistaCorta()?.conservados.add(".sdd/sdd.config.yaml");
  }

  // README de hooks (no sobreescribe)
  const hooksReadme = join(PROYECTO, ".sdd", "hooks", "README.md");
  if (!existsSync(hooksReadme)) {
    if (crearNuevo(hooksReadme, HOOKS_README)) info("README de hooks creado (.sdd/hooks/README.md)");
  }

  // Documentación local (opcional): solo los documentos de usuario, con sus enlaces resueltos dentro de la copia
  const docsDest = join(PROYECTO, ".sdd", "docs");
  if (!existsSync(docsDest)) copiarDocumentacion(docsDest);
}

/** Copia la lista declarada de documentos de usuario (core/instalacion/documentos-usuario.js). @param {string} destino */
function copiarDocumentacion(destino) {
  if (crearDir(destino) === undefined) return;
  let copiados = 0;
  for (const nombre of DOCUMENTOS_DE_USUARIO) {
    const texto = reescribirEnlaces(readFileSync(join(PLUGIN_DIR, "docs", nombre), "utf8"), DOCUMENTOS_DE_USUARIO);
    if (escribirSeguro(join(destino, nombre), texto)) copiados++;
  }
  if (copiados === DOCUMENTOS_DE_USUARIO.length) info(`Documentación de usuario copiada a .sdd/docs/ (${copiados} documentos)`);
}

// ─── Fin ─────────────────────────────────────────────────────────────────────────

/** Recuadro de cierre: cabecera y cuerpo, ajustados a 62 columnas (una línea más larga se deja salir). */
function caja(cabecera, cuerpo) {
  const fila = (t) => console.log(`  ║${t.padEnd(62)}║`);
  console.log("");
  console.log(`  ╔${"═".repeat(62)}╗`);
  // El emoji de la cabecera ocupa dos columnas y cuenta una
  for (const t of cabecera) console.log(`  ║${t.padEnd(61)}║`);
  console.log(`  ╠${"═".repeat(62)}╣`);
  fila("");
  for (const t of cuerpo) fila(t);
  fila("");
  console.log(`  ╚${"═".repeat(62)}╝`);
  console.log("");
}

/** @param {string} [perfil] perfil de instalación efectivo (CA-001-04) @param {any} [herramienta] @param {string|null} [tipo] «pagina»: los pasos van en su hoja de ruta */
function pasosFinales(perfil = PERFIL_POR_DEFECTO, herramienta = PERFILES[INTEGRACION_POR_DEFECTO], tipo = null, ruta = /** @type {"guiado"|"tecnico"} */ ("guiado")) {
  const o = (comando) => ordenDe(herramienta, comando);
  if (tipo === "pagina") {
    caja([`                  ✅  ${PRODUCTO} instalado`], [
      "   Para una página sencilla no hace falta nada más: ni clave,",
      "   ni Docker, ni firmar. Los tres pasos están aquí debajo.",
    ]);
    return;
  }
  caja([`                  ✅  ${PRODUCTO} instalado`], [
    "   1. Comprueba el entorno:   fragua doctor",
    "",
    `   2. Abre ${herramienta.nombre} y escribe:`,
    `      ${primeraOrden(ruta, herramienta)} "describe tu idea aquí"`,
    "",
    ...(ruta === "guiado"
      ? ["      Te acompaña hasta la firma, que haces tú una sola vez:", "      fragua aprobar spec. Después construye."]
      : ["      Tu idea pasa a una especificación que apruebas tú;", `      después va ${o("sdd.planificar")}. Las tareas las firmas aparte: dos veces.`]),
    "",
    `   ¿Necesitas ayuda? Escribe:  ${o("forge")} ayuda`,
  ]);
  if (perfil === "completo") {
    info(`Los ${nombresDeComandos().length} comandos están en el menú «/».`);
  } else {
    info("En el menú «/» está el camino principal, con los agentes y skills que usa. Para todo: fragua update --ruta tecnico");
  }
  // La ruta citada tiene que existir en el proyecto (spec 2026-11-30-camino-ligero-accesible, RF-003)
  const rutaGuia = rutaDeLaGuia(PROYECTO);
  info(rutaGuia ? `Guía de 15 minutos: ${rutaGuia}` : "Guía de 15 minutos: docs/PRIMEROS-15-MINUTOS.md del repositorio de Fragua (no se copió a este proyecto)");
  console.log("");
}

// ─── Comandos ───────────────────────────────────────────────────────────────────

/** La sección de Fragua en el archivo de instrucciones propio de una herramienta: sus órdenes salen del perfil. */
const seccionDeFragua = (/** @type {import("../../core/enrutador/perfiles.js").Perfil} */ herramienta) => `
## ${PRODUCTO}

${PRODUCTO} está activo en este proyecto: desarrollo guiado por especificaciones en ${herramienta.nombre}.

### Comandos principales
- \`${ordenDe(herramienta, "forge")} "tu idea"\` — Inicia o continúa el flujo, de la especificación a la verificación
- \`${ordenDe(herramienta, "sdd.estado")}\` — Dice en qué punto está el proyecto y qué espera de ti
- \`fragua ui\` — Abre el panel de progreso en el navegador

Para que te expliquen qué está pasando, pídelo con palabras («explícame qué pasó»). El resto de comandos se instala con \`fragua update --ruta tecnico\`.

### Archivos de ${PRODUCTO} (no editar a mano)
- \`.sdd/estado.json\` — Estado del flujo
- \`.sdd/observabilidad/consumo.jsonl\` — Registro de consumo de los agentes
- \`.sdd/sdd.config.yaml\` — Configuración del proyecto

### Cómo interpretar \`.sdd/\`
- \`pipeline_step\`: fase actual (idea → discovery → ir → design → spec → plan → tasks → code → done)
- \`especificacion_activa\` (o \`spec_activa\`): spec en uso
- \`plan_activo\`: plan de tareas generado
`;

export const CLAUDE_MD_VERSION = pluginVersion();
const CLAUDE_MD_VERSION_TAG = `<!-- forge-version: ${CLAUDE_MD_VERSION} -->`;

/** El encabezado con el nombre anterior: un dato que se reconoce en archivos ya escritos, no un texto para la persona. */
const NOMBRE_ANTERIOR_DEL_ENCABEZADO = PRODUCTO_ANTIGUO;

/** @returns {boolean} false: el archivo no se pudo tratar (enlace o ilegible) */
function integrarSeccion(cwd, herramienta) {
  const archivo = herramienta.instrucciones.archivo;
  const claudeMdPath = join(cwd, archivo);
  // Un enlace (a otro archivo, a una carpeta o colgante) no se sigue ni para leer ni para escribir
  try {
    if (lstatSync(claudeMdPath).isSymbolicLink()) {
      aviso(`${archivo} es un enlace simbólico o una unión — no se modifica (no se escribe a través de enlaces)`, "sustituye el enlace por un archivo normal y repite.");
      sinEscribir.push(claudeMdPath);
      return false;
    }
  } catch { /* no existe: se crea */ }
  const seccionCompleta = seccionDeFragua(herramienta).trimEnd() + "\n" + CLAUDE_MD_VERSION_TAG + "\n";

  let existe = false;
  try { lstatSync(claudeMdPath); existe = true; } catch { /* no existe */ }
  if (existe) {
    // `leerSeguro`: una carpeta o una tubería con nombre no se lee (la tubería colgaba `init`)
    const contenido = leerSeguro(claudeMdPath);
    if (contenido === null) { sinEscribir.push(claudeMdPath); return false; }
    const previa = seccionExistente(contenido);
    if (previa) {
      // Actualizar la sección existente (también la del nombre anterior); lo de antes y lo de después se conserva
      const antes = contenido.slice(0, previa.inicio).trimEnd();
      const despues = contenido.slice(previa.fin).replace(/^(\r?\n)+/, "");
      const nuevo = (antes ? antes + "\n" + seccionCompleta : seccionCompleta.replace(/^\n+/, "")) + (despues ? "\n" + despues : "");
      if (nuevo !== contenido && escribirSeguro(claudeMdPath, nuevo)) info(`Sección ${PRODUCTO} en ${archivo} actualizada a v${CLAUDE_MD_VERSION}`);
      return true;
    }
    // Añadir sección al final del archivo existente
    const nuevo = contenido.trimEnd() + "\n\n" + seccionCompleta;
    if (escribirSeguro(claudeMdPath, nuevo)) { vistaCorta()?.anadidos.add(archivo); info(`Sección ${PRODUCTO} añadida a ${archivo} existente`); }
  } else {
    const contenido = `# Instrucciones del proyecto\n` + seccionCompleta;
    if (crearNuevo(claudeMdPath, contenido)) info(`${archivo} creado con sección ${PRODUCTO}`);
  }
  return true;
}

/**
 * La sección que escribió Fragua en un archivo de instrucciones: desde su encabezado hasta la marca de versión o, sin ella, hasta
 * el siguiente encabezado de segundo nivel. Un «## Fragua» sin la marca lo escribió la persona y no se toca; el del nombre
 * anterior se reconoce siempre, como hasta ahora.
 * @param {string} contenido
 * @returns {{ inicio: number, fin: number } | null}
 */
export function seccionExistente(contenido) {
  for (const m of contenido.matchAll(/^## (FORGE|Fragua)[ \t]*\r?$/gm)) {
    const resto = contenido.slice(m.index);
    const siguiente = resto.slice(m[0].length).search(/\n## /);
    const bloque = siguiente === -1 ? resto : resto.slice(0, m[0].length + siguiente);
    const marca = /<!-- forge-version: [^\n]*?-->[^\n]*\n?/.exec(bloque);
    if (m[1] !== NOMBRE_ANTERIOR_DEL_ENCABEZADO && !marca) continue;
    return { inicio: m.index, fin: m.index + (marca ? marca.index + marca[0].length : bloque.length) };
  }
  return null;
}

/**
 * Lo que Fragua escribe en `AGENTS.md` hoy para este proyecto: de su constitución o de la plantilla mínima, adaptado a las
 * herramientas dadas. `conGuardian(perfil)` dice si el guardián de esa herramienta está registrado (cambia el texto).
 * La comparten `init` y `fragua desinstalar` (que borra `AGENTS.md` solo si es exactamente esto).
 * @param {string} cwd @param {any[]} perfiles @param {(perfil: any) => boolean} conGuardian
 * @returns {{ contenido: string, origen: string }}
 */
function generarAgentsMdDelProyecto(cwd, perfiles, conGuardian) {
  // Las lecturas de insumos pasan por la misma política que las escrituras: el contenido de un archivo enlazado a fuera no entra en AGENTS.md (N-07)
  const constitucion = leerSeguro(join(cwd, ".sdd", "memoria", "constitucion.md"));
  const plantilla = readFileSync(join(PLUGIN_DIR, "plantillas", "AGENTS.md"), "utf8");

  // Solo datos del propio proyecto y nunca su ruta: el nombre de su manifiesto y su comando de pruebas
  let nombre;
  try { nombre = JSON.parse(leerSeguro(join(cwd, "package.json")) ?? "").name; } catch { /* sin manifiesto de Node */ }
  let pruebas;
  try {
    const orden = detectStack(cwd).test_cmd;
    // Una orden que solo avisa de que no hay pruebas no se escribe como si fuera la orden de pruebas
    pruebas = orden && !orden.startsWith("echo ") ? orden : undefined;
  } catch { /* sin stack reconocible */ }

  const generado = generarAgentsMd({ constitucion, plantilla, nombre: typeof nombre === "string" ? nombre : undefined, pruebas });
  let contenido = generado.contenido;
  // Si alguna herramienta necesita adaptación: sus órdenes en su sintaxis y el flujo de Fragua en ella, con lo que no está
  // activo. Si todas leen la fuente tal cual, el archivo es el de siempre.
  if (perfiles.some((p) => !p.sustituciones.textoNativo)) {
    const comandos = nombresDeComandos();
    contenido = perfiles.length === 1
      ? adaptarAgentsMd(contenido, { integracion: perfiles[0], prefijo: perfiles[0].prefijo, comandos, conHooks: conGuardian(perfiles[0]) })
      : adaptarAgentsMdVarias(contenido, { herramientas: perfiles.map((p) => ({ perfil: p, conHooks: conGuardian(p) })) });
  }
  return { contenido, origen: generado.origen };
}

/** Los textos que Fragua generaría hoy para `AGENTS.md` con las herramientas dadas, con el guardián registrado y sin él. */
export function contenidosEsperadosDeAgentsMd(cwd, claves) {
  const perfiles = claves.map((c) => PERFILES[c]).filter(Boolean);
  // El guardián de una herramienta cuenta como registrado si existe su archivo de hooks; además, los dos extremos
  const porArchivo = (p) => {
    if (!p.hooks?.archivo) return false;
    const ruta = join(cwd, ...String(p.hooks.archivo).split("/"));
    try { return /entrada[.]js|pre-tool-guard|fragua-guardian/.test(ruta) || /entrada[.]js|pre-tool-guard/.test(readFileSync(ruta, "utf8")); } catch { return false; }
  };
  return [...new Set([porArchivo, () => true, () => false].map((g) => generarAgentsMdDelProyecto(cwd, perfiles, g).contenido))];
}

/**
 * `AGENTS.md`: el archivo de instrucciones que leen los agentes de código (spec
 * 2026-10-09-puesta-al-dia, HU-003). Se genera de la constitución del proyecto o, si aún no
 * la tiene, de la plantilla mínima.
 *
 * Si el proyecto ya tiene uno, NO se toca: la propuesta se deja en `.sdd/AGENTS.propuesto.md`.
 * @param {string} cwd
 * @returns {"creado"|"propuesto"|"al_dia"}
 */
function integrarAgentsMd(cwd, inst = null) {
  const destino = join(cwd, "AGENTS.md");
  const perfiles = (inst?.claves ?? []).map((c) => PERFILES[c]);
  const { contenido, origen } = generarAgentsMdDelProyecto(cwd, perfiles, (p) => Boolean(guardianRegistrado(inst, p.clave)));
  const de = origen === "constitucion" ? "la constitución del proyecto" : "la plantilla mínima (el proyecto aún no tiene constitución)";

  // Un enlace (también colgante) no se sigue: `existsSync` lo vería «no existe» y se escribiría al otro lado
  let enlace = null;
  for (const ruta of [destino, join(cwd, ".sdd"), join(cwd, ".sdd", "AGENTS.propuesto.md")]) {
    try { if (lstatSync(ruta).isSymbolicLink()) { enlace = ruta; break; } } catch { /* no existe */ }
  }
  if (enlace) {
    aviso(`AGENTS.md no se escribe: ${enlace} es un enlace simbólico o una unión (no se escribe a través de ellos).`, "sustituye el enlace por un archivo o carpeta normal y repite fragua init.");
    sinEscribir.push(enlace);
    return "enlace";
  }

  let existe = false;
  try { lstatSync(destino); existe = true; } catch { /* no existe */ }
  if (!existe) {
    try {
      if (crearArchivo(cwd, destino, contenido)) {
        info(`AGENTS.md creado a partir de ${de}`);
        return "creado";
      }
    } catch (e) {
      if (!(e instanceof ErrorEnlace)) throw e;
      aviso(`AGENTS.md no se escribe: ${e.message}`, "quita el enlace y repite fragua init.");
      sinEscribir.push(e.ruta);
    }
  }
  const actual = leerSeguro(destino);
  if (actual === null) { sinEscribir.push(destino); return "enlace"; }
  if (actual.replace(/\r\n/g, "\n") === contenido) {
    info("AGENTS.md ya está al día");
    return "al_dia";
  }
  const propuesta = join(cwd, ".sdd", "AGENTS.propuesto.md");
  try {
    escribirArchivo(cwd, propuesta, contenido);
  } catch (e) {
    if (!(e instanceof ErrorEnlace)) throw e;
    aviso(`La propuesta de AGENTS.md no se escribe: ${e.message}`, "quita el enlace y repite fragua init.");
    sinEscribir.push(e.ruta);
    return "enlace";
  }
  aviso("AGENTS.md ya existe — no se sobreescribe", `Propuesta generada de ${de}: .sdd/AGENTS.propuesto.md (compárala y copia lo que quieras)`,
    { que: `Ya tenías un AGENTS.md y no se tocó: le faltan las reglas de ${PRODUCTO} para tu asistente. Qué hacer: pídele que una al tuyo lo que propone .sdd/AGENTS.propuesto.md.` });
  return "propuesto";
}

/**
 * ¿Pantalla corta? Es la de la ruta guiada. Quien pide el detalle, la ruta técnica, una instalación global o una pieza suelta
 * (un registro, un perfil o una carpeta) ve todo lo que se hizo.
 */
function quiereVistaCorta(/** @type {boolean} */ global) {
  const o = OPCIONES_INSTALACION;
  if (global || o.detalle || o.conHooks || o.sinHooks || o.conMcp || o.perfil !== null || o.carpetaSkills !== null) return false;
  return (rutaPedidaEnLinea() ?? leerRuta(process.cwd())) === "guiado";
}

/**
 * Qué se puede esperar del guardián en cada herramienta, sin darlo por probado, y cuándo no protege: lo mismo que FRASE_FALLA_ABIERTA_CON_ORDEN
 * y `avisarVersionDeClaude`, en palabras de quien no programa.
 * @param {import("../../core/enrutador/perfiles.js").Perfil[]} perfiles @param {string|null} claudeDesde @param {(que: string, hacer?: string) => void} [decir]
 */
function lineasDelGuardian(perfiles, claudeDesde, decir = aviso) {
  const con = perfiles.filter((p) => cuentaDe(p.clave).hooks);
  const sin = perfiles.filter((p) => !con.includes(p));
  const porAprobar = con.filter((p) => p.hooks?.aprobacionHumana);
  const puestos = con.filter((p) => !porAprobar.includes(p));
  const limite = (/** @type {typeof con} */ ps) => ps.filter((p) => p.hooks?.fallaAbierto).map((p) => (ANFITRIONES_GUARDIAN_HIJO.includes(p.clave) ? ` Si el guardián falla o tarda, la acción se frena; si ${p.nombre} no llega a arrancarlo, la acción pasa.` : ` Si el guardián falla, tarda o no arranca, ${p.nombre} deja pasar la acción.`)).join("");
  const version = claudeDesde === null ? "" : ` Para que frene también si falla él, hace falta Claude Code ${claudeDesde} o posterior (míralo con: claude --version).`;
  if (sin.length) decir(`Sin guardián en ${nombresDe(sin)}: nada frena una acción peligrosa del asistente.`, "lee lo que te pida ejecutar antes de aceptarlo; si se puede poner, lo dice fragua doctor --detalle.");
  if (porAprobar.length) decir(`El guardián, que frena acciones peligrosas, no actúa en ${nombresDe(porAprobar)} hasta que lo apruebes allí.${limite(porAprobar)}`, "abre esta carpeta en la herramienta, confía en ella y acepta lo que te pida para «fragua». Después: fragua doctor.");
  if (puestos.length) nota(`Guardián puesto en ${nombresDe(puestos)}, sin probar allí todavía (lo dirá fragua doctor). Si te pide permiso para «fragua», es de este programa.${version}${limite(puestos)}`);
}

/** Lo que ve quien instala por la ruta guiada: qué quedó, lo que tiene que saber y sus pasos. Los avisos salen todos. */
async function pantallaCorta({ perfiles, tipo, plantilla, detectada }, vista) {
  const lista = (/** @type {Set<string>} */ s) => [...s].join(", ");
  info(`${PRODUCTO} instalado para ${nombresDe(perfiles)}${detectada ? " (detectado por las carpetas del proyecto; para otro asistente: fragua init --integracion <nombre>)" : ""} en ${PROYECTO}`);
  const cambios = [
    ...(vista.anadidos.size ? [`Se añadió lo de ${PRODUCTO}, sin quitar nada tuyo, a: ${lista(vista.anadidos)}`] : []),
    ...(vista.conservados.size ? [`Ya existía y se conserva como estaba: ${lista(vista.conservados)}`] : []),
  ];
  if (cambios.length) nota(cambios.join(". "));
  // Con tres cosas que decir o más, cada aviso va en una sola línea: la pantalla no pasa de 15
  const decir = (/** @type {string} */ que, /** @type {string|undefined} */ hacer) => aviso(que, hacer, undefined, vista.avisos.length + vista.notas.length >= 3);
  for (const a of vista.avisos) decir(a.msg, a.hacer);
  for (const n of vista.notas) nota(n);
  lineasDelGuardian(perfiles, vista.claudeDesde, decir);
  const pasos = plantilla && plantilla.registro !== "sin-registrar" ? pasosConPlantilla(perfiles[0], plantilla) : null;
  if (plantilla && !pasos) nota(`El proyecto ya tenía estado: la especificación de la plantilla no se registró; está en ${plantilla.spec}`);
  await preguntarViaYGuiar({ herramienta: perfiles[0].clave, tipo, ruta: "guiado", pasos, siempre: true,
    // Con varios avisos cede sitio la única línea que no hace falta ya: quien ve esto ha podido ejecutar la orden
    windows: perfiles.length === 1 && vista.avisos.length < 2 });
}

export async function cmdInit(global, guided = false, withUi = false, preset = null, template = null) {
  if (!quiereVistaCorta(global)) { await instalar(global, guided, withUi, preset, template); return; }
  const imprimir = console.log;
  /** @type {string[]} */ const detalle = [];
  const vista = { avisos: [], notas: [], claudeDesde: null, anadidos: new Set(), conservados: new Set() };
  const soltar = () => { console.log = imprimir; fijarVistaCorta(null); };
  // Si algo falla o se para a medias, sale todo lo que se habría dicho: la pantalla corta es solo para una instalación que terminó
  const volcar = () => { soltar(); for (const l of detalle.splice(0)) imprimir.call(console, l); };
  process.once("exit", volcar);
  console.log = (...partes) => { detalle.push(partes.join(" ")); };
  fijarVistaCorta(vista);
  let hecho;
  try { hecho = await instalar(global, guided, withUi, preset, template); } finally {
    process.off("exit", volcar);
    if (hecho) soltar(); else volcar();
  }
  if (hecho) await pantallaCorta(hecho, vista);
}

/**
 * La instalación. Con la vista corta activa devuelve lo que necesita su pantalla en vez de imprimir el cierre.
 * @returns {Promise<{ perfiles: import("../../core/enrutador/perfiles.js").Perfil[], tipo: string|null, plantilla: any, detectada: boolean }|undefined>}
 */
async function instalar(global, guided, withUi, preset, template) {
  banner();
  validarPlantillas(preset, template);
  /** Lo que se dice al final, después del recuadro de cierre, para que no quede enterrado. */
  const avisosFinales = /** @type {{ que: string, hacer: string, llano?: { que: string, hacer: string } }[]} */ ([]);
  // E2-11: en una subcarpeta del repositorio se instalaría donde la herramienta no suele abrirse
  const subcarpeta = global ? null : avisoDeSubcarpeta(process.cwd());
  if (subcarpeta) avisosFinales.push({ que: subcarpeta.texto, hacer: subcarpeta.hacer });
  // Cada destino con su raíz: las carpetas personales para lo global, el proyecto (ya sin uniones) para lo local
  fijarRaices({ global });
  // Herramientas y perfil. Se valida antes de escribir nada: una clave o carpeta inválida no deja rastro.
  let inst = resolverInstalacion(global);
  // Página o programa: lo primero, porque decide qué se pregunta y qué pasos se enseñan (solo con una persona delante). No se
  // pregunta a quien ya lo dijo con una plantilla, un preset o el asistente, ni si ya hay un trabajo en marcha
  const tipo = global || guided || preset || template || existsSync(join(PROYECTO, ".sdd", "estado.json")) ? null : await preguntarTipo();
  // Si no se pudo saber qué asistente usa, se pregunta (solo con una persona delante)
  if (!global && !guided && inst.origen === "compatibilidad") {
    const elegida = await preguntarHerramienta();
    if (elegida) { OPCIONES_INSTALACION.integracion = elegida; inst = resolverInstalacion(global); }
  }
  if (tipo !== null) inst.tipo = tipo;
  const perfiles = inst.claves.map((c) => PERFILES[c]);
  // La herramienta que concentra lo suyo en una carpeta (registro por plantilla) la dice: es donde queda lo instalado
  const destinos = perfiles.map((p) => (p.registro === "plantilla" ? `${p.nombre}, ${carpetaPropiaDe(p, global)}` : p.nombre));
  console.log(`  Modo: ${global ? "GLOBAL" : "PROYECTO"} (${destinos.join(", ")})`);
  if (inst.origen === "detectada") console.log(`  Detectadas en el proyecto por sus carpetas: ${inst.claves.join(", ")}. Para otra: --integracion <clave>`);
  if (inst.origen === "compatibilidad") console.log(`  Sin --integracion ni carpetas de otra herramienta: se instala ${perfiles[0].nombre} (comportamiento anterior). Otras: --integracion <clave[,clave]>`);
  if (global) paso("preparar las carpetas personales", () => prepararGlobal(inst));
  if (template) console.log(`  Template: ${template}`);
  console.log("");

  // Si la orden de la herramienta no está en el PATH se dice, sin tratarlo como fallo (quien la usa desde un editor no la tiene)
  for (const { perfil: p, porEntorno } of ordenesQueFaltan(perfiles, { env: process.env, enPath: ejecutableEnPath })) {
    if (porEntorno) nota(`${p.nombre} CLI no está en el PATH, pero se detecta ${p.nombre} por su entorno: no hace falta.`);
    else aviso(`${p.nombre} CLI no detectado en PATH. Los archivos se instalarán de todos modos (si la usas desde un editor, no hace falta).`, "nada si la usas desde un editor; si la usas en la terminal, instálala o añádela a tu PATH.",
      { que: `No se encuentra la orden de ${p.nombre} en este equipo: si lo usas desde un editor, nada; si no, instálalo antes de seguir.` });
  }

  // --modo, --ruta y el alias --persona se validan antes de escribir nada
  validarModoYPersona(global, guided, preset);
  avisarAlias(preset);
  const { modo: modoPedido, persona: personaPedida } = OPCIONES_INSTALACION;
  if (personaPedida !== null && OPCIONES_INSTALACION.perfil === null) {
    inst.perfil = PERFIL_DE_PERSONA[personaPedida]; inst.perfilFijado = true; inst.perfilPorPersona = true;
  } else if (rutaPedidaEnLinea() === "tecnico" && OPCIONES_INSTALACION.perfil === null) {
    inst.perfil = "completo"; inst.perfilFijado = true; inst.perfilPorPersona = true;
  }
  // La ruta que ya había en el proyecto, leída antes de que una plantilla o un preset reescriban la configuración
  const rutaPrevia = global ? "guiado" : leerRuta(PROYECTO);
  const eraBoceto = !global && modoAnterior() === "prototipo";

  // El asistente pregunta antes de escribir nada: si no se completa, el proyecto queda como estaba
  let elegido = null;
  if (guided && global) aviso("--guided configura un proyecto: con --global no se hace ninguna pregunta.", "ejecuta fragua init --guided en la carpeta del proyecto.");
  else if (guided) {
    elegido = await preguntarAlAsistente();
    if (elegido === null) return;
    // La persona «experto» ve todas las órdenes, salvo que la línea de comandos o la configuración fijen otro perfil
    if (elegido.persona === "experto" && !inst.perfilFijado) { inst.perfil = "completo"; inst.perfilPorPersona = true; }
  }

  // La ruta guiada, la de por defecto, recibe además el departamento de diseño (consenso3 340, D1-B7; J-04)
  const rutaElegida = elegido?.ruta ?? rutaPedidaEnLinea();
  const ruta = rutaElegida ?? rutaPrevia;
  ponerPiezasDeRuta(inst, ruta, activosDelProyecto(global, { preset, template }));

  // Un destino raro (carpeta donde va un archivo, tubería, archivo en uso) no puede tumbar el resto
  paso("copiar el núcleo", () => copiarNucleo(inst));

  if (!global) {
    paso("estructura .sdd/", () => configurarSdd(inst.perfil));
    paso("archivos locales fuera del control de versiones", () => excluirLoLocal());
    for (const p of perfiles) paso("archivos propios", () => copiarArchivosExtra(p));
  }

  const plantilla = template ? paso(`template ${template}`, () => aplicarTemplate(template, inst.perfil)) ?? null : null;

  if (preset) {
    paso(`preset ${preset}`, () => aplicarPreset(preset));
  }

  // Después de la plantilla y del preset, que reescriben la configuración
  if (elegido !== null) paso("configuración elegida", () => aplicarAsistente(elegido));
  if (modoPedido !== null) paso("modo de riesgo", () => aplicarModo({ riesgo: modoPedido }));
  // Se guarda la que se pidió, y la que ya había si la plantilla o el preset reescribieron la configuración sin ella.
  // Si recibe el diseño de la ruta guiada se anota siempre: sin anotar, update creería que falta y lo «añadiría» otra vez.
  const yamlDeProyecto = join(PROYECTO, ".sdd", "sdd.config.yaml");
  const sinAnotar = ruta === "guiado" && inst.perfil !== "completo" && existsSync(yamlDeProyecto) && !/^ruta:/m.test(leerSeguro(yamlDeProyecto) ?? "");
  if (!global && (rutaElegida !== null || leerRuta(PROYECTO) !== ruta || sinAnotar)) paso("ruta", () => guardarRuta(PROYECTO, ruta));
  const persona = elegido?.persona ?? personaPedida;
  if (persona !== null) {
    paso("persona", () => guardarPersona(/** @type {any} */ (persona)));
    if (persona === "equipo") info("Todavía no hay funciones de equipo; se instalan todas las órdenes.");
  }
  if (eraBoceto && modoAnterior() !== "prototipo") for (const linea of CHECKLIST_DEL_BOCETO) { info(linea); vistaCorta()?.avisos.push({ msg: linea }); }

  if (!global && (inst.explicita || inst.perfilPorPersona || inst.origen !== "compatibilidad" || tipo === "pagina" || leerInstalacionGuardada().tipo)) paso("guardar integración y perfil", () => guardarInstalacion(inst));
  // Qué diseño se instaló y cómo instalar sin él (informe 540, sección 1)
  if (ruta === "guiado" && inst.perfil !== "completo") info(`Diseño instalado: ${disenoEnDisco(inst, "fragua init").join(", ").replace(/, (?=[^,]*$)/, " y ")}. Sin él: fragua init --ruta tecnico --perfil esencial`);

  if (!global) {
    paso("AGENTS.md", () => integrarAgentsMd(PROYECTO, inst));
    for (const clave of inst.claves) paso("puente de instrucciones", () => instalarPuente(clave));
  }

  if (withUi) {
    avisarDelPanel();
  }

  if (!global) {
    avisarModoFinal();
    // Un modo exigente nace con requisitos sin cumplir: se dice al final, y la especificación de la plantilla los refleja
    const pide = exigenciasPendientes();
    if (plantilla && pide.contenedor) paso("pruebas de la plantilla en contenedor", () => probarEnContenedor(plantilla.spec));
    if (pide.faltan.length) avisosFinales.push(avisoDePuertas(pide));
  }
  const lenguaje = global ? null : avisoDeLenguaje(PROYECTO);
  if (lenguaje) avisosFinales.push({ que: lenguaje.texto, hacer: lenguaje.hacer });
  if (!global && !fraguaEnPath()) {
    const d = diagnosticoSinOrden({ proyecto: PROYECTO, paquete: PLUGIN_DIR, perfiles });
    if (d) avisosFinales.push(d);
  }

  // Con algo sin escribir no se dice «instalado»: sale con código 1 y dice qué faltó
  if (!cerrarSiFalto("fragua init")) return;

  // Sin el guardián registrado no se dice «instalado»: se avisa y se sale con un código propio (CA-I06)
  if (guardianSinRegistrar) {
    const p = perfiles.find((x) => x.registro === "plantilla") ?? perfiles[0];
    console.log("");
    console.log(`  INSTALACIÓN INCOMPLETA: el guardián no quedó registrado en ${p.hooks?.archivo}.`);
    console.log(`  Sin él, ${p.nombre} no pasa las acciones por la comprobación de seguridad de ${PRODUCTO}.`);
    console.log(`  Corrige o mueve ese ${archivoDeHooks(p) || "archivo"} (los avisos de arriba dicen por qué) y vuelve a ejecutar: fragua init`);
    console.log("");
    process.exitCode = CODIGO_SALIDA_INSTALACION_INCOMPLETA;
    return;
  }

  if (vistaCorta() && ruta === "guiado") {
    if (omitidas.length) aviso(`${omitidas.length} archivo(s) tuyos se llaman igual que los de ${PRODUCTO} y no se tocaron: ${omitidas.slice(0, 3).map((r) => relative(PROYECTO, r).replaceAll("\\", "/")).join(", ")}${omitidas.length > 3 ? "…" : ""}. Esa parte no quedó instalada.`, "si la quieres, mueve esos archivos y repite fragua init.");
    for (const a of avisosFinales) aviso(a.que, a.hacer, a.llano);
    return { perfiles, tipo, plantilla, detectada: inst.origen === "detectada" };
  }
  const soloLaFuente = perfiles.every((p) => p.sustituciones.textoNativo);
  const conResumen = !soloLaFuente || inst.explicita;
  if (conResumen) resumenInstalacion(inst, tipo ?? undefined, ruta);
  if (plantilla) pasosFinalesConTemplate(template, perfiles[0], plantilla, ruta);
  // Con una persona delante el recuadro sale siempre: es lo que las guías dicen que verá
  else if (!conResumen || tipo !== null) pasosFinales(inst.perfil, perfiles[0], tipo, ruta);
  for (const a of avisosFinales) aviso(a.que, a.hacer);
  if (!global) await preguntarViaYGuiar({ herramienta: inst.claves[0], tipo, ruta });
}

/** ¿Está el proyecto dentro de un repositorio de Git? Se mira el sistema de archivos (una carpeta o un archivo `.git` en él o en un padre). */
function dentroDeUnRepositorio(/** @type {string} */ desde) {
  for (let d = resolve(desde); ; d = dirname(d)) {
    if (existsSync(join(d, ".git"))) return true;
    if (dirname(d) === d) return false;
  }
}

/**
 * Añade al `.gitignore` del proyecto los archivos locales de cada persona (spec 2026-12-06-quitar-fragua-del-proyecto, apartado 3.1).
 * Solo con un repositorio: sin él no se crea un archivo que nadie usa. Lo escrito por la persona no se toca; repetirlo no cambia nada.
 */
function excluirLoLocal() {
  if (!dentroDeUnRepositorio(PROYECTO)) { nota("Sin repositorio de Git: no se toca .gitignore. Al crearlo, repite fragua init para dejar fuera los archivos locales."); return; }
  const ruta = join(PROYECTO, ".gitignore");
  let existe = false;
  try { lstatSync(ruta); existe = true; } catch { /* no existe */ }
  const actual = existe ? leerSeguro(ruta) : null;
  if (existe && actual === null) { sinEscribir.push(ruta); return; }
  const r = anadirLineasLocales(actual);
  if (!r.cambiado) return;
  if (existe) vistaCorta()?.anadidos.add(".gitignore");
  if (existe ? escribirSeguro(ruta, r.texto) : crearNuevo(ruta, r.texto)) info(`.gitignore: ${r.anadidas.length} línea(s) de archivos locales añadidas (aprobaciones, memoria de máquina, estado del motor).`);
}

/**
 * Lo que el modo del proyecto exige: contenedor, y qué puertas obligatorias faltan por declarar.
 * @returns {{ modo: string, contenedor: boolean, faltan: string[] }}
 */
function exigenciasPendientes() {
  let modo;
  // Un «modo:» que no se entiende ya lo ha dicho avisarModoFinal
  try { modo = leerModoDelProyecto(PROYECTO); } catch { return { modo: "", contenedor: false, faltan: [] }; }
  const { exigencias, riesgoEfectivo } = resolverModo({ riesgo: modo.riesgo, datos: modo.datos });
  const puertas = leerPuertas(PROYECTO);
  const declaradas = puertas.ok === false ? [] : puertas.puertas.map((p) => String(p.nombre));
  return { modo: riesgoEfectivo, contenedor: exigencias.aislamiento === "contenedor", faltan: exigencias.puertas_obligatorias.filter((p) => !declaradas.includes(p)) };
}

/** @param {{ modo: string, contenedor: boolean, faltan: string[] }} pide */
function avisoDePuertas(pide) {
  const puertas = pide.faltan.map((p) => `puertas.${p}`).join(", ");
  return {
    que: `El modo «${pide.modo}» de este proyecto nace con requisitos sin cumplir: falta declarar ${puertas}${pide.contenedor ? " y sus pruebas van en contenedor (Docker)" : ""}. Mientras falte, fragua run y fragua verificar no dan nada por bueno.`,
    hacer: `declara tu comprobación en .sdd/sdd.config.yaml, bajo «puertas:» (por ejemplo «  seguridad: gitleaks detect --no-banner», con esa herramienta instalada)${pide.contenedor ? ", ten Docker en marcha" : ""} y revisa con fragua doctor.`,
  };
}

/** La especificación recién copiada de una plantilla pide contenedor cuando el modo no admite probar en el equipo. */
function probarEnContenedor(/** @type {string} */ relativa) {
  const ruta = join(PROYECTO, ...relativa.split("/"));
  const texto = leerSeguro(ruta);
  if (texto === null) { sinEscribir.push(ruta); return; }
  escribirSeguro(ruta, texto.replace(/^pruebas_en: equipo(?=\r?$)/m, "pruebas_en: docker"));
}

/** Con `--global`: cada carpeta personal que se va a escribir es una raíz de escritura propia, y se dice si es una unión. */
function prepararGlobal(inst) {
  for (const clave of inst.claves) {
    const p = PERFILES[clave];
    if (p.registro === "plantilla") { const propia = carpetaPropiaDe(p, true); mkdirSync(propia, { recursive: true }); avisarEnlacesGlobales(propia); continue; }
    for (const r of Object.values(p.rutasGlobales ?? {})) {
      if (!r) continue;
      const dir = personal(r);
      mkdirSync(dir, { recursive: true });
      raices?.push({ raiz: dir });
    }
  }
}

/** Archivos propios de una herramienta que se copian si no existen (nunca se pisan). */
function copiarArchivosExtra(p) {
  for (const a of p.archivosExtra) {
    const destino = join(PROYECTO, ...a.destino.split("/"));
    if (existsSync(destino)) { aviso(`${a.destino} ya existe — no se sobreescribe`, "nada: se conserva el tuyo.", null); vistaCorta()?.conservados.add(a.destino); continue; }
    if (copiarSeguro(join(PLUGIN_DIR, ...a.origen.split("/")), destino)) info(`${a.destino} creado — ${a.nota}`);
  }
}

/** Lo que la herramienta necesita para leer `AGENTS.md`: su sección, si la tiene, y la importación o la configuración. */
function instalarPuente(clave) {
  const p = PERFILES[clave];
  const plan = planPuente(clave);
  if (!plan) return;
  if (p.seccionEnInstrucciones && integrarSeccion(PROYECTO, p) === false) return;
  const destino = join(PROYECTO, ...plan.archivo.split("/"));
  let existe = false;
  try { existe = lstatSync(destino) !== undefined; if (lstatSync(destino).isSymbolicLink()) { aviso(`${plan.archivo} es un enlace simbólico o una unión — no se modifica`, "sustituye el enlace por un archivo normal y repite."); sinEscribir.push(destino); return; } } catch { /* no existe */ }
  const previo = existe ? leerSeguro(destino) : null;
  if (existe && previo === null) { sinEscribir.push(destino); return; }
  const r = plan.aplicar(previo);
  if (r.error) { aviso(`${plan.archivo} no se modifica: ${r.error}`, "corrige ese archivo y repite fragua init."); return; }
  if (!r.cambiado) return;
  if (crearDir(dirname(destino)) === undefined) return;
  if (existe && !p.seccionEnInstrucciones) vistaCorta()?.anadidos.add(plan.archivo);
  if (escribirSeguro(destino, r.texto)) info(`${p.nombre}: ${plan.archivo} preparado para leer AGENTS.md`);
}

/** Dice, una vez, qué carpetas globales son una unión del usuario y a dónde se va a escribir. */
function avisarEnlacesGlobales(carpetaPropia) {
  for (const d of CARPETAS_GLOBALES_ENLAZABLES) {
    const ruta = join(carpetaPropia, d);
    try {
      if (lstatSync(ruta).isSymbolicLink()) info(`${ruta} es una unión o un enlace tuyo: se escribe en su destino (${realpathSync(ruta)}) por decisión explícita.`);
    } catch { /* no existe o está roto: lo dirá la escritura */ }
  }
}

const TEMPLATES_DISPONIBLES = ["api-rest", "cli-tool", "saas-mvp"];

const TEMPLATE_EJEMPLOS = {
  "api-rest":  "listar usuarios con paginación",
  "cli-tool":  "subcomando deploy a producción",
  "saas-mvp":  "equipos con invitación por email",
};

const TEMPLATE_DESCRIPCION = {
  "api-rest":  "API REST con autenticación JWT y CRUD",
  "cli-tool":  "CLI con subcomandos y UX profesional",
  "saas-mvp":  "SaaS MVP con autenticación, dashboard y CRUD",
};

/**
 * @returns {{ spec: string, registro: "nuevo"|"ya-activa"|"sin-registrar", aclaraciones: number }|null}
 *   dónde quedó la especificación de la plantilla y si el estado del proyecto la nombra
 */
function aplicarTemplate(template, perfil) {
  const templateSrc = join(PLUGIN_DIR, "presets", "templates", template);
  if (!existsSync(templateSrc)) {
    aviso(`Directorio de template no encontrado: ${templateSrc}`, "reinstala Fragua o usa otra plantilla.");
    return null;
  }
  const sddDir = join(PROYECTO, ".sdd");
  if (crearDir(sddDir) === undefined) return null;

  // Copiar ir.json
  const irSrc = join(templateSrc, "ir.json");
  if (existsSync(irSrc)) {
    const ir = JSON.parse(readFileSync(irSrc, "utf8"));
    ir.created_at = new Date().toISOString();
    ir.id = `ir-${template}-${Date.now()}`;
    if (escribirSeguro(join(sddDir, "ir.json"), JSON.stringify(ir, null, 2))) info(`IR pre-generado desde template ${template}`);
  }

  // Copiar spec.md a .sdd/especificaciones/
  const specSrc = join(templateSrc, "spec.md");
  const specId = `template-${template}`;
  let aclaraciones = 0;
  let specEscrita = false;
  if (existsSync(specSrc)) {
    const specDir = join(sddDir, "especificaciones", specId);
    crearDir(specDir);
    const specContent = readFileSync(specSrc, "utf8")
      .replace(/creada: TEMPLATE/g, `creada: ${new Date().toISOString().slice(0, 10)}`)
      .replace(/actualizada: TEMPLATE/g, `actualizada: ${new Date().toISOString().slice(0, 10)}`);
    specEscrita = escribirSeguro(join(specDir, "spec.md"), specContent);
    if (specEscrita) info(`Spec pre-generada desde template ${template}`);
    aclaraciones = pendientesDeAclaracion(specContent, { marcas: marcasDelProyecto(PROYECTO) }).length;
  }

  // La configuración de la plantilla se aplica encima de la que ya hay (o, sin ninguna, de la del perfil): por sí sola no es
  // una configuración entera (spec 2026-12-05-plantillas-de-inicio-validas)
  const configSrc = join(templateSrc, "sdd.config.yaml");
  const configDest = join(sddDir, "sdd.config.yaml");
  if (existsSync(configSrc)) {
    const base = existsSync(configDest) ? leerSeguro(configDest)
      : readFileSync(join(PLUGIN_DIR, "configuracion-ejemplo", PERFILES_DE_INSTALACION[perfil].configuracion), "utf8");
    if (base === null) sinEscribir.push(configDest);
    else if (escribirSeguro(configDest, combinarConfig(base, readFileSync(configSrc, "utf8")))) info(`Configuración del template ${template} aplicada`);
  }

  // Sin estado, la especificación de la plantilla queda como la activa, en borrador y SIN aprobar: así `aprobar spec` y
  // `step plan` tienen sobre qué actuar. Un estado que ya existía no se toca.
  const estadoDest = join(sddDir, "estado.json");
  let registro = /** @type {"nuevo"|"ya-activa"|"sin-registrar"} */ ("sin-registrar");
  if (!existsSync(estadoDest)) {
    if (specEscrita && crearNuevo(estadoDest, JSON.stringify({
      schemaVersion: "1.0",
      ir_generado: true,
      ir_path: ".sdd/ir.json",
      pipeline_step: "spec",
      especificacion_activa: specId,
      spec_aprobado: false,
      ultima_actualizacion: new Date().toISOString(),
    }, null, 2))) registro = "nuevo";
  } else if (specActivaDe(estadoDest) === specId) registro = "ya-activa";

  return specEscrita ? { spec: `.sdd/especificaciones/${specId}/spec.md`, registro, aclaraciones } : null;
}

/** La especificación activa que nombra un estado.json ya existente; null si no la hay o no se puede leer. */
function specActivaDe(ruta) {
  try { return specActivaDeEstado(JSON.parse(leerSeguro(ruta) ?? "null")); } catch { return null; }
}

/** Cierre con plantilla: en qué estado quedó su especificación y qué hacer con ella. */
function pasosFinalesConTemplate(template, herramienta, plantilla, ruta = /** @type {"guiado"|"tecnico"} */ ("guiado")) {
  const desc = TEMPLATE_DESCRIPCION[template] || template;
  const ejemplo = `${primeraOrden(ruta, herramienta)} "${TEMPLATE_EJEMPLOS[template] || "describe tu idea"}"`;
  const cuerpo = plantilla.registro === "sin-registrar"
    ? [
      "   El proyecto ya tenía estado (.sdd/estado.json): la",
      "   especificación de la plantilla no se registró y tu estado",
      "   sigue igual. Quedó copiada en:",
      `      ${plantilla.spec}`,
      "   Para ver en qué etapa va tu proyecto: fragua status",
    ]
    : [
      ...(plantilla.registro === "nuevo"
        ? ["   La especificación de la plantilla quedó registrada,", "   en borrador y sin aprobar:"]
        : ["   La especificación de la plantilla ya era la activa y su", "   archivo se volvió a escribir:"]),
      `      ${plantilla.spec}`,
      "",
      "   1. Léela y ajústala a lo que quieres construir.",
      ...(plantilla.aclaraciones ? ["      Tiene preguntas [NECESITA_ACLARACION]: respóndelas", "      y quita la marca."] : []),
      ...(ruta === "guiado"
        ? [`   2. En ${herramienta.nombre}: ${primeraOrden(ruta, herramienta)}`, "      para preparar el plan y las tareas.", "   3. Firma todo junto, una vez, en tu terminal:", "      fragua aprobar spec"]
        : ["   2. Apruébala tú, en tu terminal: fragua aprobar spec", `   3. En ${herramienta.nombre}: ${ordenDe(herramienta, "sdd.planificar")}`]),
    ];
  caja([`   ✅  ${PRODUCTO} listo — Template: ${desc}`], [
    ...cuerpo,
    "",
    "   Para otra idea distinta de la plantilla:",
    `      ${ejemplo}`,
  ]);
}

function aplicarPreset(preset) {
  const presetSrc  = join(PLUGIN_DIR, "presets", `${preset}.yaml`);
  const configDest = join(PROYECTO, ".sdd", "sdd.config.yaml");
  if (!existsSync(presetSrc)) {
    aviso(`Archivo de preset no encontrado: ${presetSrc}`, "reinstala Fragua.");
    return;
  }
  if (!existsSync(join(PROYECTO, ".sdd"))) {
    aviso(".sdd/ no existe — ejecuta fragua init primero", "ejecuta fragua init en la carpeta del proyecto.");
    return;
  }
  const presetContent = readFileSync(presetSrc, "utf8");
  // Preserva los bloques de rutas, protecciones y figma del config actual
  let current = leerSeguro(configDest) ?? "";
  const bloques = ["rutas:", "protecciones:", "figma:", "mapeos:", "memoria:", "compresion:", "control_versiones:"];
  let extraContent = "";
  for (const bloque of bloques) {
    const idx = current.indexOf(`\n${bloque}`);
    if (idx !== -1) {
      // Extrae el bloque hasta el próximo bloque de nivel 0 o fin de archivo
      const rest = current.slice(idx);
      const nextBloque = rest.slice(1).search(/\n[a-z]/);
      extraContent += (nextBloque === -1 ? rest : rest.slice(0, nextBloque + 1)) + "\n";
    }
  }
  if (escribirSeguro(configDest, presetContent + (extraContent ? "\n" + extraContent : ""))) info(`Preset "${preset}" aplicado → .sdd/sdd.config.yaml`);
}

/** `--ui` ya no copia nada: `fragua ui` abre siempre el panel del paquete y una copia dentro del proyecto no se ejecuta. */
function avisarDelPanel() {
  titulo("Panel (dashboard)");
  const lineas = ["El panel viene con el paquete: ábrelo con «fragua ui». La opción «--ui» ya no copia nada en el proyecto."];
  if (existsSync(join(PROYECTO, ".forge-ui"))) lineas.push("La carpeta .forge-ui/ de este proyecto no se usa; si no guardaste nada tuyo en ella, puedes borrarla.");
  for (const l of lineas) info(l);
  vistaCorta()?.notas.push(...lineas);
}

/**
 * Pregunta con el asistente ANTES de escribir nada. null: no se completó (ya se dijo qué pasó y qué hacer; sale con error).
 */
async function preguntarAlAsistente() {
  try {
    const modo = leerModoDelProyecto(PROYECTO);
    // El asistente nunca baja: ni lo que el proyecto declara ni el último modo registrado en tu usuario
    const previos = [modo.declarado ? modo.riesgo : null, leerEstadoDeModo(PROYECTO)?.riesgo ?? null].filter((x) => x !== null);
    const minimo = previos.sort((a, b) => rangoRiesgo(b) - rangoRiesgo(a))[0];
    return await asistenteGuiado({ detectados: detectarDisparadores(PROYECTO), minimo });
  } catch (e) {
    const deModo = e instanceof ErrorModo;
    if (!deModo && !(e instanceof ErrorAsistente)) throw e;
    console.error(`\n${c.rojo("✗")} ${/** @type {Error} */ (e).message}`);
    console.error(deModo
      ? "  No se ha escrito nada. Corrige la sección «modo:» de .sdd/sdd.config.yaml y repite: fragua init --guided"
      : "  No se ha escrito nada en el proyecto. Repite en una terminal: fragua init --guided\n  O instala sin preguntas: fragua init (con las opciones que quieras: fragua init --help)");
    process.exitCode = deModo ? /** @type {any} */ (e).salida : 1;
    return null;
  }
}

/** Escribe el modo elegido en la configuración del proyecto. Solo sube: si ya declara uno mayor, se conserva. */
function aplicarModo({ riesgo, datos = [] }) {
  const ruta = join(PROYECTO, ".sdd", "sdd.config.yaml");
  const yaml = existsSync(ruta) ? leerSeguro(ruta) : null;
  if (yaml === null) { sinEscribir.push(ruta); return; }
  const actual = leerModoDeYaml(yaml);
  const final = actual.declarado && rangoRiesgo(actual.riesgo) > rangoRiesgo(riesgo) ? actual.riesgo : riesgo;
  const nuevo = subirUmbralesEnYaml(escribirModoEnYaml(yaml, { riesgo: final, datos }), { riesgo: final, datos: [...actual.datos, ...datos] });
  if (nuevo !== yaml && escribirSeguro(ruta, nuevo)) info(`Modo de riesgo «${final}» escrito en .sdd/sdd.config.yaml (modo.riesgo)`);
}

/** Aplica lo contestado en el asistente a la configuración del proyecto y deja registradas las respuestas de riesgo. */
function aplicarAsistente(elegido) {
  aplicarModo(elegido.modo);
  const registro = { ...elegido.registro, fecha: new Date().toISOString() };
  if (escribirSeguro(join(PROYECTO, ".sdd", "selector-modo.json"), JSON.stringify(registro, null, 2) + "\n")) info("Respuestas de riesgo registradas en .sdd/selector-modo.json");
}

/** El modo declarado ahora en el proyecto; null si no declara ninguno o no se entiende. */
function modoAnterior() {
  try { const m = leerModoDelProyecto(PROYECTO); return m.declarado ? m.riesgo : null; } catch { return null; }
}

/** Dice las marcas del modo que quedó declarado (boceto, o niveles sin soporte completo). */
function avisarModoFinal() {
  let modo;
  try { modo = leerModoDelProyecto(PROYECTO); } catch (e) { aviso(`${e instanceof Error ? e.message : e}`, "corrige la sección «modo:» de .sdd/sdd.config.yaml."); return; }
  if (!modo.declarado) return;
  if (RIESGOS_NO_SOPORTADOS.includes(modo.riesgo)) aviso(`${MARCAS.noSoportado} («${modo.riesgo}»).`, "no des por cumplidas las puertas que faltan; fragua doctor las lista.");
  if (modo.riesgo === "prototipo") aviso(`${MARCAS.prototipo}.`, "antes de usar datos reales, sube de modo.");
}

export function cmdUpdate(global) {
  const { modo, persona, ruta: rutaDeLinea } = OPCIONES_INSTALACION;
  if (modo !== null || persona !== null) {
    error(`update no cambia el modo. Qué hacer: en la carpeta del proyecto, fragua init ${modo !== null ? `--modo ${modo}` : `--ruta ${rutaDePersona(persona)}`}`);
  }
  if (rutaDeLinea !== null && normalizarRuta(rutaDeLinea) === null) {
    error(`--ruta «${rutaDeLinea}» no es válida. Valores: ${RUTAS.join(", ")}. No se ha escrito nada.`, CODIGOS_SALIDA_MODO.CONFIGURACION);
  }
  banner();
  // Antes `update` no fijaba la raíz de escritura: con --global todo quedaba «fuera del proyecto» y se
  // descartaba con decenas de avisos, y aun así imprimía «Núcleo actualizado» (N-04)
  fijarRaices({ global });
  const inst = resolverInstalacion(global, { actualizar: true });
  const perfiles = inst.claves.map((c) => PERFILES[c]);
  const nucleos = perfiles.map((p) => {
    if (p.registro === "plantilla") return carpetaPropiaDe(p, global);
    if (global) return personal(p.rutasGlobales?.skills ?? p.global.base);
    return p.skills.proyecto ? join(PROYECTO, ...p.skills.proyecto.split("/")) : inst.carpeta;
  });
  console.log(`  Actualizando núcleo en: ${[...new Set(nucleos)].join(", ")}`);
  const archivosDeRegistro = [...new Set(perfiles.filter((p) => p.registro === "plantilla").map(archivoDeHooks).filter(Boolean))].join(" y ") || "la configuración de la herramienta";
  console.log(`  (.sdd/ no se toca; en ${archivosDeRegistro} solo se pasa a la forma actual lo que escribió una versión anterior, guardando antes una copia)`);
  console.log("");

  if (!nucleos.some((d) => d && existsSync(d))) {
    error(`No existe ${nucleos[0]}. Ejecuta 'fragua init' primero.`);
  }
  if (global) paso("preparar las carpetas personales", () => prepararGlobal(inst));

  // La ruta del proyecto decide las piezas; sin proyecto (--global), la que sigue de tu usuario
  const rutaPedida = rutaPedidaEnLinea();
  const ruta = rutaPedida ?? (global ? rutaDePersona(leerPersona()) : leerRuta(PROYECTO));
  if (rutaPedida === "tecnico" && OPCIONES_INSTALACION.perfil === null) { inst.perfil = "completo"; inst.perfilFijado = true; inst.explicita = true; }
  ponerPiezasDeRuta(inst, ruta, activosDelProyecto(global));
  // Instalación anterior a la ruta guiada y sin ruta anotada: recibe el diseño una vez, se dice y se anota (informe 540, 1b)
  const recibeDiseno = !global && rutaPedida === null && ruta === "guiado" && inst.perfil !== "completo"
    && perfiles.some((p) => { const d = p.skills.proyecto ? join(PROYECTO, ...p.skills.proyecto.split("/")) : inst.carpeta; return d && !existsSync(join(d, "direccion-de-arte", "SKILL.md")); });
  if (rutaPedida !== null && !global && existsSync(join(PROYECTO, ".sdd", "sdd.config.yaml"))) paso("ruta", () => guardarRuta(PROYECTO, rutaPedida));
  paso("copiar el núcleo", () => copiarNucleo(inst, { actualizar: true }));
  // Solo si pidieron algo en esta ejecución: una instalación existente no cambia sola
  if (inst.explicita && !global) paso("guardar integración y perfil", () => guardarInstalacion(inst));
  if (!cerrarSiFalto("fragua update")) return;
  if (recibeDiseno) {
    info(`Añadido: diseño (${disenoEnDisco(inst, "fragua update").join(", ")}). Para que no se añada: fragua update --ruta tecnico --perfil esencial (lo ya copiado no se borra).`);
    const yaml = join(PROYECTO, ".sdd", "sdd.config.yaml");
    if (existsSync(yaml) && !/^ruta:/m.test(leerSeguro(yaml) ?? "")) paso("ruta", () => guardarRuta(PROYECTO, "guiado"));
  }
  info(settingsMigrado ? `Núcleo actualizado. Tu .sdd/ se conserva; en ${archivosDeRegistro} solo cambió lo que había escrito Fragua (con copia previa).` : `Núcleo actualizado. Tu .sdd/ y ${archivosDeRegistro} se conservan.`);
  if (!perfiles.every((p) => p.sustituciones.textoNativo)) resumenInstalacion(inst);
  avisarRestos({ global });
  console.log("");
}
