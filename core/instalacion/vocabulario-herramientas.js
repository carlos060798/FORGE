// @ts-check
/**
 * vocabulario-herramientas.js — Vocabulario propio de Fragua para las herramientas de un agente y su traducción a cada anfitrión
 * (spec 2026-12-01-independencia-del-anfitrion, R003 y decisión D1 del dueño; ADR-44, propuesta).
 *
 * La fuente de `agents/*.md` declara `herramientas: ["leer", "buscar", "terminal"]` y `nivel: alto|medio|economico`, sin nombres
 * de ningún producto. Claude Code es un destino más: su tabla está aquí, junto a las demás. Las cabeceras antiguas (`tools:` con
 * nombres de Claude Code, `model: opus|sonnet|haiku`) se siguen leyendo para no romper agentes de terceros.
 *
 * Funciones puras, sin acceso al disco.
 */

/** Vocabulario neutral, en el orden canónico en que se escriben. */
export const HERRAMIENTAS_NEUTRALES = Object.freeze(['leer', 'escribir', 'editar', 'buscar', 'terminal', 'web', 'delegar']);

/** Neutral → nombres de herramienta de Claude Code, en el orden que ya usaban las cabeceras (Read, Write, Edit, Grep, Glob, Bash…). */
export const A_CLAUDE = Object.freeze({
  leer: ['Read'],
  escribir: ['Write'],
  editar: ['Edit'],
  buscar: ['Grep', 'Glob'],
  terminal: ['Bash'],
  web: ['WebFetch', 'WebSearch'],
  delegar: ['Task'],
});

/** Nombre de Claude Code → palabra neutral. */
export const DE_CLAUDE = Object.freeze({
  Read: 'leer', NotebookRead: 'leer',
  Write: 'escribir',
  Edit: 'editar', MultiEdit: 'editar', NotebookEdit: 'editar',
  Grep: 'buscar', Glob: 'buscar',
  Bash: 'terminal', PowerShell: 'terminal',
  WebFetch: 'web', WebSearch: 'web',
  Task: 'delegar',
});

/** Nivel neutral (ADR-19) desde un alias o un identificador de modelo de Claude. */
export const NIVEL_DE_ALIAS = Object.freeze({ opus: 'alto', sonnet: 'medio', haiku: 'economico' });
/** Nivel neutral → alias que entiende la cabecera `model:` de un subagente de Claude Code. */
export const ALIAS_DE_NIVEL = Object.freeze({ alto: 'opus', medio: 'sonnet', economico: 'haiku' });
export const NIVELES = Object.freeze(['alto', 'medio', 'economico']);

/** `["a", "b"]`, `[a, b]`, `a, b` o `a b` → lista de palabras. */
export function listaDe(valor) {
  return String(valor ?? '').replace(/[\[\]"',]/g, ' ').split(/\s+/).filter(Boolean);
}

/**
 * Herramientas neutrales de una cabecera: `herramientas:` (neutral) o, si no la hay, `tools:` (nombres de Claude Code) traducida.
 * Lo que no se reconoce se descarta y se devuelve en `desconocidas`.
 * @param {{ get: (k: string) => string|undefined }} campos
 * @returns {{ neutrales: string[], desconocidas: string[], origen: 'herramientas'|'tools'|'ninguna' }}
 */
export function herramientasNeutralesDe(campos) {
  const propias = campos.get('herramientas');
  if (propias !== undefined) {
    const lista = listaDe(propias).map((h) => h.toLowerCase());
    return { neutrales: ordenar(lista.filter((h) => HERRAMIENTAS_NEUTRALES.includes(h))), desconocidas: lista.filter((h) => !HERRAMIENTAS_NEUTRALES.includes(h)), origen: 'herramientas' };
  }
  const antiguas = campos.get('tools');
  if (antiguas !== undefined) {
    const lista = listaDe(antiguas);
    return { neutrales: ordenar(lista.map((h) => DE_CLAUDE[/** @type {keyof typeof DE_CLAUDE} */ (h)]).filter(Boolean)), desconocidas: lista.filter((h) => !(h in DE_CLAUDE)), origen: 'tools' };
  }
  return { neutrales: [], desconocidas: [], origen: 'ninguna' };
}

/** Orden canónico y sin repetidos. */
function ordenar(/** @type {string[]} */ lista) {
  return HERRAMIENTAS_NEUTRALES.filter((h) => lista.includes(h));
}

/**
 * Nombres de herramienta de Claude Code para una lista neutral, en el orden de siempre.
 * @param {readonly string[]} neutrales
 * @returns {string[]}
 */
export function aClaude(neutrales) {
  const salida = [];
  for (const h of HERRAMIENTAS_NEUTRALES) if (neutrales.includes(h)) salida.push(...A_CLAUDE[/** @type {keyof typeof A_CLAUDE} */ (h)]);
  return salida;
}

/**
 * Nivel neutral de una cabecera: `nivel:` o, si no lo hay, `model:` (alias o identificador de Claude). Sin ninguno, `medio`.
 * @param {{ get: (k: string) => string|undefined }} campos
 * @returns {'alto'|'medio'|'economico'}
 */
export function nivelDe(campos) {
  const propio = String(campos.get('nivel') ?? '').trim().toLowerCase().replace(/^["']|["']$/g, '');
  if (NIVELES.includes(propio)) return /** @type {'alto'|'medio'|'economico'} */ (propio);
  const modelo = String(campos.get('model') ?? '').toLowerCase();
  if (NIVELES.includes(modelo)) return /** @type {'alto'|'medio'|'economico'} */ (modelo);
  if (modelo.includes('opus')) return 'alto';
  if (modelo.includes('haiku')) return 'economico';
  return 'medio';
}

/** `solo_lectura: true` de la cabecera, o su ausencia (`false`). */
export function soloLecturaDe(/** @type {{ get: (k: string) => string|undefined }} */ campos) {
  return /^(true|sí|si|yes)$/i.test(String(campos.get('solo_lectura') ?? '').trim());
}
