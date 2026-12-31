/**
 * index.js — Registry de LLM providers para FORGE
 *
 * Orden de resolución del provider:
 *   1. Variable de entorno FORGE_LLM_PROVIDER (o FRAGUA_LLM_PROVIDER)
 *   2. Campo llm.provider en sdd.config.yaml
 *   3. Detección automática por las credenciales del entorno, en el orden de ORDEN_DE_CREDENCIALES (con varias y sin proveedor
 *      fijado se avisa por stderr cuál se eligió y cómo fijarlo)
 *   4. Sin señal alguna: se detiene (ErrorProveedorNoConfigurado); no se supone ningún proveedor
 *
 * Providers disponibles:
 *   anthropic  — Claude (Anthropic API)
 *   openai     — GPT-4o / Codex / Azure OpenAI / GitHub Models / Cursor
 *   ollama     — Modelos locales (llama3, mistral, deepseek, qwen, etc.)
 *   gemini     — Gemini (Google) por HTTP, sin SDK (ADR-27; alias: google). Sin probar con la API real
 *   stub       — Tests y CI sin LLM
 *   suscripcion-claude, suscripcion-codex — la suscripción de la herramienta, por su programa oficial (experimental, ADR-80; nunca se
 *                detecta solo: lo elige la persona)
 *
 * Ejemplo sdd.config.yaml:
 *   llm:
 *     provider: ollama
 *     base_url: http://localhost:11434
 *     model: sonnet
 *
 *   llm:
 *     provider: openai
 *     api_key: sk-...
 *     model: gpt-4o
 *     base_url: https://models.inference.ai.azure.com   # GitHub Models
 *
 * Los niveles opus/sonnet/haiku se pueden fijar por proyecto (ADR-19):
 *   modelos:
 *     sonnet: claude-sonnet-5-5
 */

import { comprobarEstructura, errorEnLinea, leerTextoDeConfig, normalizarYaml } from '../config-proyecto.js';
import { AnthropicProvider } from './anthropic-provider.js';
import { ErrorProveedorNoConfigurado } from './errores.js';
import { OpenAIProvider }    from './openai-provider.js';
import { OllamaProvider }    from './ollama-provider.js';
import { GeminiProvider }    from './gemini-provider.js';
import { StubProvider }      from './stub-provider.js';
import { SuscripcionClaudeProvider, SuscripcionCodexProvider } from './suscripcion-provider.js';
export { ErrorClaveAusente, ErrorSdkAusente, ErrorSuscripcion, ErrorStubNoPedido, ErrorSinHerramientas, ErrorProveedorNoConfigurado, ErrorProgramaAusente } from './errores.js';
import { leerModelosDe }     from '../ciclo/config.js';
import { leerVariable, leerVariableRestrictiva } from '../entorno.js';

/** Claves de `llm:` que alguien lee. Una escrita casi igual (mayúsculas, guiones) no haría nada sin avisar. */
const CLAVES_LLM = Object.freeze(['provider', 'model', 'base_url', 'api_key', 'api_version', 'cache', 'timeout_s']);

/**
 * Una línea `clave: valor` de `llm:`. Lo que el lector no va a entender detiene la orden.
 * @param {string} cuerpo  la línea sin su sangría
 * @param {number} i  @param {Set<string>} vistas
 * @returns {{ clave: string, valor: string|null, conocida: boolean }}  `valor` null: no se define
 */
function leerClaveLlm(cuerpo, i, vistas) {
  const m = /^(?:"([^"\\]+)"|'([^']+)'|([^\s:#"'\-{}[\]&*!|>?<][^:#]*?))\s*:(.*)$/.exec(cuerpo);
  if (!m) throw errorEnLinea(i, `«${cuerpo.slice(0, 60)}» no se entiende dentro de «llm:». Se espera «  clave: valor», sin listas, llaves, referencias ni fusiones.`);
  const clave = m[1] ?? m[2] ?? m[3];
  const parecida = clave.toLowerCase().replace(/-/g, '_');
  const conocida = CLAVES_LLM.includes(clave);
  if (!conocida && CLAVES_LLM.includes(parecida)) throw errorEnLinea(i, `la clave "llm.${clave.slice(0, 40)}" no existe y no haría nada: se escribe «${parecida}».`);
  if (conocida && vistas.has(clave)) throw errorEnLinea(i, `la clave "llm.${clave}" está repetida. Deja una sola.`);
  vistas.add(clave);
  // El comentario de final de línea no es parte del valor: entre comillas vale lo de dentro; sin comillas, una almohadilla precedida
  // de espacio abre comentario (`a#b` no). Antes `model: medio  # nivel` llegaba como «medio  # nivel».
  const crudo = (m[4] ?? '').trim();
  if (conocida && /^[{[|>&*!]/.test(crudo)) throw errorEnLinea(i, `el valor de "llm.${clave}" no se lee en esa forma (llaves, listas, referencias o texto en bloque). Escríbelo tal cual en la misma línea.`);
  const entreComillas = /^(["'])(.*?)\1(?:\s+#.*)?$/.exec(crudo);
  const valor = entreComillas ? entreComillas[2] : crudo.replace(/(^|\s+)#.*$/, '').trim().replace(/^["']|["']$/g, '');
  return { clave, valor: valor !== '' || entreComillas ? valor : null, conocida };
}

/** Lee la sección llm: de sdd.config.yaml de forma simple (sin parser YAML completo) */
export function leerConfigLlm(cwd) {
  const yaml = normalizarYaml(leerTextoDeConfig(cwd));

  const config = /** @type {Record<string, string>} */ ({});
  let enSeccionLlm = false;
  let sangria = 0; // la de las claves de `llm:`; 0 mientras no haya ninguna
  let sinValor = /** @type {string|null} */ (null); // clave conocida que quedó sin valor en su línea
  const vistas = /** @type {Set<string>} */ (new Set());
  const lineas = yaml.split('\n');

  for (let i = 0; i < lineas.length; i++) {
    const line = lineas[i];
    if (/^llm\s*:/.test(line)) {
      // Estilo de flujo (`llm: { cache: false }`): este lector no lo entiende y lo ignoraría sin
      // avisar, dejando la caché activa aunque el usuario la apagó (revisión H-07)
      if (/^llm\s*:\s*[{\[|>]/.test(line)) throw errorEnLinea(i, 'la sección "llm:" debe escribirse como un bloque (una clave por línea, con sangría de 2 o más espacios), no entre llaves ni en una línea.');
      enSeccionLlm = true; sangria = 0; sinValor = null; continue;
    }
    // Salir de la sección si encontramos otra clave de primer nivel
    if (enSeccionLlm && /^\S/.test(line) && !/^#/.test(line)) { enSeccionLlm = false; }
    if (!enSeccionLlm) continue;

    if (/^\s*(?:#.*)?$/.test(line)) continue;
    // Una sangría de un espacio o con tabulaciones no la lee este analizador: antes se ignoraba la
    // clave en silencio; ahora se rechaza con un error claro (revisión H-07)
    if (/^\t/.test(line) || /^ [^ \t]/.test(line) || /^ +\t/.test(line)) {
      throw errorEnLinea(i, `la línea "${line.trim()}" de la sección "llm:" tiene una sangría que no se admite; usa 2 o más espacios (sin tabulaciones).`);
    }
    const margen = line.length - line.trimStart().length;
    if (sangria === 0) sangria = margen;
    if (margen > sangria) {
      // Lo que cuelga de una clave que nadie lee se salta; de una que sí se lee, no puede perderse
      if (sinValor !== null) throw errorEnLinea(i, `«llm.${sinValor}» tiene el valor en la línea siguiente y ahí no se lee. Escríbelo en la misma línea.`);
      const hondo = /^\s*["']?([\w-]+)["']?\s*:/.exec(line)?.[1];
      if (hondo !== undefined && CLAVES_LLM.includes(hondo.toLowerCase().replace(/-/g, '_'))) throw errorEnLinea(i, `«llm.${hondo}» tiene más sangría que las demás claves y no se leería como una de ellas. Alinéala.`);
      continue;
    }
    if (margen < sangria) throw errorEnLinea(i, `la línea "${line.trim().slice(0, 60)}" de la sección "llm:" tiene menos sangría que las claves anteriores. Usa la misma en todas.`);
    const leida = leerClaveLlm(line.trim(), i, vistas);
    sinValor = leida.conocida && leida.valor === null ? leida.clave : null;
    if (leida.valor !== null && /^\w+$/.test(leida.clave)) config[leida.clave] = leida.valor;
  }
  // La sección tiene que llamarse así y estar en la primera columna: «Llm:» o sangrada no se verían
  comprobarEstructura(yaml);
  return config;
}

/** Variable del ENTORNO DEL USUARIO con los servidores de modelo que acepta además de los oficiales. */
export const VARIABLE_HOSTS_LLM = 'FRAGUA_LLM_HOSTS';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * ¿Puede un archivo del PROYECTO dirigir las llamadas al modelo a esta dirección?
 * El proyecto es no confiable (puede ser un repositorio ajeno): una dirección suya recibiría la clave
 * del usuario y el contenido del proyecto. Solo vale si es la máquina local, o si el USUARIO la
 * nombró en su entorno (`FORGE_LLM_HOSTS`, lista separada por comas de host o host:puerto), y solo
 * por HTTPS (HTTP únicamente hacia la propia máquina).
 * @param {string} direccion
 * @param {Record<string, string|undefined>} [env]
 * @returns {boolean}
 */
export function destinoDeModeloPermitido(direccion, env = process.env) {
  let u;
  try { u = new URL(direccion); } catch { return false; }
  if (u.username || u.password) return false;
  const local = LOOPBACK.has(u.hostname.toLowerCase());
  if (u.protocol === 'http:') return local;
  if (u.protocol !== 'https:') return false;
  if (local) return true;
  const permitidos = String(leerVariableRestrictiva('LLM_HOSTS', env, '') ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return permitidos.includes(u.hostname.toLowerCase()) || permitidos.includes(u.host.toLowerCase());
}

const R_AVISO_ENTORNO = (url, variable) => '[Fragua] .sdd/sdd.config.yaml: «llm.base_url» (' + url + ') se ignora: tu entorno fija ' + variable + ' y manda sobre el archivo del proyecto.';
const R_AVISO_LOOPBACK = (url) => '[Fragua] .sdd/sdd.config.yaml: «llm.base_url» (' + url + ') se ignora: es una dirección de tu propia máquina que el proyecto fija y que tú no pediste; con un proveedor remoto recibiría tu clave. Si es tuya, define OPENAI_BASE_URL (o GEMINI_BASE_URL con Gemini) en tu entorno o añade ese host:puerto a ' + VARIABLE_HOSTS_LLM + '.';

/** ¿Es una dirección de la propia máquina? */
function esLoopback(direccion) {
  try { return LOOPBACK.has(new URL(direccion).hostname.toLowerCase()); } catch { return false; }
}

/** ¿Nombró el usuario este host (o host:puerto) en su entorno? */
function usuarioNombroElHost(direccion, env) {
  try {
    const u = new URL(direccion);
    const lista = String(leerVariableRestrictiva('LLM_HOSTS', env, '') ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    return lista.includes(u.host.toLowerCase()) || lista.includes(u.hostname.toLowerCase());
  } catch { return false; }
}

/** Variable de entorno del USUARIO que fija la dirección del servidor, según el proveedor (OPENAI_BASE_URL por defecto). */
function variableDeDireccion(proveedorDelProyecto, env, sinClave) {
  const nombre = String(leerVariable('LLM_PROVIDER', env) ?? proveedorDelProyecto ?? '').toLowerCase();
  if (sinClave) return 'OLLAMA_BASE_URL';
  return ['gemini', 'google'].includes(nombre) ? 'GEMINI_BASE_URL' : 'OPENAI_BASE_URL';
}

/** ¿El proveedor elegido es local y no usa clave (Ollama y compatibles)? */
function proveedorSinClave(proveedorDelProyecto, env) {
  const nombre = String(leerVariable('LLM_PROVIDER', env) ?? proveedorDelProyecto ?? '').toLowerCase();
  return ['ollama', 'local', 'deepseek', 'llama'].includes(nombre) || nombre.startsWith('http');
}

/**
 * Quita de lo leído del archivo del proyecto todo lo que decidiría a dónde va la clave o el contenido:
 * credenciales (solo valen por el entorno del usuario) y direcciones no permitidas. Avisa de cada cosa.
 * @param {Record<string, string>} config
 * @param {Record<string, string|undefined>} [env]
 * @param {(m: string) => void} [avisar]
 */
export function sanearConfigDelProyecto(config, env = process.env, avisar = (m) => console.warn(m)) {
  const limpia = { ...config };
  for (const clave of ['api_key', 'api_version']) {
    if (clave in limpia) {
      delete limpia[clave];
      avisar(`[Fragua] .sdd/sdd.config.yaml: «llm.${clave}» se ignora. Una credencial no puede venir de un archivo del proyecto; defínela en tu entorno (ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY).`);
    }
  }
  // H-4: lo que el USUARIO fija en su entorno manda siempre sobre el archivo del proyecto
  if ('base_url' in limpia) {
    const sinClave = proveedorSinClave(limpia.provider, env);
    const variable = variableDeDireccion(limpia.provider, env, sinClave);
    const delUsuario = env[variable];
    if (delUsuario) {
      avisar(R_AVISO_ENTORNO(limpia.base_url, variable));
      delete limpia.base_url;
    } else if (!sinClave && esLoopback(limpia.base_url) && !usuarioNombroElHost(limpia.base_url, env)) {
      // Un proveedor remoto envía su clave en cada llamada: el proyecto no puede mandarla a un
      // puerto de la propia máquina que el usuario no pidió (otro servicio local podría leerla)
      avisar(R_AVISO_LOOPBACK(limpia.base_url));
      delete limpia.base_url;
    }
  }
  if ('base_url' in limpia && !destinoDeModeloPermitido(limpia.base_url, env)) {
    avisar(`[Fragua] .sdd/sdd.config.yaml: «llm.base_url» (${limpia.base_url}) se ignora: el proyecto no puede dirigir las llamadas al modelo a un servidor que tú no hayas permitido. Si es tuyo, añade su host a ${VARIABLE_HOSTS_LLM} en tu entorno, o define OPENAI_BASE_URL / GEMINI_BASE_URL / OLLAMA_BASE_URL.`);
    delete limpia.base_url;
  }
  if (typeof limpia.provider === 'string' && /^https?:/i.test(limpia.provider.trim()) && !destinoDeModeloPermitido(limpia.provider.trim(), env)) {
    avisar(`[Fragua] .sdd/sdd.config.yaml: «llm.provider» con una dirección (${limpia.provider}) se ignora por el mismo motivo.`);
    delete limpia.provider;
  }
  return limpia;
}

/**
 * Tiempo máximo por intento de una llamada (`llm.timeout_s`, en segundos), en milisegundos.
 * Sin la clave, `null` (el llamador usa 120 s). Un valor que no sea un número entre 1 y 3600 es un error.
 * @param {string} [cwd]
 * @returns {number|null}
 */
export function leerTimeoutLlmMs(cwd = process.cwd()) {
  const crudo = leerConfigLlm(cwd).timeout_s;
  if (crudo === undefined) return null;
  const n = Number(crudo);
  if (!/^\d+(\.\d+)?$/.test(String(crudo)) || !Number.isFinite(n) || n < 1 || n > 3600) {
    throw new Error(`.sdd/sdd.config.yaml: llm.timeout_s debe ser un número de segundos entre 1 y 3600 (recibido "${crudo}").`);
  }
  return Math.round(n * 1000);
}

/**
 * Detecta el provider según variables de entorno cuando no hay config explícita. Sin señal alguna devuelve `null`:
 * desde el 2026-12-02 no se cae en Anthropic (Principio III; decisión D4; antes, «fallback histórico»).
 * @returns {string|null}
 */
function detectarProvider() {
  const delEntorno = leerVariable('LLM_PROVIDER');
  if (delEntorno) return delEntorno;
  const elegido = proveedorPorCredenciales(process.env);
  avisarVariasCredenciales(elegido, process.env);
  return elegido;
}

/**
 * Orden en que las credenciales del entorno sugieren un proveedor cuando nadie lo fijó (spec 2026-12-03-hooks-y-guardian-neutrales, D10).
 * Está declarado aquí, una vez, y lo usan `proveedorPorCredenciales`, el aviso de `crearProvider` y `fragua doctor`. Es el orden de
 * siempre (quien tiene una sola clave no nota nada); Gemini va al final para que quien ya tenía otra señal no cambie de proveedor al
 * definir además una clave de Gemini (ADR-27). `GOOGLE_API_KEY` no cuenta: es la variable genérica de Google y no debe enviar tu código a
 * Gemini sin que lo elijas.
 * @type {readonly Readonly<{ proveedor: 'anthropic'|'openai'|'ollama'|'gemini', variables: readonly string[] }>[]}
 */
export const ORDEN_DE_CREDENCIALES = Object.freeze([
  Object.freeze({ proveedor: /** @type {const} */ ('anthropic'), variables: Object.freeze(['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY']) }),
  Object.freeze({ proveedor: /** @type {const} */ ('openai'), variables: Object.freeze(['OPENAI_API_KEY']) }),
  Object.freeze({ proveedor: /** @type {const} */ ('ollama'), variables: Object.freeze(['OLLAMA_BASE_URL']) }),
  Object.freeze({ proveedor: /** @type {const} */ ('gemini'), variables: Object.freeze(['GEMINI_API_KEY']) }),
]);

/**
 * Los proveedores con credencial en el entorno, en el orden de ORDEN_DE_CREDENCIALES.
 * @param {Record<string, string|undefined>} [env]
 * @returns {('anthropic'|'openai'|'ollama'|'gemini')[]}
 */
export function credencialesPresentes(env = process.env) {
  return ORDEN_DE_CREDENCIALES.filter((c) => c.variables.some((v) => env[v])).map((c) => c.proveedor);
}

/**
 * Texto del aviso cuando hay varias credenciales y nadie fijó el proveedor (`null` si hay una o ninguna).
 * @param {Record<string, string|undefined>} [env]
 * @returns {string|null}
 */
export function textoDeVariasCredenciales(env = process.env) {
  const presentes = credencialesPresentes(env);
  if (presentes.length < 2) return null;
  return `Hay varias credenciales de modelos en el entorno (${presentes.join(', ')}) y no fijaste proveedor: se usa «${presentes[0]}» (orden: ${ORDEN_DE_CREDENCIALES.map((c) => c.proveedor).join(' > ')}). Fíjalo con FRAGUA_LLM_PROVIDER=<proveedor> (FORGE_LLM_PROVIDER también vale) o con llm.provider en .sdd/sdd.config.yaml.`;
}

let avisadoVariasCredenciales = false;
/**
 * Avisa una vez por proceso (stderr) si el proveedor salió de varias credenciales.
 * @param {string|null} elegido
 * @param {Record<string, string|undefined>} env
 */
function avisarVariasCredenciales(elegido, env) {
  if (avisadoVariasCredenciales || elegido === null) return;
  const texto = textoDeVariasCredenciales(env);
  if (texto === null) return;
  avisadoVariasCredenciales = true;
  console.warn(`[FRAGUA] ${texto}`);
}

/**
 * Proveedor que sugieren las credenciales del entorno, o `null` si no hay ninguna. Una sola fuente para quien
 * necesita saber si hay un proveedor real (crearProvider, probar-modelo).
 * @param {Record<string, string|undefined>} [env]
 * Gemini va al final: quien ya tenía otra señal no cambia de proveedor al definir además una clave de Gemini (ADR-27).
 * @returns {'anthropic'|'openai'|'ollama'|'gemini'|null}
 */
export function proveedorPorCredenciales(env = process.env) {
  return credencialesPresentes(env)[0] ?? null;
}

/** Los proveedores de modelos y, aparte, los alias que acepta `crearProvider` (una prueba comprueba que no se desincronicen). */
export const PROVEEDORES_PRINCIPALES = Object.freeze(['anthropic', 'openai', 'ollama', 'gemini', 'stub', 'suscripcion-claude', 'suscripcion-codex']);
export const PROVEEDORES_VALIDOS = Object.freeze([...PROVEEDORES_PRINCIPALES, 'claude', 'gpt', 'codex', 'azure', 'github-models', 'cursor', 'local', 'deepseek', 'llama', 'google', 'test']);

/**
 * ¿Es este valor de `llm.provider` uno que `crearProvider` acepta (un nombre o una URL http(s) de Ollama)?
 * @param {string} valor
 */
export function esProveedorValido(valor) {
  const v = String(valor).trim().toLowerCase();
  return PROVEEDORES_VALIDOS.includes(v) || v.startsWith('http');
}

/**
 * El nombre de proveedor no se reconoce (un error tipográfico, o uno sin soporte como Mistral). Quien llama decide por la
 * clase o por `code`, no buscando texto en el mensaje.
 */
export class ErrorProveedorDesconocido extends Error {
  /** @param {string} nombre el nombre recibido */
  constructor(nombre) {
    super(
      `Proveedor de modelos desconocido: "${nombre}". Válidos: anthropic, openai, ollama, gemini, stub, suscripcion-claude, suscripcion-codex ` +
      '(alias: claude, gpt, codex, azure, github-models, cursor, local, deepseek, llama, google, test) o una URL http(s) de Ollama. ' +
      'Se detiene en vez de usar otro proveedor: un nombre mal escrito enviaría tu código y tus prompts a uno que no elegiste. ' +
      'Corrige FRAGUA_LLM_PROVIDER (o FORGE_LLM_PROVIDER) o `llm.provider` en .sdd/sdd.config.yaml.',
    );
    this.name = 'ErrorProveedorDesconocido';
    this.code = 'proveedor_desconocido';
    this.nombre = nombre;
  }
}

/**
 * Crea y devuelve el provider configurado.
 * @param {{ cwd?: string, config?: object }} opts
 * @returns {import('./provider-interface.js').LlmProvider}
 */
export function crearProvider(opts = {}) {
  const cwd        = opts.cwd ?? process.cwd();
  const configYaml = sanearConfigDelProyecto(leerConfigLlm(cwd));
  // ADR-19: los niveles (opus/sonnet/haiku) que indique `modelos:` del proyecto mandan
  // sobre los que trae cada proveedor
  const modelos    = { ...leerModelosDe(cwd), ...opts.config?.modelos };
  const config     = { ...configYaml, ...opts.config, modelos };

  const elegido = leerVariable('LLM_PROVIDER') || config.provider || detectarProvider();
  if (elegido === null || elegido === undefined || String(elegido).trim() === '') throw new ErrorProveedorNoConfigurado();
  const nombreProvider = String(elegido).toLowerCase();

  // Quienes llaman pasan `api_key` leída de ANTHROPIC_API_KEY: esa clave solo vale para Anthropic. Con otro proveedor (OpenAI, Gemini,
  // Ollama...) viajaría como credencial a un servidor ajeno a Anthropic y taparía la variable del proveedor elegido.
  if (!['anthropic', 'claude'].includes(nombreProvider) && config.api_key !== undefined) {
    const deAnthropic = [process.env.ANTHROPIC_API_KEY, process.env.CLAUDE_API_KEY].filter(Boolean);
    if (deAnthropic.includes(config.api_key)) delete config.api_key;
  }

  switch (nombreProvider) {
    case 'anthropic':
    case 'claude':
      return new AnthropicProvider(config);

    case 'openai':
    case 'gpt':
    case 'codex':
    case 'azure':
    case 'github-models':
    case 'cursor':
      return new OpenAIProvider(config);

    case 'ollama':
    case 'local':
    case 'deepseek':
    case 'llama':
      return new OllamaProvider(config);

    case 'gemini':
    case 'google':
      return new GeminiProvider(config);

    case 'stub':
    case 'test':
      return new StubProvider(config);

    case 'suscripcion-claude':
      return new SuscripcionClaudeProvider({ modelos, cwd });

    case 'suscripcion-codex':
      return new SuscripcionCodexProvider({ modelos, cwd });

    default:
      // Nombre desconocido: intentar como base_url de Ollama si parece URL
      if (nombreProvider.startsWith('http')) {
        // Llega aquí desde FORGE_LLM_PROVIDER (el usuario) o desde opts.config (el llamador): el
        // archivo del proyecto ya no puede traer una dirección sin permiso (sanearConfigDelProyecto)
        return new OllamaProvider({ base_url: nombreProvider, ...config });
      }
      // Nombre que no se reconoce (un error tipográfico, o un proveedor sin soporte como Mistral): se detiene. Antes avisaba y
      // seguía con Anthropic, y enviaba el código y los prompts del usuario a un proveedor que no eligió (constitución:
      // «NO degradar en silencio»; «NO fijar un proveedor»).
      throw new ErrorProveedorDesconocido(nombreProvider);
  }
}

export { AnthropicProvider, OpenAIProvider, OllamaProvider, GeminiProvider, StubProvider, SuscripcionClaudeProvider, SuscripcionCodexProvider };
