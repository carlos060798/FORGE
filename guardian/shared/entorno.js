/**
 * Lectura de variables de entorno con los dos prefijos: FRAGUA_<sufijo> (nuevo) y FORGE_<sufijo> (antiguo).
 *
 * Reglas (seguridad): solo una definida -> esa; las dos iguales -> ese valor; las dos distintas -> LANZA un
 * error que nombra las dos (jamás elige una). Una variable definida pero vacía cuenta como definida.
 * Solo se lee del entorno que se recibe (el del usuario), nunca de un archivo del proyecto.
 *
 * Vive en guardian/shared porque los hooks se copian solos a los proyectos; core/entorno.js lo reexporta.
 */
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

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
 * Fuentes de la carpeta del proyecto, en orden: las propias de Fragua (las fija quien lanza la herramienta) y después la que define
 * cada anfitrión al ejecutar el hook (Claude Code: CLAUDE_PROJECT_DIR; Cursor: CURSOR_PROJECT_DIR, leída en su documentación de hooks
 * el 2026-12-01). Ninguna es «la» variable: spec 2026-12-01-independencia-del-anfitrion, CA-004-04.
 */
export const FUENTES_DE_RAIZ = Object.freeze(['FRAGUA_PROYECTO', 'FORGE_PROYECTO', 'CLAUDE_PROJECT_DIR', 'CURSOR_PROJECT_DIR']);

/**
 * Carpeta del proyecto: la primera fuente de FUENTES_DE_RAIZ con valor, o null si ninguna lo tiene.
 * Spec guardian-cierre-c07: el guardián mide las rutas críticas contra el proyecto, no contra la carpeta desde la que
 * se lanzó la herramienta. La define quien lanza el hook (el anfitrión o la persona); un agente no puede cambiarla.
 * @param {Record<string, string|undefined>} [env]
 * @returns {string|null}
 */
export function raizDelProyecto(env = process.env) {
  // Variable neutra (spec 2026-12-01-clasificacion-eventos-anfitriones, E1 del barrido D3): FRAGUA_PROYECTO (o FORGE_PROYECTO).
  // Si las dos formas discrepan no se elige ninguna y valen las del anfitrión, como en el resto de variables con doble prefijo.
  let neutra;
  try { neutra = leerVariable('PROYECTO', env); } catch (e) { if (!(e instanceof ErrorVariableEnConflicto)) throw e; }
  const n = String(neutra ?? '').trim();
  if (n !== '') return n;
  for (const fuente of FUENTES_DE_RAIZ) {
    if (fuente.endsWith('_PROYECTO')) continue; // las neutras ya se leyeron arriba, con su regla de conflicto
    const v = String(env[fuente] ?? '').trim();
    if (v !== '') return v;
  }
  return null;
}

/**
 * Raíz del proyecto por sus marcas, para cuando ninguna variable la fija (p. ej. `fragua guardian evaluar` lanzado desde un
 * subdirectorio): el ancestro más cercano a `desde` que tenga `.sdd`, `.fragua`, `.git` o `.claude`. Nunca cuentan como raíz la carpeta
 * personal (ahí vive la configuración global de Claude Code y a veces un `.git` de archivos de configuración) ni la carpeta temporal
 * del sistema (una marca suelta ahí movería la raíz de todo lo que se cree dentro). null si ninguno la tiene.
 * @param {string} desde carpeta de partida (normalmente el directorio de trabajo)
 * @param {readonly string[]} [marcas] marcas que cuentan (por defecto `.sdd`, `.fragua`, `.git` y `.claude`)
 * @returns {string|null}
 */
export function raizPorMarcas(desde, marcas = ['.sdd', '.fragua', '.git', '.claude']) {
  let dir = resolve(desde);
  const clave = (/** @type {string} */ p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const noSonRaiz = new Set([clave(resolve(homedir())), clave(resolve(tmpdir()))]);
  for (;;) {
    const padre = dirname(dir);
    if (padre === dir) return null; // la raíz del sistema de archivos no es un proyecto
    if (!noSonRaiz.has(clave(dir)) && marcas.some((m) => existsSync(join(dir, m)))) return dir;
    dir = padre;
  }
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

/**
 * El agente que nombra el evento de la herramienta, o '' si no lo trae como texto.
 * @param {unknown} evento
 * @returns {string}
 */
export function agenteDelEvento(evento) {
  const tipo = /** @type {any} */ (evento)?.agent_type;
  return typeof tipo === 'string' ? tipo.trim() : '';
}

/**
 * Todas las identidades distintas que declaran las fuentes del entorno: FRAGUA_AGENTE, FORGE_AGENTE y CLAUDE_AGENT_NAME
 * y FRAGUA_AGENTE_ARGUMENTO (la cuarta fuente, `--agente` de `.fragua/guardian/entrada.js`, que además ocupa FRAGUA_AGENTE si estaba libre). Sin duplicados (se comparan
 * sin mayúsculas ni espacios) y sin vacías. Spec guardian-autonomo T10 (D4, propuesta pendiente del dueño): el guardián aplica
 * las guardas de solo lectura si CUALQUIERA de ellas nombra a un agente de solo lectura (la regla «la más restrictiva»).
 * `agenteActivo` no cambia: lo usan el registro de actor y la memoria, que necesitan UNA identidad.
 * @param {Record<string, string|undefined>} [env]
 * La quinta fuente es el agente que nombra el propio evento de la herramienta (`agent_type`), que la escribe el anfitrión y no el
 * modelo: solo puede añadir límites, nunca quitarlos.
 * @param {string} [delEvento]
 * @returns {string[]}
 */
export function identidadesDelAgente(env = process.env, delEvento = '') {
  /** @type {string[]} */ const vistas = [];
  const claves = new Set();
  for (const crudo of [env.FRAGUA_AGENTE, env.FORGE_AGENTE, env.CLAUDE_AGENT_NAME, env.FRAGUA_AGENTE_ARGUMENTO, delEvento]) {
    const nombre = String(crudo ?? '').trim();
    if (nombre === '' || claves.has(nombre.toLowerCase())) continue;
    claves.add(nombre.toLowerCase());
    vistas.push(nombre);
  }
  return vistas;
}
