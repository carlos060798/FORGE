// @ts-check
/**
 * estimacion.js — Cuánto puede gastar una construcción, dicho ANTES de firmar y de empezar (spec 2026-12-29-gasto-antes-y-con-tope, N10)
 *
 * Es una estimación y se presenta como tal. Sale de lo que gastaron tareas YA TERMINADAS: las de este proyecto o, si hay menos de
 * tres, además las de dos construcciones reales registradas. Donde no hay datos se dice; nunca se inventa una cifra. No llama a
 * ningún modelo, no decide nada y no cambia el tope.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { leerConfigCiclo } from '../ciclo/config.js';
import { CicloVerificado, dirMotorBase } from '../ciclo/index.js';
import { EventLog } from '../event-log.js';
import { consumoDeHoy } from '../llm-providers/consumo-suscripcion.js';
import { leerFirma } from '../aprobacion-firma.js';
import { escribeCodigo } from '../orchestrator.js';
import { esSuscripcion } from '../precio-llamada.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { leerEstadoProyecto } from '../state-store.js';
import { cargarTareas, tareasCerradas } from '../tareas.js';
import { tareasARehacer } from '../tareas-hechas.js';

/**
 * Construcciones reales medidas, en modo de bloque y sin revisión automática. `tokens`: solo donde se contaron.
 * El sistema de notas está en docs/TUTORIAL-SISTEMA-DE-NOTAS.md; el de reservas, en la especificación.
 */
export const REGISTRADAS = Object.freeze([
  Object.freeze({ nombre: 'un sistema de reservas en Python', tareas: 4, llamadas: 12 }),
  Object.freeze({ nombre: 'un sistema de notas', tareas: 8, llamadas: 29, tokens: 874_436 }),
]);
/** Con menos tareas propias terminadas que estas, se cuentan también las registradas. */
export const MINIMO_PROPIAS = 3;

/** @typedef {{ llamadas: number, tokens: number, usd: number|null, medido: boolean }} TareaMedida */
/** @typedef {{ min: number, max: number }} Intervalo */

/**
 * Lo que gastó cada tarea terminada de este proyecto, según los libros de sus sesiones. Lo hecho con el proveedor de pruebas no cuenta.
 * @param {string} cwd @returns {TareaMedida[]}
 */
export function tareasMedidas(cwd) {
  /** @type {TareaMedida[]} */ const r = [];
  let sesiones = [];
  try { sesiones = fs.readdirSync(dirMotorBase(cwd), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return r; }
  for (const runId of sesiones) {
    try {
      const ciclo = new CicloVerificado(/** @type {any} */ ({ cwd, runId }));
      const terminadas = new Set(ciclo.resumen().filter((t) => t.resultado === 'exito' || t.resultado === 'aceptada_por_humano').map((t) => t.taskId));
      if (terminadas.size === 0) continue;
      /** @type {Map<string, TareaMedida>} */ const porTarea = new Map();
      for (const linea of fs.readFileSync(ciclo.libro.archivo, 'utf8').split('\n')) {
        let e;
        try { e = JSON.parse(linea); } catch { continue; }
        if (!terminadas.has(e?.taskId)) continue;
        const t = porTarea.get(e.taskId) ?? { llamadas: 0, tokens: 0, usd: 0, medido: false };
        t.llamadas++;
        t.tokens += [e.inputTokens, e.outputTokens, e.cacheCreationTokens, e.cacheReadTokens].reduce((a, n) => a + Math.max(0, Number(n) || 0), 0);
        // Por suscripción no hay importe: la tarea entera queda sin él
        t.usd = t.usd === null || typeof e.usd !== 'number' ? null : t.usd + Math.max(0, e.usd);
        if (e.proveedor !== 'stub') t.medido = true;
        porTarea.set(e.taskId, t);
      }
      r.push(...[...porTarea.values()].filter((t) => t.medido));
    } catch { /* una sesión que no es del motor o no se lee no aporta datos */ }
  }
  return r;
}

const extremos = (/** @type {number[]} */ v) => ({ min: Math.min(...v), max: Math.max(...v) });
const por = (/** @type {Intervalo} */ i, /** @type {number} */ n) => ({ min: Math.floor(i.min * n + 1e-9), max: Math.ceil(i.max * n - 1e-9) });

/**
 * @param {{ tareas: number, medidas: TareaMedida[], porTurnos?: boolean, pasosRevision?: number }} o
 *   `porTurnos` y `pasosRevision`: lo configurado; las construcciones registradas no lo tenían
 * @returns {{ llamadas: Intervalo|null, tokens: Intervalo|null, usd: Intervalo|null, propias: number, conRegistradas: boolean }}
 */
export function calcular({ tareas, medidas, porTurnos = false, pasosRevision = 0 }) {
  const propias = medidas.length;
  // Las registradas no usaron turnos: no dicen nada de un proyecto que sí
  const conRegistradas = propias < MINIMO_PROPIAS && !porTurnos;
  const llamadas = medidas.map((m) => m.llamadas);
  const tokens = medidas.map((m) => m.tokens).filter((n) => n > 0);
  if (conRegistradas) {
    for (const r of REGISTRADAS) {
      llamadas.push(r.llamadas / r.tareas + pasosRevision);
      if ('tokens' in r && r.tokens) tokens.push((r.tokens / r.llamadas) * (r.llamadas / r.tareas + pasosRevision));
    }
  }
  // El dinero depende del modelo: solo vale lo que costó aquí, con lo que hay configurado
  const usd = medidas.flatMap((m) => (m.usd === null ? [] : [m.usd]));
  return {
    llamadas: llamadas.length > 0 ? por(extremos(llamadas), tareas) : null,
    tokens: tokens.length > 0 ? por(extremos(tokens), tareas) : null,
    usd: usd.length > 0 ? { min: extremos(usd).min * tareas, max: extremos(usd).max * tareas } : null,
    propias, conRegistradas,
  };
}

/** Las tareas que se construirían: escriben código y no están terminadas. @param {string} cwd @param {Record<string, any>} estado @param {any[]} tareas */
function porConstruir(cwd, estado, tareas) {
  const cerradas = new Set(tareasCerradas(cwd, estado, tareas));
  try {
    const rehacer = new Set(tareasARehacer(cwd, estado));
    for (const [id, t] of new EventLog(path.join(cwd, '.sdd')).replayTaskStates(eventosDelCiclo(new EventLog(path.join(cwd, '.sdd')).readAll(), estado))) {
      if (t.estado === 'completada' && !rehacer.has(id)) cerradas.add(id);
    }
  } catch { /* sin registro legible, cuentan todas: se estima de más, no de menos */ }
  return tareas.filter((t) => escribeCodigo(t, undefined) && !['completada', 'omitida'].includes(t?.estado) && !cerradas.has(String(t?.id)));
}

/**
 * @param {string} cwd @param {{ tareas?: any[], env?: NodeJS.ProcessEnv }} [o]  `tareas`: las de `--tasks`; sin ellas, las del proyecto
 */
export function estimar(cwd, o = {}) {
  const env = o.env ?? process.env;
  const estado = leerEstadoProyecto(cwd);
  const lista = o.tareas ?? cargarTareas(cwd, estado).tareas;
  const n = porConstruir(cwd, estado, lista).length;
  // Proveedor y tope, los mismos que se firman
  const { proveedor, tope } = leerFirma(cwd, estado, env);
  const config = leerConfigCiclo(cwd);
  const calculo = calcular({
    tareas: n, medidas: tareasMedidas(cwd), porTurnos: config.motor.implementador === 'turnos',
    pasosRevision: config.revision.modo === 'no' ? 0 : config.revision.pasos.length,
  });
  /** @type {{ llamadas: number, tokens: number, topeLlamadas: number, topeTokens: number }|null} */
  let cupo = null;
  if (esSuscripcion(proveedor)) {
    const hoy = consumoDeHoy(cwd, env);
    const topeLlamadas = Number(tope.llamadas);
    const topeTokens = Number(tope.tokens);
    cupo = { llamadas: Math.max(0, topeLlamadas - hoy.llamadas), tokens: Math.max(0, topeTokens - hoy.tokens), topeLlamadas, topeTokens };
  }
  return { tareas: n, sinTareas: lista.length === 0, proveedor, tope: tope.usd, cupo, ...calculo, veredicto: veredicto({ tareas: n, tope: tope.usd, cupo, ...calculo }) };
}

/**
 * ¿Cabe? «si» solo si cabe el máximo; «no» si no cabe ni el mínimo.
 * @param {{ tareas: number, tope: number|null, cupo: { llamadas: number, tokens: number }|null, llamadas: Intervalo|null, tokens: Intervalo|null, usd: Intervalo|null }} e
 * @returns {'si'|'quiza'|'no'|'sin_datos'}
 */
export function veredicto(e) {
  if (e.tareas === 0) return 'si';
  /** @type {[Intervalo|null, number][]} */
  const limites = e.cupo ? [[e.llamadas, e.cupo.llamadas], [e.tokens, e.cupo.tokens]] : e.tope === null ? [] : [[e.usd, e.tope]];
  if (limites.some(([i, queda]) => i !== null && i.min > queda)) return 'no';
  if (limites.length === 0 || limites.some(([i]) => i === null)) return 'sin_datos';
  return limites.every(([i, queda]) => /** @type {Intervalo} */ (i).max <= queda) ? 'si' : 'quiza';
}

const miles = (/** @type {number} */ n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
/** Los tokens, sin una precisión que no tienen. @param {number} n */
const redondo = (n) => miles(n >= 10_000 ? Math.round(n / 1000) * 1000 : n);
const rango = (/** @type {Intervalo} */ i, /** @type {(n: number) => string} */ f) => (f(i.min) === f(i.max) ? `unas ${f(i.min)}` : `entre ${f(i.min)} y ${f(i.max)}`);
const plural = (/** @type {number} */ n, /** @type {string} */ uno) => `${n} ${uno}${n === 1 ? '' : 's'}`;
const usd = (/** @type {number} */ n) => n.toFixed(2);

/** Cuántas tareas caben hoy, contando el máximo de cada una. @param {ReturnType<typeof estimar>} e */
function cabenHoy(e) {
  if (!e.cupo) return 0;
  const de = (/** @type {Intervalo|null} */ i, /** @type {number} */ queda) => (i ? Math.floor(queda / (i.max / e.tareas)) : Infinity);
  return Math.min(e.tareas, de(e.llamadas, e.cupo.llamadas), de(e.tokens, e.cupo.tokens));
}

/** Cómo repartirlo sin tocar el tope. @param {ReturnType<typeof estimar>} e */
function reparto(e) {
  if (!e.cupo) return 'Al llegar al tope se detiene y lo hecho queda guardado: tú decides entonces si lo amplías.';
  const n = cabenHoy(e);
  const hoy = n > 0 ? `Hoy caben unas ${plural(n, 'tarea')}` : 'Hoy puede no caber ni una tarea entera';
  return `${hoy}: al llegar al tope se detiene, lo hecho queda guardado y sigues mañana con «fragua resume --decision continuar».`;
}

/**
 * Una o dos líneas. Con `detalle`, además de dónde sale cada cifra.
 * @param {ReturnType<typeof estimar>} e @param {{ detalle?: boolean, orden?: string, conTope?: boolean }} [o]  `orden`: con qué se pide el desglose; `conTope: false`: quien lo enseña ya dice el tope y qué pasa al alcanzarlo
 * @returns {string[]}
 */
export function lineasDeEstimacion(e, o = {}) {
  const tope = e.cupo ? `tope de hoy, ${e.cupo.topeLlamadas} llamadas y ${miles(e.cupo.topeTokens)} tokens` : e.tope === null ? 'tope ilegible' : `tope, ${usd(e.tope)} USD`;
  const conTope = o.conTope !== false;
  if (e.sinTareas && !conTope) return ['Todavía no se puede estimar cuánto gastará: faltan las tareas.'];
  if (e.sinTareas) return [`Todavía no se puede estimar el gasto: faltan las tareas. Solo se sabe el máximo (${tope}).`];
  if (e.tareas === 0) return [];
  const llamadas = e.llamadas ? `${rango(e.llamadas, miles)} llamadas al modelo` : 'sin datos para calcular las llamadas';
  const primera = `Estimación, no es un precio: ${plural(e.tareas, 'tarea')}, ${llamadas}${conTope ? `; ${tope}` : ''}.${o.detalle || !o.orden ? '' : ` Desglose: ${o.orden}`}`;
  const consumo = e.cupo && e.tokens ? ` (${rango(e.tokens, redondo).replace('unas', 'unos')} tokens; quedan ${plural(e.cupo.llamadas, 'llamada')} y ${miles(e.cupo.tokens)} tokens)`
    : e.cupo ? ` (quedan ${plural(e.cupo.llamadas, 'llamada')} y ${miles(e.cupo.tokens)} tokens)` : e.usd ? ` (${rango(e.usd, usd).replace('unas', 'unos')} USD)` : '';
  const donde = e.cupo ? 'en el cupo de hoy' : 'en el tope';
  // Sin cupo, el reparto solo repite lo que pasa al llegar al tope
  const reparte = conTope || e.cupo ? ` ${reparto(e)}` : '';
  const segunda = e.veredicto === 'si' ? `Cabe ${donde}${consumo}.`
    : e.veredicto === 'no' ? `NO cabe ${donde}${consumo}.${reparte}`
      : e.veredicto === 'quiza' ? `Puede que no quepa ${donde}${consumo}.${reparte}`
        : `${e.cupo ? 'No hay datos para saber si cabe hoy' : 'No hay datos para calcular cuánto dinero será'}${consumo}.${reparte}`;
  return [primera, segunda, ...(o.detalle ? desglose(e) : [])];
}

/** @param {ReturnType<typeof estimar>} e */
function desglose(e) {
  const registradas = REGISTRADAS.map((r) => `${r.nombre} (${r.tareas} tareas, ${r.llamadas} llamadas${'tokens' in r ? `, ${miles(Number(r.tokens))} tokens` : ''})`).join(' y ');
  return [
    `  De dónde sale: ${e.propias > 0 ? `${plural(e.propias, 'tarea')} que ya terminaron en este proyecto` : 'este proyecto todavía no tiene tareas terminadas'}`
      + `${e.conRegistradas ? `; ${e.propias > 0 ? 'como son pocas, también' : 'se usan'} dos construcciones reales de otros proyectos: ${registradas}` : ''}.`,
    '  El mínimo y el máximo son los de la tarea que menos y que más gastó, por el número de tareas. Si una tarea se repite muchas veces, gastará más.',
    e.usd ? `  Dinero: ${rango(e.usd, usd).replace('unas', 'unos')} USD, según lo que costaron aquí. Con otro modelo cambia.`
      : e.cupo ? '  Dinero: con la suscripción no se mide; cuentan las llamadas y los tokens del día.'
        : '  Dinero: sin datos de este proyecto. No se da una cifra; el máximo es el tope.',
    ...(e.proveedor ? [] : ['  Todavía no has elegido proveedor de modelos: con una suscripción el tope es por día, no en dinero.']),
  ];
}

/**
 * Lo que se enseña antes de firmar o de construir. No poder calcularlo se dice y no detiene nada.
 * @param {string} cwd @param {{ tareas?: any[], detalle?: boolean, orden?: string, conTope?: boolean }} [o] @returns {string[]}
 */
export function textoAntesDeGastar(cwd, o = {}) {
  try {
    return lineasDeEstimacion(estimar(cwd, { tareas: o.tareas }), o);
  } catch (e) {
    return [`No se pudo estimar el gasto: ${e instanceof Error ? e.message : e}`];
  }
}
