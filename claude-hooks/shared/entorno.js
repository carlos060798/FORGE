/**
 * Lectura de variables de entorno con los dos prefijos: FRAGUA_<sufijo> (nuevo) y FORGE_<sufijo> (antiguo).
 *
 * Reglas (seguridad): solo una definida -> esa; las dos iguales -> ese valor; las dos distintas -> LANZA un
 * error que nombra las dos (jamás elige una). Una variable definida pero vacía cuenta como definida.
 * Solo se lee del entorno que se recibe (el del usuario), nunca de un archivo del proyecto.
 *
 * Vive en claude-hooks/shared porque los hooks se copian solos a los proyectos; core/entorno.js lo reexporta.
 */
export const PREFIJO_NUEVO = 'FRAGUA_';
export const PREFIJO_ANTIGUO = 'FORGE_';
export const PREFIJOS = Object.freeze([PREFIJO_NUEVO, PREFIJO_ANTIGUO]);

export class ErrorVariableEnConflicto extends Error {
  /** @param {string} nuevo @param {string} antiguo */
  constructor(nuevo, antiguo) {
    super(`Las variables ${nuevo} y ${antiguo} están definidas con valores distintos: no se elige ninguna. Deja solo una (o pon el mismo valor en las dos).`);
    this.name = 'ErrorVariableEnConflicto';
    this.code = 'variable_en_conflicto';
    this.variables = [nuevo, antiguo];
  }
}

/**
 * @param {string} sufijo  p. ej. 'BUDGET_USD'
 * @param {Record<string, string|undefined>} [env]
 * @returns {string|undefined}
 */
export function leerVariable(sufijo, env = process.env) {
  const n = `${PREFIJO_NUEVO}${sufijo}`;
  const a = `${PREFIJO_ANTIGUO}${sufijo}`;
  const vn = env[n];
  const va = env[a];
  if (vn === undefined) return va;
  if (va === undefined) return vn;
  if (String(vn).trim() !== String(va).trim()) throw new ErrorVariableEnConflicto(n, a);
  return vn;
}

/**
 * Como `leerVariable`, pero ante conflicto devuelve `restrictivo` (lo más cerrado) en vez de lanzar.
 * Para listas e interruptores de política, donde nunca debe ganar la opción más permisiva.
 * @param {string} sufijo
 * @param {Record<string, string|undefined>} env
 * @param {string|undefined} restrictivo
 */
export function leerVariableRestrictiva(sufijo, env = process.env, restrictivo = '') {
  try {
    return leerVariable(sufijo, env);
  } catch (e) {
    if (e instanceof ErrorVariableEnConflicto) return restrictivo;
    throw e;
  }
}

/**
 * Fija una variable en el entorno del proceso con una opción explícita del usuario (p. ej. `--proveedor`): quita las dos formas
 * y deja solo FRAGUA_<sufijo>, para que la opción mande sobre lo que hubiera y nunca haya conflicto.
 * @param {string} sufijo @param {string} valor @param {Record<string, string|undefined>} [env]
 */
export function fijarVariable(sufijo, valor, env = process.env) {
  for (const p of PREFIJOS) delete env[`${p}${sufijo}`];
  env[`${PREFIJO_NUEVO}${sufijo}`] = valor;
}

/** Copia de `env` sin las dos formas de una variable (para procesos hijos). */
export function sinVariable(sufijo, env = process.env) {
  const copia = { ...env };
  for (const p of PREFIJOS) delete copia[`${p}${sufijo}`];
  return copia;
}

/**
 * Carpeta del proyecto según el anfitrión (CLAUDE_PROJECT_DIR en Claude Code), o null si no la define.
 * Spec guardian-cierre-c07: el guardián mide las rutas críticas contra el proyecto, no contra la carpeta desde la que
 * se lanzó la herramienta. La define el anfitrión al lanzar el hook; un agente no puede cambiarla.
 * @param {Record<string, string|undefined>} [env]
 * @returns {string|null}
 */
export function raizDelProyecto(env = process.env) {
  const v = String(env.CLAUDE_PROJECT_DIR ?? '').trim();
  return v === '' ? null : v;
}

/**
 * Identidad del agente activo: FRAGUA_AGENTE / FORGE_AGENTE; si no hay, CLAUDE_AGENT_NAME (respaldo de Claude Code).
 * Ante conflicto entre las dos formas devuelve '' (sin identidad): nunca elige una.
 * @param {Record<string, string|undefined>} [env]
 * @returns {string}
 */
export function agenteActivo(env = process.env) {
  const propio = leerVariableRestrictiva('AGENTE', env, '');
  return String((propio !== undefined && propio !== '' ? propio : env.CLAUDE_AGENT_NAME) ?? '').trim();
}
