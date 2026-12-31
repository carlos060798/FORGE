// @ts-check
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { execFileSync } from "node:child_process";
import { leerVariable } from "../../core/entorno.js";
import { PRODUCTO } from "../../core/nombres.js";
import { INTEGRACION_POR_DEFECTO, resolverIntegracion } from "../../core/instalacion/herramientas-destino.js";
import { PERFILES, perfilDe, perfilesQue } from "../../core/enrutador/perfiles.js";
import { guardadas } from "../../core/instalacion/plan-instalacion.js";
import { contieneGuardian, diagnosticar, exclusionDelPluginOpencode, mcpDeclarado, servidoresDeclarados } from "../../core/instalacion/diagnostico-anfitrion.js";
import { PERFIL_POR_DEFECTO, resolverPerfil } from "../../core/instalacion/perfiles.js";
import { PUERTA, primeraOrden } from "../../core/instalacion/puerta-de-entrada.js";
import { leerRuta } from "../../core/ruta-del-proyecto.js";
import { nombresDe, ordenesDe, skillEn } from "../../core/instalacion/invocacion.js";
import { modeloValido, modelosInvalidos } from "../../core/instalacion/modelos-config.js";
import { PLANTILLAS_HOOKS, ordenAutonoma, ordenDeGuardian } from "../../core/instalacion/hooks-anfitrion.js";
import { copiaCoincideConPaquete, verificarGuardianAutonomo } from "../../core/instalacion/guardian-autonomo.js";
import { guardianEsElDelPaquete } from "../../core/instalacion/integridad-guardian.js";
import { eventosDePrueba, esOrdenDeFragua, nodeEnPath, ordenDelArchivo, veredicto } from "../../core/instalacion/prueba-guardian.js";
import { clasificarRegistro, esVersionAnterior, probarGuardianRegistrado, registroDelGuardian, registroDelGuardianGlobal, registroMigrado, registrosDelGuardian, versionDeHerramienta } from "../../core/instalacion/guardian-claude.js";

/**
 * Spec guardian-cierre-c07 (HU-002) e instalacion-que-bloquea-de-verdad (CA-003): «registrado» no es «funciona». El registro
 * actual de Fragua se EJECUTA (desde otra carpeta) y debe responder 0 a un evento benigno y 2 a uno que bloquea; el anterior,
 * una ruta relativa o cualquier otra forma son un problema y NO se ejecutan (un settings.json del repositorio puede venir de
 * un tercero). Si algún registro es el actual, dice además qué versión de la herramienta hace falta.
 * @param {import("../../core/enrutador/perfiles.js").Perfil} p  la herramienta con registro por plantilla
 * @param {any} settings @param {string} etiqueta @param {boolean} global  es el archivo de hooks de la carpeta personal
 * @returns {number} problemas detectados
 */
function comprobarGuardianRegistrado(p, settings, etiqueta, global) {
  let problemas = 0;
  let hayActual = false;
  const actualizar = global ? "fragua update --global" : "fragua update";
  for (const h of registrosDelGuardian(settings)) {
    const { tipo, ruta } = clasificarRegistro(h);
    if (tipo === "anterior" || tipo === "relativo") {
      const que = tipo === "anterior"
        ? `El guardián de ${etiqueta} sigue con la orden anterior, que solo entiende un intérprete de órdenes de tipo Unix (en un Windows sin Git Bash no hace su trabajo).`
        : `El guardián de ${etiqueta} sigue con la orden anterior, una ruta relativa al directorio de trabajo (${ruta}): si ${p.nombre} se lanza desde otra carpeta, o falta el archivo o \`node\`, el guardián falla ABIERTO.`;
      const aMano = JSON.stringify(global ? registroDelGuardianGlobal() : registroDelGuardian(`${p.copiaDelGuardian}/pre-tool-guard.js`));
      aviso(que, registroMigrado(h, { global }) !== null
        ? `ejecuta ${actualizar}: la pasa al registro actual y guarda antes una copia del archivo.`
        : `esa orden no es exactamente una de las que escribió Fragua, así que ninguna orden la cambia: sustituye ese manejador en ${etiqueta} por ${aMano}`);
      problemas++;
    } else if (tipo === "otro") {
      aviso(`El comando del guardián en ${etiqueta} no es la forma que escribe Fragua: no se ejecuta ni se prueba aquí.`, `quita ese manejador de ${etiqueta} y repite ${global ? "fragua init --global" : "fragua init"}: añade el registro actual.`);
      problemas++;
    } else {
      hayActual = true;
      const r = probarGuardianRegistrado(h, process.cwd());
      if (r.ok) {
        info(`El guardián funciona: ejecutado desde otra carpeta deja pasar un evento benigno (0) y bloquea uno peligroso (2) ✓`);
      } else {
        aviso(`El guardián NO funciona (${ruta}): ${r.motivo}.`, `ejecuta ${global ? "fragua init --global" : "fragua init"} (reinstala los hooks) o restaura el archivo, y compruébalo con fragua doctor.`);
        problemas++;
      }
    }
  }
  return hayActual ? problemas + comprobarVersionMinima(p) : problemas;
}

/**
 * La versión de la herramienta decide cuánto garantiza el registro actual; sin saberla, se dice cuál hace falta. Las versiones y la
 * orden que la dice son las del perfil (`hooks.versionMinima`).
 * @param {import("../../core/enrutador/perfiles.js").Perfil} p
 * @returns {number}
 */
function comprobarVersionMinima(p) {
  const v = p.hooks?.versionMinima;
  if (!v) return 0;
  const version = versionDeHerramienta(process.cwd(), v.comando);
  const minima = v.anteFallos;
  if (version === null) {
    nota(`No se pudo saber la versión de ${p.nombre}: el guardián detiene la acción ante cualquier fallo suyo desde la ${minima} (compruébalo con: ${v.comando.join(" ")}).`);
    return 0;
  }
  if (esVersionAnterior(version, v.conArgs)) {
    aviso(`${p.nombre} ${version} es anterior a la ${v.conArgs}: no entiende este registro y el guardián no protege.`, `actualiza ${p.nombre} a la ${minima} o posterior.`);
    return 1;
  }
  if (esVersionAnterior(version, minima)) {
    aviso(`${p.nombre} ${version} es anterior a la ${minima}: si \`node\` no se puede lanzar o el guardián vence su límite de tiempo, la acción sigue adelante.`, `actualiza ${p.nombre} a la ${minima} o posterior.`);
    return 1;
  }
  info(`${p.nombre} ${version}: desde la ${minima} detiene la acción ante cualquier fallo del guardián ✓ (según su documentación; sin probar en una sesión)`);
  return 0;
}

/**
 * Qué pide pruebas aisladas en este proyecto: su configuración, su modo de riesgo o la especificación activa. null: nada
 * (y entonces la falta de Docker no es un problema, spec instalacion-que-bloquea-de-verdad, CA-006-01). `admiteEquipo`
 * es false cuando lo exige el proyecto o su modo: la especificación no puede elegir el equipo (CA-006-05).
 * @param {string} cwd @returns {Promise<{ motivo: string, admiteEquipo: boolean }|null>}
 */
async function quienPideAislamiento(cwd) {
  const { leerSeccion } = await import("../../core/ciclo/config.js");
  const { textoDeConfig } = await import("../../core/modos/proyecto.js");
  const { leerModoDeYaml } = await import("../../core/modos/lector.js");
  const { resolverModo } = await import("../../core/modos/resolver.js");
  try {
    const yaml = textoDeConfig(cwd);
    const requerido = leerSeccion(yaml, "sandbox").requerido;
    if (requerido !== undefined && requerido !== "false") return { motivo: `el proyecto lo exige (sandbox.requerido: ${requerido})`, admiteEquipo: false };
    const modo = leerModoDeYaml(yaml);
    const resuelto = resolverModo({ riesgo: modo.riesgo, datos: modo.datos, proyecto: {} });
    if (resuelto.exigencias.aislamiento === "contenedor") return { motivo: `el modo «${resuelto.riesgoEfectivo}» lo exige`, admiteEquipo: false };
  } catch { return { motivo: "no se pudo leer qué exige .sdd/sdd.config.yaml", admiteEquipo: true }; }
  const rutaEstado = join(cwd, ".sdd", "estado.json");
  if (!existsSync(rutaEstado)) return null;
  try {
    const { specActivaDeEstado, specDeEstado } = await import("../../core/aprobaciones-identidad.js");
    const { pruebasEnDeTexto } = await import("../../core/ciclo/entorno-pruebas.js");
    const { leerEstadoDeRuta } = await import("../../core/state-store.js");
    const estado = leerEstadoDeRuta(rutaEstado);
    if (!specActivaDeEstado(estado) && !estado?.spec_draft_path) return null;
    return pruebasEnDeTexto(readFileSync(specDeEstado(cwd, estado).ruta, "utf8")) === "equipo" ? null : { motivo: "tu especificación activa pide pruebas aisladas", admiteEquipo: true };
  } catch { return { motivo: "no se pudo leer qué pide tu especificación activa", admiteEquipo: true }; }
}

/**
 * Hooks registrados en otra herramienta (guardián autónomo, spec 2026-11-29-guardian-autonomo, T11, CA-A08): el archivo de hooks
 * existe y lleva la orden; la copia `.fragua/guardian/` está al día, vieja, modificada o ausente; la orden registrada se EJECUTA
 * (benigno → 0, peligroso → 2) desde la raíz y desde una subcarpeta; y `node` está en el PATH. Nada de esto prueba la herramienta real.
 * @param {{ clave: string, nombre: string }} integracion @param {{ ruta: string, nombre: string, formaAnterior?: (texto: string) => string|null }} plantilla @returns {number} problemas
 */
function comprobarHooksDeOtraHerramienta(integracion, plantilla) {
  // Lo propio de cada herramienta es un dato del perfil: la que carga el guardián como extensión (`tipo: 'plugin'`) puede excluirla en su configuración
  const extra = PERFILES[integracion.clave]?.hooks?.tipo === "plugin" ? comprobarOpencodeJson() : 0;
  return extra + comprobarArchivoDeHooks(integracion, plantilla);
}

/**
 * opencode carga la extensión del guardián salvo que `opencode.json` la excluya (`-fragua-guardian` o `-*`), y el servidor MCP solo
 * si figura en ese archivo (spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 1). `--pure` no se puede ver desde aquí.
 * @returns {number} problemas
 */
function comprobarOpencodeJson() {
  let problemas = 0;
  /** @type {string|null} */ let texto = null;
  try { texto = readFileSync(join(process.cwd(), "opencode.json"), "utf8"); } catch { /* no existe */ }
  const exclusion = texto === null ? null : exclusionDelPluginOpencode(texto);
  if (exclusion !== null) {
    aviso(`opencode.json excluye la extensión del guardián («${exclusion}» en plugin): opencode no la carga y la sesión sigue SIN guardián.`, "quita esa entrada de opencode.json.");
    problemas++;
  }
  if (mcpDeclarado("opencode", process.cwd())) info("opencode.json: declara el servidor MCP de Fragua ✓");
  else nota("opencode.json: no declara el servidor MCP de Fragua (fragua init --integracion opencode lo escribe salvo --sin-hooks).");
  return problemas;
}

/** @param {string} sdd  la carpeta .sdd/ del proyecto */
function lineaDeEjecucionDelGuardian(sdd) {
  try {
    const { ts } = JSON.parse(readFileSync(join(sdd, "observabilidad", "guardian-marca.json"), "utf8"));
    if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(ts)) return { vista: true, texto: `Última ejecución del guardián aquí: ${ts}` };
  } catch { /* sin marca */ }
  return { vista: false, texto: "El guardián nunca se ha ejecutado aquí: estar registrado no prueba que la herramienta lo lance. Haz una acción con tu agente y repite fragua doctor." };
}

/**
 * ¿Hay guardián instalado para esta herramienta? Se deduce de lo que hay en el proyecto: la copia de la carpeta del perfil
 * (`.fragua/guardian/`) o un archivo de hooks que lo registra. No depende de `con_hooks`, que solo se guardaba con `--con-hooks`.
 * @param {string} clave @param {import("../../core/enrutador/perfiles.js").Perfil} p
 */
function guardianInstalado(clave, p) {
  if (existsSync(join(process.cwd(), ...p.copiaDelGuardian.split("/")))) return true;
  const plantilla = PLANTILLAS_HOOKS[clave];
  if (!plantilla) return false;
  try { return contieneGuardian(readFileSync(join(process.cwd(), ...plantilla.ruta.split("/")), "utf8")); } catch { return false; }
}

/** @param {{ clave: string, nombre: string }} integracion @param {any} plantilla @returns {number} */
function comprobarArchivoDeHooks(integracion, plantilla) {
  const clave = integracion.clave;
  const archivo = join(process.cwd(), plantilla.ruta);
  /** @type {string|null} */ let texto = null;
  try { texto = readFileSync(archivo, "utf8"); } catch { /* no existe o no se puede leer */ }
  if (texto === null) {
    aviso(`Hooks registrados en la instalación, pero falta ${plantilla.ruta}: el guardián no está activo en ${integracion.nombre}. Repite: fragua init --integracion ${clave} --con-hooks`, `ejecuta fragua init --integracion ${clave} --con-hooks.`);
    return 1;
  }
  // El archivo puede llevar la orden y, aun así, seguir una forma que la herramienta ya no carga
  const anterior = plantilla.formaAnterior?.(texto);
  if (anterior) {
    aviso(`${plantilla.ruta} ${anterior} Ejecuta \`fragua update\`.`, "ejecuta fragua update.");
    return 1;
  }
  const autonoma = ordenAutonoma(clave);
  if (texto.includes(".fragua/guardian/entrada.js")) {
    info(`${plantilla.ruta}: contiene la orden del guardián ✓ (copia autónoma en el proyecto)`);
    return comprobarCopiaAutonoma(clave, plantilla, texto);
  }
  if (texto.includes(ordenDeGuardian(clave))) {
    // Instalación anterior: la orden exige `fragua` en el PATH
    info(`${plantilla.ruta}: contiene la orden del guardián ✓ (orden antigua: exige \`fragua\` en el PATH; \`fragua update\` la pasa a la copia del proyecto)`);
    if (fraguaEnPath()) { info("`fragua` en el PATH ✓ (sin probar en la herramienta real)"); return 0; }
    aviso(`\`fragua\` no está en el PATH y la orden antigua del guardián lo necesita: en ${integracion.nombre} el guardián no se ejecutará (bloquea todo si la herramienta falla cerrado; deja pasar todo si falla abierto). Ejecuta \`fragua update\` para pasar a la copia del proyecto, o instala la orden: npm install -g fragua.`, "ejecuta fragua update.");
    return 1;
  }
  aviso(`${plantilla.ruta} existe pero no contiene la orden del guardián (fragua no pisa un archivo de hooks que ya existe): añade a mano \`${autonoma}\` al hook de ${integracion.nombre} (la copia que ejecuta la crea \`fragua init --integracion ${clave} --con-hooks\`).`, "añade esa orden al archivo de hooks y repite fragua doctor.");
  return 1;
}

/**
 * Estado de `.fragua/guardian/` y prueba de la orden registrada. Una copia VIEJA pero íntegra sigue protegiendo: se avisa, no es
 * un problema; tampoco la orden relativa anterior, que se marca como aviso. La orden solo se ejecuta si es una forma que escribe Fragua (un archivo de hooks del repositorio puede
 * venir de un tercero, como en el guardián de Claude Code).
 * @param {string} clave @param {{ ruta: string }} plantilla @param {string} texto @returns {number} problemas
 */
function comprobarCopiaAutonoma(clave, plantilla, texto) {
  let problemas = 0;
  const v = verificarGuardianAutonomo(process.cwd(), { versionActual: pluginVersion() });
  if (v.estado === "ausente") {
    aviso(`La copia .fragua/guardian/ está ausente aunque ${plantilla.ruta} la usa: el guardián no arranca. Ejecuta \`fragua update\` (o repite fragua init --integracion ${clave} --con-hooks).`, "ejecuta fragua update.");
    return problemas + 1;
  }
  if (v.estado === "modificada") {
    aviso(`La copia .fragua/guardian/ está modificada o incompleta (${v.motivo}): el guardián sale con 2 hasta repararla. Ejecuta \`fragua update\`.`, "ejecuta fragua update.");
    return problemas + 1;
  }
  if (v.estado === "vieja") nota(`.fragua/guardian/: vieja (${v.motivo}). Sigue protegiendo; actualízala con \`fragua update\`.`);
  else if (!copiaCoincideConPaquete(process.cwd())) aviso(`.fragua/guardian/: la copia está íntegra pero no coincide con la del paquete instalado; protege con SUS reglas. Renuévala con \`fragua update\`.`, "ejecuta fragua update.");
  else info(`.fragua/guardian/: al día ✓ (sello de Fragua ${v.versionSello})`);

  if (!nodeEnPath()) {
    aviso("`node` no está en el PATH: el guardián autónomo solo necesita `node`, y sin él no arranca (las herramientas de escritorio pueden tener otro PATH que esta terminal).", "instala Node 20 o superior, o abre la herramienta desde una terminal donde la orden node funcione.");
    return problemas + 1;
  }
  info("`node` en el PATH ✓");

  const registrada = ordenDelArchivo(texto) ?? ordenAutonoma(clave);
  const relativa = ordenAutonoma(clave, { anclaje: "relativo" });
  // Lo único que la persona puede añadir a la orden de Fragua sin que deje de reconocerse es la identidad del agente
  const sinAgente = registrada.replace(/\s--agente\s+[A-Za-z0-9_.:-]+/, "");
  // El mismo criterio que `guardian probar`: solo se ejecuta una orden que sea exactamente la que escribe Fragua
  if (!esOrdenDeFragua(clave, registrada)) {
    aviso(`La orden del guardián en ${plantilla.ruta} no es la forma que escribe Fragua: no se ejecuta ni se prueba aquí. Cámbiala por: ${ordenAutonoma(clave)}`, "sustituye la orden del archivo de hooks por la indicada.");
    return problemas + 1;
  }
  // La misma regla que `guardian probar`: la orden es la de Fragua, pero el script que lanza vive en el proyecto y solo se ejecuta
  // si es, byte a byte, el del paquete (el sello no sirve: está en el mismo proyecto y se puede rehacer)
  const integra = guardianEsElDelPaquete(clave, process.cwd());
  if (!integra.ok) {
    aviso(`En ${plantilla.ruta}: ${integra.motivo}`, "ejecuta fragua update y repite fragua doctor.");
    return problemas + 1;
  }
  const eventos = eventosDePrueba(clave);
  if (!eventos) return problemas;
  const raiz = process.cwd();
  const benigno = veredicto(clave, registrada, eventos.benigno, raiz);
  const peligroso = veredicto(clave, registrada, eventos.peligroso, raiz);
  const como = perfilDe(clave)?.hooks?.bloqueo === "json-deny" ? "deja pasar un evento benigno y bloquea uno peligroso con «deny»" : "deja pasar un evento benigno (0) y bloquea uno peligroso (2)";
  if (benigno === "permite" && peligroso === "bloquea") {
    info(`La orden registrada responde ✓ ejecutada desde la raíz: ${como}. Sin probar en la herramienta real.`);
  } else {
    aviso(`La orden registrada NO responde como debe desde la raíz (benigno → ${benigno}, esperado permite; peligroso → ${peligroso}, esperado bloquea). Ejecuta \`fragua update\`.`, "ejecuta fragua update y repite fragua doctor.");
    problemas++;
  }
  const perfil = perfilDe(clave);
  // El plugin de opencode localiza la copia por su propia ubicación: la «orden» solo es informativa
  if (perfil?.hooks?.tipo === "plugin") return problemas;
  if (sinAgente.replace(/ \|\| exit 2$/, "") === relativa) {
    aviso(`La orden del guardián en ${plantilla.ruta} usa una ruta relativa: desde una subcarpeta no arranca${perfil?.hooks?.fallaAbierto ? " y la herramienta deja pasar la acción" : ""}. Pásala a la que localiza la raíz del proyecto con \`fragua update\`.`, "ejecuta fragua update.");
    return problemas;
  }
  const sub = existsSync(join(raiz, ".sdd")) ? join(raiz, ".sdd") : join(raiz, ".fragua");
  if (veredicto(clave, registrada, eventos.benigno, sub) === "permite" && veredicto(clave, registrada, eventos.peligroso, sub) === "bloquea") {
    info("Desde una subcarpeta la orden también arranca ✓ (sube hasta la raíz del proyecto; desde qué carpeta lanza el hook la herramienta: no verificado).");
  } else {
    aviso(`La orden registrada no responde como debe desde una subcarpeta del proyecto. Ejecuta \`fragua update\`.`, "ejecuta fragua update y repite fragua doctor.");
    problemas++;
  }
  return problemas;
}

export { modeloValido, modelosInvalidos, fraguaEnPath };
import { PLUGIN_DIR, c, info, nota, aviso, titulo, error, pluginVersion, ejecutableEnPath, comandoParaDefinirVariable } from "./comun.js";
import { comprobarAgentesActivos, comprobarModoDeRiesgo } from "./doctor-modo.js";
import { diagnosticoSinOrden, fraguaEnPath, servidoresMcpDeFragua } from "../../core/instalacion/orden-fragua.js";
import { banner, instalado, leerInstalacionGuardada, herramientasDelProyecto, perfilesDelProyecto, avisarRestos, porDefecto, CLAUDE_MD_VERSION as VERSION_DE_LA_SECCION } from "./instalar.js";

/** Variables de entorno con la clave de cada proveedor (los que no figuran no usan clave). */
/**
 * Mensaje de doctor para un error del ping al LLM. Se apoya en `e.status` (HTTP) y en `e.motivoParada`
 * (respuesta cortada sin texto), que ponen los proveedores; no en el texto del error.
 * @param {any} e @param {{ proveedor: string, variable?: string }} o
 */
export function diagnosticoDePing(e, { proveedor, variable }) {
  if (e?.name === "AbortError" || e?.code === "UND_ERR_CONNECT_TIMEOUT") return "LLM no respondió en 10s — posible problema de red o de clave";
  if (e?.status === 401) return `Clave rechazada (401 Unauthorized) — verifica ${variable ?? "la clave del proveedor"}`;
  if (e?.status === 429) return "Rate limit alcanzado (429) — espera unos segundos y vuelve a intentarlo";
  if (e?.status >= 500) return `Error del servidor del proveedor ${proveedor} (${e.status}) — reintenta más tarde`;
  if (e?.motivoParada === "MAX_TOKENS") return `La respuesta del LLM se cortó por el tope de tokens del ping antes de dar texto (los modelos que razonan lo gastan pensando): no es un fallo de la clave ni de la conexión, que sí funcionan. Detalle: ${e.message}`;
  return `Error inesperado al contactar el LLM: ${e?.message ?? e}`;
}

const VARIABLES_DE_CLAVE = { anthropic: ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY"], openai: ["OPENAI_API_KEY"], gemini: ["GEMINI_API_KEY", "GOOGLE_API_KEY"] };

/**
 * Línea de doctor sobre el contrato de hooks. El archivo de pruebas no viaja en el paquete publicado
 * (tests/ no se publica), así que su ausencia es normal: nunca es un aviso.
 * @param {boolean} existe ¿existe tests/hooks-contract.test.js?
 * @returns {{ nivel: "info", texto: string }}
 */
export function lineaContratoHooks(existe) {
  return existe
    ? { nivel: "info", texto: "Contrato de hooks: ✅ tests/hooks-contract.test.js presente — ejecuta npm test para verificar" }
    : { nivel: "info", texto: "Contrato de hooks: omitido — tests/hooks-contract.test.js no viaja en el paquete instalado (solo está en el repositorio)" };
}

/**
 * Herramienta de código desde la que se usa Fragua: las instaladas si hay configuración, o las señales del entorno.
 * `guardiasDeLectura`: la herramienta que identifica al agente, de modo que las guardias de solo lectura corren.
 * @returns {{ nombre: string, guardiasDeLectura: boolean } | null}
 */
function detectarAnfitrion() {
  const claves = guardadas(leerInstalacionGuardada()).filter((c) => perfilDe(c));
  // Las señales de cada herramienta con registro por plantilla las dice su perfil: las variables que solo define dentro de sus hooks y
  // su archivo de hooks (en el proyecto o la plantilla del paquete, que está en este repositorio)
  const porSenales = perfilesQue((p) => p.registro === "plantilla" && (
    p.senalesEnHooks.some((k) => process.env[k]) ||
    (!!p.hooks && [p.hooks.archivo, p.hooks.plantillaPaquete].some((r) => typeof r === "string" && existsSync(join(process.cwd(), ...r.split("/")))))
  )).map((c) => PERFILES[c]);
  const perfiles = claves.map((c) => PERFILES[c]);
  if (perfiles.length && !perfiles.some((p) => p.sustituciones.textoNativo)) return { nombre: perfiles.map((p) => p.nombre).join(", "), guardiasDeLectura: false };
  if (porSenales.length || perfiles.length) return { nombre: (perfiles.length ? perfiles : porSenales).map((p) => p.nombre).join(", "), guardiasDeLectura: true };
  return null;
}

/** ¿Ejecutó el motor algo aquí? La llamada de prueba de `doctor` no cuenta. */
function elMotorYaEjecuto(cwd) {
  try { const n = readdirSync(join(cwd, ".sdd", "motor")); return n.length === 0 || n.some((x) => x !== "diagnostico"); } catch { return false; }
}

async function cmdDoctorLlm({ problemas, estricto, pendiente, sinPing }) {
  // 0. Provider activo
  // La misma detección que usa el motor: el fijado y, si no, la clave de Anthropic, la de OpenAI o la URL de Ollama
  const { proveedorPorCredenciales, leerConfigLlm } = await import("../../core/llm-providers/index.js");
  let delProyecto;
  try { delProyecto = leerConfigLlm(process.cwd()).provider; } catch { /* configuración ilegible: la señala el bloque de sdd.config.yaml */ }
  const providerActivo = leerVariable('LLM_PROVIDER') ?? delProyecto ?? proveedorPorCredenciales(process.env);
  if (providerActivo) {
    info(`Provider LLM activo: ${providerActivo}`);
    info("  Cambiar: FRAGUA_LLM_PROVIDER=anthropic|openai|ollama|gemini|stub  o  llm.provider en sdd.config.yaml");
  }
  // El orden con que las credenciales eligen proveedor cuando nadie lo fija, y un aviso si hay varias (spec 2026-12-03, D10)
  {
    const { ORDEN_DE_CREDENCIALES, credencialesPresentes, textoDeVariasCredenciales } = await import("../../core/llm-providers/index.js");
    if (credencialesPresentes(process.env).length > 0) info(`Orden de credenciales: ${ORDEN_DE_CREDENCIALES.map((c) => c.proveedor).join(" > ")} (si hay varias y no fijas proveedor, gana la primera)`);
    const fijado = leerVariable('LLM_PROVIDER') ?? delProyecto;
    const varias = fijado ? null : textoDeVariasCredenciales(process.env);
    if (varias) aviso(varias, "fija el que quieras con FRAGUA_LLM_PROVIDER o con llm.provider en .sdd/sdd.config.yaml.");
  }
  const { esPaginaSencilla } = await import("../../core/estado-local.js");
  if (!providerActivo && esPaginaSencilla(process.cwd())) {
    nota("Modelo de construcción: no hace falta para una página sencilla.");
    return;
  }
  if (!providerActivo) {
    vista.modelo = "sin-proveedor";
    // Desde el 2026-12-02 no se supone Anthropic: sin señal, el motor se detiene (spec independencia-del-anfitrion, D4)
    // Recién instalado aún no es un fallo (mucho se usa sin motor): cuenta con --estricto o si el motor ya ejecutó tareas
    const cuenta = estricto || elMotorYaEjecuto(process.cwd());
    if (cuenta) problemas(1); else pendiente();
    aviso(cuenta
      ? "Ningún proveedor configurado: fragua run se detendrá hasta que elijas uno (no se supone Anthropic ni ningún otro)."
      : "Ningún proveedor configurado todavía: hará falta para ejecutar tareas, porque fragua run se detiene hasta que elijas uno (no se supone Anthropic ni ningún otro). Aún no cuenta como problema; con --estricto, sí.",
      "Si ya pagas Claude Code o Codex: fragua config set llm.provider suscripcion-claude (o suscripcion-codex; experimental). Si no, elígelo con FRAGUA_LLM_PROVIDER=anthropic|openai|ollama|gemini (el nombre antiguo, FORGE_LLM_PROVIDER, también vale) o con fragua config set llm.provider <nombre>, o define la credencial del que quieras (ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY u OLLAMA_BASE_URL) y se detecta sola.");
  }
  // Solo los modelos y precios del proveedor elegido: sin elegir ninguno, una tabla no le dice nada a nadie
  if (providerActivo) {
    try {
      const { lineaRevision } = await import("../../core/precios.js");
      const { lineasDeNiveles } = await import("../../core/llm-providers/niveles.js");
      const { AnthropicProvider, OpenAIProvider, OllamaProvider, GeminiProvider } = await import("../../core/llm-providers/index.js");
      const { leerModelosDe } = await import("../../core/ciclo/config.js");
      const clases = { anthropic: AnthropicProvider, claude: AnthropicProvider, openai: OpenAIProvider, gpt: OpenAIProvider, ollama: OllamaProvider, gemini: GeminiProvider, google: GeminiProvider };
      const Clase = clases[String(providerActivo).toLowerCase()];
      if (Clase) {
        info(lineaRevision());
        info("Modelo de cada nivel (modelos: del proyecto manda sobre los de la tabla):");
        for (const l of lineasDeNiveles([new Clase({ modelos: leerModelosDe(process.cwd()), api_key: "" })])) info(l);
      }
    } catch (e) {
      aviso(`No se pudieron leer los niveles de modelo: ${e?.message ?? e}`, "revisa la sección modelos: de .sdd/sdd.config.yaml.");
    }
  }

  // 1. Anfitrión: la herramienta de código desde la que se usa Fragua. No decide qué proveedor llama al modelo.
  // Que haya archivos suyos en el proyecto no dice que la herramienta esté en el equipo: se dice para qué está instalado
  const anfitrion = detectarAnfitrion();
  if (anfitrion) info(`Instalación de ${PRODUCTO} preparada para: ${anfitrion.nombre}`);

  // 2. Proveedor de modelos configurado (FORGE_LLM_PROVIDER, sdd.config.yaml o la clave presente)
  let proveedor;
  try {
    const { crearProvider } = await import("../../core/llm-providers/index.js");
    proveedor = crearProvider({ cwd: process.cwd() });
  } catch (e) {
    // La falta de proveedor ya se dijo arriba, una vez y contada: no se repite con el mensaje del motor
    if (e?.code === "proveedor_no_configurado" && !providerActivo) return;
    vista.modelo = "fallo";
    aviso(`No se pudo crear el proveedor de modelos: ${e?.message ?? e}`, "revisa llm: en .sdd/sdd.config.yaml y FRAGUA_LLM_PROVIDER en tu entorno.");
    problemas(1);
    return;
  }
  const nombreProveedor = proveedor.nombre;
  if (nombreProveedor !== providerActivo) info(`Proveedor en uso: ${nombreProveedor}`);
  if (nombreProveedor === "stub") {
    nota("Proveedor de pruebas: se omite el ping (no demostraría nada)");
    return;
  }

  // Por suscripción no hay clave ni se hace llamada de prueba (gastaría cupo): basta con que el programa esté
  if (proveedor.esSuscripcion) {
    const ruta = proveedor.programa();
    if (!ruta) {
      vista.modelo = "fallo";
      aviso(`${nombreProveedor}: no se encuentra el programa «${proveedor.orden}».`, `instálalo e inicia sesión en él, o indica su ruta con FRAGUA_${proveedor.variableDelPrograma}.`);
      problemas(1);
      return;
    }
    nota(`Suscripción (experimental): programa encontrado en ${ruta}; no se comprueba la sesión, para no gastar cupo.`);
    info("El consumo sale de tu plan: no se mide en dinero, sí en llamadas y tokens al día. Se suben en tu terminal con «fragua config set suscripcion.llamadas_dia» o «suscripcion.tokens_dia»; FRAGUA_BUDGET_CALLS y FRAGUA_BUDGET_TOKENS solo los bajan.");
    return;
  }

  // 3. Clave del proveedor activo (Ollama y compatibles no usan clave)
  const variables = VARIABLES_DE_CLAVE[nombreProveedor] ?? [];
  const clave = variables.map((v) => process.env[v]).find(Boolean);
  if (variables.length && !clave) {
    vista.modelo = "sin-clave";
    if (anfitrion) {
      aviso(`${variables[0]} no definida — se omite el ping. Si usas ${anfitrion.nombre} con su propia cuenta, es normal; el ciclo de Fragua (fragua run) sí la necesita.`, `si vas a usar fragua run, define la variable: ${comandoParaDefinirVariable(variables[0])}`);
    } else {
      aviso(`Sin ${variables[0]} — se omite el ping al proveedor ${nombreProveedor}`, `define la variable: ${comandoParaDefinirVariable(variables[0])}`);
      problemas(1);
    }
    return;
  }

  // 4. Ping real con un mensaje mínimo, con el nivel económico del proveedor configurado
  const modelo = proveedor.resolveModelId("economico");
  if (sinPing) { nota("Conexión sin probar (--sin-ping): no se ha llamado a ningún modelo."); return; }
  const PING_PROMPT = "Responde exactamente con el JSON: {\"ok\":true}";
  const PING_SALIDA = 32;
  let cuenta;
  try {
    const { abrirLlamadaSuelta } = await import("../../core/gasto/llamada-suelta.js");
    cuenta = abrirLlamadaSuelta(process.cwd(), { proveedor: nombreProveedor, modelo, entrada: PING_PROMPT.length, maxSalida: PING_SALIDA, etiqueta: "doctor" });
  } catch (e) {
    aviso(`No se hace la llamada de prueba: no se puede leer la configuración del tope (${e?.message ?? e}).`, "corrige .sdd/sdd.config.yaml y repite fragua doctor.");
    problemas(1);
    return;
  }
  if (cuenta.ok === false) {
    aviso(`No se hace la llamada de prueba: ${cuenta.motivo}.`, "usa fragua doctor --sin-ping.");
    return;
  }
  // Se dice ANTES de gastar, también en el resumen
  vista.decir("Se hace una llamada real y mínima al modelo para probar la conexión (con una clave de API se cobra; para saltarla: fragua doctor --sin-ping).");
  titulo(`Ping al LLM (proveedor: ${nombreProveedor}, modelo: ${modelo})...`);
  const PING_TIMEOUT_MS = 10_000;
  let respuestaRaw = "";
  let respondio = false;
  const t0 = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);
    try {
      const res = await proveedor.complete({ model: modelo, systemPrompt: "", userPrompt: PING_PROMPT, maxTokens: PING_SALIDA, signal: controller.signal });
      respondio = true;
      respuestaRaw = res.output ?? "";
      if (cuenta.terminar(res).estimado) aviso("El proveedor no informó del consumo de la llamada de prueba: se anotó una estimación.", "míralo en el panel de tu proveedor.");
      vista.modelo = "respondio";
      info(`LLM responde ✓ (${res.outputTokens ?? "?"} tokens de salida)`);
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    // Falló, pero pudo cobrarse: se anota lo máximo que podía costar
    if (!respondio) cuenta.terminar();
    vista.modelo = "fallo";
    aviso(diagnosticoDePing(e, { proveedor: nombreProveedor, variable: variables[0] }), "corrige lo que dice el aviso y repite fragua doctor.");
    problemas(1);
    return;
  }

  // 5. La respuesta debe ser JSON parseable
  try {
    const parsed = JSON.parse(respuestaRaw.match(/\{[\s\S]*\}/)?.[0] ?? "");
    if (parsed?.ok === true) {
      info("LLM devuelve JSON válido ✓");
    } else {
      aviso(`LLM respondió JSON pero sin {ok:true}: ${respuestaRaw.slice(0, 80)}`, "prueba el modelo con fragua probar-modelo.");
    }
  } catch {
    aviso(`LLM no devolvió JSON parseable — respuesta: ${respuestaRaw.slice(0, 120)}`, "prueba otro modelo (modelos: en .sdd/sdd.config.yaml) y repite fragua doctor: así puede fallar sin avisar al generar ir.json y spec.md.");
    problemas(1);
  }

  // Latencia orientativa (la del ping ya hecho)
  const latencia = Date.now() - t0;
  if (latencia < 3000) {
    info(`Latencia de red: ~${latencia}ms ✓`);
  } else {
    aviso(`Latencia alta: ~${latencia}ms — el pipeline puede ser lento`, "repite más tarde; si sigue, revisa tu conexión o el proveedor.");
  }

  // 6. Modelo configurado en sdd.config.yaml (nivel neutral, alias heredado o modelo de la tabla de precios de cualquier proveedor)
  const configPath = join(process.cwd(), ".sdd", "sdd.config.yaml");
  if (existsSync(configPath)) {
    const yaml = readFileSync(configPath, "utf8");
    const modeloMatch = yaml.match(/modelo:\s*(\S+)/);
    const modeloConfig = modeloMatch?.[1] ?? "sonnet";
    if (modeloValido(modeloConfig)) {
      info(`Modelo configurado: "${modeloConfig}" ✓`);
    } else {
      aviso(`Modelo desconocido en sdd.config.yaml: "${modeloConfig}"`, "pon uno válido: alto | medio | economico (o sus alias opus | sonnet | haiku).");
      problemas(1);
    }
  }

  // 7. Capacidad de SQLite para el decision store
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  const nodeMinor = Number(process.versions.node.split(".")[1] ?? "0");
  if (nodeMajor > 22 || (nodeMajor === 22 && nodeMinor >= 5)) {
    info("node:sqlite nativo disponible — decision store con búsqueda semántica ✓");
  } else {
    aviso(`Node ${process.versions.node} < 22.5 — decision store usa JSONL sin búsqueda semántica`, "Actualiza a Node ≥22.5 para SQLite nativo; todo lo demás funciona sin ello.");
  }
}

/** Servicios opcionales cuyo servidor MCP se mira: nombre y skill de Fragua que lo aprovecha (null: ninguna). */
const SERVICIOS_MCP = Object.freeze([["Vercel", "vercel-deploy"], ["GitHub", null], ["Figma", null]]);

/**
 * Qué servicios opcionales hay declarados, mirando el archivo MCP de cada herramienta instalada (según su perfil). Solo se cita
 * lo que existe y como la herramienta lo invoca (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-002-02). Son
 * opcionales: que falten no es un problema ni un aviso (spec 2026-11-29-instalacion-y-primer-paso-2d, CA-D01).
 * @param {import("../../core/enrutador/perfiles.js").Perfil[]} perfiles
 */
function comprobarMcpOpcionales(perfiles) {
  const archivos = perfiles.flatMap((p) => (p.mcp ? [{ ruta: join(process.cwd(), ...p.mcp.archivo.split("/")), dialecto: p.mcp }] : []));
  // Cada herramienta que declara rutas antiguas de su archivo MCP en el perfil (`mcp.rutasAntiguas`) las sigue teniendo mirando
  for (const p of perfiles) {
    for (const antigua of p.mcp?.rutasAntiguas ?? []) {
      const ruta = antigua.startsWith("~/") ? join(homedir(), ...antigua.slice(2).split("/")) : join(process.cwd(), ...antigua.split("/"));
      archivos.push({ ruta, dialecto: p.mcp });
    }
  }
  if (!archivos.length) {
    info(`MCP opcionales (Vercel, GitHub, Figma): no se comprueban; Fragua no tiene confirmado dónde declara sus servidores ${nombresDe(perfiles)}.`);
    return;
  }
  const declarados = archivos.flatMap(({ ruta, dialecto }) => {
    try { return servidoresDeclarados(readFileSync(ruta, "utf8"), dialecto); } catch { return []; }
  }).join(" ").toLowerCase();
  const faltan = [];
  for (const [nombre, skill] of SERVICIOS_MCP) {
    const uso = skill ? `lo aprovecha ${skillEn(perfiles, skill)}` : "";
    if (declarados.includes(String(nombre).toLowerCase())) nota(`MCP ${nombre}: declarado (no se comprobó que arranque)${uso ? `  →  ${uso}` : ""}`);
    else faltan.push(uso ? `${nombre} (${uso})` : String(nombre));
  }
  if (faltan.length) nota(`MCP opcionales no instalados: ${faltan.join(", ")} — no hacen falta para el ciclo`);
}

/** Cómo se dice lo instalado, sin el nombre interno del perfil. */
const piezas = (/** @type {string} */ perfil) => (perfil === "completo" ? "todas" : "las del camino principal");

/**
 * El registro de los hooks de una herramienta que se registra con la plantilla de su perfil: dónde está su archivo de hooks (el del
 * proyecto y el de la carpeta personal), que el guardián y la memoria estén registrados, que el guardián funcione y que los archivos
 * de hooks existan y tengan sintaxis válida. Todo sale del perfil (`hooks.archivo`, `global.base`, `copiaDelGuardian`).
 * @param {import("../../core/enrutador/perfiles.js").Perfil} p
 * @returns {number} problemas detectados
 */
function comprobarRegistroPorPlantilla(p) {
  let problemas = 0;
  const archivo = p.hooks?.archivo ?? "";
  const nombre = archivo.split("/").pop() ?? "";
  titulo(`Verificando hooks en ${nombre}...`);
  const settingsPaths = [
    join(process.cwd(), ...archivo.split("/")),
    join(homedir(), ...String(p.global.base ?? "").replace(/^~\//, "").split("/"), nombre),
  ];
  let hooksVerificados = false;
  for (const sp of settingsPaths) {
    if (!existsSync(sp)) continue;
    try {
      const settings = JSON.parse(readFileSync(sp, "utf8"));
      const hooks = settings?.hooks ?? {};
      const preHooks = hooks?.[p.hooks?.eventoAntes ?? ""] ?? [];
      const postHooks = hooks?.[p.hooks?.eventoDespues ?? ""] ?? [];

      const tienePreGuard = preHooks.some((h) =>
        JSON.stringify(h).includes("pre-tool-guard")
      );
      const tieneMemory = postHooks.some((h) =>
        JSON.stringify(h).includes("agent-memory")
      );

      if (tienePreGuard) {
        info(`pre-tool-guard registrado en ${sp.replace(process.cwd(), ".")}`);
        problemas += comprobarGuardianRegistrado(p, settings, sp.replace(process.cwd(), "."), sp === settingsPaths[1]);
      } else {
        aviso(`pre-tool-guard NO encontrado en ${sp.replace(process.cwd(), ".")} — seguridad reducida`, "ejecuta fragua init para registrar el guardián.");
        problemas++;
      }
      if (tieneMemory) {
        info(`agent-memory registrado en ${sp.replace(process.cwd(), ".")} ✓`);
      } else {
        aviso(`agent-memory NO encontrado en ${sp.replace(process.cwd(), ".")} — memoria de agentes inactiva`, "ejecuta fragua init para registrar la memoria de agentes.");
      }

      // Verificar que los archivos de hook existen físicamente y tienen sintaxis válida
      const hooksDir = join(dirname(sp), "hooks"); // los del mismo sitio que el registro: del proyecto o de la carpeta personal
      const carpetaDeHooks = join(dirname(sp), "hooks").replace(process.cwd(), ".").replaceAll("\\", "/");
      const hooksRequeridos = ["pre-tool-guard.js", "agent-memory.js", "post-write-conventions.js", "context-manager.js"];
      for (const hookFile of hooksRequeridos) {
        const hookPath = join(hooksDir, hookFile);
        if (!existsSync(hookPath)) {
          problemas++;
          aviso(`Hook no encontrado en disco: ${carpetaDeHooks}/${hookFile}`, `ejecuta ${sp === settingsPaths[1] ? "fragua init --global" : "fragua init"}: reinstala los hooks.`);
        } else {
          try {
            // Sin shell: una ruta con comillas o metacaracteres no puede inyectar comandos
            execFileSync(process.execPath, ["--check", hookPath], { stdio: "pipe" });
            info(`Hook sin errores de sintaxis: ${carpetaDeHooks}/${hookFile} ✓`);
          } catch {
            problemas++;
            aviso(`Hook con error de sintaxis: ${carpetaDeHooks}/${hookFile}`, "ejecuta fragua init: reinstala los hooks.");
          }
        }
      }

      hooksVerificados = true;
      break;
    } catch {
      aviso(`${nombre} malformado en ${sp}`, "corrige el JSON de ese archivo y repite fragua doctor."); problemas++;
    }
  }
  if (!hooksVerificados && settingsPaths.every((r) => !existsSync(r))) {
    aviso(`${nombre} no encontrado — los hooks no están activos. Ejecuta 'fragua init'`, "ejecuta fragua init.");
    problemas++;
  }
  return problemas;
}

const OPCIONES_DE_DOCTOR = ["--estricto", "--siguiente-modo", "--integraciones-red", "--sin-ping", "--resumen", "--detalle"];

/** E2-11: lo que alimenta el resumen. `decir` escribe en pantalla aunque el detalle se esté guardando. */
const vista = { modelo: /** @type {import("../../core/instalacion/guia.js").EstadoDelModelo} */ ("sin-probar"), docker: false, problemas: 0, decir: (/** @type {string} */ l) => console.log(l) };

export async function cmdDoctor(args = []) {
  // `--estricto`: sale con 1 si hay algún problema accionable (por defecto el diagnóstico es informativo y sale con 0)
  const estricto = args.includes('--estricto');
  // E1-11: una opción mal escrita no se ignora (`--estrico` salía 0 sin ser estricto)
  // `--cwd <carpeta>` (como en `verificar` o `mcp`): diagnostica esa carpeta en vez de la actual
  const iCwd = args.indexOf('--cwd');
  const carpeta = iCwd >= 0 ? args[iCwd + 1] : undefined;
  const desconocida = args.find((a, i) => !OPCIONES_DE_DOCTOR.includes(a) && a !== '--cwd' && !(iCwd >= 0 && i === iCwd + 1));
  if (desconocida !== undefined) {
    console.error(`fragua doctor no conoce «${desconocida}». Opciones: ${OPCIONES_DE_DOCTOR.join(", ")}, --cwd <carpeta>.`);
    process.exitCode = 1;
    return;
  }
  if (iCwd >= 0) {
    try { process.chdir(String(carpeta)); } catch {
      console.error(`fragua doctor: la carpeta de --cwd no existe: ${carpeta ?? "(falta)"}`);
      process.exitCode = 1;
      return;
    }
  }
  Object.assign(vista, { modelo: "sin-probar", docker: false, problemas: 0, decir: (/** @type {string} */ l) => console.log(l) });
  const { avisoDeSubcarpeta, pantallaDeDoctor, quiereResumen } = await import("../../core/instalacion/guia.js");
  if (!quiereResumen(args, process.stdout.isTTY === true)) return diagnosticoCompleto(args, estricto, avisoDeSubcarpeta(process.cwd()));

  // Resumen: se hace el mismo diagnóstico, se guarda lo que habría impreso y se enseña una pantalla
  const imprimir = console.log;
  /** @type {string[]} */ const salida = [];
  vista.decir = (l) => imprimir.call(console, l);
  console.log = (...partes) => { salida.push(partes.join(" ")); };
  try { await diagnosticoCompleto(args, estricto, avisoDeSubcarpeta(process.cwd())); } finally { console.log = imprimir; }
  const perfiles = perfilesDelProyecto();
  const ruta = leerRuta(process.cwd());
  for (const l of pantallaDeDoctor({
    version: pluginVersion(), carpeta: process.cwd(), salida, problemas: vista.problemas, modelo: vista.modelo, docker: vista.docker,
    herramientas: nombresDe(perfiles), orden: `${primeraOrden(ruta, perfiles)} (${PUERTA[ruta].resumen})`,
  })) console.log(l);
}

/** El diagnóstico completo. @param {string[]} args @param {boolean} estricto @param {{ texto: string, hacer: string }|null} subcarpeta */
async function diagnosticoCompleto(args, estricto, subcarpeta) {
  banner();
  console.log(`  Diagnóstico de ${PRODUCTO}`);
  console.log("");
  // Antes que nada: en la carpeta equivocada, lo demás engaña
  if (subcarpeta) aviso(subcarpeta.texto, subcarpeta.hacer);
  const permiso = (await import("./permitir.js")).lineaDelPermiso(process.cwd());
  if (permiso) nota(permiso);
  // Lo que pararía más adelante va primero: el resumen solo enseña los primeros avisos. No cuenta como problema de instalación
  const { avisoDeLenguaje } = await import("../../core/lenguaje-admitido.js");
  const { avisoDePermiso } = await import("../../core/llm-providers/aviso-permiso.js");
  for (const a of [avisoDeLenguaje(process.cwd()), avisoDePermiso(process.cwd())]) if (a) aviso(a.texto, a.hacer);

  let problemas = 0;
  for (const l of (await import("./al-terminar.js")).estadoParaDoctor(process.cwd())) {
    if (l.bien) nota(l.texto); else { aviso(l.texto, l.hacer ?? ""); problemas++; }
  }
  /** Para la sección «Siguiente paso»: si Docker respondió (CA-002-01) */
  let dockerOk = false;
  /** Por qué este proyecto no admite pruebas fuera de Docker; null: las admite */
  let sinEquipo = /** @type {string|null} */ (null);

  // Node
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  if (nodeMajor >= 20) {
    info(`Node ${process.versions.node} (>=20 requerido) ✓`);
  } else {
    aviso(`Node ${process.versions.node} es < 20. Actualiza Node.`, "instala Node 20 o superior desde nodejs.org y repite.");
    problemas++;
  }

  // Clave del proveedor activo (el detalle y el ping están en el diagnóstico del LLM, más abajo)
  const { proveedorPorCredenciales, leerConfigLlm } = await import("../../core/llm-providers/index.js");
  let proveedorDelProyecto;
  try { proveedorDelProyecto = leerConfigLlm(process.cwd()).provider; } catch { /* ilegible: lo señala otro bloque */ }
  const proveedorActivo = String(leerVariable("LLM_PROVIDER") ?? proveedorDelProyecto ?? proveedorPorCredenciales(process.env) ?? "").toLowerCase();
  // Sin proveedor no hay clave que comprobar ni nada que dar por bueno: el aviso de «ningún proveedor configurado» lo da el diagnóstico del LLM
  const variablesClave = proveedorActivo === "" ? [] : VARIABLES_DE_CLAVE[proveedorActivo === "claude" ? "anthropic" : proveedorActivo === "gpt" ? "openai" : proveedorActivo === "google" ? "gemini" : proveedorActivo] ?? [];
  if (variablesClave.length) {
    const apiKey = variablesClave.map((v) => process.env[v]).find(Boolean);
    if (!apiKey) {
      problemas++;
      aviso(`${variablesClave[0]} no está definida — los agentes LLM no funcionarán con el proveedor ${proveedorActivo}`,
        `define la clave. Solución: ${comandoParaDefinirVariable(variablesClave[0])} (o cambia de proveedor con FRAGUA_LLM_PROVIDER)`);
    } else {
      // E1-11: ningún trozo de la clave en pantalla (los registros se copian y se comparten)
      info(`${variablesClave[0]} presente ✓`);
    }
  } else if (proveedorActivo !== "") {
    info(`Proveedor ${proveedorActivo}: no usa clave en el entorno ✓`);
  }

  // La orden propia de cada herramienta instalada: solo informativo, Fragua no la necesita para su motor
  for (const clave of herramientasDelProyecto()) {
    const p = PERFILES[clave];
    if (!p.ejecutable) continue;
    if (ejecutableEnPath(p.ejecutable)) info(`${p.nombre}: su orden de terminal está en el PATH ✓`);
    else nota(`${p.nombre}: su orden de terminal no está en el PATH (no hace falta si la usas desde un editor)`);
  }

  info(`Versión de ${PRODUCTO}: ${pluginVersion()}`);

  // Integridad del paquete: una línea; solo se detalla lo que falta
  const carpetas = ["commands", "agents", "skills", "plantillas", "guardian"];
  const faltanCarpetas = carpetas.filter((dir) => !existsSync(join(PLUGIN_DIR, dir)));
  if (faltanCarpetas.length === 0) info(`Paquete de ${PRODUCTO} completo ✓ (${carpetas.join(", ")})`);
  for (const dir of faltanCarpetas) {
    aviso(`falta ${dir}/ en el paquete de ${PRODUCTO}`, "reinstala Fragua: al paquete le falta esa carpeta.");
    problemas++;
  }

  // ¿Instalado en el proyecto actual?
  titulo("Instalación en el proyecto actual...");
  // La herramienta instalada que se registra con su propia plantilla de configuración tiene comprobaciones propias; las demás
  // guardan lo suyo en sus carpetas y se diagnostican por su perfil, más abajo
  const conPlantilla = herramientasDelProyecto().map((c) => PERFILES[c]).find((p) => p.registro === "plantilla") ?? null;
  // Los textos de lo que se omite nombran la herramienta con registro por plantilla que haya en la tabla de perfiles, la instalada o no
  const conPlantillaDeLaTabla = perfilesQue((p) => p.registro === "plantilla").map((c) => PERFILES[c]);
  const referencia = conPlantilla ?? conPlantillaDeLaTabla[0];
  const otraHerramienta = `la integración instalada no es ${conPlantillaDeLaTabla.map((p) => p.nombre).join(" ni ")}`;
  const carpetaPropia = referencia.copiaDelGuardian.split("/")[0];
  const archivoDeInstrucciones = referencia.instrucciones.archivo;
  const comandosDelProyecto = referencia.comandos.carpeta ?? "";
  const comandosPersonales = referencia.rutasGlobales?.comandos ?? "";
  const localComandos = join(process.cwd(), ...comandosDelProyecto.split("/"));
  const localSdd = join(process.cwd(), ".sdd");
  if (!conPlantilla) {
    // Otra herramienta guarda sus comandos en su propia carpeta: los de la herramienta con plantilla no le corresponden
  } else if (existsSync(localComandos)) {
    info(`${comandosDelProyecto}/ presente (${readdirSync(localComandos).length} comandos)`);
  } else if (comandosPersonales && existsSync(join(homedir(), ...comandosPersonales.replace(/^~\//, "").split("/"), "forge.md"))) {
    info(`Comandos instalados en tu carpeta personal (${comandosPersonales}/)`);
  } else {
    aviso(`${comandosDelProyecto}/ no encontrado — ejecuta 'fragua init'`, "ejecuta fragua init en la carpeta del proyecto.");
  }
  if (existsSync(localSdd)) {
    info(".sdd/ presente");
  } else {
    aviso(".sdd/ no encontrado — ejecuta 'fragua init'", "ejecuta fragua init en la carpeta del proyecto.");
  }

  // ── Tamaño del archivo de instrucciones de la carpeta propia ────────────────
  // `.claude/CLAUDE.md` es un segundo archivo opcional que `init` no crea: solo se menciona si existe (el CLAUDE.md del proyecto se
  // comprueba más abajo). Decir que «no se encontró» recién instalado parecía hablar de ese.
  const instruccionesDeLaCarpeta = join(process.cwd(), carpetaPropia, archivoDeInstrucciones);
  const nombreDeLaCarpeta = `${carpetaPropia}/${archivoDeInstrucciones}`;
  if (!conPlantilla) {
    titulo("Auditoría de instrucciones...");
    nota(`Auditoría de ${archivoDeInstrucciones} omitida: ${otraHerramienta} (sus instrucciones van en AGENTS.md)`);
  } else if (existsSync(instruccionesDeLaCarpeta)) {
    titulo("Auditoría de instrucciones...");
    const size = readFileSync(instruccionesDeLaCarpeta, "utf8").length;
    // Solo la cifra: no hay una fuente en el repositorio para dar un límite ni para contarlo como problema
    info(`${nombreDeLaCarpeta}: ${size} chars (la herramienta lo carga entero en cada conversación)`);
  }

  // ── Validación básica de sdd.config.yaml ─────────────────────────────────
  if (existsSync(localSdd)) {
    titulo("Validando sdd.config.yaml...");
    const configPath = join(process.cwd(), ".sdd", "sdd.config.yaml");
    if (!existsSync(configPath)) {
      aviso("sdd.config.yaml no encontrado en .sdd/ — ejecuta 'fragua init'", "ejecuta fragua init.");
      problemas++;
    } else {
      const yaml = readFileSync(configPath, "utf8");
      if (!yaml.includes("agentes:")) {
        aviso("sdd.config.yaml: falta la clave obligatoria 'agentes:'", "añade la sección, o mueve el archivo y repite fragua init."); problemas++;
      } else {
        info("sdd.config.yaml: clave 'agentes:' presente ✓");
      }
      if (!yaml.includes("comportamiento:")) {
        aviso("sdd.config.yaml: falta la clave obligatoria 'comportamiento:'", "añade la sección, o mueve el archivo y repite fragua init."); problemas++;
      } else {
        info("sdd.config.yaml: clave 'comportamiento:' presente ✓");
      }
      const umbral = yaml.match(/umbral_bytes:\s*(\d+)/);
      if (umbral && parseInt(umbral[1], 10) <= 0) {
        aviso(`sdd.config.yaml: memoria.umbral_bytes debe ser un número positivo`, "pon un número mayor que 0 en memoria.umbral_bytes.");
        problemas++;
      }
      // Un nivel (alto|medio|economico y sus alias) o un modelo de la tabla de precios de cualquier proveedor; no una lista de Claude
      const invalidos = modelosInvalidos(yaml);
      if (invalidos.length > 0) {
        aviso(`sdd.config.yaml: modelo desconocido ${invalidos.map((v) => `"${v}"`).join(", ")} (válidos: alto | medio | economico, sus alias opus | sonnet | haiku, o un modelo de la tabla de precios de un proveedor)`, "corrige el valor en .sdd/sdd.config.yaml.");
        problemas++;
      } else {
        info("sdd.config.yaml: modelos válidos ✓");
      }
    }
  }

  if (existsSync(localSdd)) problemas += comprobarModoDeRiesgo(process.cwd(), { verSiguiente: args.includes('--siguiente-modo') }) + comprobarAgentesActivos(process.cwd(), perfilesDelProyecto());

  // Lo retirado que siga instalado se nombra; informa, no suma problemas ni se borra
  avisarRestos();

  // ── Integración y piezas instaladas (RF-06) y diagnóstico por herramienta ──
  titulo("Integración y piezas instaladas...");
  {
    const g = leerInstalacionGuardada();
    const claves = herramientasDelProyecto();
    const rp = resolverPerfil(g.perfil ?? PERFIL_POR_DEFECTO);
    if (!g.integracion && !g.perfil) {
      const porCarpetas = claves.join(",") !== INTEGRACION_POR_DEFECTO;
      info(`Integración: ${claves.join(", ")} · piezas: ${piezas(PERFIL_POR_DEFECTO)} (sin configuración guardada${porCarpetas ? ", detectada por sus carpetas" : ""})`);
    } else {
      info(`Integración: ${guardadas(g).join(", ") || INTEGRACION_POR_DEFECTO} · piezas: ${rp.ok ? piezas(rp.perfil) : JSON.stringify(g.perfil)}`);
      if (g.carpeta) info(`Carpeta de skills: ${JSON.stringify(g.carpeta)}`);
      for (const clave of guardadas(g)) { const ri = resolverIntegracion(clave); if (!ri.ok) { aviso(ri.error, "corrige instalacion.integracion en .sdd/sdd.config.yaml o repite fragua init --integracion <clave>."); problemas++; } }
      if (!rp.ok) { aviso(rp.error, "corrige instalacion.perfil en .sdd/sdd.config.yaml o repite fragua init --ruta guiado."); problemas++; }
    }
    // Sin proyecto de Fragua no hay instalación que diagnosticar herramienta por herramienta
    for (const clave of existsSync(localSdd) && (g.integracion || claves.join(",") !== INTEGRACION_POR_DEFECTO) ? claves : []) {
      const p = PERFILES[clave];
      if (!p) continue;
      titulo(`Herramienta: ${p.nombre}...`);
      // Si el guardián está instalado no se decide por `con_hooks` (solo se guarda con la opción explícita y desde b40bf017 la instalación
      // por defecto también lo instala): se mira lo que hay en disco, así vale también para instalaciones hechas por versiones anteriores
      const hooksInstalados = Boolean(g.conHooks) || guardianInstalado(clave, p);
      // AN-3: en las que lo reciben por defecto, que falten a la vez la copia y el registro también es un problema, salvo con --sin-hooks
      const esperado = hooksInstalados || (Boolean(g.integracion || g.integraciones) && porDefecto(g, clave));
      for (const d of diagnosticar(clave, process.cwd(), { conHooks: esperado, carpetaGenerica: g.carpeta ?? null })) {
        if (d.nivel === "problema") { aviso(d.texto, `ejecuta fragua update (o fragua init --integracion ${clave}) y repite fragua doctor.`); problemas++; }
        else if (d.nivel === "ok") info(d.texto);
        else nota(d.texto);
      }
      if (p.registro !== "fusion" || !p.hooks) continue;
      // Desde T7 (guardián autónomo) `init --con-hooks` copia el guardián al proyecto y la orden solo necesita `node`;
      // la orden antigua (`fragua guardian evaluar …`) sigue entendiéndose en instalaciones anteriores a `fragua update`.
      // Siempre que exista `.fragua/guardian/` (o el registro del guardián) se compara con el paquete y se dice (V2-2).
      if (!hooksInstalados) nota(`Guardián de ${p.nombre}: no está instalado aquí. Para instalarlo: fragua init --integracion ${clave} --con-hooks (se copia a .fragua/guardian/ y solo hace falta \`node\` en el PATH${nodeEnPath() ? " (ahora está ✓)" : " (ahora no está)"})`);
      else problemas += comprobarHooksDeOtraHerramienta({ clave, nombre: p.nombre }, PLANTILLAS_HOOKS[clave]);
    }
  }

  // ── Verificar hooks registrados en el archivo de hooks de la herramienta ──────
  if (!conPlantilla) {
    nota(`Hooks y settings de ${referencia.nombre} (${carpetaPropia}/): omitidos, ${otraHerramienta}`);
  } else {
    problemas += comprobarRegistroPorPlantilla(conPlantilla);
  }

  // «Registrado» no es «ha corrido»: el guardián deja una marca al ejecutarse (spec 2026-12-28-beta4-tanda-4, CA-003-03)
  if (existsSync(localSdd)) {
    titulo("Ejecución del guardián...");
    const ejecucion = lineaDeEjecucionDelGuardian(localSdd);
    (ejecucion.vista ? info : nota)(ejecucion.texto);
  }

  // ── CLAUDE.md del proyecto ─────────────────────────────────────────────────
  // El archivo de instrucciones de la herramienta con plantilla (el que dice su perfil)
  titulo(`Verificando ${archivoDeInstrucciones} del proyecto...`);
  const instruccionesDelProyecto = join(process.cwd(), archivoDeInstrucciones);
  if (!conPlantilla) {
    nota(`${archivoDeInstrucciones} omitido: ${otraHerramienta}`);
  } else if (existsSync(instruccionesDelProyecto)) {
    const contenidoDeInstrucciones = readFileSync(instruccionesDelProyecto, "utf8");
    // La sección con el nombre anterior sigue reconociéndose hasta que `init` la sustituya
    if (/^## (Fragua|FORGE)\b/m.test(contenidoDeInstrucciones)) {
      const tieneVersion = contenidoDeInstrucciones.includes(`forge-version: ${VERSION_DE_LA_SECCION}`);
      if (tieneVersion) {
        info(`${archivoDeInstrucciones}: ✅ sección de ${PRODUCTO} v${VERSION_DE_LA_SECCION} registrada`);
      } else {
        aviso(`${archivoDeInstrucciones}: sección de ${PRODUCTO} desactualizada — ejecuta 'fragua init' para actualizar`, "ejecuta fragua init.");
      }
    } else {
      aviso(`${archivoDeInstrucciones}: sección de ${PRODUCTO} no encontrada — ejecuta 'fragua init' para añadirla`, "ejecuta fragua init.");
    }
  } else {
    aviso(`${archivoDeInstrucciones}: no existe en el directorio actual — ejecuta 'fragua init'`, "ejecuta fragua init.");
  }

  // ── Variable de identidad del agente (AG-01) ───────────────────────────────
  titulo("Verificando variable de identidad de agentes...");
  // La herramienta que la define (`identidadAgente` de su perfil) la pone en cada hook: dice qué agente actúa (guardias de solo lectura y
  // memoria por agente)
  const conIdentidad = perfilesQue((p) => typeof p.identidadAgente === "string").map((c) => PERFILES[c])[0] ?? null;
  const variableDeIdentidad = conPlantilla?.identidadAgente ?? null;
  const identidadEnElEntorno = variableDeIdentidad ? process.env[variableDeIdentidad] : undefined;
  if (!conPlantilla || !variableDeIdentidad) {
    // La variable es de una herramienta concreta: otra no la inyecta, y ninguna define FRAGUA_AGENTE
    nota(conIdentidad
      ? `Fuera de ${conIdentidad.nombre} no corren las guardias de agentes de solo lectura ni la memoria por agente (ninguna herramienta define FRAGUA_AGENTE; ${conIdentidad.identidadAgente} es de ${conIdentidad.nombre}): el guardián evalúa cada acción, no quién la pide.`
      : "No corren las guardias de agentes de solo lectura ni la memoria por agente (ninguna herramienta define FRAGUA_AGENTE): el guardián evalúa cada acción, no quién la pide.");
  } else if (identidadEnElEntorno !== undefined) {
    info(`${variableDeIdentidad} disponible ✓ (valor actual: "${identidadEnElEntorno || '<vacío en contexto doctor>'}")`);
  } else {
    nota(`${variableDeIdentidad} no encontrada en esta terminal: es normal fuera de un hook activo (la pone ${conPlantilla.nombre} al ejecutarlos).`);
  }

  // ── schemaVersion del estado ────────────────────────────────────────────────
  titulo("Verificando esquema .sdd/estado.json...");
  const estadoPath = join(process.cwd(), ".sdd", "estado.json");
  if (!existsSync(estadoPath)) {
    nota(`.sdd/estado.json no existe todavía — se creará al ejecutar el primer comando (${primeraOrden(leerRuta(process.cwd()), perfilesDelProyecto())})`);
  } else {
    try {
      const { leerEstadoDeRuta } = await import("../../core/state-store.js");
      const estado = leerEstadoDeRuta(estadoPath);
      if (estado.schemaVersion === "1.0") {
        info(`estado.json schemaVersion: ${estado.schemaVersion} ✓`);
      } else if (!estado.schemaVersion) {
        aviso(`estado.json sin schemaVersion — legado. Para migrarlo: ${ordenesDe(perfilesDelProyecto(), "sdd.estado")}`, "ejecuta esa orden en tu herramienta de código.");
        problemas++;
      } else {
        aviso(`estado.json schemaVersion desconocida: ${estado.schemaVersion}`, "actualiza Fragua, o restaura el archivo desde tu control de versiones.");
        problemas++;
      }
    } catch (e) {
      const motivo = /** @type {any} */ (e).motivo ?? "no se puede leer";
      aviso(`estado.json malformado: ${motivo}`, "no lo borres: restaura una copia de .sdd/.snapshots/ o de tu control de versiones, o corrígelo a mano.");
      problemas++;
    }
  }

  // ── La orden `fragua` (spec 2026-12-04-la-orden-fragua-disponible) ──────────
  if (existsSync(localSdd)) {
    titulo("Verificando la orden fragua...");
    if (fraguaEnPath()) info("La orden «fragua» está disponible ✓");
    else {
      const d = diagnosticoSinOrden({ proyecto: process.cwd(), paquete: PLUGIN_DIR, perfiles: perfilesDelProyecto() });
      if (d) { aviso(d.que, d.hacer); problemas++; }
      else nota("Nada de lo instalado aquí llama a la orden «fragua» todavía");
    }
  }

  // ── El servidor MCP de Fragua: que su orden se resuelva (en Windows, también como .cmd) ─────
  if (existsSync(localSdd)) {
    for (const s of servidoresMcpDeFragua(process.cwd(), perfilesDelProyecto())) {
      if (s.resuelve) {
        const cmd = process.platform === "win32" && /\.(cmd|bat)$/i.test(String(s.como));
        const encontrada = `MCP: la orden «${s.orden}» del servidor declarado en ${s.archivo} se encuentra (${s.como})`;
        if (cmd) nota(`${encontrada}. Es un .cmd: sin probar que tu herramienta lo lance`);
        else info(`${encontrada} ✓`);
      } else if (s.orden !== "fragua") {
        // «fragua» a secas ya lo dice el apartado de la orden, más arriba
        aviso(`MCP: la orden «${s.orden}» del servidor declarado en ${s.archivo} no se encuentra`, "instálala o corrige la declaración (fragua init --con-mcp la escribe de nuevo) y repite fragua doctor.");
        problemas++;
      }
    }
  }

  const pagina = (await import("../../core/estado-local.js")).esPaginaSencilla(process.cwd());
  // ── MCPs disponibles ───────────────────────────────────────────────────────
  titulo("Verificando servidores integrados...");
  // Servidor MCP propio: el perfil con el que arranca cada declaración del proyecto (sin ninguna, el del entorno del usuario) y sus
  // límites efectivos. Carga perezosa, sin integraciones
  try {
    const { resolverPerfil } = await import("../../core/mcp/perfiles.js");
    const { leerLimites, estadoInterruptor } = await import("../../core/mcp/limites.js");
    const { leerArgumentosMcp } = await import("../../core/mcp/argumentos.js");
    const l = leerLimites(process.env);
    const apagado = estadoInterruptor(process.env);
    const declarados = existsSync(localSdd) ? servidoresMcpDeFragua(process.cwd(), perfilesDelProyecto()) : [];
    for (const d of declarados.length > 0 ? declarados : [null]) {
      const tras = d ? d.args.slice(d.args.indexOf("mcp") + 1) : [];
      const leidos = leerArgumentosMcp(tras);
      const p = leidos.ok === true ? resolverPerfil({ argumento: leidos.perfil, env: process.env }) : leidos;
      const donde = d ? ` · declarado en ${d.archivo}` : "";
      if (p.ok === true) {
        info(`MCP: perfil ${p.perfil} (${p.herramientas.join(", ")})${donde} · ciclo ${apagado.apagado ? "apagado" : "activo"} · ${l.timeout_s} s por llamada, ${l.salida_max_bytes} bytes de salida, ${l.por_hora}/hora, ${l.por_dia}/día ✓`);
      } else if (d) {
        aviso(`MCP: la declaración de ${d.archivo} no arranca; ${p.error}`, "corrígela o escríbela de nuevo con fragua init --con-mcp.");
        problemas++;
      } else {
        aviso(`MCP: perfil no válido en FRAGUA_MCP_PERFIL; ${p.error}`, "corrige o quita FRAGUA_MCP_PERFIL en tu entorno.");
        problemas++;
      }
    }
  } catch (e) {
    aviso(`MCP: no se pudo leer el perfil (${e instanceof Error ? e.message : e})`, "revisa las variables FRAGUA_MCP_* de tu entorno.");
  }

  if (!pagina) comprobarMcpOpcionales(perfilesDelProyecto());

  // ── Dashboard UI ────────────────────────────────────────────────────────────
  titulo("Verificando dashboard UI...");
  // `fragua ui` abre siempre el del paquete: una copia dentro del proyecto no cuenta como panel instalado
  if (existsSync(join(PLUGIN_DIR, "ui", "server.js"))) info("Dashboard disponible en el paquete ✓  →  fragua ui");
  else aviso("Esta instalación de Fragua no trae el dashboard.", "reinstala el paquete.");
  if (existsSync(join(process.cwd(), ".forge-ui"))) info("La carpeta .forge-ui/ de este proyecto no se usa; si no guardaste nada tuyo en ella, puedes borrarla.");

  // ── Aislamiento del ciclo verificado ─────────────────────────────────────────
  titulo("Verificando el aislamiento del ciclo verificado...");
  try {
    // Docker hace falta para las especificaciones que piden aislamiento: se comprueba siempre
    const { diagnosticarDocker } = await import("../../core/sandbox/diagnostico.js");
    const pide = await quienPideAislamiento(process.cwd());
    sinEquipo = pide !== null && !pide.admiteEquipo ? pide.motivo : null;
    const diag = await diagnosticarDocker({ admiteEquipo: sinEquipo === null });
    dockerOk = diag.ok;
    vista.docker = diag.ok;
    // Si la spec aprobada eligió el equipo, se dice así (ADR-65)
    let eligioEquipo = false;
    if (!diag.ok && pide === null) {
      try {
        const { nivelDePruebas } = await import("../../core/ciclo/entorno-pruebas.js");
        const { leerEstadoProyecto } = await import("../../core/state-store.js");
        eligioEquipo = nivelDePruebas(process.cwd(), leerEstadoProyecto(process.cwd())).nivel === "local";
      } catch { /* sin estado o sin elección aprobada */ }
    }
    if (eligioEquipo) {
      nota("Docker no responde y no hace falta: tu especificación aprobada dice pruebas_en: equipo (sin aislamiento)");
      dockerOk = true;
    } else if (!diag.ok && pide === null) {
      nota("Docker no responde y hoy no hace falta: ni el proyecto ni una especificación activa piden pruebas aisladas. Hará falta si una dice pruebas_en: docker.");
    } else {
      if (pide !== null) info(`Docker hace falta aquí porque ${pide.motivo}.`);
      for (let i = 0; i < diag.lineas.length; i++) {
        const l = diag.lineas[i];
        const texto = l.texto.replace(/@sha256:[0-9a-f]+/g, ""); // la huella de la imagen no ayuda a quien lee
        if (l.nivel === "info") { (/✓/.test(texto) ? info : nota)(texto); continue; }
        // El problema y su «Solución» son un solo aviso, no dos
        const solucion = l.problema ? /^\s*Solución: (.*)$/s.exec(diag.lineas[i + 1]?.texto ?? "")?.[1] : undefined;
        if (solucion !== undefined) i++;
        const opcional = sinEquipo === null ? " Docker es opcional: con «pruebas_en: equipo» en tu especificación aprobada, las pruebas corren en tu equipo, sin aislamiento." : "";
        aviso(texto, `${solucion ?? "sigue lo que dice el aviso y repite fragua doctor"}.${opcional}`);
        if (l.problema) problemas++;
      }
    }
    // La misma comprobación que hace `run` antes de gastar; solo si este proyecto va a usar Docker (tarda uno o dos segundos)
    if (diag.ok && pide !== null) {
      const { comprobarLecturaDeDocker } = await import("../../core/sandbox/lectura.js");
      const { detectStack } = await import("../../core/stack-detector.js");
      const lee = await comprobarLecturaDeDocker({ cwd: process.cwd(), lenguaje: detectStack(process.cwd()).lenguaje });
      if (lee.ok) info("Docker puede leer la carpeta de este proyecto");
      else if (lee.ok === null) info(`Sin comprobar si Docker puede leer la carpeta de este proyecto: ${lee.texto}`);
      else {
        const [que, hacer] = lee.texto.split(/\n\s*Qué hacer: /);
        aviso(que, hacer ?? "corrige lo que dice el aviso y repite fragua doctor.");
        problemas++;
      }
    }
    const { leerConfigCiclo } = await import("../../core/ciclo/config.js");
    const runtime = leerConfigCiclo(process.cwd()).sandbox.runtime;
    /** @type {{ ok: true } | { ok: false, error: string }} */
    let permitido;
    if (!runtime) {
      // Sin mecanismo pedido no hay nada que comprobar aquí: no se consulta a Docker
      nota("Mecanismo de aislamiento: el de Docker por defecto (sandbox.runtime sin indicar)");
    } else if ((permitido = (await import("../../core/sandbox/politica.js")).runtimePermitido(runtime)).ok === false) {
      // El runtime lo escribe el archivo del proyecto: sin autorización del usuario el ciclo no empieza
      aviso(`${permitido.error} — el ciclo verificado no empezará (código de salida 4)`, "quita sandbox.runtime de .sdd/sdd.config.yaml, o autoriza ese mecanismo en tu entorno.");
      problemas++;
    } else if (runtime === "aislado-so") {
      // Aislamiento de sistema operativo (spec 2026-12-06, CA-007): bubblewrap en Linux, sandbox-exec en macOS; no usa Docker
      const { comprobarAisladoSo, AVISO_AISLADO_SO_SIN_PROBAR } = await import("../../core/sandbox/aislamiento-so.js");
      const so = comprobarAisladoSo();
      // AY-08: sin marca de éxito y con el aviso; no cuenta como problema para no romper a quien ya lo eligió
      if (so.ok) nota(`Mecanismo de aislamiento: aislado-so con ${so.mecanismo} (${so.binario}) — ${AVISO_AISLADO_SO_SIN_PROBAR}`);
      else { aviso(`${so.error} — el ciclo verificado no empezará (código de salida 4)`, "instala el mecanismo o quita sandbox.runtime."); problemas++; }
    } else {
      // Con uno pedido, se pregunta a Docker si lo conoce: es lo que decidirá si el ciclo empieza
      const { DockerCli } = await import("../../core/sandbox/docker-cli.js");
      const docker = new DockerCli();
      const disp = await docker.disponible();
      if (disp.ok === false) {
        aviso(`Mecanismo de aislamiento pedido: "${runtime}" (sandbox.runtime) — sin Docker no se puede comprobar (${disp.error})`, "arranca Docker y repite fragua doctor.");
      } else {
        const rt = await docker.runtimeDisponible(runtime);
        if (rt.ok) {
          info(`Mecanismo de aislamiento: "${runtime}" (sandbox.runtime) ✓ (Docker ${disp.version})`);
        } else {
          aviso(`${rt.error} — el ciclo verificado no empezará (código de salida 4)`, "instala ese mecanismo en Docker o quita sandbox.runtime.");
          problemas++;
        }
      }
    }
  } catch (e) {
    aviso(`Configuración del ciclo no válida: ${e instanceof Error ? e.message : e}`, "corrige en .sdd/sdd.config.yaml lo que dice el aviso.");
    problemas++;
  }

  // ── Integraciones externas: solo si hay alguna activa (carga perezosa; sin sección no se importa nada) ──
  if ((await import("../integraciones-activas.js")).integracionesActivas(process.cwd())) {
    titulo("Verificando integraciones externas...");
    const { ejecutarIntegraciones } = await import("../integraciones.js");
    const extra = process.argv.includes("--integraciones-red") ? ["--red"] : [];
    if (await ejecutarIntegraciones(["doctor", ...extra]) !== 0) problemas++;
  }

  // ── Diagnóstico del LLM ──────────────────────────────────────────────────────
  titulo("Diagnosticando conexión con el LLM...");
  let faltaProveedor = false;
  await cmdDoctorLlm({ problemas: (n) => { problemas += n; }, estricto, sinPing: args.includes("--sin-ping"), pendiente: () => { faltaProveedor = true; } });
  vista.problemas = problemas;

  console.log("");
  if (problemas === 0) {
    if (faltaProveedor) nota("Sin problemas críticos en la instalación, pero no se puede construir: falta elegir el proveedor de modelos (arriba).");
    else info("Diagnóstico OK — sin problemas críticos.");
  } else {
    aviso(`${problemas} problema(s) detectado(s). Revisa arriba.`, "sigue cada «Qué hacer» de arriba y repite fragua doctor.");
    if (estricto) process.exitCode = 1;
  }

  // ── Siguiente paso (spec 2026-11-09-puerta-de-entrada-solo-dev, CA-002-01) ──
  titulo("Siguiente paso");
  if (!existsSync(localSdd) || pagina) {
    // Sin instalar, el camino de cinco comandos no existe todavía; y una página no lo recorre
    const { siguiente } = await (await import("../../core/estado-local.js")).estadoCambio(process.cwd());
    console.log(`  ${siguiente.actor === "persona" ? "En tu terminal" : "En el chat de tu asistente"}: ${siguiente.orden}\n  ${siguiente.texto}\n`);
    return;
  }
  const { textoSiguientePaso } = await import("../../core/sandbox/diagnostico.js");
  const { rutaDeLaGuia } = await import("../../core/instalacion/guia.js");
  // En la ruta técnica se enseña el camino entero, salvo que algo a medias mande sobre él
  const paso = (await (await import("../../core/estado-local.js")).estadoCambio(process.cwd())).siguiente;
  const siguiente = leerRuta(process.cwd()) === "guiado" || ["esperar", "retomar", "restaurar", "decidir_revision"].includes(paso.accion) ? paso : null;
  for (const l of textoSiguientePaso({ siguiente, dockerOk, rutaGuia: rutaDeLaGuia(process.cwd()), herramientas: perfilesDelProyecto(), sinEquipo })) console.log(`  ${l}`);
  console.log("");
}
