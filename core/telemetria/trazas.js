// @ts-check
/**
 * De los sucesos de una ejecución a un documento OTLP/JSON de trazas. Función pura salvo los identificadores aleatorios.
 *
 * Lista cerrada de lo que sale: nombres de paso, identificadores que pasan el filtro, códigos y cifras. Nunca se copia
 * un campo de texto libre (prompts, respuestas, rutas, detalles, hallazgos, errores, salidas de pruebas).
 *
 * Formato: https://opentelemetry.io/docs/specs/otlp/ (1.12.0). Atributos `gen_ai.*`: convenciones GenAI en estado
 * Development, https://github.com/open-telemetry/semantic-conventions-genai (ambas consultadas el 2026-12-05).
 */
import { randomBytes } from 'node:crypto';
import { redactarFormatos } from '../ciclo/redactar.js';

export const MAX_TRAMOS = 5000;
const OMITIDO = '(omitido)';
const CLASE = { INTERNO: 1, CLIENTE: 3 };
const ERROR = 2;
const IDENTIFICADOR = /^[\p{L}\p{N}][\p{L}\p{N}_.:@/-]{0,199}$/u;
const CODIGO = /^[a-z][a-z0-9_]{0,39}$/;
const PROVEEDORES = /** @type {Record<string, string>} */ ({ gemini: 'gcp.gemini' });
const RESULTADO_DE_TAREA = /** @type {Record<string, string>} */ ({ task_completed: 'completada', task_paused: 'en_revision', task_failed: 'fallida', task_skipped: 'omitida' });

/** Identificador escrito por la persona o el proveedor: sale solo si lo parece y no tiene forma de secreto ni de ruta. @param {unknown} v */
function identificador(v) {
  if (typeof v !== 'string' || v === '') return undefined;
  return IDENTIFICADOR.test(v) && !v.includes('..') && redactarFormatos(v) === v ? v : OMITIDO;
}

/** @param {unknown} v */
const codigo = (v) => (typeof v === 'string' && CODIGO.test(v) ? v : undefined);
/** @param {unknown} v */
const entero = (v) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : undefined);
/** @param {number} ms */
const nanos = (ms) => (BigInt(Math.round(ms)) * 1000000n).toString();

/** @param {string} key @param {unknown} v */
function atributo(key, v) {
  if (typeof v === 'string') return { key, value: { stringValue: v } };
  if (typeof v === 'boolean') return { key, value: { boolValue: v } };
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  // Los dólares son decimales; el resto de cifras que se exportan son enteras
  return { key, value: key.endsWith('_usd') ? { doubleValue: v } : { intValue: String(Math.trunc(v)) } };
}

/** @param {Record<string, unknown>} o */
const atributos = (o) => Object.entries(o).map(([k, v]) => atributo(k, v)).filter((a) => a !== null);

/**
 * @typedef {{ type: string, ts: string, taskId?: string, payload?: Record<string, any> }} Suceso
 * @typedef {{ taskId?: string, agente?: string, inicio: number, fin: number, proveedor?: string, modeloPedido?: string, usd?: number,
 *   r: { ok?: boolean, modelo?: string, proveedor?: string, inputTokens?: number, outputTokens?: number, cacheReadTokens?: number, cacheCreationTokens?: number, abortada?: boolean } }} Llamada
 */

/**
 * @param {{ comando: 'run'|'resume', sesion?: string, servicio: string, version: string, inicio: number, fin: number,
 *   resultado: 'ok'|'fallo'|'revision'|'error', eventos: Suceso[], llamadas: Llamada[] }} d
 */
export function construirTrazas(d) {
  const traceId = randomBytes(16).toString('hex');
  /** @type {any[]} */
  const tramos = [];
  let descartados = 0;
  /**
   * @param {{ nombre: string, padre?: string, inicio: number, fin: number, datos: Record<string, unknown>, clase?: number, fallo?: boolean }} t
   */
  const tramo = (t) => {
    const spanId = randomBytes(8).toString('hex');
    if (tramos.length >= MAX_TRAMOS) { descartados++; return spanId; }
    tramos.push({
      traceId, spanId, ...(t.padre ? { parentSpanId: t.padre } : {}), name: t.nombre, kind: t.clase ?? CLASE.INTERNO,
      startTimeUnixNano: nanos(t.inicio), endTimeUnixNano: nanos(Math.max(t.fin, t.inicio)),
      attributes: atributos(t.datos), status: { code: t.fallo ? ERROR : 0 },
    });
    return spanId;
  };

  /** Sucesos de tarea y del ciclo con fecha legible, agrupados por tarea y en orden de llegada. */
  /** @type {Map<string, (Suceso & { t: number, desde: number })[]>} */
  const porTarea = new Map();
  for (const s of d.eventos) {
    const t = Date.parse(String(s?.ts));
    if (!s?.taskId || !Number.isFinite(t) || !(String(s.type).startsWith('task_') || String(s.type).startsWith('ciclo:'))) continue;
    const dura = entero(Math.round(Number(s.payload?.['durationMs']))) ?? 0;
    const lista = porTarea.get(s.taskId) ?? [];
    lista.push({ ...s, t, desde: t - dura });
    porTarea.set(s.taskId, lista);
  }
  for (const l of d.llamadas) if (l.taskId && !porTarea.has(l.taskId)) porTarea.set(l.taskId, []);

  const raiz = tramo({
    nombre: `fragua ${d.comando}`, inicio: d.inicio, fin: d.fin, fallo: d.resultado === 'fallo' || d.resultado === 'error',
    datos: { 'fragua.command': d.comando, 'fragua.session.id': identificador(d.sesion), 'fragua.run.result': d.resultado, 'fragua.tasks': porTarea.size },
  });

  /** @type {Map<string, { id: string, nodos: { id: string, desde: number, hasta: number }[] }>} */
  const tareas = new Map();
  for (const [taskId, sucesos] of porTarea) {
    const suyas = d.llamadas.filter((l) => l.taskId === taskId);
    const inicios = [...sucesos.map((s) => s.desde), ...suyas.map((l) => l.inicio)];
    const finales = [...sucesos.map((s) => s.t), ...suyas.map((l) => l.fin)];
    /** @type {Record<string, unknown>} */
    const datos = { 'fragua.task.id': identificador(taskId), 'fragua.task.result': 'sin_terminar' };
    for (const s of sucesos) {
      const p = s.payload ?? {};
      if (Object.hasOwn(RESULTADO_DE_TAREA, s.type)) {
        datos['fragua.task.result'] = RESULTADO_DE_TAREA[s.type];
        datos['fragua.task.outcome'] = codigo(p['resultado']);
        datos['fragua.task.iterations'] = entero(p['iteraciones']);
        datos['fragua.task.reason'] = codigo(p['motivo']);
      } else if (s.type === 'ciclo:revision') {
        datos['fragua.review.mode'] = codigo(p['modo']);
        datos['fragua.review.status'] = codigo(p['estado']);
        datos['fragua.review.reason'] = codigo(p['motivo']);
        const totales = Array.isArray(p['pasos']) ? p['pasos'].map((x) => entero(x?.total)) : [];
        if (totales.length > 0 && totales.every((n) => n !== undefined)) datos['fragua.review.findings'] = totales.reduce((a, b) => a + /** @type {number} */ (b), 0);
      } else if (s.type === 'ciclo:revision_decidida') {
        datos['fragua.decision'] = codigo(p['decision']);
        datos['fragua.decision.reason'] = codigo(p['motivo']);
      }
    }
    const id = tramo({
      nombre: 'fragua task', padre: raiz, datos, fallo: datos['fragua.task.result'] === 'fallida',
      inicio: inicios.length ? Math.min(...inicios) : d.inicio, fin: finales.length ? Math.max(...finales) : d.fin,
    });
    tareas.set(taskId, { id, nodos: [] });
  }

  /** El paso del ciclo que estaba en marcha en ese instante (el más corto, si hay varios); si ninguno, la tarea. */
  const padreEn = (/** @type {string|undefined} */ taskId, /** @type {number} */ instante) => {
    const tarea = taskId ? tareas.get(taskId) : undefined;
    if (!tarea) return raiz;
    const dentro = tarea.nodos.filter((n) => n.desde <= instante && instante <= n.hasta).sort((a, b) => (a.hasta - a.desde) - (b.hasta - b.desde));
    return dentro[0]?.id ?? tarea.id;
  };

  for (const [taskId, sucesos] of porTarea) {
    const tarea = /** @type {NonNullable<ReturnType<typeof tareas.get>>} */ (tareas.get(taskId));
    for (const s of sucesos) {
      const p = s.payload ?? {};
      const nodo = codigo(p['nodo']);
      if (s.type !== 'ciclo:nodo_completado' || !nodo) continue;
      const id = tramo({
        nombre: `fragua node ${nodo}`, padre: tarea.id, inicio: s.desde, fin: s.t,
        datos: { 'fragua.task.id': identificador(taskId), 'fragua.node': nodo, 'fragua.node.next': codigo(p['siguiente']), 'fragua.iteration': entero(p['iteracion']) },
      });
      tarea.nodos.push({ id, desde: s.desde, hasta: s.t });
    }
  }

  for (const [taskId, sucesos] of porTarea) {
    for (const s of sucesos) {
      if (s.type !== 'ciclo:ejecucion') continue;
      const p = s.payload ?? {};
      tramo({
        nombre: 'fragua tests', padre: padreEn(taskId, s.t), inicio: s.desde, fin: s.t,
        datos: {
          'fragua.task.id': identificador(taskId), 'fragua.tests.category': codigo(p['categoria']), 'fragua.tests.exit_code': entero(p['exitCode']),
          'fragua.tests.timed_out': typeof p['timedOut'] === 'boolean' ? p['timedOut'] : undefined, 'fragua.iteration': entero(p['iteracion']),
        },
      });
    }
  }

  for (const l of d.llamadas) {
    const r = l.r ?? {};
    const proveedor = identificador(r.proveedor ?? l.proveedor);
    const pedido = identificador(l.modeloPedido);
    const entrada = entero(r.inputTokens);
    const lectura = entero(r.cacheReadTokens) ?? 0;
    const escritura = entero(r.cacheCreationTokens) ?? 0;
    tramo({
      nombre: pedido && pedido !== OMITIDO ? `chat ${pedido}` : 'chat', padre: padreEn(l.taskId, (l.inicio + l.fin) / 2),
      inicio: l.inicio, fin: l.fin, clase: CLASE.CLIENTE, fallo: r.ok !== true,
      datos: {
        'gen_ai.operation.name': 'chat',
        'gen_ai.provider.name': proveedor ? (PROVEEDORES[proveedor] ?? proveedor) : 'desconocido',
        'gen_ai.request.model': pedido,
        'gen_ai.response.model': identificador(r.modelo),
        // La convención cuenta la caché dentro de la entrada; Fragua las lleva aparte. Sin dato, no se manda nada
        'gen_ai.usage.input_tokens': entrada === undefined ? undefined : entrada + lectura + escritura,
        'gen_ai.usage.output_tokens': entero(r.outputTokens),
        'gen_ai.usage.cache_read.input_tokens': entrada !== undefined && lectura > 0 ? lectura : undefined,
        'gen_ai.usage.cache_write.input_tokens': entrada !== undefined && escritura > 0 ? escritura : undefined,
        'error.type': r.ok === true ? undefined : (r.abortada === true ? 'fragua.aborted' : '_OTHER'),
        'fragua.agent.name': identificador(l.agente),
        'fragua.task.id': identificador(l.taskId),
        'fragua.cost_usd': typeof l.usd === 'number' && l.usd >= 0 ? l.usd : undefined,
      },
    });
  }

  if (descartados > 0) tramos[0].attributes.push(atributo('fragua.spans.dropped', descartados));

  return {
    resourceSpans: [{
      resource: { attributes: atributos({ 'service.name': identificador(d.servicio) ?? 'fragua', 'service.version': d.version }) },
      scopeSpans: [{ scope: { name: 'fragua', version: d.version }, spans: tramos }],
    }],
  };
}
