// @ts-check
/**
 * invocacion.js — Cómo escribe cada herramienta un comando de Fragua, para los textos que imprime la CLI (spec
 * 2026-12-02-salidas-y-textos-instalados-honestos, CA-002). Todo sale del perfil; ningún mensaje pregunta por una herramienta.
 */
import { invocacionGemini } from '../enrutador/variantes.js';
import { nombreDeSkill } from './skills-de-comandos.js';

/** @typedef {import('../enrutador/perfiles.js').Perfil} Perfil */

/** ¿Es una herramienta de código, y no una carpeta de skills compartida o elegida? */
export const esHerramienta = (/** @type {Perfil} */ p) => p.clave !== 'agents' && p.clave !== 'generica';

/**
 * El comando `sdd.<x>` como se pide en la herramienta del perfil. Sin perfil, el nombre del comando con barra (la forma de la
 * metodología).
 * @param {Perfil|null|undefined} perfil
 * @param {string} comando  nombre sin `.md`
 */
export function ordenDe(perfil, comando) {
  if (!perfil || perfil.comandos.formato === 'md') return `/${comando}`;
  if (perfil.comandos.formato === 'toml') return `/${invocacionGemini(comando)}`;
  const skill = nombreDeSkill(comando);
  return perfil.prefijo && esHerramienta(perfil) ? `${perfil.prefijo}${skill}` : `la skill ${skill}`;
}

/** Las formas distintas en que las herramientas dadas escriben un comando: `/sdd.estado o $sdd-estado`. */
export function ordenesDe(/** @type {readonly Perfil[]} */ perfiles, /** @type {string} */ comando) {
  const formas = [...new Set(perfiles.map((p) => ordenDe(p, comando)))];
  return formas.length ? formas.join(' o ') : ordenDe(null, comando);
}

/** Una skill de Fragua como se pide en cada herramienta dada: `/deploy-vercel o $deploy-vercel`. */
export function skillEn(/** @type {readonly Perfil[]} */ perfiles, /** @type {string} */ skill) {
  const formas = [...new Set(perfiles.map((p) => (p.prefijo && esHerramienta(p) ? `${p.prefijo}${skill}` : `la skill ${skill}`)))];
  return formas.length ? formas.join(' o ') : `la skill ${skill}`;
}

/** Los nombres de las herramientas, o «tu herramienta de código» si no hay ninguna que nombrar. */
export function nombresDe(/** @type {readonly Perfil[]} */ perfiles) {
  const nombres = perfiles.filter(esHerramienta).map((p) => p.nombre);
  return nombres.length ? nombres.join(', ') : 'tu herramienta de código';
}
