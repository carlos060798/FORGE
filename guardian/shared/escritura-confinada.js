/**
 * escritura-confinada.js — escribir en el proyecto sin salir de él por una unión o un enlace.
 *
 * Verificación de cierre 2026-12-05, V2-4 y tanda 3: los hooks del guardián y de la memoria escriben dentro de `.sdd/`
 * (índice y notas de memoria, observabilidad, ADR). Un repositorio ajeno puede versionar ahí un enlace simbólico (o, en Windows, una
 * unión de directorio) hacia una carpeta o un archivo de la persona, o un enlace duro hacia un archivo de fuera, y un `appendFileSync`
 * escribiría a través de él. Cada función de aquí mira CADA tramo de la ruta con `lstat` (desde la raíz del proyecto, que no se mira) y
 * rechaza uniones y enlaces, lo que no sea carpeta o archivo normal, y un archivo con más de un enlace. Al abrir añade `O_NOFOLLOW` (donde
 * el sistema lo tenga: no en Windows) y vuelve a mirar el número de enlaces con el archivo ya abierto; el truncado de `escribir` va
 * DESPUÉS de esa comprobación, no con `O_TRUNC`, que ya habría vaciado el archivo de fuera.
 *
 * Es una comprobación previa, no un candado: quien pueda cambiar esas rutas entre la comprobación y la escritura no queda cubierto.
 * Sin dependencias fuera de `node:*` (se copia tal cual a `.fragua/guardian/shared/` y a `.claude/hooks/shared/`). Nunca lanza.
 */
import { closeSync, constants, fstatSync, ftruncateSync, lstatSync, mkdirSync, openSync, writeSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

/**
 * @typedef {{ ok: boolean, existe: boolean, motivo: string }} Comprobacion
 *   `motivo` vacío si `ok`; si no, `enlace_en_el_camino`, `no_es_archivo_normal`, `varios_enlaces`, `fuera_del_proyecto` o `no_se_puede_comprobar`.
 */

/**
 * ¿Se puede escribir en `ruta` sin salir de `raiz` por un enlace? No crea nada.
 * @param {string} raiz  raíz del proyecto (no se mira: puede estar en una carpeta con enlaces)
 * @param {string} ruta  archivo o carpeta de destino, dentro de `raiz`
 * @param {{ carpeta?: boolean }} [opc]  `carpeta`: el destino debe ser una carpeta (si existe)
 * @returns {Comprobacion}
 */
export function comprobarRutaConfinada(raiz, ruta, { carpeta = false } = {}) {
  const base = resolve(raiz);
  const destino = resolve(ruta);
  const rel = relative(base, destino);
  if (rel === '' ) return { ok: true, existe: true, motivo: '' };
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return { ok: false, existe: false, motivo: 'fuera_del_proyecto' };
  const tramos = rel.split(sep).filter(Boolean);
  let actual = base;
  for (let i = 0; i < tramos.length; i++) {
    actual = join(actual, tramos[i]);
    const ultimo = i === tramos.length - 1;
    /** @type {import('node:fs').Stats} */ let st;
    try { st = lstatSync(actual); } catch (e) {
      const c = /** @type {any} */ (e)?.code;
      // Lo que falta lo crearemos nosotros, dentro de una carpeta ya comprobada
      if (c === 'ENOENT' || c === 'ENOTDIR') return { ok: true, existe: false, motivo: '' };
      return { ok: false, existe: false, motivo: 'no_se_puede_comprobar' };
    }
    if (st.isSymbolicLink()) return { ok: false, existe: false, motivo: 'enlace_en_el_camino' };
    const debeSerCarpeta = !ultimo || carpeta;
    if (debeSerCarpeta ? !st.isDirectory() : !st.isFile()) return { ok: false, existe: false, motivo: 'no_es_archivo_normal' };
    if (ultimo && !carpeta && st.nlink > 1) return { ok: false, existe: true, motivo: 'varios_enlaces' };
  }
  return { ok: true, existe: true, motivo: '' };
}

/**
 * Crea la carpeta (y las que falten) solo si ningún tramo existente es un enlace o una unión.
 * @param {string} raiz @param {string} dir
 * @returns {{ ok: boolean, motivo: string }}
 */
export function crearCarpetaConfinada(raiz, dir) {
  try {
    const antes = comprobarRutaConfinada(raiz, dir, { carpeta: true });
    if (!antes.ok) return { ok: false, motivo: antes.motivo };
    if (!antes.existe) {
      mkdirSync(dir, { recursive: true });
      const despues = comprobarRutaConfinada(raiz, dir, { carpeta: true });   // por si cambió mientras se creaba
      if (!despues.ok) return { ok: false, motivo: despues.motivo };
    }
    return { ok: true, motivo: '' };
  } catch {
    return { ok: false, motivo: 'error' };
  }
}

/**
 * Abre `archivo` sin seguir enlaces y comprueba el número de enlaces con el archivo ya abierto. Quien llama cierra el descriptor.
 * @param {string} raiz @param {string} archivo @param {number} banderas  las de apertura, sin `O_NOFOLLOW`
 * @returns {{ ok: boolean, fd: number, motivo: string }}
 */
function abrirConfinado(raiz, archivo, banderas) {
  const c = crearCarpetaConfinada(raiz, resolve(archivo, '..'));
  if (!c.ok) return { ok: false, fd: -1, motivo: c.motivo };
  const r = comprobarRutaConfinada(raiz, archivo);
  if (!r.ok) return { ok: false, fd: -1, motivo: r.motivo };
  const fd = openSync(archivo, banderas | constants.O_CREAT | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0), 0o644);
  if (fstatSync(fd).nlink > 1) { closeSync(fd); return { ok: false, fd: -1, motivo: 'varios_enlaces' }; }
  return { ok: true, fd, motivo: '' };
}

/**
 * Añade `texto` al final de `archivo` (lo crea, con sus carpetas, si no existe). Nunca lanza.
 * @param {string} raiz @param {string} archivo @param {string} texto
 * @returns {{ ok: boolean, motivo: string }}
 */
export function anadirConfinado(raiz, archivo, texto) {
  try {
    const a = abrirConfinado(raiz, archivo, constants.O_APPEND);
    if (!a.ok) return { ok: false, motivo: a.motivo };
    try { writeSync(a.fd, texto, null, 'utf8'); } finally { closeSync(a.fd); }
    return { ok: true, motivo: '' };
  } catch {
    return { ok: false, motivo: 'error' };
  }
}

/**
 * Sustituye el contenido de `archivo` por `texto` (lo crea, con sus carpetas, si no existe). Nunca lanza. No usa `O_TRUNC`: el archivo se
 * vacía solo cuando ya se sabe que no tiene más de un enlace.
 * @param {string} raiz @param {string} archivo @param {string} texto
 * @returns {{ ok: boolean, motivo: string }}
 */
export function escribirConfinado(raiz, archivo, texto) {
  try {
    const a = abrirConfinado(raiz, archivo, 0);
    if (!a.ok) return { ok: false, motivo: a.motivo };
    try { ftruncateSync(a.fd, 0); writeSync(a.fd, texto, null, 'utf8'); } finally { closeSync(a.fd); }
    return { ok: true, motivo: '' };
  } catch {
    return { ok: false, motivo: 'error' };
  }
}

/** Texto para el aviso de stderr de un hook que se salta una escritura. @param {string} motivo */
export function explicarMotivo(motivo) {
  switch (motivo) {
    case 'enlace_en_el_camino': return 'hay un enlace o una unión en el camino';
    case 'varios_enlaces': return 'el archivo tiene más de un enlace';
    case 'no_es_archivo_normal': return 'no es un archivo o una carpeta normal';
    case 'fuera_del_proyecto': return 'queda fuera del proyecto';
    default: return `no se pudo comprobar la ruta (${motivo})`;
  }
}

/**
 * Deja constancia en stderr de que se salta una escritura. No lanza.
 * @param {string} origen  p. ej. `agent-memory`  @param {string} que  qué se iba a escribir  @param {string} motivo
 */
export function avisarEscrituraOmitida(origen, que, motivo) {
  try { process.stderr.write(`⚠️  [${origen}] No se escribe ${que}: ${explicarMotivo(motivo)}.\n`); } catch { /* sin stderr */ }
}
