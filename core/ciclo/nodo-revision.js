// @ts-check
/**
 * nodo-revision.js — Nodo `revisar`: calidad y seguridad tras un pase (spec 2026-12-05-revision-y-seguridad-en-el-ciclo, ADR-74)
 *
 * Pide a los agentes revisor y de seguridad que lean el cambio de la tarea, sin herramientas, y guarda su respuesta
 * validada en `estado.revisionAutomatica`. No decide nada: nunca pausa ni cambia el resultado. Qué pasa después lo decide
 * grafo.js mirando solo el modo y si la revisión quedó completa (principio VI): el contenido de los hallazgos no cuenta.
 */

import { estimarTokens } from '../agent-registry.js';
import { costoDe } from '../libro-costos.js';
import { cambioDeLaTarea } from '../revision/diff.js';
import { filtrarHallazgos, interpretarRespuesta } from '../revision/hallazgos.js';
import { AVISO_DATO } from './dato-no-confiable.js';
import { cola } from './redactar.js';
import { invocar, modeloDeInvocacion, seccionTarea } from './nodos.js';

/** @typedef {import('./estado.js').EstadoCiclo} EstadoCiclo */

const PASOS = {
  calidad: { agente: 'revisor', foco: 'Busca errores de lógica, casos sin cubrir, pruebas que no comprueban lo que dicen y problemas serios de mantenimiento.' },
  seguridad: { agente: 'seguridad', foco: 'Busca fallos de seguridad: entradas sin validar, inyección, secretos en el código, permisos de más y datos expuestos.' },
};

/** @param {keyof typeof PASOS} paso */
function contrato(paso) {
  return [
    `## Contrato de salida de la revisión de ${paso}`,
    'Este contrato sustituye a cualquier otro formato de respuesta de tu perfil. No tienes herramientas: no puedes leer más archivos, ejecutar nada ni escribir.',
    `Revisa SOLO el cambio que aparece en el mensaje. ${PASOS[paso].foco}`,
    'Responde únicamente con un bloque JSON:',
    '```json',
    '{"hallazgos": [{"severidad": "critica|alta|media|baja", "archivo": "ruta tal como aparece", "linea": 1, "regla": "identificador-en-minusculas", "confianza": 0.5, "mensaje": "qué pasa y por qué", "sugerencia": "opcional"}]}',
    '```',
    'Si no ves nada que señalar: {"hallazgos": []}. `linea` es el número que precede a la línea en el cambio; no señales líneas que no se muestran.',
    'No añadas otras claves ni veredictos: no decides si el cambio se acepta.',
    '',
    AVISO_DATO,
  ].join('\n');
}

/**
 * Costo de la entrada de una llamada, antes de hacerla. No incluye el perfil del agente ni la salida.
 * @param {EstadoCiclo} estado @param {any} deps @param {{ agente: string, userPrompt: string, extraContext: string }} peticion @param {string} nivel
 */
function costoEstimado(estado, deps, peticion, nivel) {
  const m = modeloDeInvocacion(deps, peticion.agente, estado.presupuesto, nivel);
  const destino = m.proveedorLocal === true
    ? { proveedor: 'ollama', modelo: String(m.alias) }
    : deps.destino?.({ agente: peticion.agente, modeloAlias: m.alias, proveedorLocal: false }) ?? { proveedor: 'desconocido', modelo: String(m.alias) };
  return costoDe({ ...destino, inputTokens: estimarTokens(peticion.userPrompt, peticion.extraContext), outputTokens: 0 }, { precios: deps.config.precios });
}

/**
 * @param {EstadoCiclo} estado @param {any} deps
 * @param {{ paso: keyof typeof PASOS, cambio: ReturnType<typeof cambioDeLaTarea>, restante: number }} o
 */
async function ejecutarPaso(estado, deps, { paso, cambio, restante }) {
  const cfg = deps.config.revision;
  const base = `${seccionTarea(estado)}\n\n## Cambio\nCada línea lleva su número; «+» es añadida o cambiada y «-» quitada.\n\n${cambio.texto}`;
  const extraContext = contrato(paso);
  let presupuesto = estado.presupuesto;
  let usd = 0;
  let error = '';
  /** @type {string|undefined} */ let motivo = 'salida_invalida';
  /** @type {string|undefined} */ let detalle;
  /** @type {{ modelo?: string, proveedor?: string }} */ let quien = {};
  /** @type {{ hallazgos: any[], invalidos: number }} */ let admitido = { hallazgos: [], invalidos: 0 };

  for (let intento = 0; intento < 2; intento++) {
    const userPrompt = intento === 0 ? base : `${base}\n\n## Tu respuesta anterior no se pudo interpretar\n${error}\nResponde solo con el bloque JSON pedido.`;
    const peticion = { agente: PASOS[paso].agente, userPrompt, extraContext };
    // Una respuesta ya pagada y guardada en el diario no vuelve a costar: no la frena el tope
    if (deps.respondida?.(peticion) !== true && costoEstimado({ ...estado, presupuesto }, deps, peticion, cfg.nivel) > restante - usd) {
      motivo = 'tope_revision';
      break;
    }
    const r = await invocar({ ...estado, presupuesto }, deps, presupuesto, 'revisar', { ...peticion, ...(cfg.nivel ? { nivel: cfg.nivel } : {}) });
    if ('fallo' in r) {
      const despues = /** @type {any} */ (r.fallo);
      usd += Math.max(0, despues.presupuesto.gastado_usd - presupuesto.gastado_usd);
      presupuesto = despues.presupuesto;
      motivo = despues.revision?.motivo === 'presupuesto' ? 'tope_sesion' : 'proveedor';
      if (motivo === 'proveedor') detalle = cola(String(despues.revision?.detalle ?? ''), 400);
      break;
    }
    usd += r.usd;
    presupuesto = r.presupuesto;
    quien = { ...(r.modelo ? { modelo: String(r.modelo) } : {}), ...(r.proveedor ? { proveedor: String(r.proveedor) } : {}) };
    const leida = interpretarRespuesta(r.salida);
    if (leida.ok || leida.hallazgos.length > 0 || leida.invalidos > 0) admitido = leida;
    if (leida.ok) { motivo = undefined; break; }
    error = leida.error ?? '';
  }

  const f = filtrarHallazgos(admitido.hallazgos, cambio.mostrado, cfg.max_hallazgos);
  return {
    presupuesto, usd,
    paso: {
      paso, estado: motivo ? 'incompleta' : 'completa', ...(motivo ? { motivo } : {}), ...(detalle ? { detalle } : {}), ...quien,
      hallazgos: f.hallazgos, total: f.total,
      descartados: { formato: admitido.invalidos, fuera_del_cambio: f.fuera_del_cambio, duplicados: f.duplicados },
    },
  };
}

/** Paso que no necesita llamar a nadie. @param {string} paso @param {boolean} completo @param {string} motivo */
const sinLlamada = (paso, completo, motivo) => ({ paso, estado: completo ? 'completa' : 'incompleta', motivo, hallazgos: [], total: 0, descartados: { formato: 0, fuera_del_cambio: 0, duplicados: 0 } });

/**
 * @param {EstadoCiclo} estado
 * @param {any} deps
 * @returns {Promise<Partial<EstadoCiclo>>}
 */
export async function revisar(estado, deps) {
  const cfg = deps.config.revision;
  if (!cfg || cfg.modo === 'no') return {};

  const cambio = cambioDeLaTarea(estado, deps.respaldo, { maxBytes: cfg.max_bytes, vetadas: deps.vetadas });
  const previa = estado.revisionAutomatica;
  const mismoCambio = previa?.huella === cambio.huella;
  let presupuesto = estado.presupuesto;
  let gastado = previa?.gastado_usd ?? 0;
  /** @type {any[]} */
  const pasos = [];

  for (const paso of /** @type {(keyof typeof PASOS)[]} */ (cfg.pasos)) {
    const hecho = mismoCambio ? previa?.pasos.find((p) => p.paso === paso && p.estado === 'completa') : undefined;
    if (hecho) { pasos.push(hecho); continue; }
    if (cambio.archivos.length === 0) {
      const nada = cambio.omitidos.length === 0;
      pasos.push(sinLlamada(paso, nada, nada ? 'sin_cambios' : 'cobertura_parcial'));
      continue;
    }
    const r = await ejecutarPaso({ ...estado, presupuesto }, deps, { paso, cambio, restante: cfg.tope_usd - gastado });
    presupuesto = r.presupuesto;
    gastado += r.usd;
    pasos.push(r.paso);
  }

  const malo = pasos.find((p) => p.estado !== 'completa');
  const completa = !malo && cambio.omitidos.length === 0;
  const motivo = malo?.motivo ?? (cambio.omitidos.length > 0 ? 'cobertura_parcial' : cambio.archivos.length === 0 ? 'sin_cambios' : undefined);
  const revisionAutomatica = {
    version: /** @type {const} */ (1), estado: /** @type {'completa'|'incompleta'} */ (completa ? 'completa' : 'incompleta'),
    ...(motivo ? { motivo } : {}), gastado_usd: gastado, huella: cambio.huella, archivos: cambio.archivos.length,
    omitidos: cambio.omitidos, pasos, garantia: /** @type {const} */ ('G0'),
  };
  // El suceso no lleva el texto de los hallazgos: está en el estado de la tarea
  deps.log.append('ciclo:revision', {
    modo: cfg.modo, estado: revisionAutomatica.estado, ...(motivo ? { motivo } : {}), gastado_usd: gastado, omitidos: cambio.omitidos.length,
    pasos: pasos.map((p) => ({ paso: p.paso, estado: p.estado, ...(p.motivo ? { motivo: p.motivo } : {}), total: p.total, ...(p.modelo ? { modelo: p.modelo, proveedor: p.proveedor } : {}) })),
  }, { taskId: estado.taskId });
  return { presupuesto, revisionAutomatica };
}
