// @ts-check
/**
 * marcadores.js — Marcadores neutrales de la fuente y su resolución por perfil
 * (spec 2026-12-03-enrutador-de-anfitriones, R003, CA-003-05; ADR-48, propuesta).
 *
 * La fuente (`commands/`, `skills/`, `agents/`) no usa la sintaxis de ninguna herramienta. Donde necesita «lo que la persona
 * escribió» o «la carpeta del paquete instalado» escribe un marcador, y cada perfil lo resuelve a lo que SU herramienta expone:
 *
 *   {{argumentos}}    $ARGUMENTS (Claude Code), {{args}} (comandos de Gemini CLI) o, donde no hay variable, «lo que la persona
 *                     escribió a continuación» en prosa y `<texto de la persona>` dentro de código.
 *   {{raiz-paquete}}  ${CLAUDE_PLUGIN_ROOT} (plugin de Claude Code) o, donde la herramienta no expone la raíz, `$(fragua ruta-paquete)`
 *                     dentro de código y una frase que nombra la CLI en prosa.
 *
 * Un instalador puede fijar la ruta ya resuelta (`raizPaquete`) o pedir el modo `proyecto` (Claude Code instalado en `.claude/`,
 * donde `${CLAUDE_PLUGIN_ROOT}` no existe). Un marcador sin resolver en una variante es un error (`marcadoresSinResolver`).
 * Funciones puras: no leen ni escriben archivos.
 */
import { PERFILES } from './perfiles.js';

export const MARCADOR_ARGUMENTOS = '{{argumentos}}';
export const MARCADOR_RAIZ = '{{raiz-paquete}}';
/** Orden de la CLI que imprime la raíz del paquete instalado (`cli/index.js`). */
export const COMANDO_RUTA_PAQUETE = 'fragua ruta-paquete';

/**
 * @typedef {import('./perfiles.js').Perfil} Perfil
 * @typedef {Object} OpcionesMarcadores
 * @property {'comando'|'skill'|'agente'} [tipo]  Dónde vive el texto (los comandos pueden tener sintaxis de argumentos propia). Por defecto `skill`.
 * @property {'plugin'|'proyecto'} [modo]  `plugin` (por defecto): el paquete está instalado como plugin de la herramienta; `proyecto`: se copió al proyecto.
 * @property {string|null} [raizPaquete]   Ruta ya resuelta que fija el instalador; gana sobre todo lo demás.
 */

/** Trozos de código (bloque o en línea) que se conservan al dividir el texto; los índices impares son código. */
const TROZOS_DE_CODIGO = /(```[\s\S]*?```|`[^`\n]+`)/g;

/** Tokens de Claude Code y marcadores antiguos que ya no pueden quedar en una fuente ni en una variante. */
const TOKENS_HEREDADOS = [/\[PLUGIN_DIR\]/g, /\{PLUGIN_DIR\}/g, /\$\{PLUGIN_DIR\}/g, /\$PLUGIN_DIR\b/g];

/**
 * Cómo se escribe la raíz del paquete en un perfil.
 * @param {Perfil} perfil
 * @param {OpcionesMarcadores} op
 * @param {boolean} enCodigo
 */
function raiz(perfil, op, enCodigo) {
  if (op.raizPaquete) return op.raizPaquete;
  if (perfil.sustituciones.rutaPaquete && (op.modo ?? 'plugin') === 'plugin') return perfil.sustituciones.rutaPaquete;
  return enCodigo ? `$(${COMANDO_RUTA_PAQUETE})` : `<carpeta del paquete de Fragua: la imprime «${COMANDO_RUTA_PAQUETE}»>`;
}

/**
 * Cómo se escribe «lo que la persona escribió» en un perfil.
 * @param {Perfil} perfil
 * @param {OpcionesMarcadores} op
 * @param {boolean} enCodigo
 */
function argumentos(perfil, op, enCodigo) {
  const sintaxis = (op.tipo ?? 'skill') === 'comando' ? perfil.comandos.argumentos : perfil.sustituciones.argumentosEnSkill;
  if (sintaxis) return sintaxis;
  return enCodigo ? '<texto de la persona>' : 'lo que la persona escribió a continuación';
}

/**
 * Resuelve los dos marcadores neutrales del texto a la sintaxis del perfil. Lo demás no se toca.
 * @param {string} texto
 * @param {Perfil} perfil
 * @param {OpcionesMarcadores} [opciones]
 * @returns {string}
 */
export function resolverMarcadores(texto, perfil, opciones = {}) {
  if (!texto.includes('{{')) return texto;
  return texto.split(TROZOS_DE_CODIGO).map((trozo, i) => {
    const enCodigo = i % 2 === 1;
    return trozo
      .replaceAll(MARCADOR_RAIZ, () => raiz(perfil, opciones, enCodigo))
      .replaceAll(MARCADOR_ARGUMENTOS, () => argumentos(perfil, opciones, enCodigo));
  }).join('');
}

/** Perfil sin variables propias: lo que usan los llamadores heredados que no indican herramienta. */
export const PERFIL_SIN_VARIABLES = PERFILES.generica;

/**
 * Marcadores o tokens que no se resolvieron: `{{…}}`, `{PLUGIN_DIR}` y sus variantes y `$ARGUMENTS`. `${CLAUDE_PLUGIN_ROOT}` NO
 * está aquí: es legítimo en Claude Code y lo comprueba el validador por perfil.
 * @param {string} texto
 * @param {{ permitir?: readonly string[] }} [opciones]  Textos exactos que el perfil admite (`{{args}}`, `$ARGUMENTS`).
 * @returns {string[]} sin repetidos
 */
export function marcadoresSinResolver(texto, { permitir = [] } = {}) {
  /** @type {Set<string>} */ const hallados = new Set();
  for (const m of texto.matchAll(/\{\{[^{}\n]*\}\}/g)) hallados.add(m[0]);
  for (const re of TOKENS_HEREDADOS) for (const m of texto.matchAll(re)) hallados.add(m[0]);
  for (const m of texto.matchAll(/\$ARGUMENTS\b/g)) hallados.add(m[0]);
  return [...hallados].filter((h) => !permitir.includes(h));
}
