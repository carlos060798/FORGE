/**
 * event-log.js — Log de eventos append-only para el engine FORGE
 */

import * as fs from 'fs';
import * as path from 'path';
import { jsonRedactado } from './ciclo/redactar.js';
import { actorActual } from './actor.js';

/**
 * @typedef {'pipeline_step_changed'|'pipeline_step_forzado'|'task_started'|'task_completed'|'task_failed'|'task_skipped'|'agent_invoked'|'agent_result'|'runner_started'|'runner_result'|'spec_validated'|'checkpoint_written'|'resume_attempted'|'custom'|'task_paused'|'ciclo:nodo_completado'|'ciclo:ejecucion'|'ciclo:regresion'|'ciclo:escritura_rechazada'|'ciclo:presupuesto_degradado'|'ciclo:revision_decidida'|'ciclo:precio_desconocido'|'ciclo:llamada_abortada'|'ciclo:llamada_huerfana'|'ciclo:contenido_aviso'|'ciclo:contenido_rechazado'|'ciclo:consumo_estimado'|'ciclo:llamada_no_cabe'|'verificar:resultado'|'ciclo:contexto_proyecto'|'ciclo:humo'|'ciclo:ejemplos'|'ciclo:turno'|'ciclo:compactacion'|'ciclo:compactacion_omitida'|'ciclo:historial'|'ciclo:memoria'|'ciclo:memoria_podada'|'ciclo:herramienta'|'ciclo:lectura_rechazada'|'ciclo:turnos_agotados'|'ciclo:implementador_sin_herramientas'|'ciclo:perfil_resuelto'|'ciclo:perfil_cambiado'|'ciclo:perfil_ampliacion_ignorada'|'ciclo:rojo'|'ciclo:mutante'|'ciclo:mutacion'|'ciclo:mutacion_omitida'|'ciclo:revision'|'integracion:leer_elemento'|'integracion:comentar'|'integracion:proponer_cambio'|'integracion:comprobar_alcance'|'integracion:publicar'|'integracion:comparar_historias'|'integracion:crear_historias'} EventType
 */

/**
 * @typedef {Object} MessageEnvelope
 * @property {string} from
 * @property {string} to
 * @property {number} [retryCount]
 */

/**
 * @typedef {Object} ForgeEvent
 * @property {string} id
 * @property {EventType} type
 * @property {string} ts
 * @property {string} [agent]
 * @property {import('./actor.js').Actor} [quien]  quién lo provocó, según el entorno (declarado, no verificado)
 * @property {string} [taskId]
 * @property {string} [pipelineStep]
 * @property {Record<string, unknown>} payload
 * @property {MessageEnvelope} [envelope]
 */

export class EventLog {
  /** Crear el registro no escribe nada: la carpeta aparece con el primer evento. @param {string} sddDir */
  constructor(sddDir) {
    this.logPath = path.join(sddDir, 'events.jsonl');
    this.counter = 0;
  }

  /**
   * @param {EventType} type
   * @param {Record<string, unknown>} payload
   * @param {MessageEnvelope} envelope
   * @param {Partial<Omit<ForgeEvent, 'id'|'type'|'ts'|'payload'|'envelope'>>} [meta]
   * @returns {ForgeEvent}
   */
  appendEnvelope(type, payload, envelope, meta = {}) {
    return this.append(type, payload, { ...meta, envelope });
  }

  /**
   * @param {EventType} type
   * @param {Record<string, unknown>} payload
   * @param {Partial<Omit<ForgeEvent, 'id'|'type'|'ts'|'payload'>>} [meta]
   * @returns {ForgeEvent}
   */
  append(type, payload, meta = {}) {
    this.counter++;
    const event = {
      id: `${Date.now()}-${this.counter}`,
      type,
      ts: new Date().toISOString(),
      quien: actorActual(),
      ...meta,
      payload,
    };
    fs.mkdirSync(path.dirname(this.logPath), { recursive: true });
    fs.appendFileSync(this.logPath, jsonRedactado(event) + '\n', 'utf8');
    return event;
  }

  /** @returns {ForgeEvent[]} */
  readAll() {
    if (!fs.existsSync(this.logPath)) return [];
    const content = fs.readFileSync(this.logPath, 'utf8');
    const events = [];
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try { events.push(JSON.parse(trimmed)); } catch { /* línea corrupta */ }
    }
    return events;
  }

  /**
   * @param {ForgeEvent[]} [eventos]  los que se reproducen (por defecto, todos)
   * @returns {Map<string, { estado: string, completedAt?: string, error?: string, motivo?: string }>}
   */
  replayTaskStates(eventos = this.readAll()) {
    const states = new Map();
    for (const event of eventos) {
      if (!event.taskId) continue;
      switch (event.type) {
        case 'task_started':
          states.set(event.taskId, { estado: 'en_progreso' });
          break;
        case 'task_completed':
          states.set(event.taskId, { estado: 'completada', completedAt: event.ts });
          break;
        case 'task_failed':
          states.set(event.taskId, { estado: 'fallida', error: String(event.payload['error'] ?? '') });
          break;
        case 'task_skipped':
          states.set(event.taskId, { estado: 'omitida' });
          break;
        case 'task_paused':
          // El ciclo verificado espera una decisión humana (fragua resume --decision)
          states.set(event.taskId, { estado: 'en_revision', motivo: String(event.payload['motivo'] ?? ''), ...(event.payload['detalle'] ? { detalle: String(event.payload['detalle']) } : {}) });
          break;
      }
    }
    return states;
  }

  /**
   * @param {EventType} type
   * @returns {ForgeEvent|undefined}
   */
  lastOfType(type) {
    const all = this.readAll();
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i].type === type) return all[i];
    }
    return undefined;
  }

  /** @returns {string|undefined} */
  lastPipelineStep() {
    const event = this.lastOfType('pipeline_step_changed');
    return event ? String(event.payload['step'] ?? '') : undefined;
  }

  clear() {
    if (fs.existsSync(this.logPath)) fs.unlinkSync(this.logPath);
    this.counter = 0;
  }

  get path() { return this.logPath; }

  exists() { return fs.existsSync(this.logPath); }
}
