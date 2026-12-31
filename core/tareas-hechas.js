// @ts-check
/**
 * tareas-hechas.js — Qué pasa con las tareas ya terminadas cuando se vuelve a firmar (spec 2026-12-28-beta4-tanda-2, decisión D1)
 *
 * Que una tarea terminó lo dice el registro de sucesos; su lista firmada no se toca. Una tarea terminada antes de la última firma
 * solo sigue contando si la persona la confirmó al firmar y su definición es la misma. Si la definición cambió, o la persona dijo
 * que ya no vale, `fragua run` la repite. Si no se sabe (firma anterior a esta confirmación), ni cuenta ni se repite: se pregunta.
 */

import { leerEjecucion } from './aprobacion-ejecucion.js';
import { leerRegistro, specActivaDeEstado } from './aprobaciones-registro.js';
import { EventLog } from './event-log.js';
import { eventosDelCiclo } from './spec-del-ciclo.js';
import { join } from 'node:path';

/**
 * @typedef {Record<string, string[]>} Definiciones  identificador → huellas de sus definiciones
 * @typedef {{ vigentes: string[], porConfirmar: string[], cambiadas: string[], descartadas: string[] }} Situacion
 */

/** Las definiciones que cubre una huella, con las del archivo aparte. @param {any} huella @returns {Definiciones} */
function definiciones(huella) {
  /** @type {Definiciones} */ const r = {};
  for (const origen of [huella?.tareas, huella?.archivo?.tareas]) {
    for (const [id, h] of Object.entries(origen ?? {})) r[id] = [...new Set([...(r[id] ?? []), .../** @type {string[]} */ (h)])];
  }
  return r;
}

const coinciden = (/** @type {string[]|undefined} */ a, /** @type {string[]|undefined} */ b) => (a ?? []).some((x) => (b ?? []).includes(x));

/** Identificador → cuándo terminó, de las que constan terminadas en el ciclo vigente. @param {string} cwd @param {Record<string, any>} estado */
function terminadas(cwd, estado) {
  const log = new EventLog(join(cwd, '.sdd'));
  return [...log.replayTaskStates(eventosDelCiclo(log.readAll(), estado))].filter(([, t]) => t.estado === 'completada').map(([id, t]) => ({ id, cuando: String(t.completedAt ?? '') }));
}

/** @param {string} cwd @param {string} id @param {Record<string, string|undefined>} env */
const firmasDe = (cwd, id, env) => leerRegistro(cwd, env).registros.filter((r) => r.tipo === 'spec' && r.id === id);

/** Lo que definía la tarea cuando terminó, más lo que se confirmó después. @param {any[]} firmas @param {{ id: string, cuando: string }} t */
function definicionConLaQueVale(firmas, t) {
  const alTerminar = firmas.filter((f) => String(f.cuando) <= t.cuando).at(-1);
  const despues = firmas.filter((f) => String(f.cuando) > t.cuando).flatMap((f) => f.ejecucion?.tareas_hechas?.confirmadas?.[t.id] ?? []);
  return [...(definiciones(alTerminar?.ejecucion)[t.id] ?? []), ...despues];
}

/**
 * Situación de las tareas terminadas frente a la última firma de la especificación activa. Sin firma, todas cuentan.
 * Una tarea que ya no está en ninguna lista no se clasifica.
 * @param {string} cwd @param {Record<string, any>} estado @param {Record<string, string|undefined>} [env]
 * @returns {Situacion}
 */
export function situacionDeTareas(cwd, estado, env = process.env) {
  /** @type {Situacion} */ const s = { vigentes: [], porConfirmar: [], cambiadas: [], descartadas: [] };
  const hechas = terminadas(cwd, estado);
  const spec = specActivaDeEstado(estado);
  const firmas = spec ? firmasDe(cwd, String(spec), env) : [];
  const ultima = /** @type {any} */ (firmas.at(-1));
  const anteriores = ultima ? hechas.filter((t) => t.cuando < String(ultima.cuando)) : [];
  s.vigentes = hechas.filter((t) => !anteriores.includes(t)).map((t) => t.id);
  if (anteriores.length === 0) return s;
  let actuales = null;
  try {
    const archivo = ultima.ejecucion?.archivo?.ruta;
    let leida;
    try { leida = leerEjecucion(cwd, { estado, ...(archivo ? { archivoTareas: archivo } : {}) }); } catch { leida = leerEjecucion(cwd, { estado }); }
    actuales = definiciones(leida.huella);
  } catch { /* ilegible: no se da ninguna por buena */ }
  for (const t of anteriores) {
    const actual = actuales?.[t.id];
    if (actuales && !actual) continue;
    const marcas = ultima.ejecucion?.tareas_hechas;
    const base = definicionConLaQueVale(firmas, t);
    if (coinciden(marcas?.confirmadas?.[t.id], actual)) s.vigentes.push(t.id);
    else if (actual && base.length > 0 && !coinciden(base, actual)) s.cambiadas.push(t.id);
    else if (marcas?.descartadas?.includes(t.id)) s.descartadas.push(t.id);
    else s.porConfirmar.push(t.id);
  }
  return s;
}

/** Las que `fragua run` repite. @param {string} cwd @param {Record<string, any>} estado @returns {string[]} */
export function tareasARehacer(cwd, estado) {
  const s = situacionDeTareas(cwd, estado);
  return [...s.cambiadas, ...s.descartadas];
}

/** Por qué las terminadas de `abiertas` no cuentan, y qué hacer con cada grupo. @param {Situacion} s @param {string[]} abiertas */
export function textoDeSituacion(s, abiertas) {
  const de = (/** @type {string[]} */ ids) => ids.filter((id) => abiertas.includes(id)).join(', ');
  const [cambiadas, descartadas, porConfirmar] = [de(s.cambiadas), de(s.descartadas), de(s.porConfirmar)];
  return [
    cambiadas ? ` ${cambiadas}: su definición cambió desde que se completó; para rehacerla: fragua run.` : '',
    descartadas ? ` ${descartadas}: al firmar dijiste que ya no vale; para rehacerla: fragua run.` : '',
    porConfirmar ? ` ${porConfirmar}: se completaron antes de la última aprobación de la especificación; di si siguen valiendo con «fragua aprobar spec» en tu terminal.` : '',
  ].join('');
}

/**
 * Al firmar: las terminadas que la persona puede confirmar y las que no, porque su definición cambió.
 * @param {string} cwd @param {Record<string, any>} estado @param {string} id  especificación que se firma
 * @param {any} huella  lo que se está firmando @param {Record<string, string|undefined>} [env]
 * @returns {{ ofrecidas: { id: string, definicion: string[] }[], cambiadas: string[] }}
 */
export function ofertaDeConfirmacion(cwd, estado, id, huella, env = process.env) {
  const actuales = definiciones(huella);
  const firmas = firmasDe(cwd, id, env);
  /** @type {{ id: string, definicion: string[] }[]} */ const ofrecidas = [];
  /** @type {string[]} */ const cambiadas = [];
  for (const t of terminadas(cwd, estado)) {
    const definicion = actuales[t.id];
    if (!definicion) continue;
    const base = definicionConLaQueVale(firmas, t);
    if (base.length === 0 || coinciden(base, definicion)) ofrecidas.push({ id: t.id, definicion });
    else cambiadas.push(t.id);
  }
  return { ofrecidas, cambiadas };
}

/**
 * «todas», «ninguna» o los identificadores que siguen valiendo. Cualquier otra cosa no se interpreta.
 * @param {string} respuesta @param {string[]} ofrecidas
 * @returns {{ ok: true, confirmadas: string[] } | { ok: false, motivo: string }}
 */
export function leerConfirmacion(respuesta, ofrecidas) {
  const texto = String(respuesta ?? '').trim();
  if (/^todas$/i.test(texto)) return { ok: true, confirmadas: [...ofrecidas] };
  if (/^ninguna$/i.test(texto)) return { ok: true, confirmadas: [] };
  const pedidas = texto.split(/[\s,;]+/).filter(Boolean);
  const ajenas = pedidas.filter((x) => !ofrecidas.includes(x));
  if (pedidas.length === 0 || ajenas.length > 0) return { ok: false, motivo: `Escribe «todas», «ninguna» o los identificadores que siguen valiendo${ajenas.length ? ` (${ajenas.join(', ')} no está en la lista)` : ''}. No se ha aprobado nada.` };
  return { ok: true, confirmadas: ofrecidas.filter((x) => pedidas.includes(x)) };
}
