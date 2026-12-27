// @ts-check
/**
 * etapas.js — Qué evidencia exige el pipeline para abrir la construcción (`code`) y para cerrar (`done`)
 *
 * - `code`: una prueba en rojo registrada, de la especificación activa, con la orden de pruebas del proyecto y con las
 *   mismas pruebas que hay ahora.
 * - `done`: ninguna tarea abierta y un verde registrado de la especificación activa, con la orden de pruebas, las puertas
 *   declaradas y el contenido que hay ahora. Un verde obtenido en el equipo solo vale mientras esa elección siga aprobada.
 *
 * Solo lee estado y huellas (core/evidencia/constancias.js). La salida explícita sin evidencia es
 * `fragua step <paso> --force --motivo "…"`, que deja un evento firmado y queda anotada en el estado.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { huellaDeContenido } from './contenido.js';
import { comandoDelProyecto, constanciaDe, especificacionVigente, puertasDeclaradas, revisionVigente } from './constancias.js';
import { leerRegistro, motivoDeFirma } from '../aprobaciones-identidad.js';
import { leerEjecucion } from '../aprobacion-ejecucion.js';
import { nivelDePruebas } from '../ciclo/entorno-pruebas.js';
import { EventLog } from '../event-log.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { tareasAbiertas } from '../tareas.js';

const salida = (/** @type {string} */ paso) => `Para avanzar sin esa evidencia, dejando constancia de por qué: fragua step ${paso} --force --motivo "escribe aquí el motivo".`;
const COMO_ROJO = `Escribe las pruebas y registra que fallan con «fragua verificar --registrar» (aislado; con --rojo-desde <ref> si el código ya está escrito), o deja que «fragua run» abra la construcción. ${salida('code')}`;
const COMO_VERDE = `Verifica lo que hay ahora con «fragua verificar --registrar» (aislado) o complétalo con «fragua run». ${salida('done')}`;

/**
 * Lo que el motor anotó sobre las tareas desde la última aprobación de la especificación activa y desde que empezó su
 * ciclo (antes, los mismos identificadores podían ser de otra versión o de otra especificación).
 * @param {string} cwd @param {{ id: string }|null} especificacion @param {Record<string, any>} estado
 */
function tareasSegunElMotor(cwd, especificacion, estado) {
  const log = new EventLog(join(cwd, '.sdd'));
  const desde = especificacion ? leerRegistro(cwd).registros.filter((r) => r.tipo === 'spec' && r.id === especificacion.id).at(-1)?.cuando ?? '' : '';
  const todos = log.readAll();
  return {
    delCiclo: log.replayTaskStates(eventosDelCiclo(todos, estado).filter((e) => String(e.ts) >= String(desde))),
    todo: log.replayTaskStates(todos),
  };
}

/** Identificadores de la última ejecución del ciclo vigente. Solo pueden impedir un cierre, así que no se exige el sello de la sesión. */
function idsDeLaSesion(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado) {
  try {
    const motor = join(cwd, '.sdd', 'motor');
    const sesion = JSON.parse(readFileSync(join(motor, 'sesion.json'), 'utf8'));
    if (typeof sesion?.runId !== 'string' || !/^\w[\w.-]*$/.test(sesion.runId)) return [];
    if (typeof estado.ciclo_desde === 'string' && !(String(sesion.creada) >= estado.ciclo_desde)) return [];
    const tareas = JSON.parse(readFileSync(join(motor, sesion.runId, 'tareas.json'), 'utf8'));
    return Array.isArray(tareas) ? tareas.map((t) => t?.id).filter((id) => typeof id === 'string') : [];
  } catch { return []; }
}

/**
 * E1-01 (N9): quitar o cambiar la sección «puertas:» después de aprobar la especificación baja la protección que se
 * aprobó, así que no deja cerrar. Se compara con la huella de la configuración que guardó la aprobación; sin
 * aprobación con huella (formato anterior) no se puede saber y no se inventa nada.
 * @param {string} cwd @param {Record<string, any>} estado
 * @returns {string|null}  el motivo, o null si no cambió
 */
export function puertasCambiadasDesdeLaAprobacion(cwd, estado) {
  const especificacion = especificacionVigente(cwd, estado);
  if (!especificacion) return null;
  const aprobada = /** @type {any} */ (leerRegistro(cwd).registros.filter((r) => r.tipo === 'spec' && r.id === especificacion.id).at(-1))?.ejecucion;
  if (!aprobada || typeof aprobada.config !== 'object' || aprobada.config === null) return null;
  let actual;
  try { actual = leerEjecucion(cwd, { estado }).huella.config; } catch (e) {
    return `No se puede leer la configuración para compararla con la aprobada: ${e instanceof Error ? e.message : String(e)}`;
  }
  const antes = aprobada.config.puertas ?? null;
  const ahora = actual.puertas ?? null;
  if (antes === ahora) return null;
  return antes !== null && ahora === null
    ? 'La sección «puertas:» de .sdd/sdd.config.yaml se quitó después de aprobar la especificación: eso baja la protección aprobada. Vuelve a ponerla o aprueba de nuevo en tu terminal (fragua aprobar spec).'
    : 'La sección «puertas:» de .sdd/sdd.config.yaml cambió después de aprobar la especificación. Revísala y, si la quieres así, aprueba de nuevo en tu terminal (fragua aprobar spec).';
}

/**
 * La constancia que sirve, o por qué no sirve ninguna.
 * @param {string} cwd @param {Record<string, any>} estado @param {'rojo'|'verde'} tipo
 * @returns {{ ok: true, constancia: Record<string, any> } | { ok: false, motivo: string }}
 */
function constanciaVigente(cwd, estado, tipo) {
  const que = tipo === 'rojo' ? 'prueba en rojo' : 'verificación en verde';
  const no = (/** @type {string} */ motivo) => /** @type {const} */ ({ ok: false, motivo });
  const { constancia, falsa } = constanciaDe(cwd, tipo);
  if (falsa) return no(`El registro de la ${que} no es auténtico (escrito o cambiado a mano, o de otro equipo).`);
  if (constancia === null) return no(`No hay ninguna ${que} registrada.`);
  const especificacion = especificacionVigente(cwd, estado);
  if (JSON.stringify(constancia.especificacion ?? null) !== JSON.stringify(especificacion)) {
    return no(`La ${que} registrada es de otra especificación, o la activa cambió después.`);
  }
  // Lo que se anotó antes de que empezara el ciclo de esta especificación es de otro ciclo, aunque la especificación sea la misma
  if (typeof estado.ciclo_desde === 'string' && String(constancia.cuando ?? '') < estado.ciclo_desde) return no(`La ${que} registrada es anterior a que empezara el ciclo de esta especificación.`);
  if (constancia.comando !== comandoDelProyecto(cwd)) return no(`La ${que} registrada se hizo con otra orden de pruebas.`);
  const ahora = huellaDeContenido(cwd);
  if (ahora.ok === false) return no(`No se puede comparar con lo que hay: ${ahora.motivo}.`);
  if (tipo === 'rojo') {
    const iguales = constancia.pruebas ? constancia.pruebas === ahora.pruebas : constancia.contenido === ahora.contenido;
    return iguales ? { ok: true, constancia } : no('Las pruebas cambiaron desde que se registró que fallaban.');
  }
  const cambiadas = puertasCambiadasDesdeLaAprobacion(cwd, estado);
  if (cambiadas !== null) return no(cambiadas);
  // E3-10: se cierra contra la revisión que se firmó y se verificó; lo verificado antes queda como histórico
  const firma = motivoDeFirma(cwd, estado, process.env, { soloDocumentos: true });
  if (firma) return no(`${firma.motivo} La verificación es de una revisión anterior. Vuelve a firmar en tu terminal: ${firma.orden}.`);
  // Una constancia anterior a E3-10 no anota revisión y se sigue aceptando
  if (typeof constancia.revision === 'string' && constancia.revision !== revisionVigente(cwd, estado)) {
    return no('El plan, la constitución o el diseño cambiaron después de la verificación en verde: es de una revisión anterior.');
  }
  const declaradas = puertasDeclaradas(cwd);
  if (declaradas === null) return no('La declaración de puertas de .sdd/sdd.config.yaml no se puede leer.');
  if (declaradas.some((p) => !(constancia.puertas ?? []).includes(p))) return no('Hay puertas declaradas que la verificación en verde no ejecutó.');
  if (constancia.nivel !== 'aislado' && constancia.nivel !== 'aislado-so') {
    let nivel;
    try { nivel = nivelDePruebas(cwd, estado).nivel; } catch (e) { return no(e instanceof Error ? e.message : String(e)); }
    if (nivel !== 'local') return no('El verde se obtuvo en el equipo, sin aislamiento, y el proyecto ahora exige aislarlo.');
  }
  return constancia.contenido === ahora.contenido ? { ok: true, constancia } : no('El contenido del proyecto cambió después de la verificación en verde.');
}

/**
 * ¿Hay evidencia para llegar a este paso? Falla cerrado.
 * @param {string} cwd @param {Record<string, any>} estado @param {string} paso  'code' o 'done'
 * @returns {{ ok: true, constancia: Record<string, any> } | { ok: false, motivo: string }}
 */
export function evidenciaPara(cwd, estado, paso) {
  if (paso === 'code') {
    const rojo = constanciaVigente(cwd, estado, 'rojo');
    return rojo.ok === true ? rojo : { ok: false, motivo: `${rojo.motivo} ${COMO_ROJO}` };
  }
  if (paso !== 'done') return { ok: false, motivo: `No se sabe qué evidencia exige el paso "${paso}".` };
  const motor = tareasSegunElMotor(cwd, especificacionVigente(cwd, estado), estado);
  const tareas = tareasAbiertas(cwd, estado, motor.delCiclo, motor.todo, idsDeLaSesion(cwd, estado));
  if (tareas.ok === false) return { ok: false, motivo: `${tareas.motivo} Corrígela antes de cerrar. ${salida('done')}` };
  if (tareas.abiertas.length > 0) {
    const nombres = tareas.abiertas.slice(0, 10).join(', ') + (tareas.abiertas.length > 10 ? '…' : '');
    // Completadas, pero antes de la última aprobación: `run` no las repite, así que quien decide si siguen valiendo es la persona
    const antes = tareas.abiertas.filter((id) => motor.todo.get(id)?.estado === 'completada' && motor.delCiclo.get(id) === undefined);
    const nota = antes.length > 0 ? ` ${antes.join(', ')}: se completaron antes de la última aprobación de la especificación; si siguen valiendo, márcalas como completadas en la lista de tareas.` : '';
    return { ok: false, motivo: `Quedan ${tareas.abiertas.length} tarea(s) abiertas: ${nombres}. Complétalas o márcalas como omitidas.${nota} ${salida('done')}` };
  }
  const verde = constanciaVigente(cwd, estado, 'verde');
  return verde.ok === true ? verde : { ok: false, motivo: `${verde.motivo} ${COMO_VERDE}` };
}

/** Una línea que dice en qué se apoyó el avance. @param {Record<string, any>} c */
export function describirEvidencia(c) {
  const donde = c.nivel === 'aislado' ? 'aislada' : c.nivel === 'aislado-so' ? 'aislada con aislado-so (sin contenedor ni límites de recursos)' : 'en tu equipo, sin aislamiento';
  const que = c.tipo === 'rojo' ? 'las pruebas fallan' : 'verificación en verde';
  return `Evidencia: ${que} (${c.origen === 'ciclo' ? 'ciclo verificado' : 'fragua verificar'}, ${donde}, ${c.cuando})`;
}
