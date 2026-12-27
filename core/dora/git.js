// @ts-check
/**
 * dora/git.js — Fechas de confirmación de los cambios desplegados (ADR-75)
 *
 * Solo órdenes que leen objetos, con el prefijo y el entorno que no ejecutan nada del repositorio (verificar/cambios.js).
 */

import { spawnSync } from 'node:child_process';
import { rutaDePrograma } from '../programas.js';
import { PREFIJO_GIT, entornoGit } from '../verificar/cambios.js';

const MAX_CAMBIOS = 2000;
const SIN_GIT = 'no se encuentra git en las carpetas del PATH que están fuera del proyecto (¿está instalado?)';

/** @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  let programa;
  try { programa = rutaDePrograma('git', { proyecto: cwd }); } catch { return { codigo: null, salida: '', error: SIN_GIT }; }
  const r = spawnSync(programa, [...PREFIJO_GIT, ...args], { cwd, env: entornoGit(cwd), encoding: 'utf8', timeout: 30_000, maxBuffer: 8 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const sinGit = /** @type {any} */ (r.error)?.code === 'ENOENT';
  return { codigo: r.error ? null : r.status, salida: String(r.stdout ?? ''), error: sinGit ? SIN_GIT : 'git no pudo leer el repositorio' };
}

/**
 * @param {string} cwd @param {string} referencia
 * @returns {{ ok: true, sha: string } | { ok: false, motivo: string }}
 */
export function resolverCommit(cwd, referencia) {
  if (referencia.startsWith('-')) return { ok: false, motivo: `"${referencia}" no es una referencia de git` };
  const r = git(cwd, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${referencia}^{commit}`]);
  const sha = r.salida.trim();
  return r.codigo === 0 && /^[0-9a-f]{40,64}$/.test(sha) ? { ok: true, sha } : { ok: false, motivo: r.codigo === null ? r.error : `no hay ningún commit "${referencia}" en este repositorio` };
}

/**
 * Fechas de confirmación (ms) de los cambios que van de `desde` a `hasta`.
 * @param {string} cwd @param {string} desde @param {string} hasta  identificadores completos
 * @returns {{ ok: true, tiempos: number[] } | { ok: false, motivo: string }}
 */
export function cambiosEntre(cwd, desde, hasta) {
  const antecesor = git(cwd, ['merge-base', '--is-ancestor', desde, hasta]);
  if (antecesor.codigo === 1) return { ok: false, motivo: 'el commit del despliegue anterior no es antecesor del siguiente' };
  if (antecesor.codigo !== 0) return { ok: false, motivo: antecesor.error };
  const r = git(cwd, ['rev-list', '--timestamp', `--max-count=${MAX_CAMBIOS + 1}`, '--end-of-options', `${desde}..${hasta}`]);
  if (r.codigo !== 0) return { ok: false, motivo: r.error };
  const tiempos = r.salida.split('\n').map((l) => /^(\d+) [0-9a-f]{40,64}$/.exec(l.trim())?.[1]).filter(Boolean).map((s) => Number(s) * 1000);
  return tiempos.length > MAX_CAMBIOS ? { ok: false, motivo: `hay más de ${MAX_CAMBIOS} cambios entre dos despliegues` } : { ok: true, tiempos };
}
