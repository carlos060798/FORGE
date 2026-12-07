/**
 * orchestrator.js — Motor central de ejecución del pipeline FORGE
 */

import { LlmAgentAdapter } from './agent-registry.js';
import { bus } from './event-bus.js';
import { sessionBudget } from './session-budget.js';
import { circuitBreaker } from './execution-context.js';
import { ErrorConsumo } from './libro-costos.js';
import { eventosDelCiclo } from './spec-del-ciclo.js';

const CODE_AGENTS = new Set(['desarrollador-backend', 'desarrollador-frontend', 'tester']);

export class Orchestrator {
  /**
   * @param {import('./agent-registry.js').AgentRegistry} registry
   * @param {import('./state-machine.js').PipelineStateMachine} stateMachine
   * @param {import('./event-log.js').EventLog} log
   * @param {import('./state-store.js').FileSystemStateStore} store
   * @param {{ cwd: string, parallelThreshold?: number, stopOnFailure?: boolean, runner?: import('./runners/runner.js').Runner, ciclo?: import('./ciclo/index.js').CicloVerificado, libro?: import('./libro-costos.js').LibroDeSesion, decision?: { decision: string, taskIds: string[], iteracionesExtra?: number, presupuestoExtra?: number } }} options
   *   Con `ciclo`, las tareas de código pasan por el ciclo verificado y se ejecutan en secuencia.
   *   Con `libro` (motor clásico), no se inicia ninguna llamada con el tope alcanzado y cada una se anota en el libro; va en secuencia.
   */
  constructor(registry, stateMachine, log, store, options) {
    this.registry     = registry;
    this.stateMachine = stateMachine;
    this.log          = log;
    this.store        = store;
    /** Un proveedor respondió sin datos de consumo: no se inicia ninguna llamada más (ver _puedeLlamar) */
    this._consumoNoInformado = false;
    this.options = {
      parallelThreshold: 3,
      stopOnFailure: true,
      runner: undefined,
      ciclo: undefined,
      decision: undefined,
      ...options,
    };
  }

  async run(tasks, apiKey) {
    const startTime = Date.now();
    const completedTasks = [];
    const failedTasks = [];
    const pausedTasks = [];
    const abortedTasks = [];

    // Los identificadores de tarea se repiten entre especificaciones: solo cuenta lo anotado en el ciclo vigente
    const knownStates = this.log.replayTaskStates(eventosDelCiclo(this.log.readAll(), this.store?.read() ?? {}));
    const completed = new Set(
      [...knownStates.entries()]
        .filter(([, v]) => v.estado === 'completada')
        .map(([id]) => id)
    );

    const levels = this._topologicalLevels(tasks);

    for (const level of levels) {
      const pending = level.filter(t => !completed.has(t.id));
      if (pending.length === 0) continue;

      // En modo ciclo el área de trabajo y el presupuesto son compartidos: nunca en paralelo
      // Con libro de costos tampoco: la parada dura exige comprobar el libro antes de CADA llamada
      const levelResults = !this.options.ciclo && !this.options.libro && pending.length >= this.options.parallelThreshold
        ? await this._runParallel(pending, apiKey)
        : await this._runSequential(pending, apiKey);

      for (const result of levelResults) {
        if (result.status === 'completada') {
          completedTasks.push(result);
          completed.add(result.taskId);
        } else if (result.status === 'en_revision') {
          // Hace falta la decisión de una persona: no se sigue con las tareas siguientes
          pausedTasks.push(result);
          return { ok: false, completedTasks, failedTasks, pausedTasks, abortedTasks, totalDurationMs: Date.now() - startTime, ...(result.presupuestoAgotado ? { presupuestoAgotado: result.presupuestoAgotado } : {}) };
        } else if (result.status === 'abortada') {
          // Decision humana, no un fallo: se detiene sin marcar error (las siguientes dependen de ella)
          abortedTasks.push(result);
          return { ok: true, completedTasks, failedTasks, pausedTasks, abortedTasks, totalDurationMs: Date.now() - startTime };
        } else if (result.status === 'fallida') {
          failedTasks.push(result);
          if (!this._taskIsOptional(result.taskId, tasks) && this.options.stopOnFailure) {
            return { ok: false, completedTasks, failedTasks, pausedTasks, abortedTasks, totalDurationMs: Date.now() - startTime };
          }
        }
      }
    }

    return { ok: failedTasks.length === 0, completedTasks, failedTasks, pausedTasks, abortedTasks, totalDurationMs: Date.now() - startTime };
  }

  async runReviewParallel(reviewerNames, sharedPrompt, apiKey) {
    const tasks = reviewerNames.map((agente, i) => ({
      id: `REVIEW-${String(i).padStart(3, '0')}`,
      agente,
      prompt: sharedPrompt,
    }));
    return this._runParallel(tasks, apiKey);
  }

  async _runParallel(tasks, apiKey) {
    this.log.append('custom', { message: `Iniciando ${tasks.length} tareas en paralelo`, taskIds: tasks.map(t => t.id) });
    const results = await Promise.allSettled(tasks.map(t => this._executeTask(t, apiKey)));
    return results.map((r, i) => {
      if (r.status === 'fulfilled') return r.value;
      const task = tasks[i];
      return { taskId: task.id, agente: task.agente, status: 'fallida', output: '', error: r.reason?.message ?? 'Error no capturado', durationMs: 0 };
    });
  }

  async _runSequential(tasks, apiKey) {
    const results = [];
    for (const task of tasks) {
      const result = await this._executeTask(task, apiKey);
      results.push(result);
      if (result.status === 'en_revision' || result.status === 'abortada') break;
      if (result.status === 'fallida' && !task.opcional && this.options.stopOnFailure) break;
    }
    return results;
  }

  /**
   * Parada dura del motor clásico: ¿se puede iniciar otra llamada a un modelo? Antes de la llamada, no después.
   * Un proveedor que respondió sin datos de consumo también detiene: no se sabe cuánto costó.
   */
  _puedeLlamar() {
    return !this._consumoNoInformado && (this.options.libro?.puedeLlamar() ?? true);
  }

  /** La tarea no se inicia: queda en revisión por presupuesto (código 3 en la CLI) y `fragua resume` puede ampliar el tope. */
  _detenidaPorPresupuesto(task, start) {
    const p = this.options.libro.presupuesto;
    const detalle = this._consumoNoInformado
      ? `Un proveedor respondió sin datos de consumo y no se puede contabilizar el gasto (${p.gastado_usd.toFixed(2)} de ${p.tope_usd.toFixed(2)} USD contabilizados). No se inicia ninguna llamada más.`
      : `Se alcanzó el tope de gasto: ${p.gastado_usd.toFixed(2)} de ${p.tope_usd.toFixed(2)} USD. No se inicia ninguna llamada más; para seguir: fragua resume --decision continuar --presupuesto-extra <USD>`;
    const datos = { taskId: task.id, motivo: 'presupuesto', detalle, gastado_usd: p.gastado_usd, tope_usd: p.tope_usd };
    this.log.append('task_paused', datos, { taskId: task.id, agent: task.agente });
    return {
      taskId: task.id, agente: task.agente, status: 'en_revision', output: '', durationMs: Date.now() - start, error: detalle,
      ciclo: { revision: { motivo: 'presupuesto', detalle } },
      presupuestoAgotado: { taskId: task.id, gastado_usd: p.gastado_usd, tope_usd: p.tope_usd },
    };
  }

  async _executeTask(task, apiKey) {
    const start = Date.now();

    if (this.options.libro && !this._puedeLlamar()) return this._detenidaPorPresupuesto(task, start);

    if (circuitBreaker.nivel === 'sandbox') {
      const error = 'CircuitBreaker activo (nivel sandbox) — tarea omitida. Resuelve los errores anteriores.';
      await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error });
      return { taskId: task.id, agente: task.agente, status: 'omitida', output: '', error, durationMs: 0 };
    }

    if (!circuitBreaker.puedeEjecutarAgente(task.agente)) {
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

    if (this.options.ciclo && this._isCodeTask(task, def)) {
      return this._executeConCiclo(task, start);
    }

    const estado = this.store.read();
    const ctx = {
      cwd: this.options.cwd,
      userPrompt: task.prompt,
      forgeState: JSON.stringify(estado, null, 2),
      extraContext: task.extraContext,
    };

    const agent = new LlmAgentAdapter(def, apiKey, undefined, this.options.cwd);
    this.log.append('agent_invoked', { agente: task.agente, taskId: task.id }, { taskId: task.id, agent: task.agente });

    const agentResult = /** @type {any} */ (await agent.execute(ctx));
    // El libro común anota lo gastado en cuanto vuelve la llamada (también si falló: pudo cobrarse)
    const consumoNoInformado = this._anotarGasto(agentResult, agent, def);
    this.log.append('agent_result', { taskId: task.id, ok: agentResult.ok, inputTokens: agentResult.inputTokens, outputTokens: agentResult.outputTokens }, { taskId: task.id, agent: task.agente });
    await bus.emit('agent:result', {
      agente: task.agente, taskId: task.id,
      tokens_input: agentResult.inputTokens ?? 0, tokens_output: agentResult.outputTokens ?? 0,
      // Caché de prompts: tokens guardados y reutilizados, que tokens_input NO incluye
      tokens_cache_escritura: agentResult.cacheCreationTokens ?? 0, tokens_cache_lectura: agentResult.cacheReadTokens ?? 0,
      proveedor: agentResult.provider ?? agent._provider?.nombre,
      modelo: agentResult.modelo ?? agent._provider?.resolveModelId?.(def.model ?? 'sonnet') ?? def.model ?? 'sonnet', durationMs: agentResult.durationMs ?? 0,
      ok: agentResult.ok,
    });

    if (consumoNoInformado) {
      const error = consumoNoInformado;
      this.log.append('task_failed', { taskId: task.id, error }, { taskId: task.id });
      await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error });
      return { taskId: task.id, agente: task.agente, status: 'fallida', output: '', durationMs: Date.now() - start, error };
    }

    if (!agentResult.ok) {
      const error = agentResult.error ?? 'El agente falló sin mensaje de error';
      this.log.append('task_failed', { taskId: task.id, error }, { taskId: task.id });
      await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error });
      return { taskId: task.id, agente: task.agente, status: 'fallida', output: '', durationMs: Date.now() - start, error };
    }

    let runnerResult;
    if (this.options.runner && this._isCodeTask(task, def)) {
      const rr = await this._runTests();
      runnerResult = { ok: rr.ok, stdout: rr.stdout, stderr: rr.stderr };
      this.log.append('runner_result', { taskId: task.id, ok: rr.ok, exitCode: rr.exitCode }, { taskId: task.id });

      if (!rr.ok) {
        this.log.append('task_failed', { taskId: task.id, reason: 'runner_failed' }, { taskId: task.id });
        await bus.emit('task:failed', { taskId: task.id, agente: task.agente, error: `Runner falló: ${rr.stderr.slice(0, 300)}` });
        return { taskId: task.id, agente: task.agente, status: 'fallida', output: agentResult.output, durationMs: Date.now() - start, error: `Runner falló: ${rr.stderr.slice(0, 300)}`, runnerResult };
      }
    }

    this.log.appendEnvelope('task_completed', { taskId: task.id }, { from: `agente:${task.agente}`, to: 'pipeline' }, { taskId: task.id });
    await bus.emit('task:completed', { taskId: task.id, agente: task.agente, durationMs: agentResult.durationMs ?? 0 });
    return { taskId: task.id, agente: task.agente, status: 'completada', output: agentResult.output, durationMs: Date.now() - start, runnerResult };
  }

  /**
   * Anota en el libro común (si hay) lo que costó la llamada. Devuelve un mensaje si el proveedor no
   * informó del consumo: entonces no se inicia ninguna llamada más (falla cerrado, como el ciclo).
   */
  _anotarGasto(agentResult, agent, def) {
    const libro = this.options.libro;
    if (!libro) return null;
    const proveedor = String(agentResult.provider ?? agent._provider?.nombre ?? '');
    const modelo = String(agentResult.modelo ?? agent._provider?.resolveModelId?.(def.model ?? 'sonnet') ?? def.model ?? 'sonnet');
    try {
      // Intentos cancelados por tiempo: el proveedor pudo cobrar su entrada aunque no hubiera respuesta
      const estimados = agentResult.tokensEstimadosCancelados ?? agentResult.tokensEstimados;
      if (agentResult.abortada === true || agentResult.intentosCancelados > 0) libro.registrarAbortada({ abortada: true, tokensEstimados: estimados, proveedor, modelo });
      if (agentResult.ok) {
        libro.registrar({
          proveedor, modelo, inputTokens: agentResult.inputTokens, outputTokens: agentResult.outputTokens,
          cacheCreationTokens: agentResult.cacheCreationTokens, cacheReadTokens: agentResult.cacheReadTokens,
        });
      }
    } catch (e) {
      if (!(e instanceof ErrorConsumo)) throw e;
      this._consumoNoInformado = true;
      return e.message;
    }
    return null;
  }

  /**
   * Tarea de código en modo ciclo: planificar, escribir pruebas, implementar y
   * ejecutar en el entorno aislado hasta que pasen o haga falta una persona.
   */
  async _executeConCiclo(task, start) {
    const decision = this.options.decision?.taskIds?.includes(task.id) ? this.options.decision : undefined;
    const r = await this.options.ciclo.ejecutar(task, decision);
    const base = {
      taskId: task.id, agente: task.agente, output: '', durationMs: Date.now() - start,
      ciclo: { iteracion: r.estado.iteracion, resultado: r.estado.resultado, gastado_usd: r.estado.presupuesto.gastado_usd, revision: r.estado.revision, ...(r.estado.revisionAutomatica ? { revisionAutomatica: r.estado.revisionAutomatica } : {}) },
    };

    if (r.status === 'completada') {
      this.log.appendEnvelope('task_completed', { taskId: task.id, resultado: r.estado.resultado, iteraciones: r.estado.iteracion }, { from: `agente:${task.agente}`, to: 'pipeline' }, { taskId: task.id });
      await bus.emit('task:completed', { taskId: task.id, agente: task.agente, durationMs: base.durationMs });
      return { ...base, status: 'completada' };
    }
    if (r.status === 'en_revision') {
      return { ...base, status: 'en_revision', error: r.estado.revision?.detalle ?? r.estado.revision?.motivo };
    }
    // Abortada por decisión humana: no es un fallo del agente, no cuenta para el circuit breaker
    // Se registra como omitida, no como fallida: si no, cada `fragua resume` volvería a lanzarla
    const error = 'Abortada por decisión humana; los archivos se restauraron';
    this.log.append('task_skipped', { taskId: task.id, motivo: 'abortada', error }, { taskId: task.id });
    return { ...base, status: 'abortada', error };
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

  _isCodeTask(task, agent) {
    if (agent?.is_code_agent !== undefined) return agent.is_code_agent;
    return CODE_AGENTS.has(task.agente);
  }

  async _runTests() {
    try {
      const result = await this.options.runner.test(this.options.cwd);
      this.log.append('runner_started', { command: 'test', cwd: this.options.cwd });
      return result;
    } catch (err) {
      return { ok: false, exitCode: 1, stdout: '', stderr: String(err) };
    }
  }
}
