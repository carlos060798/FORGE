// @ts-check
/**
 * interrumpida.js — ¿Quedó la construcción a medias? (spec 2026-12-29-retomar-y-aportar-datos, RF-001)
 *
 * Un corte (proceso matado, equipo apagado) no avisa: lo único que queda es una tarea empezada sin cerrar y un candado sin
 * dueño. Aquí se decide una sola vez, para `status`, `doctor`, `run` y `resume`, si hay una sesión viva, si hay tareas cortadas
 * y si una sesión cortada dejó restos; y se devuelven los archivos a como estaban antes de la tarea, aunque la tocaran varias
 * sesiones. Mirar no cambia nada.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { EventLog } from '../event-log.js';
import { EXPLICACIONES } from '../lenguaje-claro.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { leerEstadoProyecto } from '../state-store.js';
import { cargarTareas, tareasCerradas } from '../tareas.js';
import { duenoDelCandado } from './candado.js';
import { GuardadorArchivos } from './checkpoint-archivos.js';
import { dirMotorBase, dirRespaldo, sesionActual } from './sesion.js';
import { canonica } from './protocolo-archivos.js';
import { Respaldo } from './respaldo.js';
import { copiaActiva, raizDeCodigo } from '../copia/raiz.js';

/** Dónde trabajó una sesión: la copia de trabajo con ese identificador. Sin este archivo, en la carpeta de la persona. */
export const ARCHIVO_DE_SITIO = 'copia.txt';

/** @param {string} cwd @param {string} runId @returns {string} '' si fue en la carpeta de la persona */
const sitioDe = (cwd, runId) => { try { return fs.readFileSync(path.join(dirMotorBase(cwd), runId, ARCHIVO_DE_SITIO), 'utf8').trim(); } catch { return ''; } };

/**
 * ¿Trabajó esa sesión donde se trabaja ahora? Lo que respaldó otra es de otra carpeta: no se devuelve aquí.
 * @param {string} cwd @param {string} runId
 */
export const mismoSitio = (cwd, runId) => sitioDe(cwd, runId) === (copiaActiva(cwd)?.ficha.id ?? '');

/** Marca, junto al respaldo, de que sus archivos ya se devolvieron: no se vuelven a contar como restos. */
const MARCA_RESTAURADO = 'restaurado.json';
const TERMINADA_BIEN = ['exito', 'aceptada_por_humano'];

/**
 * @typedef {{ restaurados: string[], borrados: string[], fallidos?: string[], conservados?: { ruta: string, tarea: string }[], ilegibles?: string[] }} Restauracion
 *   `conservados`: los cambió otra tarea después, así que no se tocan; `ilegibles`: sesiones cuyo respaldo no se pudo leer
 */

// ── La sesión vigente ────────────────────────────────────────────────────────

/**
 * La sesión del ciclo, si es de la planificación vigente. Una anterior es de otra especificación: ni sus tareas ni sus puntos de
 * guardado sirven, porque los identificadores de tarea se repiten y la nueva se daría por hecha con lo que construyó la otra.
 * @param {string} cwd @param {Record<string, any>} estado
 */
export function sesionVigente(cwd, estado) {
  const sesion = sesionActual(cwd);
  return sesion && typeof estado?.ciclo_desde === 'string' && !(String(sesion.creada) >= estado.ciclo_desde) ? null : sesion;
}

/**
 * Lo que se sabe de las tareas: las de la lista, las de la sesión, de dónde salieron y cuáles están cerradas a mano.
 * @param {string} cwd @param {Record<string, any>} estado
 */
export function datosDeLaSesion(cwd, estado) {
  const sesion = sesionVigente(cwd, estado);
  const leer = (/** @type {string} */ nombre) => {
    try { return sesion && JSON.parse(fs.readFileSync(path.join(dirMotorBase(cwd), sesion.runId, nombre), 'utf8')); } catch { return null; }
  };
  const lista = /** @type {any[]} */ (cargarTareas(cwd, estado).tareas);
  const tareas = leer('tareas.json');
  const deSesion = /** @type {any[]} */ (Array.isArray(tareas) ? tareas : []);
  // Sin la anotación (sesiones anteriores a ella) no se sabe de dónde salieron: null
  const anotado = leer('tareas-origen.json');
  const origen = /** @type {'lista'|'tasks'|null} */ (anotado?.origen ?? null);
  // Una tarea que se pidió con `--tasks` no está hecha porque la lista ya tuviera cerrada otra con su nombre; si se cerró después, sí
  const yaCerradas = anotado?.cerradas;
  const cerradas = tareasCerradas(cwd, estado, [...lista, ...(origen === 'tasks' ? deSesion.filter((t) => !yaCerradas || yaCerradas.includes(t.id)) : [])]);
  return { sesion, lista, deSesion, origen, cerradas };
}

// ── Sesiones que tocaron una tarea ───────────────────────────────────────────

/**
 * Las sesiones de este ciclo con algo guardado de la tarea, de la más reciente a la más antigua.
 * @param {string} cwd @param {Record<string, any>} estado @param {string} taskId
 * @returns {{ runId: string, dir: string, siguiente: string|null, resultado: string|null, conRespaldo: boolean, restaurada: boolean }[]}
 */
function intentos(cwd, estado, taskId) {
  const desde = estado?.ciclo_desde;
  // El nombre de la sesión lleva su fecha en UTC
  const minimo = typeof desde === 'string' ? `run-${desde.replace(/\D/g, '').slice(0, 14)}` : '';
  let nombres;
  try { nombres = fs.readdirSync(dirMotorBase(cwd), { withFileTypes: true }).filter((d) => d.isDirectory() && /^\w[\w.-]*$/.test(d.name) && d.name >= minimo).map((d) => d.name); } catch { return []; }
  return nombres.sort().reverse().filter((runId) => mismoSitio(cwd, runId)).flatMap((runId) => {
    const dirMotor = path.join(dirMotorBase(cwd), runId);
    const dir = dirRespaldo(dirMotor, taskId);
    const conRespaldo = fs.existsSync(path.join(dir, 'manifiesto.json'));
    const { punto } = new GuardadorArchivos(dirMotor).ultimo(`${runId}:${taskId}`);
    if (!punto && !conRespaldo) return [];
    return [{ runId, dir, siguiente: punto?.siguiente ?? null, resultado: punto ? String(punto.estado.resultado) : null, conRespaldo, restaurada: fs.existsSync(path.join(dir, MARCA_RESTAURADO)) }];
  });
}

/** Una sesión que se cortó en esta tarea y dejó archivos cambiados que nadie ha devuelto. @param {ReturnType<typeof intentos>[number]} i */
const dejoRestos = (i) => i.conRespaldo && !i.restaurada && i.resultado === 'en_curso' && i.siguiente !== null;

/**
 * La sesión anterior que se cortó con esta tarea a medias, o null. Explica por qué unas pruebas «recién escritas» ya pasan: el
 * código de aquel intento sigue en el proyecto.
 * @param {string} cwd @param {Record<string, any>} estado @param {string} taskId @returns {string|null}
 */
export function intentoAnteriorCortado(cwd, estado, taskId) {
  try { return intentos(cwd, estado, taskId).slice(1).find(dejoRestos)?.runId ?? null; } catch { return null; }
}

/** Por qué se paró de verdad y qué hacer, cuando el código de un intento cortado hace pasar las pruebas. */
export const TEXTO_INTENTO_ANTERIOR = String(EXPLICACIONES.intento_anterior.tecnico);

// ── Situación ────────────────────────────────────────────────────────────────

/**
 * @typedef {{ viva: { pid: number, ts: number }|null, cortadas: string[], restos: string[], sinEmpezar: string[] }} Situacion
 *   `viva`: otro proceso trabaja ahora mismo; `cortadas`: tareas empezadas que se quedaron a medias; `restos`: tareas ya abortadas
 *   de las que una sesión anterior dejó archivos cambiados; `sinEmpezar`: el corte llegó antes de empezar estas
 */

/**
 * @param {string} cwd @param {Record<string, any>} [estado]
 * @returns {Situacion}
 */
export function situacionDeLaConstruccion(cwd, estado) {
  /** @type {Situacion} */
  const s = { viva: null, cortadas: [], restos: [], sinEmpezar: [] };
  const candado = path.join(dirMotorBase(cwd), 'proyecto.lock');
  s.viva = duenoDelCandado(candado);
  if (s.viva) return s;   // lo que esté «a medias» es de quien trabaja
  const e = estado ?? leerEstadoProyecto(cwd);
  const eventos = eventosDelCiclo(new EventLog(path.join(cwd, '.sdd')).readAll(), e);
  const sucesos = new EventLog(path.join(cwd, '.sdd')).replayTaskStates(eventos);
  if (sucesos.size === 0 && !fs.existsSync(candado)) return s;

  const { sesion, lista, deSesion, origen, cerradas } = datosDeLaSesion(cwd, e);
  const enLista = new Set([...lista.map((t) => t.id), ...cerradas]);
  const quitada = (/** @type {string} */ id) => origen === 'lista' && !enLista.has(id);
  const abierta = (/** @type {string} */ id) => !cerradas.includes(id) && !quitada(id);
  s.cortadas = [...sucesos].filter(([id, v]) => v.estado === 'en_progreso' && abierta(id)).map(([id]) => id);
  s.restos = [...sucesos].filter(([id, v]) => {
    if (v.estado !== 'omitida' || cerradas.includes(id)) return false;
    // Las versiones anteriores restauraban sin dejar marca, pero lo anotaban: lo de antes de esa fecha no se toca
    const devuelta = eventos.filter((x) => x.type === 'ciclo:revision_decidida' && x.taskId === id && x.payload?.['restaurado']).at(-1)?.ts;
    const hasta = devuelta ? `run-${String(devuelta).replace(/\D/g, '').slice(0, 14)}` : '';
    return intentos(cwd, e, id).some((i) => i.runId > hasta && dejoRestos(i));
  }).map(([id]) => id);
  // Un candado sin dueño demuestra que la última ejecución no terminó por sí misma
  if (sesion && fs.existsSync(candado)) s.sinEmpezar = deSesion.map((t) => String(t?.id)).filter((id) => !sucesos.has(id) && abierta(id));
  return s;
}

/** Una frase con lo que pasó, para quien no programa. @param {Situacion} s */
export function textoDeCorte(s) {
  const varias = s.cortadas.length > 1;
  return `La construcción se interrumpió: ${s.cortadas.join(', ')} se ${varias ? 'cortaron' : 'cortó'} a medias. Retómala y sigue donde estaba, sin repetir lo ya pagado.`;
}

// ── Devolver los archivos ────────────────────────────────────────────────────

/** La última sesión distinta de la dada en adelante en la que OTRA tarea tocó ese archivo. */
function tocadoDespues(/** @type {string} */ cwd, /** @type {string} */ runId, /** @type {string} */ carpeta, /** @type {string} */ clave) {
  for (const s of fs.readdirSync(dirMotorBase(cwd)).filter((n) => n > runId && mismoSitio(cwd, n))) {
    const base = path.join(dirMotorBase(cwd), s, 'respaldo');
    let tareas = [];
    try { tareas = fs.readdirSync(base); } catch { continue; }
    for (const t of tareas) {
      if (t === carpeta || fs.existsSync(path.join(base, t, MARCA_RESTAURADO))) continue;
      try {
        const { entradas } = JSON.parse(fs.readFileSync(path.join(base, t, 'manifiesto.json'), 'utf8'));
        if (entradas.some((/** @type {any} */ x) => typeof x?.ruta === 'string' && canonica(x.ruta) === clave)) return t;
      } catch { /* sin manifiesto legible no hay nada que comparar */ }
    }
  }
  return null;
}

/**
 * Devuelve los archivos a como estaban antes de la tarea, aunque la tocaran varias sesiones: de cada archivo vale la copia más
 * antigua. Se para en una sesión en la que la tarea se terminó y se salta las ya restauradas. No toca lo que otra tarea cambió después.
 * @param {string} cwd @param {Record<string, any>} estado @param {string} taskId
 * @param {string} [runId]  sesión desde la que se restaura (por defecto, la última que tocó la tarea)
 * @returns {Restauracion}
 */
export function restaurarIntentos(cwd, estado, taskId, runId) {
  const todos = intentos(cwd, estado, taskId);
  const propia = runId === undefined ? [] : [{ runId, dir: dirRespaldo(path.join(dirMotorBase(cwd), runId), taskId) }];
  const anteriores = todos.filter((i) => !i.restaurada && (runId === undefined || i.runId < runId));
  const corte = anteriores.findIndex((i, n) => ((n > 0 || propia.length > 0) && TERMINADA_BIEN.includes(String(i.resultado))));
  const cadena = [...propia, ...(corte === -1 ? anteriores : anteriores.slice(0, corte))];

  const codigo = raizDeCodigo(cwd);
  /** @type {string[]} */ const ilegibles = [];
  /** @type {Map<string, { ruta: string, respaldo: Respaldo, runId: string }>} */ const elegidos = new Map();
  const usados = [];
  for (const i of cadena) {
    try {
      const respaldo = new Respaldo(codigo, i.dir);
      if (respaldo.entradas.length > 0) usados.push(i.dir);
      for (const { ruta } of respaldo.entradas) elegidos.set(canonica(ruta), { ruta, respaldo, runId: i.runId });
    } catch { ilegibles.push(i.runId); }
  }

  /** @type {Restauracion} */
  const r = { restaurados: [], borrados: [] };
  for (const [clave, { ruta, respaldo, runId: sesion }] of elegidos) {
    const otra = tocadoDespues(cwd, sesion, path.basename(respaldo.dir), clave);
    if (otra) { (r.conservados ??= []).push({ ruta, tarea: otra }); continue; }
    const parcial = respaldo.restaurar(ruta);
    r.restaurados.push(...parcial.restaurados);
    r.borrados.push(...parcial.borrados);
    if (parcial.fallidos) (r.fallidos ??= []).push(...parcial.fallidos);
  }
  if (ilegibles.length > 0) r.ilegibles = ilegibles;
  for (const dir of usados) {
    try { fs.writeFileSync(path.join(dir, MARCA_RESTAURADO), JSON.stringify({ ts: new Date().toISOString() }), 'utf8'); } catch { /* se volverá a ofrecer */ }
  }
  return r;
}

/**
 * Qué pasó con los archivos al abortar, sin prometer lo que no se hizo.
 * @param {Restauracion} r @returns {string}
 */
export function textoDeRestauracion(r) {
  const partes = [];
  const n = r.restaurados.length + r.borrados.length;
  if (n > 0) partes.push('los archivos se restauraron');
  if (r.fallidos?.length) partes.push(`no se pudieron restaurar: ${r.fallidos.join(', ')} (la copia sigue en .sdd/motor)`);
  if (r.conservados?.length) partes.push(`no se tocaron, porque otra tarea los cambió después: ${r.conservados.map((c) => `${c.ruta} (${c.tarea})`).join(', ')}`);
  if (r.ilegibles?.length) partes.push(`no se pudo leer su respaldo y sus archivos siguen como están (.sdd/motor/${r.ilegibles.join(', ')})`);
  return partes.length > 0 ? partes.join('; ') : 'no había cambiado ningún archivo';
}
