// @ts-check
/**
 * construcciones-claude.js — Catálogo de las construcciones propias de Claude Code que la instalación reescribe al
 * instalar en OTRA herramienta (spec 2026-11-29-fuente-neutral-comandos, T7; ADR-40, propuesta).
 *
 * Antes eran sustituciones sueltas dentro de `adaptarCuerpo`; ahora son datos con identificador, descripción, orden de
 * aplicación y un ejemplo que prueba cada regla (`tests/construcciones-claude.test.js`). El orden importa: se aplican en el
 * orden del catálogo. Funciones puras, sin acceso al disco. Claude Code no pasa por el catálogo: su texto es el nativo; solo se le
 * resuelven los marcadores neutrales (comandos y agentes generados en `anfitriones/claude/`; las skills del plugin se leen crudas).
 *
 * Lo que NO hace: no decide qué funciona en cada herramienta (ninguna está probada en real, docs/ANFITRIONES.md).
 */
import { nombreDeSkill } from './skills-de-comandos.js';
import { resolverMarcadores, PERFIL_SIN_VARIABLES } from '../enrutador/marcadores.js';

/** Nivel neutral (ADR-19) por familia de modelo de Claude. */
const NIVEL_DE_FAMILIA = { opus: 'alto', sonnet: 'medio', haiku: 'economico' };

/**
 * Cómo se nombra una skill al pedirla en esta herramienta.
 * @param {string} prefijo
 * @param {string} nombreSkill
 */
export function referencia(prefijo, nombreSkill) {
  return prefijo ? `${prefijo}${nombreSkill}` : `la skill \`${nombreSkill}\``;
}

/**
 * @typedef {{ prefijo: string, comandos: readonly string[], rutas?: { skills?: string|null, agentes?: string|null }, perfil?: import('../enrutador/perfiles.js').Perfil, tipo?: 'comando'|'skill'|'agente', modo?: 'plugin'|'proyecto', raizPaquete?: string|null }} ContextoAdaptacion
 *   `perfil`, `tipo`, `modo` y `raizPaquete` resuelven los marcadores neutrales (`core/enrutador/marcadores.js`); sin `perfil` se usa el genérico (sin variables propias)
 * @typedef {{ id: string, descripcion: string, ejemplo: { entrada: string, salida: string } | null, aplicar: (texto: string, ctx: ContextoAdaptacion) => string }} Construccion
 */

/** Órdenes `/sdd.x` y `/forge`: cada herramienta las invoca a su manera, y dentro de código o de un span se escriben distinto. */
function ordenes(/** @type {string} */ t, /** @type {ContextoAdaptacion} */ { prefijo, comandos }) {
  if (!comandos.length) return t;
  const alternativas = [...comandos].sort((a, b) => b.length - a.length).map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // `/sdd.planificar` suelto: no `.sdd/…`, no rutas `a/sdd.config.yaml` ni `/forge/dir`, no `/sdd.planificar.md`
  const r = new RegExp(`(?<![\\w./-])/(${alternativas})(?![\\w/-]|\\.\\w)`, 'g');
  // Cómo se escribe la referencia según dónde cae. En un bloque de código un `$sdd-x` se expandiría como
  // variable de shell y una referencia con comillas invertidas ejecutaría una sustitución de comando
  // (`echo "ejecuta $sdd-x"`); en un span en línea las comillas se anidarían. Por eso, en bloques solo se
  // conserva el prefijo `/` (inerte) y en el resto va el nombre desnudo; en un span en línea no se usa la
  // forma con comillas.
  const enBloque = (/** @type {string} */ c) => (prefijo === '/' ? `/${nombreDeSkill(c)}` : nombreDeSkill(c));
  const enSpan = (/** @type {string} */ c) => (prefijo ? `${prefijo}${nombreDeSkill(c)}` : nombreDeSkill(c));
  return t.split(/(```[\s\S]*?```|`[^`\n]+`)/g).map((trozo, i) => {
    if (i % 2 === 0) return trozo.replace(r, (_, c) => referencia(prefijo, nombreDeSkill(c)));
    return trozo.startsWith('```') ? trozo.replace(r, (_, c) => enBloque(c)) : trozo.replace(r, (_, c) => enSpan(c));
  }).join('');
}

/** Título de apartado «En <herramienta>» → clave de perfil. */
export const APARTADOS_DE_HERRAMIENTA = Object.freeze({
  'En Claude Code': 'claude', 'En Codex': 'codex', 'En Gemini CLI': 'gemini', 'En Antigravity': 'antigravity',
  'En GitHub Copilot': 'copilot', 'En Cursor': 'cursor', 'En Windsurf': 'windsurf', 'En opencode': 'opencode',
  'En Kiro': 'kiro', 'En Zed': 'zed', 'En Goose': 'goose',
});

/**
 * Las herramientas que nombra un título de apartado: «En X», «En X y Y» o «En X, Y y Z». `null` si no es un apartado de
 * herramienta (basta un nombre desconocido: «En resumen y para terminar» es prosa y la recibe todo el mundo).
 * @param {string} titulo
 * @returns {string[]|null} claves de perfil
 */
export function clavesDeApartado(titulo) {
  if (!titulo.startsWith('En ')) return null;
  const nombres = titulo.slice(3).split(/\s*,\s*|\s+(?:y|e)\s+/).map((n) => `En ${n.replace(/^en\s+/i, '')}`);
  if (!nombres.every((n) => Object.hasOwn(APARTADOS_DE_HERRAMIENTA, n))) return null;
  return nombres.map((n) => APARTADOS_DE_HERRAMIENTA[/** @type {keyof typeof APARTADOS_DE_HERRAMIENTA} */ (n)]);
}

/** Carpetas que leen varias herramientas: conservan los apartados de las demás (no los de Claude Code, que tiene la suya). */
const PERFILES_COMPARTIDOS = Object.freeze(['agents', 'generica']);

/**
 * Quita los apartados que no valen para el destino (un título que nombra varias herramientas vale si vale alguna): desde el encabezado (de cualquier nivel) hasta el siguiente del mismo nivel o
 * superior, o hasta el final. Los bloques de código no cuentan como encabezados (spec 2026-12-03-limpieza-de-contenido, D7; spec
 * 2026-12-03-enrutador-de-anfitriones: cada herramienta recibe solo su apartado).
 * @param {string} texto
 * @param {(clave: string) => boolean} conservar  recibe la clave de perfil del apartado
 */
export function filtrarApartados(texto, conservar) {
  /** @type {string[]} */ const salida = [];
  let nivel = 0, enCodigo = false;
  for (const linea of texto.split('\n')) {
    if (/^\s*(```|~~~)/.test(linea)) enCodigo = !enCodigo;
    const h = enCodigo ? null : /^(#{1,6})\s+(\S.*?)\s*$/.exec(linea);
    if (nivel && h && h[1].length <= nivel) nivel = 0;
    const claves = !nivel && h ? clavesDeApartado(h[2]) : null;
    if (h && claves && !claves.some(conservar)) { nivel = h[1].length; continue; }
    if (!nivel) salida.push(linea);
  }
  return salida.join('\n');
}

/**
 * Los apartados que se conservan para un perfil: el propio; en una carpeta compartida, todos menos el de Claude Code.
 * @param {string} texto
 * @param {string|null|undefined} clave  sin clave (uso heredado): solo se quita el de Claude Code
 */
export function apartadosDe(texto, clave) {
  if (!clave || PERFILES_COMPARTIDOS.includes(clave)) return filtrarApartados(texto, (c) => c !== 'claude');
  return filtrarApartados(texto, (c) => c === clave);
}

/** Quita solo los apartados `En Claude Code`. */
export const quitarApartadoClaudeCode = (/** @type {string} */ texto) => apartadosDe(texto, null);

/** Lo que se puede afirmar en cualquier herramienta sobre el registro automático de memoria. */
const HOOK_DE_MEMORIA = 'El registro automático de memoria solo ocurre donde el hook de memoria esté registrado: si no lo está, anota tus decisiones en `.sdd/memoria/` al terminar.';

/**
 * Catálogo ordenado. Cada entrada con `ejemplo` se prueba sola; las dos de orden y de rutas dependen del contexto y se prueban
 * en `tests/instalacion-anfitrion.test.js`.
 * @type {readonly Construccion[]}
 */
export const CONSTRUCCIONES_CLAUDE = Object.freeze([
  {
    id: 'ruta-skills',
    descripcion: 'Rutas de instalación de Claude Code (`.claude/skills/`): en otra herramienta esa carpeta no existe',
    ejemplo: null,
    aplicar: (t, ctx) => (ctx.rutas?.skills ? t.replace(/\.claude\/skills\//g, `${ctx.rutas.skills}/`) : t),
  },
  {
    id: 'ruta-agentes',
    descripcion: 'Ídem para `.claude/agents/`',
    ejemplo: null,
    aplicar: (t, ctx) => (ctx.rutas?.agentes ? t.replace(/\.claude\/agents\//g, `${ctx.rutas.agentes}/`) : t),
  },
  {
    id: 'ordenes-sdd',
    descripcion: 'Las órdenes `/sdd.x` y `/forge` pasan a la forma de invocar de la herramienta (distinto en bloque, span y texto)',
    ejemplo: null,
    aplicar: ordenes,
  },
  {
    id: 'task',
    descripcion: '`Task(` es pseudocódigo de delegación de Claude Code: pasa a `delegar_a_rol(` (la nota de anfitrión lo explica)',
    ejemplo: { entrada: 'Task(agente, prompt)', salida: 'delegar_a_rol(agente, prompt)' },
    aplicar: (t) => t.replace(/\bTask\(/g, 'delegar_a_rol('),
  },
  {
    id: 'todowrite',
    descripcion: '`TodoWrite` pasa a `mostrar_lista_de_tareas`',
    ejemplo: { entrada: 'usa TodoWrite para el avance', salida: 'usa mostrar_lista_de_tareas para el avance' },
    aplicar: (t) => t.replace(/\bTodoWrite\b/g, 'mostrar_lista_de_tareas'),
  },
  {
    id: 'effort-linea',
    descripcion: 'Una orden `/effort X` al inicio de línea (bloque de código) pasa a un comentario',
    ejemplo: { entrada: '/effort high', salida: '# esfuerzo «high»: ajústalo en tu herramienta' },
    aplicar: (t) => t.replace(/^([ \t]*)\/effort[ \t]+(\S+)([^\n]*)$/gm, (_m, sangria, nivel, resto) => `${sangria}# esfuerzo «${nivel}»: ajústalo en tu herramienta${resto}`),
  },
  {
    id: 'effort-texto',
    descripcion: '`/effort X` dentro de una frase pasa a una referencia neutral',
    ejemplo: { entrada: 'sube con /effort xhigh si hace falta', salida: 'sube con el esfuerzo «xhigh» de tu herramienta si hace falta' },
    aplicar: (t) => t.replace(/(?<![\w./-])\/effort[ \t]+(\w+)/g, 'el esfuerzo «$1» de tu herramienta'),
  },
  {
    id: 'hook-agent-memory',
    descripcion: 'La frase que da por hecho el hook `agent-memory.js` (con «hook» en cualquier mayúscula y aunque la línea no acabe en punto) se sustituye por una condicional: el registro automático solo ocurre donde el hook de memoria está registrado',
    ejemplo: { entrada: 'Al final, el hook `agent-memory.js` registrará tus cambios.', salida: HOOK_DE_MEMORIA },
    aplicar: (t) => t.replace(/(^|[ \t])[^.\n]*\b[Hh]ook `agent-memory\.js`[^\n]*?(?:\.(?=\s|$)|$)/gm, (_m, antes) => antes + HOOK_DE_MEMORIA),
  },
  {
    id: 'id-modelo',
    descripcion: 'Un id de modelo de Claude pasa a su nivel neutral (ADR-19): «alto», «medio» o «economico»',
    ejemplo: { entrada: 'usa claude-sonnet-4-6 aquí', salida: 'usa «medio» aquí' },
    aplicar: (t) => t.replace(/\bclaude-(opus|sonnet|haiku)-\d+(?:[-.]\w+)*/g, (_m, f) => `«${NIVEL_DE_FAMILIA[/** @type {'opus'|'sonnet'|'haiku'} */ (f)]}»`),
  },
  {
    id: 'apartado-claude-code',
    descripcion: 'Cada herramienta recibe solo su apartado `En <herramienta>`; el de `En Claude Code` nunca sale de Claude Code (una carpeta compartida conserva los de las demás)',
    ejemplo: { entrada: 'Neutral.\n\n## En Claude Code\n\nUsa `/effort high`.\n\n## En Codex\n\nOtro.\n', salida: 'Neutral.\n\n## En Codex\n\nOtro.\n' },
    aplicar: (t, ctx) => apartadosDe(t, ctx.perfil?.clave),
  },
  {
    id: 'claude-code-sujeto',
    descripcion: '«Claude Code <verbo de capacidad>» describe algo propio de Claude Code: sustituir el nombre por «tu herramienta de código» lo volvería una afirmación falsa sobre otra herramienta (CA-N05), así que pasa a condicional',
    ejemplo: { entrada: 'Claude Code expone $CLAUDE_PLUGIN_ROOT con la raíz.', salida: 'Si tu herramienta de código lo permite, expone $CLAUDE_PLUGIN_ROOT con la raíz.' },
    aplicar: (t) => t.replace(/\bClaude Code (expone|inyecta|define|carga|tiene)\b/g, 'Si tu herramienta de código lo permite, $1'),
  },
  {
    id: 'claude-code',
    descripcion: '«Claude Code» en prosa pasa a «tu herramienta de código» (última: las anteriores buscan el nombre)',
    ejemplo: { entrada: 'Corre en Claude Code.', salida: 'Corre en tu herramienta de código.' },
    aplicar: (t) => t.replace(/\bClaude Code\b/g, 'tu herramienta de código'),
  },
]);

/**
 * Resuelve los marcadores neutrales y aplica el catálogo, en orden, a un texto.
 * @param {string} cuerpo
 * @param {ContextoAdaptacion} ctx
 * @returns {string}
 */
export function aplicarConstrucciones(cuerpo, ctx) {
  let t = resolverMarcadores(cuerpo, ctx.perfil ?? PERFIL_SIN_VARIABLES, ctx);
  for (const c of CONSTRUCCIONES_CLAUDE) t = c.aplicar(t, ctx);
  return t;
}
