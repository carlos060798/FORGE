// @ts-check
/**
 * cli/comandos/medidas.js — `fragua medidas` (E6-05): cuatro medidas sacadas de los registros que el proyecto ya tiene.
 *
 * Solo lee `.sdd/events.jsonl` y, para los criterios, la especificación activa y las pruebas. No ejecuta nada, no escribe, no
 * llama a ningún modelo y no envía nada (sin telemetría). Lo que no está anotado se dice «sin medir», nunca se supone.
 *
 * Salida: 0 · 1 `.sdd/estado.json` ilegible (E1-08) · 2 uso incorrecto o registro que no se pudo leer.
 */

import * as path from 'node:path';
import { leerEventosDe } from '../../core/mantenimiento.js';
import { matrizDelProyecto } from '../../core/evidencia/criterios.js';
import { ErrorEstadoIlegible, leerEstadoProyecto } from '../../core/state-store.js';

export const USO = `Uso: fragua medidas [--cwd <proyecto>] [--json]

Enseña, desde los registros locales del proyecto: cuánto pasó hasta la primera evidencia (una ejecución de pruebas en verde),
cuánto se tardó en recuperar cada pausa, cuántos criterios de la especificación activa tienen una prueba que los cita y en
cuántas verificaciones posteriores a dar tareas por completadas el proyecto falló (posibles falsos éxitos).
No ejecuta nada, no escribe y no envía nada.`;

const LIMITE = 'Salen de registros locales sin firma línea a línea (quien tenga el proyecto puede editarlos); son de este proyecto, no una media. No se envía nada a ningún sitio.';

/** ¿El suceso es una ejecución de pruebas en verde? @param {any} e */
const esVerde = (e) => (e.type === 'ciclo:ejecucion' && e.payload?.categoria === 'pass' && e.payload?.exitCode === 0)
  || (e.type === 'verificar:resultado' && e.payload?.veredicto === 'pasa');

/** @param {number[]} l */
const mediana = (l) => {
  if (l.length === 0) return null;
  const o = [...l].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : Math.round((o[m - 1] + o[m]) / 2);
};

/**
 * Puro: las medidas que salen del registro de sucesos. `null` es «no hay con qué medirlo».
 * @param {unknown[]} sucesos en el orden en que se anotaron
 */
export function calcularMedidas(sucesos) {
  const lista = /** @type {any[]} */ (sucesos).filter((e) => e && typeof e.type === 'string' && !Number.isNaN(Date.parse(e.ts)));
  const verde = lista.find(esVerde);
  const primeraEvidencia = verde
    ? { desde: String(lista[0].ts), hasta: String(verde.ts), ms: Math.max(0, Date.parse(verde.ts) - Date.parse(lista[0].ts)) }
    : null;

  /** @type {Map<string, number>} pausa abierta de cada tarea */ const abiertas = new Map();
  /** @type {number[]} */ const recuperadas = [];
  let completadas = 0;
  let tras = 0;
  let fallidas = 0;
  for (const e of lista) {
    const tarea = typeof e.taskId === 'string' ? e.taskId : null;
    if (e.type === 'task_paused' && tarea && !abiertas.has(tarea)) abiertas.set(tarea, Date.parse(e.ts));
    else if (e.type === 'task_completed') {
      completadas++;
      const inicio = tarea ? abiertas.get(tarea) : undefined;
      if (tarea && inicio !== undefined) { recuperadas.push(Math.max(0, Date.parse(e.ts) - inicio)); abiertas.delete(tarea); }
    } else if (e.type === 'verificar:resultado' && completadas > 0 && ['pasa', 'falla'].includes(e.payload?.veredicto)) {
      tras++;
      if (e.payload.veredicto === 'falla') fallidas++;
    }
  }
  const total = recuperadas.length + abiertas.size;
  return {
    primeraEvidencia,
    pausas: lista.length === 0 ? null : { total, recuperadas: recuperadas.length, sinRecuperar: abiertas.size, medianaMs: mediana(recuperadas) },
    falsosExitos: tras === 0 ? null : { verificacionesTrasCompletar: tras, fallidas },
  };
}

/** @param {number} ms */
function duracion(ms) {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return [h > 0 ? `${h} h` : '', h > 0 || m > 0 ? `${m} min` : '', `${total % 60} s`].filter(Boolean).join(' ');
}

/** @param {ReturnType<typeof calcularMedidas> & { criterios: { especificacion: string, conPrueba: number, total: number } | null }} m */
function texto(m) {
  const p = m.pausas;
  return [
    m.primeraEvidencia
      ? `Tiempo hasta la primera evidencia: ${duracion(m.primeraEvidencia.ms)} (desde el primer registro de Fragua; no cuenta lo anterior).`
      : 'Tiempo hasta la primera evidencia: sin medir (no hay ninguna ejecución de pruebas en verde anotada).',
    !p ? 'Recuperación tras una pausa: sin medir (no hay registro de trabajo).'
      : p.total === 0 ? 'Pausas: ninguna anotada.'
        : `Pausas: ${p.total}; recuperadas ${p.recuperadas}${p.medianaMs === null ? '' : ` (mediana ${duracion(p.medianaMs)})`}; sin recuperar ${p.sinRecuperar}.`,
    m.criterios
      ? `Criterios con prueba citada: ${m.criterios.conPrueba} de ${m.criterios.total} (especificación ${m.criterios.especificacion}). Citar el criterio no demuestra que la prueba lo compruebe.`
      : 'Criterios con prueba: sin medir (no hay especificación activa con criterios CA-xxx-yy).',
    m.falsosExitos
      ? `Posibles falsos éxitos: ${m.falsosExitos.fallidas} de ${m.falsosExitos.verificacionesTrasCompletar} verificaciones del proyecto posteriores a completar tareas fallaron. Es una señal: el fallo puede venir de un cambio posterior.`
      : 'Falsos éxitos: sin medir (no hay ninguna verificación del proyecto posterior a una tarea completada: fragua verificar).',
    '',
    LIMITE,
  ].join('\n');
}

/**
 * @param {string[]} argv
 * @param {{ cwd?: string, escribir?: (texto: string) => void }} [ctx]
 * @returns {number} código de salida
 */
export function cmdMedidas(argv, ctx = {}) {
  const escribir = ctx.escribir ?? ((/** @type {string} */ t) => console.log(t));
  let cwd = ctx.cwd ?? process.cwd();
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { escribir(USO); return 0; }
    if (a === '--json') json = true;
    else if (a === '--cwd' && argv[i + 1] && !argv[i + 1].startsWith('--')) cwd = argv[++i];
    else { escribir(`Opción desconocida o sin valor: ${a}\n${USO}`); return 2; }
  }
  const raiz = path.resolve(cwd);
  try {
    // E1-08: con un estado ilegible no se sabe cuál es la especificación activa; se dice y no se mide a medias
    leerEstadoProyecto(raiz);
    const matriz = matrizDelProyecto(raiz);
    const criterios = matriz.ok === true && matriz.matriz.criterios.length > 0
      ? { especificacion: matriz.spec, conPrueba: matriz.matriz.conPrueba.length, total: matriz.matriz.criterios.length }
      : null;
    const m = { ...calcularMedidas(leerEventosDe(raiz)), criterios };
    escribir(json ? JSON.stringify(m, null, 2) : texto(m));
    return 0;
  } catch (e) {
    if (e instanceof ErrorEstadoIlegible) {
      escribir(json ? JSON.stringify({ ok: false, motivo: e.message }) : `✗ ${e.message}`);
      return 1;
    }
    escribir(`No se pudieron leer los registros: ${e instanceof Error ? e.message.slice(0, 200) : 'error desconocido'}`);
    return 2;
  }
}
