// @ts-check
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { execFileSync } from "node:child_process";
import { leerVariable } from "../../core/entorno.js";
import { PRODUCTO } from "../../core/nombres.js";
import { INTEGRACION_POR_DEFECTO, resolverIntegracion } from "../../core/instalacion/herramientas-destino.js";
import { PERFILES, perfilDe } from "../../core/enrutador/perfiles.js";
import { guardadas } from "../../core/instalacion/plan-instalacion.js";
import { diagnosticar, servidoresDeclarados } from "../../core/instalacion/diagnostico-anfitrion.js";
import { PERFIL_POR_DEFECTO, resolverPerfil } from "../../core/instalacion/perfiles.js";
import { nombresDe, ordenesDe, skillEn } from "../../core/instalacion/invocacion.js";
import { modeloValido, modelosInvalidos } from "../../core/instalacion/modelos-config.js";
import { PLANTILLAS_HOOKS, ordenAutonoma, ordenDeGuardian } from "../../core/instalacion/hooks-anfitrion.js";
import { copiaCoincideConPaquete, verificarGuardianAutonomo } from "../../core/instalacion/guardian-autonomo.js";
import { eventosDePrueba, nodeEnPath, ordenDelArchivo, veredicto } from "../../core/instalacion/prueba-guardian.js";
import { clasificarComando, comandoDelGuardian, comandosDeGuardian, probarGuardianRegistrado } from "../../core/instalacion/guardian-claude.js";

/**
 * Spec guardian-cierre-c07 (HU-002): «registrado» no es «funciona». Cada comando que el settings.json registra para el
 * guardián se clasifica: la forma de Fragua se EJECUTA (desde otra carpeta, con CLAUDE_PROJECT_DIR) y debe responder 0 a un
 * evento benigno y 2 a uno que bloquea; una ruta relativa o cualquier otra forma es un problema y NO se ejecuta (un settings.json
 * del repositorio puede venir de un tercero).
 * @param {any} settings @param {string} etiqueta @returns {number} problemas detectados
 */
function comprobarGuardianRegistrado(settings, etiqueta) {
  let problemas = 0;
  for (const comando of comandosDeGuardian(settings)) {
    const { tipo, ruta } = clasificarComando(comando);
    if (tipo === "relativo") {
      aviso(`El guardián de ${etiqueta} se registra con una ruta relativa al directorio de trabajo (${ruta}): si Claude Code se lanza desde otra carpeta, o falta el archivo o \`node\`, el guardián falla ABIERTO. Cambia el comando por: ${comandoDelGuardian(ruta ?? ".claude/hooks/pre-tool-guard.js")}`, "sustituye en settings.json esa orden por la indicada, o repite fragua init.");
      problemas++;
    } else if (tipo === "otro") {
      aviso(`El comando del guardián en ${etiqueta} no es la forma que escribe Fragua: no se ejecuta ni se prueba aquí. Cámbialo por: ${comandoDelGuardian(".claude/hooks/pre-tool-guard.js")}`, "sustituye la orden en settings.json por la indicada, o repite fragua init.");
      problemas++;
    } else {
      const r = probarGuardianRegistrado(comando, process.cwd());
      if (r.ok) {
        info(`El guardián funciona: ejecutado desde otra carpeta deja pasar un evento benigno (0) y bloquea uno peligroso (2) ✓`);
      } else {
        aviso(`El guardián NO funciona (${ruta}): ${r.motivo}. Repara con: fragua init (reinstala los hooks) o restaura el archivo.`, "ejecuta fragua init y compruébalo con fragua doctor.");
        problemas++;
      }
    }
  }
  return problemas;
}

/**
 * Hooks registrados en otra herramienta (guardián autónomo, spec 2026-11-29-guardian-autonomo, T11, CA-A08): el archivo de hooks
 * existe y lleva la orden; la copia `.fragua/guardian/` está al día, vieja, modificada o ausente; la orden registrada se EJECUTA
 * (benigno → 0, peligroso → 2) desde la raíz y desde una subcarpeta; y `node` está en el PATH. Nada de esto prueba la herramienta real.
 * @param {{ clave: string, nombre: string }} integracion @param {{ ruta: string, nombre: string }} plantilla @returns {number} problemas
 */
function comprobarHooksDeOtraHerramienta(integracion, plantilla) {
  const clave = integracion.clave;
  const archivo = join(process.cwd(), plantilla.ruta);
  /** @type {string|null} */ let texto = null;
  try { texto = readFileSync(archivo, "utf8"); } catch { /* no existe o no se puede leer */ }
  if (texto === null) {
    aviso(`Hooks registrados en la instalación, pero falta ${plantilla.ruta}: el guardián no está activo en ${integracion.nombre}. Repite: fragua init --integracion ${clave} --con-hooks`, `ejecuta fragua init --integracion ${clave} --con-hooks.`);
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
  if (v.estado === "vieja") info(`.fragua/guardian/: vieja (${v.motivo}). Sigue protegiendo; actualízala con \`fragua update\`.`);
  else if (!copiaCoincideConPaquete(process.cwd())) aviso(`.fragua/guardian/: la copia está íntegra pero no coincide con la del paquete instalado; protege con SUS reglas. Renuévala con \`fragua update\`.`, "ejecuta fragua update.");
  else info(`.fragua/guardian/: al día ✓ (sello de Fragua ${v.versionSello})`);

  if (!nodeEnPath()) {
    aviso("`node` no está en el PATH: el guardián autónomo solo necesita `node`, y sin él no arranca (las herramientas de escritorio pueden tener otro PATH que esta terminal).", "instala Node 20 o superior, o abre la herramienta desde una terminal donde la orden node funcione.");
    return problemas + 1;
  }
  info("`node` en el PATH ✓");

  const registrada = ordenDelArchivo(texto) ?? ordenAutonoma(clave);
  const actual = ordenAutonoma(clave);
  const relativa = ordenAutonoma(clave, { anclaje: "relativo" });
  // Lo único que la persona puede añadir a la orden de Fragua sin que deje de reconocerse es la identidad del agente
  const sinAgente = registrada.replace(/\s--agente\s+[A-Za-z0-9_.:-]+/, "");
  const esperadas = [actual, relativa].flatMap((o) => [o, `${o} || exit 2`]);
  if (!esperadas.includes(sinAgente)) {
    aviso(`La orden del guardián en ${plantilla.ruta} no es la forma que escribe Fragua: no se ejecuta ni se prueba aquí. Cámbiala por: ${ordenAutonoma(clave)}`, "sustituye la orden del archivo de hooks por la indicada.");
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
import { PLUGIN_DIR, c, info, aviso, titulo, error, pluginVersion, claudeEnPath, comandoParaDefinirVariable } from "./comun.js";
import { comprobarAgentesActivos, comprobarModoDeRiesgo } from "./doctor-modo.js";
import { diagnosticoSinOrden, fraguaEnPath } from "../../core/instalacion/orden-fragua.js";
import { banner, instalado, leerInstalacionGuardada, herramientasDelProyecto, perfilesDelProyecto, avisarRestos, CLAUDE_MD_VERSION } from "./instalar.js";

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
  const conSeñales = !!(
    process.env.CLAUDE_AGENT_NAME ||
    process.env.CLAUDE_SESSION_ID ||
    existsSync(join(process.cwd(), ".claude", "settings.json")) ||
    existsSync(join(process.cwd(), ".claude-plugin", ".claude", "settings.json"))
  );
  const perfiles = claves.map((c) => PERFILES[c]);
  if (perfiles.length && !perfiles.some((p) => p.sustituciones.textoNativo)) return { nombre: perfiles.map((p) => p.nombre).join(", "), guardiasDeLectura: false };
  if (conSeñales || perfiles.length) return { nombre: (perfiles.length ? perfiles : [PERFILES.claude]).map((p) => p.nombre).join(", "), guardiasDeLectura: true };
  return null;
}

async function cmdDoctorLlm({ problemas }) {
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
    const { ORDEN_DE_CREDENCIALES, textoDeVariasCredenciales } = await import("../../core/llm-providers/index.js");
    info(`Orden de credenciales: ${ORDEN_DE_CREDENCIALES.map((c) => c.proveedor).join(" > ")} (si hay varias y no fijas proveedor, gana la primera)`);
    const fijado = leerVariable('LLM_PROVIDER') ?? delProyecto;
    const varias = fijado ? null : textoDeVariasCredenciales(process.env);
    if (varias) aviso(varias, "fija el que quieras con FRAGUA_LLM_PROVIDER o con llm.provider en .sdd/sdd.config.yaml.");
  }
  if (!providerActivo) {
    // Desde el 2026-12-02 no se supone Anthropic: sin señal, el motor se detiene (spec independencia-del-anfitrion, D4)
    problemas(1);
    aviso("Ningún proveedor configurado: fragua run se detendrá hasta que elijas uno (no se supone Anthropic ni ningún otro).",
      "Elígelo con FRAGUA_LLM_PROVIDER=anthropic|openai|ollama|gemini (el nombre antiguo, FORGE_LLM_PROVIDER, también vale) o con llm.provider en .sdd/sdd.config.yaml, o define la credencial del que quieras (ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY u OLLAMA_BASE_URL) y se detecta sola.");
  }
  const { lineaRevision } = await import("../../core/precios.js");
  info(lineaRevision());
  try {
    const { lineasDeNiveles } = await import("../../core/llm-providers/niveles.js");
    const { AnthropicProvider, OpenAIProvider, OllamaProvider, GeminiProvider } = await import("../../core/llm-providers/index.js");
    const { leerModelosDe } = await import("../../core/ciclo/config.js");
    const modelos = leerModelosDe(process.cwd());
    info("Modelo de cada nivel por proveedor (modelos: del proyecto manda sobre los de la tabla):");
    for (const l of lineasDeNiveles([new AnthropicProvider({ modelos }), new OpenAIProvider({ modelos }), new OllamaProvider({ modelos }), new GeminiProvider({ modelos, api_key: "" })])) info(l);
  } catch (e) {
    aviso(`No se pudieron leer los niveles de modelo: ${e?.message ?? e}`, "revisa la sección modelos: de .sdd/sdd.config.yaml.");
  }

  // 1. Anfitrión: la herramienta de código desde la que se usa Fragua. No decide qué proveedor llama al modelo.
  const anfitrion = detectarAnfitrion();
  if (anfitrion) {
    info(`Anfitrión detectado: ${anfitrion.nombre} ✓`);
  } else {
    info("Anfitrión: ninguno detectado — Fragua llamará al proveedor de modelos directamente");
  }

  // 2. Proveedor de modelos configurado (FORGE_LLM_PROVIDER, sdd.config.yaml o la clave presente)
  let proveedor;
  try {
    const { crearProvider } = await import("../../core/llm-providers/index.js");
    proveedor = crearProvider({ cwd: process.cwd() });
  } catch (e) {
    // La falta de proveedor ya se dijo arriba, una vez y contada: no se repite con el mensaje del motor
    if (e?.code === "proveedor_no_configurado" && !providerActivo) return;
    aviso(`No se pudo crear el proveedor de modelos: ${e?.message ?? e}`, "revisa llm: en .sdd/sdd.config.yaml y FRAGUA_LLM_PROVIDER en tu entorno.");
    problemas(1);
    return;
  }
  const nombreProveedor = proveedor.nombre;
  info(`Proveedor en uso: ${nombreProveedor}`);
  if (nombreProveedor === "stub") {
    info("Proveedor de pruebas: se omite el ping (no demostraría nada)");
    return;
  }

  // 3. Clave del proveedor activo (Ollama y compatibles no usan clave)
  const variables = VARIABLES_DE_CLAVE[nombreProveedor] ?? [];
  const clave = variables.map((v) => process.env[v]).find(Boolean);
  if (variables.length && !clave) {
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
  titulo(`Ping al LLM (proveedor: ${nombreProveedor}, modelo: ${modelo})...`);
  const PING_PROMPT = "Responde exactamente con el JSON: {\"ok\":true}";
  const PING_TIMEOUT_MS = 10_000;
  let respuestaRaw = "";
  const t0 = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);
    try {
      const res = await proveedor.complete({ model: modelo, systemPrompt: "", userPrompt: PING_PROMPT, maxTokens: 32, signal: controller.signal });
      respuestaRaw = res.output ?? "";
      info(`LLM responde ✓ (${res.outputTokens ?? "?"} tokens de salida)`);
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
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
const SERVICIOS_MCP = Object.freeze([["Vercel", "deploy-vercel"], ["GitHub", null], ["Figma", null]]);

/**
 * Qué servicios opcionales hay declarados, mirando el archivo MCP de cada herramienta instalada (según su perfil). Solo se cita
 * lo que existe y como la herramienta lo invoca (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-002-02). Son
 * opcionales: que falten no es un problema ni un aviso (spec 2026-11-29-instalacion-y-primer-paso-2d, CA-D01).
 * @param {import("../../core/enrutador/perfiles.js").Perfil[]} perfiles
 */
function comprobarMcpOpcionales(perfiles) {
  const archivos = perfiles.flatMap((p) => (p.mcp ? [{ ruta: join(process.cwd(), ...p.mcp.archivo.split("/")), dialecto: p.mcp }] : []));
  // La herramienta que se registra con plantilla propia leía además estas dos rutas antiguas: se siguen mirando solo para ella
  const conPlantilla = perfiles.find((p) => p.registro === "plantilla" && p.mcp);
  if (conPlantilla?.mcp) {
    for (const ruta of [join(process.cwd(), "mcp.json"), join(homedir(), ".claude", "mcp.json")]) archivos.push({ ruta, dialecto: conPlantilla.mcp });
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
    if (declarados.includes(String(nombre).toLowerCase())) info(`MCP ${nombre}: ✅ disponible${uso ? `  →  ${uso}` : ""}`);
    else faltan.push(uso ? `${nombre} (${uso})` : String(nombre));
  }
  if (faltan.length) info(`MCP opcionales no instalados: ${faltan.join(", ")} — no hacen falta para el ciclo`);
}

export async function cmdDoctor(args = []) {
  // `--estricto`: sale con 1 si hay algún problema accionable (por defecto el diagnóstico es informativo y sale con 0)
  const estricto = args.includes('--estricto');
  banner();
  console.log(`  Diagnóstico de ${PRODUCTO}`);
  console.log("");

  let problemas = 0;
  /** Para la sección «Siguiente paso»: si Docker respondió (CA-002-01) */
  let dockerOk = false;

  // Servidor MCP propio: perfil y límites efectivos (solo del entorno del usuario; carga perezosa, sin integraciones)
  try {
    const { resolverPerfil } = await import("../../core/mcp/perfiles.js");
    const { leerLimites, estadoInterruptor } = await import("../../core/mcp/limites.js");
    const p = resolverPerfil({ env: process.env });
    const l = leerLimites(process.env);
    const apagado = estadoInterruptor(process.env);
    if (p.ok) {
      info(`MCP: perfil ${p.perfil} (${p.herramientas.join(", ")}) · ciclo ${apagado.apagado ? "apagado" : "activo"} · ${l.timeout_s} s por llamada, ${l.salida_max_bytes} bytes de salida, ${l.por_hora}/hora, ${l.por_dia}/día ✓`);
    } else {
      aviso(`MCP: perfil no válido en FRAGUA_MCP_PERFIL; ${p.error}`, "corrige o quita FRAGUA_MCP_PERFIL en tu entorno.");
      problemas++;
    }
  } catch (e) {
    aviso(`MCP: no se pudo leer el perfil (${e instanceof Error ? e.message : e})`, "revisa las variables FRAGUA_MCP_* de tu entorno.");
  }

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
      const preview = apiKey.slice(0, 4) + "..." + apiKey.slice(-4);
      info(`${variablesClave[0]} presente (${preview}) ✓`);
    }
  } else if (proveedorActivo !== "") {
    info(`Proveedor ${proveedorActivo}: no usa clave en el entorno ✓`);
  }

  // La orden propia de cada herramienta instalada: solo informativo, Fragua no la necesita para su motor
  for (const clave of herramientasDelProyecto()) {
    const p = PERFILES[clave];
    if (!p.ejecutable) continue;
    if (claudeEnPath()) info(`${p.nombre} CLI detectado en PATH ✓`);
    else info(`${p.nombre} CLI no está en PATH (solo hace falta si lo usas como anfitrión)`);
  }

  // Versión del plugin
  info(`Versión del plugin: ${pluginVersion()}`);

  // Integridad del plugin
  titulo("Verificando integridad del plugin...");
  for (const dir of ["commands", "agents", "skills", "plantillas", "guardian"]) {
    const p = join(PLUGIN_DIR, dir);
    if (existsSync(p)) {
      const n = readdirSync(p).length;
      info(`${dir}/ (${n} entradas)`);
    } else {
      aviso(`falta ${dir}/ en el plugin`, "reinstala Fragua: al paquete le falta esa carpeta.");
      problemas++;
    }
  }

  // ¿Instalado en el proyecto actual?
  titulo("Instalación en el proyecto actual...");
  // La herramienta instalada que se registra con su propia plantilla de configuración tiene comprobaciones propias; las demás
  // guardan lo suyo en sus carpetas y se diagnostican por su perfil, más abajo
  const conPlantilla = herramientasDelProyecto().map((c) => PERFILES[c]).find((p) => p.registro === "plantilla") ?? null;
  const otraHerramienta = "la integración instalada no es Claude Code";
  const localClaude = join(process.cwd(), ".claude", "commands");
  const localSdd = join(process.cwd(), ".sdd");
  if (!conPlantilla) {
    // Otra herramienta guarda sus comandos en su propia carpeta: .claude/commands/ no le corresponde
  } else if (existsSync(localClaude)) {
    info(`.claude/commands/ presente (${readdirSync(localClaude).length} comandos)`);
  } else {
    aviso(".claude/commands/ no encontrado — ejecuta 'fragua init'", "ejecuta fragua init en la carpeta del proyecto.");
  }
  if (existsSync(localSdd)) {
    info(".sdd/ presente");
  } else {
    aviso(".sdd/ no encontrado — ejecuta 'fragua init'", "ejecuta fragua init en la carpeta del proyecto.");
  }

  // ── Auditoría CLAUDE.md (límite oficial: 4,000 chars por archivo) ───────────
  // `.claude/CLAUDE.md` es un segundo archivo opcional que `init` no crea: solo se menciona si existe (el CLAUDE.md del proyecto se
  // comprueba más abajo). Decir que «no se encontró» recién instalado parecía hablar de ese.
  const claudeMdLocal = join(process.cwd(), ".claude", "CLAUDE.md");
  if (!conPlantilla) {
    titulo("Auditoría de instrucciones (límites oficiales de la herramienta)...");
    info(`Auditoría de CLAUDE.md omitida: ${otraHerramienta} (sus instrucciones van en AGENTS.md)`);
  } else if (existsSync(claudeMdLocal)) {
    titulo("Auditoría de instrucciones (límites oficiales de la herramienta)...");
    const size = readFileSync(claudeMdLocal, "utf8").length;
    if (size > 3500) {
      aviso(`.claude/CLAUDE.md: ${size} chars — cerca del límite silencioso de 4,000 chars`, "recorta .claude/CLAUDE.md o reparte el contenido en archivos importados.");
      problemas++;
    } else {
      info(`.claude/CLAUDE.md: ${size} chars (límite: 4,000) ✓`);
    }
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

  // ── Integración y perfil instalados (RF-06) y diagnóstico por herramienta ──
  titulo("Integración y perfil instalados...");
  {
    const g = leerInstalacionGuardada();
    const claves = herramientasDelProyecto();
    const rp = resolverPerfil(g.perfil ?? PERFIL_POR_DEFECTO);
    if (!g.integracion && !g.perfil) {
      const porCarpetas = claves.join(",") !== INTEGRACION_POR_DEFECTO;
      info(`Integración: ${claves.join(", ")} · perfil: ${PERFIL_POR_DEFECTO} (sin configuración guardada${porCarpetas ? ", detectada por sus carpetas" : ""})`);
    } else {
      info(`Integración: ${guardadas(g).join(", ") || INTEGRACION_POR_DEFECTO} · perfil: ${rp.ok ? rp.perfil : JSON.stringify(g.perfil)}`);
      if (g.carpeta) info(`Carpeta de skills: ${JSON.stringify(g.carpeta)}`);
      for (const clave of guardadas(g)) { const ri = resolverIntegracion(clave); if (!ri.ok) { aviso(ri.error, "corrige instalacion.integracion en .sdd/sdd.config.yaml o repite fragua init --integracion <clave>."); problemas++; } }
      if (!rp.ok) { aviso(rp.error, "corrige instalacion.perfil en .sdd/sdd.config.yaml (esencial o completo)."); problemas++; }
    }
    // Sin proyecto de Fragua no hay instalación que diagnosticar herramienta por herramienta
    for (const clave of existsSync(localSdd) && (g.integracion || claves.join(",") !== INTEGRACION_POR_DEFECTO) ? claves : []) {
      const p = PERFILES[clave];
      if (!p) continue;
      titulo(`Herramienta: ${p.nombre}...`);
      for (const d of diagnosticar(clave, process.cwd(), { conHooks: Boolean(g.conHooks), carpetaGenerica: g.carpeta ?? null })) {
        if (d.nivel === "problema") { aviso(d.texto, `ejecuta fragua update (o fragua init --integracion ${clave}) y repite fragua doctor.`); problemas++; }
        else info(d.texto);
      }
      if (p.registro !== "fusion" || !p.hooks) continue;
      // Desde T7 (guardián autónomo) `init --con-hooks` copia el guardián al proyecto y la orden solo necesita `node`;
      // la orden antigua (`fragua guardian evaluar …`) sigue entendiéndose en instalaciones anteriores a `fragua update`.
      if (!g.conHooks) info(`Guardián de ${p.nombre}: si registras sus hooks (--con-hooks), se copia a .fragua/guardian/ y solo hace falta \`node\` en el PATH${nodeEnPath() ? " (ahora está ✓)" : " (ahora no está)"}`);
      else problemas += comprobarHooksDeOtraHerramienta({ clave, nombre: p.nombre }, PLANTILLAS_HOOKS[clave]);
    }
  }

  // ── Verificar hooks registrados en settings.json ──────────────────────────
  if (!conPlantilla) {
    info(`Hooks y settings de Claude Code (.claude/): omitidos, ${otraHerramienta}`);
  } else {
  titulo("Verificando hooks en settings.json...");
  const settingsPaths = [
    join(process.cwd(), ".claude", "settings.json"),
    join(homedir(), ".claude", "settings.json"),
  ];
  let hooksVerificados = false;
  for (const sp of settingsPaths) {
    if (!existsSync(sp)) continue;
    try {
      const settings = JSON.parse(readFileSync(sp, "utf8"));
      const hooks = settings?.hooks ?? {};
      const preHooks = hooks?.PreToolUse ?? [];
      const postHooks = hooks?.PostToolUse ?? [];

      const tienePreGuard = preHooks.some((h) =>
        JSON.stringify(h).includes("pre-tool-guard")
      );
      const tieneMemory = postHooks.some((h) =>
        JSON.stringify(h).includes("agent-memory")
      );

      if (tienePreGuard) {
        info(`pre-tool-guard registrado en ${sp.replace(process.cwd(), ".")}`);
        problemas += comprobarGuardianRegistrado(settings, sp.replace(process.cwd(), "."));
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
      const hooksDir = join(process.cwd(), ".claude", "hooks");
      const hooksRequeridos = ["pre-tool-guard.js", "agent-memory.js", "post-write-conventions.js", "context-manager.js"];
      for (const hookFile of hooksRequeridos) {
        const hookPath = join(hooksDir, hookFile);
        if (!existsSync(hookPath)) {
          problemas++;
          aviso(`Hook no encontrado en disco: .claude/hooks/${hookFile}`, "ejecuta fragua init: reinstala los hooks.");
          info(`  Ejecuta: fragua init  para reinstalar los hooks`);
        } else {
          try {
            // Sin shell: una ruta con comillas o metacaracteres no puede inyectar comandos
            execFileSync(process.execPath, ["--check", hookPath], { stdio: "pipe" });
            info(`Hook válido: .claude/hooks/${hookFile} ✓`);
          } catch {
            problemas++;
            aviso(`Hook con error de sintaxis: .claude/hooks/${hookFile}`, "ejecuta fragua init: reinstala los hooks.");
          }
        }
      }

      // Validar estado.json si existe
      const estadoPath = join(process.cwd(), ".sdd", "estado.json");
      if (existsSync(estadoPath)) {
        try {
          JSON.parse(readFileSync(estadoPath, "utf8"));
          info("estado.json válido (JSON parseable) ✓");
        } catch {
          aviso("estado.json malformado — borra o regenera con /sdd.estado", "restáuralo desde tu control de versiones o bórralo para que se cree de nuevo."); problemas++;
        }
      }

      hooksVerificados = true;
      break;
    } catch {
      aviso(`settings.json malformado en ${sp}`, "corrige el JSON de ese archivo y repite fragua doctor."); problemas++;
    }
  }
  if (!hooksVerificados && settingsPaths.every((p) => !existsSync(p))) {
    aviso("settings.json no encontrado — los hooks no están activos. Ejecuta 'fragua init'", "ejecuta fragua init.");
    problemas++;
  }
  }

  // ── Contrato de hooks ──────────────────────────────────────────────────────
  if (conPlantilla) titulo(`Contrato de hooks ${conPlantilla.nombre}...`);
  const hooksContractTest = join(PLUGIN_DIR, "tests", "hooks-contract.test.js");
  {
    const l = lineaContratoHooks(existsSync(hooksContractTest));
    if (l.nivel === "info") info(l.texto);
    else aviso(l.texto, "reinstala Fragua y repite fragua doctor.");
  }

  // ── CLAUDE.md del proyecto ─────────────────────────────────────────────────
  titulo("Verificando CLAUDE.md del proyecto...");
  const claudeMdProyecto = join(process.cwd(), "CLAUDE.md");
  if (!conPlantilla) {
    info(`CLAUDE.md omitido: ${otraHerramienta}`);
  } else if (existsSync(claudeMdProyecto)) {
    const claudeMdContenido = readFileSync(claudeMdProyecto, "utf8");
    // La sección con el nombre anterior sigue reconociéndose hasta que `init` la sustituya
    if (/^## (Fragua|FORGE)\b/m.test(claudeMdContenido)) {
      const tieneVersion = claudeMdContenido.includes(`forge-version: ${CLAUDE_MD_VERSION}`);
      if (tieneVersion) {
        info(`CLAUDE.md: ✅ sección de ${PRODUCTO} v${CLAUDE_MD_VERSION} registrada`);
      } else {
        aviso(`CLAUDE.md: sección de ${PRODUCTO} desactualizada — ejecuta 'fragua init' para actualizar`, "ejecuta fragua init.");
      }
    } else {
      aviso(`CLAUDE.md: sección de ${PRODUCTO} no encontrada — ejecuta 'fragua init' para añadirla`, "ejecuta fragua init.");
    }
  } else {
    aviso("CLAUDE.md: no existe en el directorio actual — ejecuta 'fragua init'", "ejecuta fragua init.");
  }

  // ── CLAUDE_AGENT_NAME (AG-01) ──────────────────────────────────────────────
  titulo("Verificando variable de identidad de agentes...");
  // Esta variable la inyecta Claude Code en cada hook — determina qué agente ejecuta cada tool.
  // Si no está disponible, los guardias read-only y la memoria por agente quedan desactivados.
  const agentNameEnv = process.env.CLAUDE_AGENT_NAME;
  if (!conPlantilla) {
    // CLAUDE_AGENT_NAME es de Claude Code: otra herramienta no la inyecta, y ninguna define FRAGUA_AGENTE
    aviso(
      "Fuera de Claude Code, las guardias de agentes de solo lectura y la memoria por agente están desactivadas: " +
      "ninguna herramienta define FRAGUA_AGENTE (CLAUDE_AGENT_NAME es de Claude Code).",
      "es un límite de la herramienta y no hay nada que instalar. El guardián evalúa cada acción, no el rol de quien la pide: " +
      "los agentes «de solo lectura» lo son por su instrucción, no por una barrera."
    );
  } else if (agentNameEnv !== undefined) {
    info(`CLAUDE_AGENT_NAME disponible ✓ (valor actual: "${agentNameEnv || '<vacío en contexto doctor>'}")`);
  } else {
    info(
      "CLAUDE_AGENT_NAME no encontrada en este entorno (normal fuera de un hook activo).\n" +
      "   Esta variable la inyecta Claude Code automáticamente durante la ejecución de hooks.\n" +
      "   Si los agentes read-only no están bloqueando escrituras, actualiza Claude Code."
    );
  }
  info("El proveedor de modelos se comprueba más abajo (Anthropic, OpenAI u Ollama, según la configuración)");

  // ── schemaVersion del estado ────────────────────────────────────────────────
  titulo("Verificando esquema .sdd/estado.json...");
  const estadoPath = join(process.cwd(), ".sdd", "estado.json");
  if (!existsSync(estadoPath)) {
    info(`.sdd/estado.json no existe todavía — se creará al ejecutar el primer comando (${ordenesDe(perfilesDelProyecto(), "forge")})`);
  } else {
    try {
      const estado = JSON.parse(readFileSync(estadoPath, "utf8"));
      if (estado.schemaVersion === "1.0") {
        info(`estado.json schemaVersion: ${estado.schemaVersion} ✓`);
      } else if (!estado.schemaVersion) {
        aviso(`estado.json sin schemaVersion — legado. Para migrarlo: ${ordenesDe(perfilesDelProyecto(), "sdd.estado")}`, "ejecuta esa orden en tu herramienta de código.");
        problemas++;
      } else {
        aviso(`estado.json schemaVersion desconocida: ${estado.schemaVersion}`, "actualiza Fragua, o restaura el archivo desde tu control de versiones.");
        problemas++;
      }
    } catch {
      aviso("estado.json malformado — no es JSON válido", "restáuralo desde tu control de versiones o bórralo para que se cree de nuevo.");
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
      else info("Nada de lo instalado aquí llama a la orden «fragua» todavía");
    }
  }

  // ── MCPs disponibles ───────────────────────────────────────────────────────
  titulo("Verificando MCPs integrados...");
  comprobarMcpOpcionales(perfilesDelProyecto());

  // ── Dashboard UI ────────────────────────────────────────────────────────────
  titulo("Verificando dashboard UI...");
  const localUiServer  = join(process.cwd(), ".forge-ui", "server.js");
  const bundleUiServer = join(PLUGIN_DIR, "ui", "server.js");
  if (existsSync(localUiServer)) {
    info("Dashboard instalado en .forge-ui/ ✓  →  fragua ui");
  } else if (existsSync(bundleUiServer)) {
    info("Dashboard disponible en el paquete ✓  →  fragua ui");
  } else {
    aviso("Dashboard no disponible — instala con: fragua init --ui", "ejecuta fragua init --ui.");
  }

  // ── Aislamiento del ciclo verificado ─────────────────────────────────────────
  titulo("Verificando el aislamiento del ciclo verificado...");
  try {
    // Docker hace falta para las especificaciones que piden aislamiento: se comprueba siempre
    const { diagnosticarDocker } = await import("../../core/sandbox/diagnostico.js");
    const diag = await diagnosticarDocker();
    dockerOk = diag.ok;
    // Si la spec aprobada eligió el equipo, que falte Docker no es un problema de este proyecto (ADR-65)
    let noHaceFalta = false;
    if (!diag.ok) {
      try {
        const { nivelDePruebas } = await import("../../core/ciclo/entorno-pruebas.js");
        noHaceFalta = nivelDePruebas(process.cwd(), JSON.parse(readFileSync(join(process.cwd(), ".sdd", "estado.json"), "utf8"))).nivel === "local";
      } catch { /* sin estado o sin elección aplicable: Docker sigue haciendo falta */ }
    }
    if (noHaceFalta) {
      info("Docker no responde y no hace falta: tu especificación aprobada dice pruebas_en: equipo (sin aislamiento)");
      dockerOk = true;
    }
    for (const l of noHaceFalta ? [] : diag.lineas) {
      if (l.nivel === "info") info(l.texto);
      else aviso(l.texto, "sigue lo que dice el aviso y repite fragua doctor. Docker es opcional: con «pruebas_en: equipo» en tu especificación aprobada, las pruebas corren en tu equipo, sin aislamiento.");
      if (l.problema) problemas++;
    }
    const { leerConfigCiclo } = await import("../../core/ciclo/config.js");
    const runtime = leerConfigCiclo(process.cwd()).sandbox.runtime;
    /** @type {{ ok: true } | { ok: false, error: string }} */
    let permitido;
    if (!runtime) {
      // Sin mecanismo pedido no hay nada que comprobar aquí: no se consulta a Docker
      info("Mecanismo de aislamiento: el de Docker por defecto (sandbox.runtime sin indicar)");
    } else if ((permitido = (await import("../../core/sandbox/politica.js")).runtimePermitido(runtime)).ok === false) {
      // El runtime lo escribe el archivo del proyecto: sin autorización del usuario el ciclo no empieza
      aviso(`${permitido.error} — el ciclo verificado no empezará (código de salida 4)`, "quita sandbox.runtime de .sdd/sdd.config.yaml, o autoriza ese mecanismo en tu entorno.");
      problemas++;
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
  await cmdDoctorLlm({ problemas: (n) => { problemas += n; } });

  console.log("");
  if (problemas === 0) {
    info("Diagnóstico OK — sin problemas críticos.");
  } else {
    aviso(`${problemas} problema(s) detectado(s). Revisa arriba.`, "sigue cada «Qué hacer» de arriba y repite fragua doctor.");
    if (estricto) process.exitCode = 1;
  }

  // ── Siguiente paso (spec 2026-11-09-puerta-de-entrada-solo-dev, CA-002-01) ──
  titulo("Siguiente paso");
  const { textoSiguientePaso } = await import("../../core/sandbox/diagnostico.js");
  const { rutaDeLaGuia } = await import("../../core/instalacion/guia.js");
  for (const l of textoSiguientePaso({ dockerOk, rutaGuia: rutaDeLaGuia(process.cwd()), herramientas: perfilesDelProyecto() })) console.log(`  ${l}`);
  console.log("");
}
