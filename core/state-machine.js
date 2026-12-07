/**
 * state-machine.js — Máquina de estados formal del pipeline FORGE
 */

import { ETAPAS_DE_CICLO, abrirCicloNuevo, cicloAjeno, idDeSpec, motivoCicloAjeno } from './spec-del-ciclo.js';

/**
 * @typedef {'idea'|'discovery'|'ir'|'design'|'spec'|'plan'|'tasks'|'code'|'done'} PipelineStep
 */

/**
 * @typedef {Object} Transition
 * @property {PipelineStep} from
 * @property {PipelineStep} to
 * @property {(estado: object) => string|null} [guard]
 * @property {boolean} [evidencia]  exige comprobar lo ejecutado (core/evidencia/etapas.js); quien llama aporta el verificador
 * @property {boolean} [plan]  exige el plan escrito de la spec activa (core/plan-activo.js); quien llama aporta el localizador
 * @property {(estado: object) => object} [action]
 */

/**
 * @typedef {Object} TransitionResult
 * @property {boolean} ok
 * @property {PipelineStep} from
 * @property {PipelineStep} to
 * @property {string} [error]
 * @property {{ anterior: string|null, activa: string|null }} [cicloNuevo]  se volvió a planificar: lo anterior no cuenta
 */

/** @type {Transition[]} */
const TRANSITIONS = [
  {
    from: 'idea',
    to: 'discovery',
    action: (e) => ({ ...e, pipeline_step: 'discovery', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'discovery',
    to: 'ir',
    guard: (e) => {
      if (!e.ir_generado) return 'El IR aún no ha sido generado (ir_generado=false)';
      return null;
    },
    action: (e) => ({ ...e, pipeline_step: 'ir', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'ir',
    to: 'design',
    guard: (e) => {
      if (!e.ir_path) return 'ir_path no registrado en el estado';
      return null;
    },
    action: (e) => ({ ...e, pipeline_step: 'design', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'design',
    to: 'spec',
    guard: (e) => {
      if (!e.product_design_aprobado) return 'El product design aún no ha sido aprobado';
      return null;
    },
    action: (e) => ({ ...e, pipeline_step: 'spec', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'spec',
    to: 'plan',
    guard: (e) => {
      // Los comandos SDD escriben `especificacion_activa`; el engine, `spec_activa`.
      if (!e.spec_activa && !e.especificacion_activa && !e.spec_draft_path) return 'No hay spec activa ni draft registrado';
      if (!e.spec_aprobado) return 'La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec';
      return null;
    },
    action: (e) => ({ ...e, pipeline_step: 'plan', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'plan',
    to: 'tasks',
    plan: true,
    action: (e) => ({ ...e, pipeline_step: 'tasks', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'tasks',
    to: 'code',
    evidencia: true,
    action: (e) => ({ ...e, pipeline_step: 'code', ultima_actualizacion: new Date().toISOString() }),
  },
  {
    from: 'code',
    to: 'done',
    evidencia: true,
    action: (e) => ({ ...e, pipeline_step: 'done', ultima_actualizacion: new Date().toISOString() }),
  },
];

/** @typedef {(estado: Record<string, any>) => { ok: true, ruta: string } | { ok: false, motivo: string }} LocalizarPlan */

/** Cuántos avances forzados se conservan en el estado (todos quedan además en el registro de eventos). */
const MAX_FORZADOS = 20;

/**
 * Los comandos /sdd.* registran la etapa en `fase_actual` con su propio
 * vocabulario. Cuando `pipeline_step` no existe, se traduce desde ahí.
 */
const DESDE_FASE = {
  descubrimiento: 'discovery',
  especificacion: 'spec',
  tareas_generadas: 'tasks',
  implementacion: 'code',
  implementacion_completa: 'done',
};

/** Qué hacer cuando no hay ese paso desde donde se está. */
function comoSeguir(/** @type {PipelineStep} */ from, /** @type {PipelineStep} */ to) {
  if (from === 'idea' && to === 'plan') return ' Anota la especificación con la orden de especificar (sdd.especificar): la etapa pasa a «spec».';
  if (ETAPAS_DE_CICLO.includes(from) && (to === 'spec' || to === 'plan')) {
    return ' Para empezar otra especificación, escríbela con la orden de especificar (sdd.especificar) y, aprobada, usa fragua step plan. Volver a planificar la misma lo decide una persona: fragua step plan --force --motivo "escribe aquí el motivo".';
  }
  return '';
}

export class PipelineStateMachine {
  /**
   * @param {import('./state-store.js').FileSystemStateStore} store
   * @param {import('./event-log.js').EventLog} log
   */
  constructor(store, log) {
    this.store = store;
    this.log = log;
  }

  /** @returns {PipelineStep} */
  currentStep() {
    const estado = this.store.read();
    // Reiniciada la etapa (`idea`), lo que anote después la orden de descubrir o de especificar vuelve a contar; nada de lo
    // que pide aprobación o evidencia
    if (estado.pipeline_step === 'idea' && (estado.fase_actual === 'descubrimiento' || estado.fase_actual === 'especificacion')) {
      return /** @type {PipelineStep} */ (DESDE_FASE[estado.fase_actual]);
    }
    return estado.pipeline_step ?? DESDE_FASE[estado.fase_actual] ?? 'idea';
  }

  /**
   * ¿La etapa es de una especificación y la activa es otra? (core/spec-del-ciclo.js)
   * @returns {{ delCiclo: string, activa: string, motivo: string }|null}
   */
  cicloAjeno() {
    const etapa = this.currentStep();
    const ajeno = cicloAjeno(this.store.read(), etapa);
    return ajeno ? { ...ajeno, motivo: motivoCicloAjeno(ajeno, etapa) } : null;
  }

  /**
   * ¿La etapa pide evidencia y solo consta porque la anotó una orden del asistente (`fase_actual`)?
   * @returns {boolean}
   */
  sinConfirmar() {
    const step = this.currentStep();
    return this.store.read().pipeline_step === undefined && TRANSITIONS.some(t => t.evidencia && t.to === step);
  }

  /**
   * @param {PipelineStep} to
   * @param {boolean} [force]  salta los guards; exige `opciones.motivo`, deja un evento firmado y queda anotado en el estado
   * @param {{ motivo?: string, quien?: Record<string, unknown>, firmar?: (payload: Record<string, unknown>) => string, verificarSpec?: (estado: Record<string, any>) => string|null, verificarEvidencia?: (estado: Record<string, any>, to: PipelineStep) => string|null, localizarPlan?: LocalizarPlan }} [opciones]
   *   `verificarSpec`: obligatorio para spec → plan sin `force`. `localizarPlan`: obligatorio para plan → tasks sin `force`. `verificarEvidencia`: obligatorio para llegar a `code` y a `done` sin `force`
   * @returns {TransitionResult}
   */
  advance(to, force = false, opciones = {}) {
    const from = this.currentStep();
    const estado = this.store.read();
    const ajeno = this.cicloAjeno();
    // Volver a planificar: con otra especificación activa, con las mismas guardas que la primera vez; con la misma, solo
    // forzando (spec 2026-12-04-segunda-especificacion)
    const reabre = to === 'plan' && ETAPAS_DE_CICLO.includes(from) && (ajeno !== null || (force && from !== 'plan'));
    if (ajeno && !reabre && !force) return { ok: false, from, to, error: ajeno.motivo };
    // Una etapa que solo anotó una orden del asistente se puede pedir: se confirma con la misma evidencia
    const confirma = from === to && this.sinConfirmar();
    const transition = reabre
      ? TRANSITIONS.find(t => t.from === 'spec' && t.to === 'plan')
      : TRANSITIONS.find(t => t.to === to && (confirma || t.from === from));

    if (!transition) {
      return {
        ok: false,
        from,
        to,
        error: `Transición inválida: ${from} → ${to}. Transiciones válidas desde ${from}: [${TRANSITIONS.filter(t => t.from === from).map(t => t.to).join(', ')}]${comoSeguir(from, to) && '.' + comoSeguir(from, to)}`,
      };
    }

    if (!force && transition.guard) {
      const guardError = transition.guard(estado);
      if (guardError) {
        return { ok: false, from, to, error: `Guard bloqueó la transición: ${guardError}` };
      }
      // spec → plan: además del booleano, el registro firmado de la aprobación. Lo aporta quien llama (con su cwd) y es
      // OBLIGATORIO: sin verificador la transición falla cerrada, para que ningún llamador futuro llegue a `plan` solo con
      // el booleano de estado.json (revisión independiente 2026-11-10, hallazgo 2; spec aprobaciones-con-identidad, CA-006-01).
      if (transition.from === 'spec' && to === 'plan') {
        if (typeof opciones.verificarSpec !== 'function') {
          return { ok: false, from, to, error: 'Guard bloqueó la transición: spec → plan exige comprobar el registro firmado de la aprobación y quien llama no aportó el verificador (opciones.verificarSpec). Usa `fragua step plan`.' };
        }
        const motivoSpec = opciones.verificarSpec(estado);
        if (motivoSpec) return { ok: false, from, to, error: `Guard bloqueó la transición: ${motivoSpec}` };
      }
    }

    // Abrir la construcción y cerrar exigen evidencia de lo ejecutado; sin verificador falla cerrada, como spec → plan
    if (!force && transition.evidencia) {
      if (typeof opciones.verificarEvidencia !== 'function') {
        return { ok: false, from, to, error: `Guard bloqueó la transición: llegar a ${to} exige comprobar la evidencia y quien llama no aportó el verificador (opciones.verificarEvidencia). Usa \`fragua step ${to}\`.` };
      }
      const motivoEvidencia = opciones.verificarEvidencia(estado, to);
      if (motivoEvidencia) return { ok: false, from, to, error: `Guard bloqueó la transición: ${motivoEvidencia}` };
    }

    // plan → tasks: el plan tiene que estar escrito. Se mira el archivo (lo aporta quien llama, con su cwd) y la ruta que
    // se comprobó es la que queda anotada en `plan_activo`, diga lo que diga el estado
    /** @type {string|null} */
    let plan = null;
    if (!force && transition.plan) {
      if (typeof opciones.localizarPlan !== 'function') {
        return { ok: false, from, to, error: 'Guard bloqueó la transición: plan → tasks exige comprobar el plan escrito y quien llama no aportó el localizador (opciones.localizarPlan). Usa `fragua step tasks`.' };
      }
      const r = opciones.localizarPlan(estado);
      if (r.ok === false) return { ok: false, from, to, error: `Guard bloqueó la transición: ${r.motivo}` };
      plan = r.ruta;
    }

    /** @type {{ from: string, to: string, motivo: string, cuando: string }|null} */
    let forzado = null;
    // --force: motivo obligatorio y evento firmado ANTES de escribir el estado (spec 2026-11-06-aprobaciones-con-identidad).
    // Sin motivo o sin forma de firmar no se salta nada.
    if (force) {
      const motivo = String(opciones.motivo ?? '').trim();
      if (motivo.length < 10) {
        return { ok: false, from, to, error: 'Forzar una transición exige un motivo de al menos 10 caracteres (fragua step <paso> --force --motivo "escribe aquí el motivo")' };
      }
      if (typeof opciones.firmar !== 'function') {
        return { ok: false, from, to, error: 'Forzar una transición exige poder firmar el evento; no se fuerza nada.' };
      }
      const datos = { step: to, from, motivo: motivo.slice(0, 500), quien: opciones.quien ?? null, cuando: new Date().toISOString() };
      this.log.append('pipeline_step_forzado', { ...datos, firma: opciones.firmar(datos) }, { pipelineStep: to });
      forzado = { from, to, motivo: datos.motivo, cuando: datos.cuando };
    }

    const nuevoEstado = transition.action ? transition.action(estado) : { ...estado, pipeline_step: to };
    const cicloNuevo = reabre || (force && ajeno !== null);
    if (cicloNuevo) abrirCicloNuevo(nuevoEstado, new Date().toISOString());
    const spec = idDeSpec(estado);
    if (ETAPAS_DE_CICLO.includes(to) && spec) nuevoEstado.spec_del_ciclo = spec;
    if (plan !== null) nuevoEstado.plan_activo = plan;
    // Lo avanzado sin comprobaciones queda a la vista en el propio estado, no solo en el registro de eventos
    if (forzado) nuevoEstado.avances_forzados = [...(Array.isArray(estado.avances_forzados) ? estado.avances_forzados : []), forzado].slice(-MAX_FORZADOS);
    this.store.write(nuevoEstado);
    this.log.append('pipeline_step_changed', { step: to, from, force, ...(spec ? { spec } : {}), ...(cicloNuevo ? { ciclo_nuevo: true } : {}) }, { pipelineStep: to });

    return { ok: true, from, to, ...(cicloNuevo ? { cicloNuevo: { anterior: ajeno?.delCiclo ?? null, activa: spec } } : {}) };
  }

  /**
   * Solo reinicia (`idea`): es el único uso (fragua reset). Situar el pipeline en `plan` o más allá desde aquí saltaría la
   * aprobación firmada de la spec (spec aprobacion-verificable-en-todos-los-caminos, CA-001-03): para avanzar existe `advance`.
   * Un reinicio que cambia de etapa es otro paso forzado: deja el mismo evento firmado, se anota en el estado y no borra de ahí
   * lo que se forzó antes (spec segunda-ronda-configuracion-y-forzados, CA-003-01).
   * @param {PipelineStep} step
   * @param {{ motivo?: string|null, quien?: unknown, firmar?: (payload: Record<string, unknown>) => string|null }} [opciones]
   */
  forceStep(step, opciones = {}) {
    if (step !== 'idea') {
      throw new Error(`forceStep solo admite "idea" (reinicio); para avanzar a "${step}" usa advance() con la verificación de la spec (fragua step).`);
    }
    const from = this.currentStep();
    const estado = this.store.read();
    const nuevo = { ...estado, pipeline_step: step, ultima_actualizacion: new Date().toISOString() };
    // La fase anotada y la especificación del ciclo eran de lo que se reinicia; si se había planificado, nada de aquello
    // cuenta en lo siguiente
    delete nuevo.fase_actual;
    delete nuevo.spec_del_ciclo;
    if (ETAPAS_DE_CICLO.includes(from)) abrirCicloNuevo(nuevo, nuevo.ultima_actualizacion);
    if (from !== step) {
      const escrito = String(opciones.motivo ?? '').trim();
      const motivo = (escrito ? `reinicio: ${escrito}` : 'reinicio sin motivo escrito').slice(0, 500);
      const datos = { step, from, motivo, quien: opciones.quien ?? null, cuando: nuevo.ultima_actualizacion };
      this.log.append('pipeline_step_forzado', { ...datos, firma: opciones.firmar?.(datos) ?? null }, { pipelineStep: step });
      nuevo.avances_forzados = [...(Array.isArray(estado.avances_forzados) ? estado.avances_forzados : []), { from, to: step, motivo, cuando: datos.cuando }].slice(-MAX_FORZADOS);
    }
    this.store.write(nuevo);
    this.log.append('pipeline_step_changed', { step, forced: true }, { pipelineStep: step });
  }

  /** @returns {PipelineStep[]} */
  availableTransitions() {
    const from = this.currentStep();
    if (this.cicloAjeno()) return ['plan'];
    return TRANSITIONS.filter(t => t.from === from).map(t => t.to);
  }

  /**
   * @param {{ verificarEvidencia?: (estado: Record<string, any>, to: PipelineStep) => string|null, localizarPlan?: LocalizarPlan }} [opciones]
   *   con verificador se comprueba además la evidencia: la de una etapa sin confirmar y la del siguiente paso. Con
   *   localizador se comprueba el plan escrito; sin él solo se mira si el estado anota alguno
   * @returns {string[]}
   */
  validateCurrentStep(opciones = {}) {
    const step = this.currentStep();
    const estado = this.store.read();
    const ajeno = this.cicloAjeno();
    if (ajeno) return [ajeno.motivo];
    const errors = [];
    const sinConfirmar = this.sinConfirmar();
    for (const t of TRANSITIONS.filter(t => t.from === step || (sinConfirmar && t.to === step))) {
      if (t.guard) {
        const err = t.guard(estado);
        if (err) errors.push(err);
      }
      if (t.plan) {
        const r = opciones.localizarPlan?.(estado);
        if (r?.ok === false) errors.push(r.motivo);
        else if (!r && !estado.plan_activo) errors.push('No hay plan activo registrado');
      }
      if (t.evidencia && opciones.verificarEvidencia) {
        const err = opciones.verificarEvidencia(estado, t.to);
        if (err) errors.push(err);
      }
    }
    return errors;
  }
}
