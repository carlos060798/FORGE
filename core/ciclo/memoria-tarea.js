// @ts-check
/**
 * memoria-tarea.js — Memoria que deja el ciclo al cerrar una tarea con éxito (spec 2026-12-06, CA-005; ADR-77)
 *
 * Una entrada por archivo tocado en `.sdd/memoria/indice.jsonl`, con `origen: 'ciclo'`, la tarea y un texto
 * DETERMINISTA: «tocado por la tarea <id>: <descripción de la tarea recortada>». No llama a ningún modelo (la función
 * no recibe ninguna vía para hacerlo), así que no cuesta nada, no entra en el libro de gasto y no escribe en `.sdd/` texto
 * producido por una llamada a un modelo del propio ciclo (constitución). Antes se pedía un resumen por archivo con solo la descripción
 * y las rutas: era texto inventado (auditoría 2026-12-05, C0-05; decisión D4). Esto dice solo lo que se sabe: qué archivo
 * tocó qué tarea. La descripción se redacta (sin secretos) y se recorta; quien lo relee la trata como dato no confiable
 * (memoria-consulta.js).
 * Nunca lanza ni cambia el resultado de la tarea. No se repite: si el índice ya tiene entradas del ciclo para esta
 * tarea y sesión, no se escribe. Se apaga con `motor.memoria_en_prompt: no`.
 */

import { closeSync, constants, fstatSync, lstatSync, openSync, writeSync } from 'node:fs';
import { crearDirectorio, ErrorEnlace, verificarRuta } from '../escritura-segura.js';
import { join } from 'node:path';
import { cargarIndice } from '../../guardian/shared/memoria-consulta.js';
import { POR_DEFECTO } from './config.js';
import { redactar } from './redactar.js';
import { raizDeSdd } from '../copia/raiz.js';

export const RESUMEN_MEMORIA_MAX = 400;
const MAX_ARCHIVOS = 50;

/** @param {string} texto */
function recortar(texto) {
  let t = redactar(String(texto)).replace(/\s+/g, ' ').trim();
  while (Buffer.byteLength(t, 'utf8') > RESUMEN_MEMORIA_MAX) t = t.slice(0, Math.max(0, t.length - 16));
  return t;
}

/**
 * @param {any} estado  estado final del ciclo
 * @param {{ config: any, log: { append: Function } }} deps
 * @param {{ ahora?: number }} [opciones]
 * @returns {Promise<{ escritas: number, motivo?: string }>}
 */
export async function registrarMemoriaDeTarea(estado, deps, { ahora = Date.now() } = {}) {
  const nada = (/** @type {string} */ motivo) => ({ escritas: 0, motivo });
  try {
    if (estado?.resultado !== 'exito') return nada('sin_exito');
    if ((deps.config.motor?.memoria_en_prompt ?? POR_DEFECTO.motor.memoria_en_prompt) !== 'si') return nada('apagada');
    const rutas = [...new Set((estado.implementacion?.archivos ?? []).map((/** @type {any} */ a) => String(a.ruta)))].slice(0, MAX_ARCHIVOS);
    if (rutas.length === 0) return nada('sin_archivos');
    const raiz = raizDeSdd(estado.cwd);
    if (cargarIndice(raiz).some((e) => e.origen === 'ciclo' && e.tarea === estado.taskId && e.sesion === estado.runId)) return nada('ya_escrita');

    const descripcion = String(estado.tarea?.descripcion ?? '').replace(/\s+/g, ' ').trim();
    const resumen = recortar(descripcion ? `tocado por la tarea ${estado.taskId}: ${descripcion}` : `tocado por la tarea ${estado.taskId}`);
    const fecha = new Date(ahora).toISOString();
    const lineas = rutas.map((archivo) => JSON.stringify({ ts: ahora, fecha, agente: String(estado.tarea?.agente ?? ''), archivo, resumen, bytes: Buffer.byteLength(resumen, 'utf8'), origen: 'ciclo', tarea: estado.taskId, sesion: estado.runId }));
    const dir = join(raiz, '.sdd', 'memoria');
    // Confinado al proyecto: un repositorio ajeno puede versionar aquí un enlace hacia un archivo de la persona (revisión 2026-12-05)
    crearDirectorio(raiz, dir);
    const archivo = verificarRuta(raiz, join(dir, 'indice.jsonl'));
    const st = (() => { try { return lstatSync(archivo); } catch { return null; } })();
    if (st !== null && (st.isSymbolicLink() || !st.isFile())) throw new ErrorEnlace(archivo, 'indice.jsonl no es un archivo normal; no se escribe');
    // Un enlace DURO hacia un archivo de fuera no se distingue por el nombre: se mira el archivo ya abierto (verificación 2026-12-05, N5)
    if (st !== null && st.nlink > 1) throw new ErrorEnlace(archivo, 'indice.jsonl tiene más de un enlace; no se escribe');
    const fd = openSync(archivo, constants.O_APPEND | constants.O_CREAT | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0), 0o644);
    try {
      if (fstatSync(fd).nlink > 1) throw new ErrorEnlace(archivo, 'indice.jsonl tiene más de un enlace; no se escribe');
      writeSync(fd, lineas.join('\n') + '\n', null, 'utf8');
    } finally { closeSync(fd); }
    deps.log.append('ciclo:memoria', { archivos: lineas.length }, { taskId: estado.taskId });
    return { escritas: lineas.length };
  } catch {
    return nada('error');
  }
}
