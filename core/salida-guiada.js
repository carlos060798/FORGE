// @ts-check
/**
 * salida-guiada.js — Qué se escribe en la ruta guiada cuando una orden se para (spec 2026-12-29-hablar-claro-y-casillas, RF-002)
 *
 * Los textos salen de la tabla de lenguaje-claro.js; aquí solo se decide cuándo se usan y cómo se colocan. No cambia ningún código
 * de salida ni ninguna decisión: con `--detalle` o en la ruta técnica sale el texto de siempre.
 */

import { textoDeRevision } from './revision/texto.js';
import { explicar, lineasClaras, lineasDePausa, motivoTecnico, sinCodigos } from './lenguaje-claro.js';
import { leerRuta } from './ruta-del-proyecto.js';

/** ¿Se habla a quien no programa? @param {string} cwd @param {unknown} detalle  si se pidió `--detalle` */
export const hablaClaro = (cwd, detalle) => !detalle && leerRuta(cwd) === 'guiado';

/**
 * Lo que se dice al pararse una orden: en claro, qué pasó, por qué y qué hacer; si no, el mensaje de siempre.
 * @param {{ claro: boolean, codigo: string, mensaje: string, hacer?: string, marca?: string }} o  `hacer`: el paso exacto, si se sabe
 */
export function textoDeParada(o) {
  const marca = o.marca ?? '✗';
  if (!o.claro) return `${marca} ${o.mensaje}`;
  return [`${marca} ${lineasClaras(o.codigo, { mensaje: o.mensaje, hacer: o.hacer })[0]}`, ...lineasClaras(o.codigo, { mensaje: o.mensaje, hacer: o.hacer }).slice(1),
    '  El detalle técnico: repite la orden con --detalle.'].join('\n');
}

/** El siguiente paso de este proyecto, para no mandar a nadie a otro sitio. @param {string} cwd @returns {Promise<string|undefined>} */
export async function pasoQueToca(cwd) {
  try {
    const { estadoCambio } = await import('./estado-local.js');
    const { siguiente } = await estadoCambio(cwd);
    return siguiente.actor === 'persona' ? `ejecuta tú, en tu terminal: ${siguiente.orden}. ${siguiente.texto}` : siguiente.texto;
  } catch { return undefined; }
}

/**
 * Las tareas que esperan una decisión y qué se puede decidir.
 * @param {{ taskId: string, motivo?: unknown, detalle?: unknown }[]} pausadas
 * @param {((id?: string) => string)|null} gasto @param {{ claro: boolean, marca?: string, gris?: (t: string) => string }} o
 * @returns {string[]}
 */
export function lineasDeRevisionPendiente(pausadas, gasto, o) {
  const marca = o.marca ?? '⏸';
  const gris = o.gris ?? ((/** @type {string} */ t) => t);
  if (o.claro) {
    return [
      ...pausadas.flatMap((t) => {
        const [primera, ...resto] = lineasDePausa(t);
        return [`  ${marca} ${primera}`, ...resto.map((l) => `  ${l}`), ...(gasto ? [`    Gasto acumulado: ${gasto(t.taskId)}`] : []), ''];
      }),
      '  Puedes elegir:',
      '    Dar un dato que falta y seguir (solo tú, en tu terminal): fragua resume --nota "<dato>"',
      '    Que lo intente otra vez:                    fragua resume --decision continuar',
      '    Descartarla y dejar los archivos como antes: fragua resume --decision abortar',
      '    Darla por buena tal como está (solo tú, en tu terminal; pruébala antes): fragua resume --decision aceptar',
      '  Mientras no decidas, no se gasta nada. El detalle técnico: fragua resume --detalle',
    ];
  }
  return [
    ...pausadas.flatMap((t) => [`  ${marca} ${t.taskId}: ${motivoTecnico(t)}`, ...(t.detalle ? [gris(`     ${t.detalle}`)] : []), ...(gasto ? [`     Gasto acumulado: ${gasto(t.taskId)}`] : [])]),
    '\n  Opciones:',
    '    fragua resume --decision continuar [--iteraciones-extra N] [--presupuesto-extra USD]',
    gris('     (--presupuesto-extra amplía dólares; el tope de la suscripción lo subes tú en tu terminal: fragua config set suscripcion.llamadas_dia <N>)'),
    '    fragua resume --nota "<dato>"        (dar un dato que falta y continuar, sin repetir lo hecho; solo tú, en tu terminal)',
    '    fragua resume --decision aceptar     (dar la tarea por buena tal como está; solo tú, en tu terminal)',
    '    fragua resume --decision abortar     (restaurar los archivos al estado previo)',
    gris('  Mientras no decidas, no se gasta nada.'),
  ];
}

/** Una tarea que falló. @param {{ taskId: string, agente?: string, error?: string }} t @param {{ claro: boolean, marca?: string }} o @returns {string[]} */
export function lineasDeFallida(t, o) {
  const marca = o.marca ?? '✗';
  if (!o.claro) return [`  ${marca} ${t.taskId} (${t.agente}): ${t.error?.slice(0, 120) ?? 'sin detalle'}`];
  const [que, ...resto] = lineasClaras('tarea_fallida', { mensaje: t.error, sangria: '    ' });
  return [`  ${marca} Tarea ${t.taskId}. ${que}`, ...resto];
}

const SITUACION = Object.freeze({ en_progreso: 'a medias', completada: 'terminada', fallida: 'falló', omitida: 'descartada', en_revision: 'espera tu decisión' });
/** @param {{ id: string, estado: string, error?: string }} t @param {boolean} claro */
export const situacionDeTarea = (t, claro) => (claro
  ? `${/** @type {Record<string, string>} */ (SITUACION)[t.estado] ?? 'pendiente'}${t.error ? `: ${sinCodigos(t.error, 160)}` : ''}`
  : `${t.estado}${t.error ? `: ${t.error.slice(0, 80)}` : ''}`);

const RESULTADO = Object.freeze({ exito: 'terminada', aceptada_por_humano: 'la diste por buena tú, sin que pasaran las comprobaciones', abortada: 'descartada', revision_pendiente: 'espera tu decisión' });
/**
 * Las tareas de la última construcción, para `fragua status` en la ruta guiada.
 * @param {any[]} tareas  el resumen del ciclo
 * @param {{ cortadas?: string[], quedoCodigo?: (t: any) => boolean }} [o]  las que se cortaron a medias, y si a una pausa la causa el código de un intento cortado
 * @returns {string[]}
 */
export function lineasDeTareas(tareas, o = {}) {
  return tareas.map((t) => {
    const situacion = t.revision && !t.revision.decision ? `espera tu decisión. ${explicar(o.quedoCodigo?.(t) ? 'intento_anterior' : t.revision.motivo).que}`
      : o.cortadas?.includes(t.taskId) ? 'se cortó a medias. Para seguir donde estaba: fragua resume'
      : t.siguiente ? `en marcha (intento ${t.iteracion} de ${t.maxIteraciones})` : /** @type {Record<string, string>} */ (RESULTADO)[t.resultado] ?? 'a medias';
    return `  ${t.taskId}: ${situacion}${t.exentaDelRojo ? ' · parte de código que ya existía: sus pruebas pueden pasar sin demostrar nada nuevo' : ''}${textoDeRevision(t.revisionAutomatica)}`;
  });
}
