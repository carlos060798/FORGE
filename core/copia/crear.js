// @ts-check
/**
 * copia/crear.js — Crear, guardar y retirar la copia de trabajo en la que construye Fragua (ADR-100).
 *
 * La copia es un `git worktree` en una rama propia, fuera del proyecto. Todo lo que no se puede hacer bien se dice y no se crea:
 * nunca se construye en la carpeta de la persona cuando pidió una copia. Solo se borra lo que tiene ficha sellada, y al
 * borrar no se siguen enlaces ni uniones.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { adquirir, duenoDelCandado } from '../ciclo/candado.js';
import { esVetada } from '../ciclo/protocolo-archivos.js';
import { PERFILES } from '../enrutador/perfiles.js';
import { eliminarCopia } from '../sandbox/staging.js';
import { recorrer } from '../versiones/alcance.js';
import { cambiosDesde, tieneRepositorio } from '../verificar/cambios.js';
import { anotarInicio, cambiosDeLaCopia, conClaves } from './cambios.js';
import { arboles, dato, git, lista, sinFiltros } from './git.js';
import { ErrorCopia, PREFIJO_RAMA, borrarNota, carpetaDe, carpetaDeCopias, codigoDe, copiaActiva, dirDe, escribirFicha, escribirNota, leerFicha, mismaCarpeta } from './raiz.js';

/** Las carpetas de cada herramienta de código («.claude», «.codex»…): protegidas para el modelo, pero no son claves. */
const DE_HERRAMIENTAS = new Set(Object.values(PERFILES).flatMap((p) => [p.copiaDelGuardian, p.comandos.carpeta, p.agentes.carpeta, p.skills.proyecto])
  .flatMap((r) => (typeof r === 'string' && r.startsWith('.') ? [r.split('/')[0].toLowerCase()] : [])));

/** @typedef {import('./raiz.js').Copia} Copia */
/** @typedef {import('./raiz.js').Ficha} Ficha */

const EN_TU_CARPETA = 'O construye en tu carpeta, como siempre: fragua run --sin-copia.';
const no = (/** @type {string} */ que, /** @type {string} */ hacer = '') => new ErrorCopia(`No se puede construir en una copia: ${que}\n  No se ha cambiado nada. ${hacer === '' ? '' : `Qué hacer: ${hacer} `}${EN_TU_CARPETA}`);
const candadoDe = (/** @type {string} */ proyecto) => path.join(proyecto, '.sdd', 'motor', 'copia.lock');

/** Lo que cambia la copia se hace de uno en uno. @param {string} proyecto */
export const bloquearCopia = (proyecto) => adquirir(candadoDe(proyecto), 'La copia de trabajo de este proyecto');

/** ¿Se puede? Solo mira. @param {string} proyecto */
function comprobarRepositorio(proyecto) {
  if (!tieneRepositorio(proyecto)) throw no('esta carpeta no está en un repositorio de Git, que es lo que hace la copia.', 'crea uno y guarda un primer commit (git init, git add, git commit).');
  const raiz = dato(proyecto, ['rev-parse', '--show-toplevel']);
  if (raiz === null) throw no(`Git no puede leer el repositorio (${git(proyecto, ['rev-parse', '--show-toplevel']).error}).`);
  const base = dato(proyecto, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']);
  if (base === null) throw no('el repositorio todavía no tiene ningún commit del que partir.', 'guarda el primero (git add y git commit).');
  if (dato(proyecto, ['rev-parse', '--show-superproject-working-tree'])) throw no('este proyecto es un submódulo de otro repositorio, y Git no copia bien los submódulos.');
  const prefijo = (dato(proyecto, ['rev-parse', '--show-prefix']) ?? '').replace(/\/$/, '');
  const arbol = lista(proyecto, ['ls-tree', '-r', '-z', 'HEAD']).map((l) => { const i = l.indexOf('\t'); return { modo: l.slice(0, 6), ruta: l.slice(i + 1) }; });
  if (arbol.length === 0) throw no('en esta carpeta no hay ningún archivo guardado en Git: la copia saldría vacía.', 'guarda tu proyecto en un commit (git add y git commit).');
  const submodulos = arbol.filter((a) => a.modo === '160000').map((a) => a.ruta);
  if (submodulos.length > 0) throw no(`el proyecto tiene submódulos (${submodulos.slice(0, 3).join(', ')}) y en la copia estarían vacíos.`);
  const comun = dato(proyecto, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (comun === null) throw no('hace falta Git 2.31 o posterior.', 'actualiza Git.');
  return { base, prefijo, arbol, repositorio: path.resolve(comun) };
}

/** Lo que la persona tiene sin guardar en un commit: no va a la copia. @param {string} proyecto @returns {Promise<string[]>} */
export async function sinConfirmar(proyecto) {
  const r = await cambiosDesde(proyecto, 'HEAD');
  if (r.ok === false) throw no(r.error);
  return [...new Set([...r.archivos, ...r.nuevos, ...r.borrados, ...r.demasiadoGrandes])].filter((ruta) => !esVetada(ruta)).sort();
}

/** Lo que está en la carpeta y la copia no tiene: solo nombres. @param {string} proyecto */
export const loQueFalta = (proyecto) => recorrer(proyecto).omitidos.filter((o) => ['entorno', 'secreto', 'datos', 'ignorado'].includes(o.clase)).map((o) => o.ruta);

/**
 * Crea la copia en una rama nueva desde el último commit. Si algo falla, no deja nada.
 * @param {string} proyecto @returns {Copia}
 */
export function crearCopiaDeTrabajo(proyecto) {
  const raiz = path.resolve(proyecto);
  const soltar = bloquearCopia(raiz);
  try {
    if (copiaActiva(raiz) !== null) throw new ErrorCopia('Ya hay una copia de trabajo de este proyecto. Mírala con: fragua copia');
    const { base, prefijo, arbol, repositorio } = comprobarRepositorio(raiz);
    const copias = carpetaDeCopias();
    fs.mkdirSync(copias, { recursive: true, mode: 0o700 });
    if (!path.relative(fs.realpathSync(raiz), fs.realpathSync(copias)).startsWith('..') && path.parse(raiz).root === path.parse(copias).root) throw no('la carpeta de datos de Fragua (FRAGUA_HOME) está dentro del proyecto.', 'cámbiala a una de fuera.');
    const id = randomBytes(4).toString('hex');
    const rama = `${PREFIJO_RAMA}${id}`;
    const secreta = (/** @type {string} */ r) => esVetada(r) && !r.toLowerCase().split('/').some((s) => s === '.sdd' || s === 'node_modules' || s.startsWith('.git') || DE_HERRAMIENTAS.has(s));
    const quitados = arbol.filter((a) => secreta(a.ruta)).map((a) => a.ruta);
    /** @type {Ficha} */
    const ficha = { v: 1, id, proyecto: raiz, rama, base, repositorio, prefijo, creada: new Date().toISOString(), quitados, deGit: [] };
    // La ficha va antes: si esto se corta, `fragua copia limpiar` sabe qué borrar
    fs.mkdirSync(carpetaDe(id), { mode: 0o700 });
    escribirFicha(ficha);
    try {
      const r = git(raiz, [...sinFiltros(raiz), 'worktree', 'add', '--no-track', '-b', rama, dirDe(id), base], { minutos: 10 });
      if (!r.ok) throw no(`Git no pudo crearla (${r.error}).`);
      const codigo = codigoDe(ficha);
      const faltan = arbol.filter((a) => { try { fs.lstatSync(path.join(codigo, a.ruta)); return false; } catch { return true; } });
      if (faltan.length > 0) throw no(`Git no puso todos los archivos en ella (falta ${faltan[0].ruta}${faltan.length > 1 ? ` y ${faltan.length - 1} más` : ''}).`);
      if (quitados.length > 0) {
        git(codigo, [...sinFiltros(codigo), 'update-index', '-z', '--skip-worktree', '--stdin'], { entrada: `${quitados.join('\0')}\0` });
        for (const q of quitados) fs.rmSync(path.join(codigo, q), { force: true });
      }
      const omitidos = recorrer(codigo).omitidos.map((o) => o.ruta);
      ficha.deGit = arbol.map((a) => a.ruta).filter((ruta) => omitidos.some((o) => o === ruta || ruta.startsWith(`${o}/`)));
      escribirFicha(ficha);
      anotarInicio(id, codigo);
      escribirNota(raiz, id, 'activa');
      return { ficha, fase: 'activa', dir: dirDe(id), codigo, entera: true };
    } catch (e) {
      quitar(ficha);
      throw e;
    }
  } finally { soltar(); }
}

/**
 * Guarda en la rama de la copia lo que haya cambiado. No toca la rama de la persona, no ejecuta ganchos y no sube nada.
 * @param {Copia} c @param {string} mensaje
 * @returns {{ ok: true, commit: string, fuera: string[] } | { ok: false, motivo: string }}  `fuera`: con algo que parece una clave
 */
export function guardarEnLaRama(c, mensaje) {
  const { codigo, ficha } = c;
  const ref = `refs/heads/${ficha.rama}`;
  if (dato(codigo, ['symbolic-ref', '--quiet', 'HEAD']) !== ref) return { ok: false, motivo: `la copia ya no está en su rama (${ficha.rama}): alguien la cambió con Git` };
  const padre = dato(codigo, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
  if (padre === null) return { ok: false, motivo: `no se encuentra la rama ${ficha.rama}` };
  const { cambios } = cambiosDeLaCopia(c);
  const fuera = conClaves(c, cambios);
  // Lo que volvió a su contenido inicial también se guarda: la rama debe decir lo que hay
  const enRama = lista(codigo, ['diff-tree', '-r', '-z', '--name-only', '--no-renames', '--relative', ficha.base, padre]);
  // También `write-tree`: al guardar el índice, Git relee con sus filtros lo que se escribió en el mismo instante que él
  const limpio = sinFiltros(codigo);
  const rutas = [...new Set([...cambios.map((k) => k.ruta), ...enRama])].filter((r) => !fuera.includes(r) && !esVetada(r));
  if (rutas.length > 0) {
    const r = git(codigo, [...limpio, 'update-index', '-z', '--add', '--remove', '--stdin'], { entrada: `${rutas.join('\0')}\0` });
    if (!r.ok) return { ok: false, motivo: r.error };
  }
  const arbol = dato(codigo, [...limpio, 'write-tree']);
  if (arbol === null) return { ok: false, motivo: 'Git no pudo escribir el contenido' };
  if (arbol === dato(codigo, ['rev-parse', `${padre}^{tree}`])) return { ok: true, commit: padre, fuera };
  const nuevo = git(codigo, ['commit-tree', arbol, '-p', padre], { entrada: `${mensaje}\n` });
  const commit = nuevo.texto.trim();
  if (!nuevo.ok || !git(codigo, ['update-ref', '-m', 'fragua', ref, commit, padre]).ok) return { ok: false, motivo: nuevo.error || 'la rama cambió mientras se guardaba' };
  return { ok: true, commit, fuera };
}

/** El último commit de la rama de la copia, o null. @param {Ficha} f */
export const puntaDeLaRama = (f) => (fs.existsSync(f.repositorio) ? dato(f.repositorio, ['rev-parse', '--verify', '--quiet', `refs/heads/${f.rama}`]) : null);

/**
 * Borra una copia que creó Fragua: carpeta, registro en Git y rama. No sigue enlaces y no toca otros worktrees.
 * @param {Ficha} f @returns {{ ok: boolean, ramaQueda: boolean }}
 */
function quitar(f) {
  const carpeta = carpetaDe(f.id);
  try { if (!fs.lstatSync(carpeta).isDirectory()) return { ok: false, ramaQueda: true }; } catch { return { ok: true, ramaQueda: false }; }
  const dir = dirDe(f.id);
  let hay = null;
  try { hay = fs.lstatSync(dir); } catch { /* no llegó a crearse, o ya se borró */ }
  // El nombre completo se pide antes de borrar: con uno corto de Windows (RUNNER~1), Git guarda el otro y la rama se quedaba
  let entero = dir;
  try { if (!hay?.isSymbolicLink()) entero = fs.realpathSync.native(dir); } catch { /* ya no está */ }
  if (hay?.isSymbolicLink()) fs.unlinkSync(dir);
  else if (hay && !eliminarCopia(dir)) return { ok: false, ramaQueda: true };
  let ramaQueda = false;
  if (fs.existsSync(f.repositorio)) {
    const igual = (/** @type {string} */ d) => [dir, entero].some((x) => path.resolve(d).toLowerCase() === path.resolve(x).toLowerCase()) || mismaCarpeta(d, dir);
    const suyo = arboles(f.repositorio).find((a) => a.rama === f.rama && igual(a.dir)) ?? arboles(f.repositorio).find((a) => igual(a.dir));
    if (suyo) git(f.repositorio, ['worktree', 'remove', '--force', suyo.dir]);
    const punta = puntaDeLaRama(f);
    ramaQueda = punta !== null && (arboles(f.repositorio).some((a) => a.rama === f.rama) || !git(f.repositorio, ['update-ref', '-d', `refs/heads/${f.rama}`, punta]).ok);
  }
  return { ok: eliminarCopia(carpeta), ramaQueda };
}

/**
 * Retira la copia del proyecto. La nota cambia antes a «retirando»: si se corta aquí, nadie toma una copia medio borrada por
 * una en la que faltan archivos.
 * @param {Copia} c
 */
export function retirarCopia(c) {
  escribirNota(c.ficha.proyecto, c.ficha.id, 'retirando');
  const r = quitar(c.ficha);
  if (r.ok) borrarNota(c.ficha.proyecto);
  return r;
}

/**
 * Las copias que ya no usa ningún proyecto. Las que no tienen ficha válida solo se nombran: no se sabe de quién son.
 * @returns {{ suyas: { ficha: Ficha, porque: string }[], ajenas: string[] }}
 */
export function copiasHuerfanas() {
  /** @type {{ ficha: Ficha, porque: string }[]} */ const suyas = [];
  /** @type {string[]} */ const ajenas = [];
  let nombres = [];
  try { nombres = fs.readdirSync(carpetaDeCopias()); } catch { return { suyas, ajenas }; }
  for (const id of nombres.sort()) {
    const ficha = leerFicha(id);
    if (ficha === null) { ajenas.push(path.join(carpetaDeCopias(), id)); continue; }
    if (!fs.existsSync(ficha.proyecto)) { suyas.push({ ficha, porque: 'su proyecto ya no está en esa carpeta' }); continue; }
    if (duenoDelCandado(candadoDe(ficha.proyecto))) continue;   // otro proceso la está creando o borrando
    let enUso = null;
    try { enUso = copiaActiva(ficha.proyecto)?.ficha.id ?? null; } catch { /* la nota no vale: esta copia no la usa nadie */ }
    if (enUso !== id) suyas.push({ ficha, porque: 'su proyecto ya no la usa' });
  }
  return { suyas, ajenas };
}

/** Borra una huérfana. @param {Ficha} f */
export const borrarHuerfana = (f) => quitar(f);
