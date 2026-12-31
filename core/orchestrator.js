/**
 * orchestrator.js — Motor central de ejecución del pipeline FORGE
 */

import { bus } from './event-bus.js';
import { actorActual, deQuien } from './actor.js';
import { circuitBreaker } from './execution-context.js';
import { listaDeDependencias } from './tareas.js';
import { eventosDelCiclo } from './spec-del-ciclo.js';
import { textoDeRestauracion } from './ciclo/interrumpida.js';

/** E2-12: lo que se dice a quien pide algo que ya no existe. */
export const MOTOR_CLASICO_RETIRADO = 'El motor clásico (--motor clasico o motor.modo: clasico) se retiró: llamaba al modelo, no escribía los archivos y ejecutaba las pruebas en tu equipo, sin aislamiento. '
  + 'No se ejecutó nada, y --force no lo cambia. Quita --motor clasico y, si está, la línea «motor.modo: clasico» de .sdd/sdd.config.yaml. '
  + 'Para probar en tu equipo, pon «pruebas_en: equipo» en la cabecera de la especificación y apruébala (fragua aprobar spec).';
export const PARALELO_RETIRADO = 'La ejecución en paralelo (--parallel-threshold) se retiró: las tareas se ejecutan en secuencia. No se ejecutó nada; quita --parallel-threshold.';

const CODE_AGENTS = new Set(['desarrollador-backend', 'desarrollador-frontend', 'tester']);

/** ¿El agente de la tarea escribe código? Lo dice su definición; si calla, la lista de agentes conocidos. */
export function escribeCodigo(/** @type {any} */ task, /** @type {any} */ agent) {
  return agent?.is_code_agent !== undefined ? agent.is_code_agent : CODE_AGENTS.has(task.agente);
}

export class Orchestrator {
  /**
   * @param {import('./agent-registry.js').AgentRegistry} registry
   * @param {import('./state-machine.js').PipelineStateMachine} stateMachine
   * @param {import('./event-log.js').EventLog} log
   * @param {import('./state-store.js').FileSystemStateStore} store
   * @param {{ cwd: string, stopOnFailure?: boolean, ciclo?: import('./ciclo/index.js').CicloVerificado, libro?: import('./libro-costos.js').LibroDeSesion, decision?: { decision: string, taskIds: string[], iteracionesExtra?: number, presupuestoExtra?: number, nota?: string }, conocidas?: string[], cerradas?: string[], rehacer?: string[], alTerminarTarea?: (r: any, n: number, total: number) => void }} options
   *   Las tareas de código pasan por el ciclo verificado, en secuencia. Sin `ciclo` no se ejecuta nada (E2-12).
   *   Con `libro`, ninguna tarea se inicia con el tope alcanzado.
   *   `conocidas`: identificadores que existen aunque no se ejecuten ahora; `cerradas`: las que el archivo de tareas da por hechas.
   *   `alTerminarTarea(resultado, n, total)`: se llama al acabar cada tarea (J-05); solo informa.
   */
  constructor(registry, stateMachine, log, store, options) {
    this.registry     = registry;
    this.stateMachine = stateMachine;
    this.log          = log;
    this.store        = store;
    this.options = {
      stopOnFailure: true,
      ciclo: undefined,
      decision: undefined,
      ...options,
    };
  }

  /** @param {any[]} tasks @param {string} [_apiKey]  la usa el ciclo (llega por `crearLlamador`), no el orquestador @returns {Promise<any>} */
  async run(tasks, _apiKey) {
    tasks = tasks.map((t) => ({ ...t, dependencias: listaDeDependencias(t) }));
    if (!this.options.ciclo) throw new Error(MOTOR_CLASICO_RETIRADO);
    const startTime = Date.now();
    /** @type {any[]} */ const completedTasks = [];
    /** @type {any[]} */ const failedTasks = [];
    /** @type {any[]} */ const pausedTasks = [];
    /** @type {any[]} */ const abortedTasks = [];
    /** Tareas que no se iniciaron: no se anotan en el registro, para que `resume` pueda retomarlas */
    /** @type {any[]} */ const skippedTasks = [];
    /** `sinIniciar`: las que esta ejecución tenía y no llegó a tocar, para que quien informa las nombre */
    const resumen = (/** @type {boolean} */ ok) => {
      const vistas = new Set([...completedTasks, ...failedTasks, ...pausedTasks, ...abortedTasks, ...skippedTasks].map((x) => x.taskId));
      return { ok, completedTasks, failedTasks, pausedTasks, abortedTasks, skippedTasks, sinIniciar: tasks.map((t) => t.id).filter((id) => !completed.has(id) && !vistas.has(id)), totalDurationMs: Date.now() - startTime };
    };

    // Los identificadores de tarea se repiten entre especificaciones: solo cuenta lo anotado en el ciclo vigente
    const knownStates = this.log.replayTaskStates(eventosDelCiclo(this.log.readAll(), this.store?.read() ?? {}));
    this._conocidos = knownStates;
    const completed = new Set(
      [...knownStates.entries()]
        .filter(([, v]) => v.estado === 'completada')
        .map(([id]) => id)
    );

    // Terminadas antes de la última firma que ya no valen: se repiten (core/tareas-hechas.js)
    for (const id of this.options.rehacer ?? []) completed.delete(id);
    for (const id of this.options.cerradas ?? []) completed.add(id);
    this._comprobarDependencias(tasks, completed);
    const levels = this._topologicalLevels(tasks.filter((t) => !completed.has(t.id)));
    const total = tasks.filter((t) => !completed.has(t.id)).length;
    let n = 0;
    const informar = (/** @type {any} */ r) => {
      n++;
      // Informar no puede tumbar la ejecución
      try { this.options.alTerminarTarea?.(r, n, total); } catch { /* sin línea */ }
    };

    // Todas las decisiones, antes que nada: decidir una tarea no puede dejar sin efecto la decisión sobre otra
    const decididas = new Set(this.options.decision?.taskIds ?? []);
    for (const task of levels.flat().filter((t) => decididas.has(t.id))) {
      const r = await this._executeTask(task);
      informar(r);
      if (r.status === 'completada') { completedTasks.push(r); completed.add(r.taskId); } else (r.status === 'abortada' ? abortedTasks : r.status === 'en_revision' ? pausedTasks : r.status === 'fallida' ? failedTasks : skippedTasks).push(r);
    }
    if (pausedTasks.length > 0) return resumen(false);
    // Abortar es una decisión de la persona, no un fallo: se detiene sin marcar error
    if (abortedTasks.length > 0) return resumen(failedTasks.length === 0 && skippedTasks.length === 0);

    for (const level of levels) {
      const pending = level.filter(t => !completed.has(t.id) && !decididas.has(t.id));
      if (pending.length === 0) continue;

      // El área de trabajo y el presupuesto son compartidos: en secuencia
      const listas = [];
      for (const task of pending) {
        const falta = (task.dependencias ?? []).find((/** @type {string} */ dep) => !completed.has(dep));
        if (falta === undefined) { listas.push(task); continue; }
        const r = { taskId: task.id, agente: task.agente, status: 'omitida', output: '', durationMs: 0, error: `no se inicia: depende de ${falta}, que ${knownStates.get(falta)?.estado === 'omitida' ? `se abortó. Rehaz ${falta} con fragua run, o quita esa dependencia` : 'no se completó'}` };
        skippedTasks.push(r);
        informar(r);
      }
      const levelResults = await this._runSequential(listas, informar);

      for (const result of levelResults) {
        if (result.status === 'completada') {
          completedTasks.push(result);
          completed.add(result.taskId);
        } else if (result.status === 'en_revision') {
          // Hace falta la decisión de una persona: no se sigue con las tareas siguientes
          pausedTasks.push(result);
          return { ...resumen(false), ...(result.presupuestoAgotado ? { presupuestoAgotado: result.presupuestoAgotado } : {}) };
        } else if (result.status === 'abortada') {
          // Lo que ya había fallado o quedado sin iniciar por otra causa sigue contando
          abortedTasks.push(result);
          return resumen(failedTasks.length === 0 && skippedTasks.length === 0);
        } else if (result.status === 'fallida') {
          failedTasks.push(result);
          if (!this._taskIsOptional(result.taskId, tasks) && this.options.stopOnFailure) {
            return resumen(false);
          }
        } else if (result.status === 'omitida') {
          skippedTasks.push(result);
        }
      }
    }

    return resumen(failedTasks.length === 0 && skippedTasks.length === 0);
  }

  async _runSequential(tasks, informar) {
    const results = [];
    for (const task of tasks) {
      const result = await this._executeTask(task);
      results.push(result);
      informar(result);
      if (result.status === 'en_revision' || result.status === 'abortada') break;
      if (result.status === 'fallida' && !task.opcional && this.options.stopOnFailure) break;
    }
    return results;
  }

  /** La tarea no se inicia: queda en revisión por presupuesto (código 3 en la CLI) y `fragua resume` puede ampliar el tope. */
  _detenidaPorPresupuesto(task, start) {
    const p = /** @type {any} */ (this.options.libro.presupuesto);
    // E1-12: si lo agotado es la suscripción y quedan dólares, ampliar dólares no sirve y ninguna variable sube ese tope
    const suscripcion = p.llamadas_suscripcion > 0 && p.gastado_usd < p.tope_usd;
    const detalle = suscripcion
      ? `Se alcanzó el tope de la suscripción (${p.llamadas_suscripcion} llamadas y ${p.tokens_suscripcion} tokens). No se inicia ninguna llamada más; súbelo tú en tu terminal (te pedirá un código): fragua config set suscripcion.llamadas_dia <N> (o suscripcion.tokens_dia), y continúa.`
      : `Se alcanzó el tope de gasto: ${p.gastado_usd.toFixed(2)} de ${p.tope_usd.toFixed(2)} USD. No se inicia ninguna llamada más; para seguir: fragua resume --decision continuar --presupuesto-extra <USD>`;
    const datos = { taskId: task.id, motivo: 'presupuesto', detalle, gastado_usd: p.gastado_usd, tope_usd: p.tope_usd };
    this.log.append('task_paused', datos, { taskId: task.id, agent: task.agente });
    return {
      taskId: task.id, agente: task.agente, status: 'en_revision', output: '', durationMs: Date.now() - start, error: detalle,
      ciclo: { revision: { motivo: 'presupuesto', detalle } },
      presupuestoAgotado: { taskId: task.id, gastado_usd: p.gastado_usd, tope_usd: p.tope_usd },
    };
  }

  /** @returns {Promise<any>} */
  async _executeTask(task) {
    const start = Date.now();

    // Antes de empezar la tarea, no después: con el tope alcanzado no se inicia
    // Una decisión se aplica siempre: puede ampliar el tope, y aceptar o abortar no gastan. El ciclo comprueba el tope después
    const decidida = this.options.decision?.taskIds?.includes(task.id) === true;
    if (!decidida && this.options.libro && !this.options.libro.puedeLlamar()) return this._detenidaPorPresupuesto(task, start);

    if (!decidida && circuitBreaker.nivel === 'sandbox') {
      const error = 'CircuitBreaker activo (nivel sandbox) — tarea omitida. Resuelve los errores anteriores.';
      await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error });
      return { taskId: task.id, agente: task.agente, status: 'omitida', output: '', error, durationMs: 0 };
    }

    if (!decidida && !circuitBreaker.puedeEjecutarAgente(task.agente)) {
      const cbState = circuitBreaker.estadoAgente(task.agente);
      const error = `Agente "${task.agente}" en circuit breaker (${cbState.state}) — omitido.`;
      await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error });
      return { taskId: task.id, agente: task.agente, status: 'omitida', output: '', error, durationMs: 0 };
    }

    this.log.appendEnvelope(
      'task_started',
      { taskId: task.id, agente: task.agente },
      { from: 'orchestrator', to: `agente:${task.agente}` },
      { taskId: task.id, agent: task.agente },
    );

    const def = this.registry.get(task.agente);
    if (!def) {
      const error = `Agente desconocido: "${task.agente}"`;
      this.log.append('task_failed', { taskId: task.id, error }, { taskId: task.id });
      await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error });
      return { taskId: task.id, agente: task.agente, status: 'fallida', output: '', durationMs: Date.now() - start, error };
    }

    if (this._isCodeTask(task, def)) return this._executeConCiclo(task, start);
    // E1-09 (P11): con el ciclo, un agente que no escribe código no puede cerrar una tarea; su respuesta no se
    // escribe en ningún archivo. No se llama al modelo: la tarea queda en revisión con su propio motivo
    const detalle = `AGENTE-SIN-ESCRITURA: La tarea ${task.id} está asignada a «${task.agente}», un agente que no escribe archivos: el motor no la ejecuta ni la da por completada. Reasígnala en tareas.md a desarrollador-backend, desarrollador-frontend o tester, o hazla tú.`;
    this.log.append('task_paused', { taskId: task.id, motivo: 'salida_invalida', detalle }, { taskId: task.id, agent: task.agente });
    return { taskId: task.id, agente: task.agente, status: 'en_revision', output: '', durationMs: Date.now() - start, error: detalle, ciclo: { revision: { motivo: 'salida_invalida', detalle } } };
  }

  /**
   * Tarea de código: planificar, escribir pruebas, implementar y
   * ejecutar en el entorno aislado hasta que pasen o haga falta una persona.
   */
  async _executeConCiclo(task, start) {
    const decision = this.options.decision?.taskIds?.includes(task.id) ? this.options.decision : undefined;
    let r;
    try {
      r = await this.options.ciclo.ejecutar(task, decision);
    } catch (e) {
      // Una decisión rechazada (sin iteraciones, tope aún agotado) deja la tarea como estaba: esperando otra
      if (!decision) throw e;
      const antes = this._estadoPrevio(task.id);
      const detalle = e instanceof Error ? e.message : String(e);
      if (antes?.estado !== 'en_revision') throw e;
      this.log.append('task_paused', { taskId: task.id, motivo: antes.motivo, detalle }, { taskId: task.id, agent: task.agente });
      return { taskId: task.id, agente: task.agente, status: 'en_revision', output: '', durationMs: Date.now() - start, error: detalle, ciclo: { revision: { motivo: antes.motivo, detalle } }, decisionRechazada: true };
    }
    // La ampliación del tope es de la sesión: se suma una vez, no una por cada tarea decidida
    if (decision?.presupuestoExtra) this.options.decision = { ...decision, presupuestoExtra: undefined };
    const base = {
      taskId: task.id, agente: task.agente, output: '', durationMs: Date.now() - start,
      ciclo: { iteracion: r.estado.iteracion, resultado: r.estado.resultado, gastado_usd: r.estado.presupuesto.gastado_usd, revision: r.estado.revision, ...(r.estado.mutacion ? { mutacion: r.estado.mutacion } : {}), ...(r.estado.revisionAutomatica ? { revisionAutomatica: r.estado.revisionAutomatica } : {}) },
    };

    if (r.status === 'completada') {
      this.log.appendEnvelope('task_completed', { taskId: task.id, resultado: r.estado.resultado, iteraciones: r.estado.iteracion }, { from: `agente:${task.agente}`, to: 'pipeline' }, { taskId: task.id });
      await bus.emit('task:completed', { taskId: task.id, agente: task.agente, durationMs: base.durationMs });
      return { ...base, status: 'completada' };
    }
    if (r.status === 'en_revision') {
      return { ...base, status: 'en_revision', error: r.estado.revision?.detalle ?? r.estado.revision?.motivo };
    }
    // Abortada por decisión de quien la tomó: no es un fallo del agente, no cuenta para el circuit breaker
    // Se registra como omitida, no como fallida: si no, cada `fragua resume` volvería a lanzarla
    const error = `Abortada por decisión de ${deQuien(actorActual())}; ${r.restaurado ? textoDeRestauracion(r.restaurado) : 'los archivos se restauraron'}`;
    this.log.append('task_skipped', { taskId: task.id, motivo: 'abortada', error }, { taskId: task.id });
    return { ...base, status: 'abortada', error };
  }

  /** Lo que constaba de la tarea al empezar esta ejecución. */
  _estadoPrevio(/** @type {string} */ id) { return this._conocidos?.get(id); }

  /** Antes de gastar nada: una dependencia que no existe o un círculo detienen la ejecución. */
  _comprobarDependencias(/** @type {any[]} */ tasks, /** @type {Set<string>} */ hechas) {
    const porId = new Map(tasks.map((t) => [String(t.id), t]));
    const existe = new Set([...porId.keys(), ...hechas, ...(this.options.conocidas ?? [])]);
    for (const t of tasks) {
      const falta = hechas.has(t.id) ? undefined : (t.dependencias ?? []).find((/** @type {string} */ dep) => !existe.has(dep));
      if (falta !== undefined) throw new Error(`La tarea ${t.id} depende de ${falta}, que no existe. Corrige las tareas y vuelve a ejecutar.`);
    }
    const vistas = new Set();
    const visitar = (/** @type {string} */ id, /** @type {string[]} */ camino) => {
      if (camino.includes(id)) throw new Error(`Dependencias en círculo: ${[...camino.slice(camino.indexOf(id)), id].join(' → ')}. Corrige las tareas y vuelve a ejecutar.`);
      if (vistas.has(id) || hechas.has(id)) return;
      for (const dep of porId.get(id)?.dependencias ?? []) visitar(dep, [...camino, id]);
      vistas.add(id);
    };
    for (const id of porId.keys()) visitar(id, []);
  }

  _topologicalLevels(tasks) {
    const taskMap = new Map(tasks.map(t => [t.id, t]));
    const inDegree = new Map(tasks.map(t => [t.id, 0]));

    for (const task of tasks) {
      for (const dep of task.dependencias ?? []) {
        if (taskMap.has(dep)) {
          inDegree.set(task.id, (inDegree.get(task.id) ?? 0) + 1);
        }
      }
    }

    const levels = [];
    let remaining = new Set(tasks.map(t => t.id));

    while (remaining.size > 0) {
      const ready = [...remaining].filter(id => (inDegree.get(id) ?? 0) === 0);
      if (ready.length === 0) {
        levels.push([...remaining].map(id => taskMap.get(id)));
        break;
      }
      levels.push(ready.map(id => taskMap.get(id)));
      for (const doneId of ready) {
        remaining.delete(doneId);
        for (const task of tasks) {
          if ((task.dependencias ?? []).includes(doneId)) {
            inDegree.set(task.id, Math.max(0, (inDegree.get(task.id) ?? 1) - 1));
          }
        }
      }
    }
    return levels;
  }

  _taskIsOptional(taskId, tasks) {
    return tasks.find(t => t.id === taskId)?.opcional ?? false;
  }

  _isCodeTask(task, agent) { return escribeCodigo(task, agent); }
}
