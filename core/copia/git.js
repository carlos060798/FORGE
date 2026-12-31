// @ts-check
/**
 * copia/git.js — Las órdenes de Git que necesita la copia de trabajo, sin ejecutar nada del repositorio (ADR-100).
 *
 * Mismas defensas que core/verificar/cambios.js (ni ganchos, ni fsmonitor, ni configuración de la persona, ni red) y además
 * sin los filtros que declare el repositorio: al sacar o guardar archivos, Git lanzaría sus programas. Nunca hace `push`.
 */

import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { rutaDePrograma } from '../programas.js';
import { PREFIJO_GIT, entornoGit } from '../verificar/cambios.js';
import { ErrorCopia, raizDeSdd } from './raiz.js';

const IDENTIDAD = Object.freeze({ GIT_AUTHOR_NAME: 'Fragua', GIT_AUTHOR_EMAIL: 'fragua@localhost', GIT_COMMITTER_NAME: 'Fragua', GIT_COMMITTER_EMAIL: 'fragua@localhost' });

/**
 * @param {string} cwd @param {string[]} args @param {{ entrada?: string, minutos?: number }} [o]
 * @returns {{ ok: boolean, texto: string, error: string }}
 */
export function git(cwd, args, o = {}) {
  // Ni un programa que traiga el proyecto, aunque la orden se dé desde la copia o desde su carpeta `.git`
  const proyecto = path.basename(cwd) === '.git' ? path.dirname(cwd) : raizDeSdd(cwd);
  let programa;
  try { programa = rutaDePrograma('git', { proyecto }); } catch {
    throw new ErrorCopia('Para construir en una copia hace falta Git, y no está instalado en este equipo.\n  Qué hacer: instálalo desde https://git-scm.com, o construye en tu carpeta: fragua run --sin-copia.');
  }
  const r = spawnSync(programa, [...PREFIJO_GIT, '-c', 'core.longpaths=true', '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', '-c', 'core.sparseCheckout=false', ...args], {
    cwd, env: { ...entornoGit(proyecto), ...IDENTIDAD }, input: o.entrada ?? '', timeout: (o.minutos ?? 1) * 60_000, maxBuffer: 64 * 1024 * 1024, windowsHide: true, encoding: 'utf8',
  });
  const error = String(r.stderr ?? '').trim().split('\n').slice(-3).join(' ') || (r.error ? r.error.message : '');
  return { ok: r.status === 0, texto: String(r.stdout ?? ''), error };
}

/** La primera línea de la respuesta, o null. @param {string} cwd @param {string[]} args */
export const dato = (cwd, args) => { const r = git(cwd, args); return r.ok ? r.texto.replace(/\r?\n[\s\S]*$/, '') : null; };

/** Lo separado por bytes nulos. @param {string} cwd @param {string[]} args @returns {string[]} */
export const lista = (cwd, args) => { const r = git(cwd, args); return r.ok ? r.texto.split('\0').filter(Boolean) : []; };

/** Opciones que dejan sin programa a cada filtro que declara el repositorio. @param {string} cwd */
export function sinFiltros(cwd) {
  const nombres = new Set(lista(cwd, ['config', '-z', '--name-only', '--get-regexp', '^filter\\.']).map((k) => k.replace(/^filter\./i, '').replace(/\.[^.]*$/, '')));
  if ([...nombres].some((n) => n.includes('='))) throw new ErrorCopia('El repositorio declara un filtro de Git con un nombre que no se puede desactivar: no se crea la copia. Construye en tu carpeta: fragua run --sin-copia.');
  return [...nombres].flatMap((n) => ['smudge=', 'clean=', 'process=', 'required=false'].flatMap((v) => ['-c', `filter.${n}.${v}`]));
}

/** Las copias y ramas en uso del repositorio. @param {string} cwd @returns {{ dir: string, rama: string|null }[]} */
export function arboles(cwd) {
  return git(cwd, ['worktree', 'list', '--porcelain']).texto.split(/\r?\n\r?\n/).filter(Boolean).map((b) => ({
    dir: /^worktree (.*)$/m.exec(b)?.[1] ?? '', rama: /^branch refs\/heads\/(.*)$/m.exec(b)?.[1] ?? null,
  }));
}
