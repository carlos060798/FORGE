/**
 * estado.js — Esquema, valores por defecto y validación del estado del ciclo verificado
 */

import { validarPerfilGuardado } from './perfiles.js';

export const SCHEMA_VERSION = '1.0';

export const CATEGORIAS    = ['pass', 'fail', 'timeout', 'infra_error'];
export const MOTIVOS       = ['iteraciones', 'presupuesto', 'infraestructura', 'dependencias', 'salida_invalida', 'exito_sospechoso', 'sin_progreso', 'pruebas_no_fallan', 'pruebas_debiles', 'perfil', 'puerta', 'regresion', 'revision_incompleta'];
export const ESTADOS_ROJO  = ['fallan', 'pasan', 'exenta', 'sin_comprobar'];
export const RESULTADOS    = ['en_curso', 'exito', 'revision_pendiente', 'aceptada_por_humano', 'abortada'];
export const ESTADOS_GASTO = ['ok', 'degradado', 'agotado'];

/**
 * @typedef {Object} Ejecucion
 * @property {number} iteracion
 * @property {'pass'|'fail'|'timeout'|'infra_error'} categoria
 * @property {number|null} exitCode
 * @property {boolean} timedOut
 * @property {boolean} oomKilled
 * @property {number} durationMs
 * @property {string[]} [sospecha]  motivos por los que un `pass` no se da por bueno (core/ciclo/sospecha.js)
 * @property {string} [huellaSalida]  sha256 de la salida normalizada (core/ciclo/huella.js); vacía si no hubo salida
 * @property {string} [puerta]  motivo por el que una puerta declarada (core/puertas) no dejó pasar la ejecución; su salida va en stdoutCola
 * @property {string} stdoutCola
 * @property {string} stderrCola
 */

/**
 * @typedef {Object} Presupuesto
 * @property {number} tope_usd
 * @property {number} umbral_degradacion_usd
 * @property {number} gastado_usd
 * @property {'ok'|'degradado'|'agotado'} estado
 * @property {number} llamadas
 * @property {number} tokens_in
 * @property {number} tokens_out
 */

/**
 * Resultado de medir las pruebas por mutación (core/ciclo/mutacion.js, ADR-20).
 * @typedef {Object} Mutacion
 * @property {number} probadas
 * @property {number} detectadas
 * @property {number} [tiempoAgotado]  cambios que agotaron el tiempo: fuera del denominador, ni detectados ni supervivientes
 * @property {number} [noConcluyentes]  alteraciones que no compilan, no cargan o matan el entorno: fuera del denominador
 * @property {'ok'|'falla'|'infraestructura'|'no_medida'} [lineaBase]  resultado de la copia sin alterar
 * @property {number|null} puntuacion   detectadas / probadas; null si no hubo ninguna alteración concluyente
 * @property {boolean} parcial          no se probaron todas las alteraciones posibles
 * @property {'tope_alteraciones'|'tiempo'|'infraestructura'|'linea_base'} [motivoParcial]
 * @property {number} [candidatas]      alteraciones posibles antes de aplicar el tope
 * @property {{ ruta: string, linea: number, operador: string, antes: string, despues: string }[]} sobrevivientes
 * @property {string} [omitida]         por qué no se midió (no había nada que alterar)
 * @property {boolean} [sinCobertura]   el ejecutor no ofreció cobertura: la muestra no está filtrada por lo que ejecutan las pruebas (N-02)
 * @property {string} [motivoSinCobertura]
 * @property {number} [fueraDeCobertura]  alteraciones posibles descartadas por no ejecutarlas ninguna prueba
 * @property {{ ruta: string, lineas: number }[]} [archivosOmitidos]  archivos que no se midieron por el tope de archivos
 * @property {{ ruta: string, probadas: number, detectadas: number }[]} [porArchivo]
 * @property {string} [detalleInfra]
 * @property {number} refuerzos         rondas de refuerzo de las pruebas ya hechas en esta tarea
 */

/**
 * Resultado del nodo `revisar` (core/ciclo/nodo-revision.js, ADR-74). Consultivo: garantía G0.
 * @typedef {Object} RevisionAutomatica
 * @property {1} version
 * @property {'completa'|'incompleta'} estado
 * @property {string} [motivo]  código de causa (core/revision/texto.js)
 * @property {number} gastado_usd  gasto de revisión acumulado en la tarea
 * @property {string} huella  sha256 de lo enviado y lo omitido
 * @property {number} archivos
 * @property {{ruta: string, motivo: string}[]} omitidos
 * @property {{paso: string, estado: 'completa'|'incompleta', motivo?: string, detalle?: string, modelo?: string, proveedor?: string, hallazgos: import('../revision/hallazgos.js').Hallazgo[], total: number, descartados?: {formato: number, fuera_del_cambio: number, duplicados: number}}[]} pasos
 * @property {'G0'} garantia
 */

/**
 * @typedef {Object} EstadoCiclo
 * @property {string} schemaVersion
 * @property {string} runId
 * @property {string} threadId
 * @property {string} taskId
 * @property {string} cwd
 * @property {{id: string, descripcion: string, agente: string, archivos: string[], cas: string[], criterioCmd?: string, parte_de_codigo_existente?: boolean, no_cambiar?: string[], seccion_plan?: string|string[], provee?: string[], consume?: string[], pantalla?: string}} tarea
 * @property {{pasos: string[], archivosObjetivo: string[]}|null} plan
 * @property {string} [memoria]  lo que la memoria del proyecto dice de los archivos, fijado al planificar (memoria-prompt.js)
 * @property {{fragmentos: {ruta: string, origen: string, bytes: number}[], bytesTotales: number, truncado: boolean}} contexto
 * @property {{archivos: {ruta: string, sha256: string}[], comando: string}} pruebas
 * @property {{archivos: {ruta: string, sha256: string}[]}} implementacion
 * @property {{estado: 'fallan'|'pasan'|'exenta'|'sin_comprobar', reintentado: boolean}|null} [rojo]  comprobación de que las pruebas fallan antes de implementar
 * @property {{base: 'verde'}} [regresion]  la línea base de `no_cambiar` se comprobó en verde antes de implementar (core/ciclo/regresion.js)
 * @property {Mutacion|null} [mutacion]  última medición de las pruebas por mutación; null si no se ha medido
 * @property {RevisionAutomatica} [revisionAutomatica]  lectura consultiva del cambio por un modelo (ADR-74); solo si `revision.modo` la activa
 * @property {Ejecucion[]} ejecuciones
 * @property {number} iteracion
 * @property {number} maxIteraciones
 * @property {Presupuesto} presupuesto
 * @property {{motivo: string, reanudarEn: string, detalle?: string, decision?: string, ts?: string}|null} revision
 * @property {'en_curso'|'exito'|'revision_pendiente'|'aceptada_por_humano'|'abortada'} resultado
 * @property {import('./rechazos.js').Rechazo|null} [rechazo]  último rechazo de escritura, para no pagarlo una tercera vez (E2-01)
 * @property {import('./nota.js').Nota[]} [notas]  datos que dio la persona con `resume --nota`; llegan a los agentes sin cambiar lo aprobado
 * @property {'bloque'|'turnos'} [implementador]  modo con el que el implementador trabaja en este hilo (ADR-21); lo fija su primer intento
 * @property {number} [turnos]  turnos del implementador respondidos en esta tarea (solo en modo turnos)
 * @property {Record<string, import('./perfiles.js').Perfil>} [perfiles]  perfil efectivo de cada rol (planner, qa, coder) la primera vez que corrió; al reanudar manda la intersección con el nuevo (perfiles.js)
 */

/**
 * @param {{id: string, prompt?: string, descripcion?: string, agente: string, archivos?: string[], cubre_cas?: string[], cas?: string[], criterioCmd?: string, parte_de_codigo_existente?: boolean, no_cambiar?: string[], seccion_plan?: string, provee?: string[], consume?: string[], pantalla?: string}} tarea
 * @param {{runId: string, cwd: string, maxIteraciones?: number, tope_usd?: number, umbral_degradacion_usd?: number}} opciones
 * @returns {EstadoCiclo}
 */
export function estadoInicial(tarea, opciones) {
  return {
    schemaVersion: SCHEMA_VERSION,
    runId:    opciones.runId,
    threadId: `${opciones.runId}:${tarea.id}`,
    taskId:   tarea.id,
    cwd:      opciones.cwd,
    tarea: {
      id:          tarea.id,
      descripcion: tarea.descripcion ?? tarea.prompt ?? '',
      agente:      tarea.agente,
      archivos:    tarea.archivos ?? [],
      cas:         tarea.cas ?? tarea.cubre_cas ?? [],
      ...(tarea.criterioCmd ? { criterioCmd: tarea.criterioCmd } : {}),
      // E3-02: la sección del plan que cita y lo que provee y consume, para el mensaje de quien escribe
      ...((typeof tarea.seccion_plan === 'string' || Array.isArray(tarea.seccion_plan)) && tarea.seccion_plan.length > 0 ? { seccion_plan: tarea.seccion_plan } : {}),
      ...(Array.isArray(tarea.provee) && tarea.provee.length > 0 ? { provee: tarea.provee.filter((x) => typeof x === 'string') } : {}),
      ...(Array.isArray(tarea.consume) && tarea.consume.length > 0 ? { consume: tarea.consume.filter((x) => typeof x === 'string') } : {}),
      // D2-04: pantalla marcada (también vale la línea «Pantalla: <id>» del enunciado)
      ...(typeof tarea.pantalla === 'string' && tarea.pantalla ? { pantalla: tarea.pantalla } : {}),
      // La tarea declara que parte de un comportamiento que ya existe: exenta del rojo obligatorio (ADR-20)
      ...(tarea.parte_de_codigo_existente === true ? { parte_de_codigo_existente: true } : {}),
      // Pruebas existentes que no deben romperse (HU-006). Se conserva tal cual: la validación pide revisión si no vale
      // Lo que no sea una lista de textos se guarda como lista vacía: el estado sigue siendo válido y la revisión lo rechaza con un mensaje
      ...(tarea.no_cambiar !== undefined ? { no_cambiar: Array.isArray(tarea.no_cambiar) && tarea.no_cambiar.every((r) => typeof r === 'string') ? tarea.no_cambiar : [] } : {}),
    },
    plan: null,
    contexto: { fragmentos: [], bytesTotales: 0, truncado: false },
    pruebas: { archivos: [], comando: '' },
    implementacion: { archivos: [] },
    rojo: null,
    mutacion: null,
    ejecuciones: [],
    iteracion: 0,
    maxIteraciones: opciones.maxIteraciones ?? 5,
    presupuesto: {
      tope_usd:               opciones.tope_usd ?? 2.0,
      umbral_degradacion_usd: opciones.umbral_degradacion_usd ?? 1.5,
      gastado_usd: 0,
      estado: 'ok',
      llamadas: 0,
      tokens_in: 0,
      tokens_out: 0,
    },
    revision: null,
    resultado: 'en_curso',
  };
}

/**
 * Aplica la actualización parcial que devuelve un nodo.
 * `ejecuciones` se acumula; el resto de campos se reemplaza.
 * @param {EstadoCiclo} estado
 * @param {Partial<EstadoCiclo>} parcial
 * @returns {EstadoCiclo}
 */
export function aplicar(estado, parcial) {
  const siguiente = { ...estado, ...parcial };
  if (parcial.ejecuciones) {
    siguiente.ejecuciones = estado.ejecuciones.concat(parcial.ejecuciones);
  }
  return siguiente;
}

/**
 * @param {unknown} estado
 * @returns {string[]} errores; vacío si el estado es válido
 */
export function validarEstado(estado) {
  const errores = [];
  const e = /** @type {any} */ (estado);
  if (!e || typeof e !== 'object') return ['el estado no es un objeto'];

  if (e.schemaVersion !== SCHEMA_VERSION) errores.push(`schemaVersion desconocida: ${JSON.stringify(String(e.schemaVersion).slice(0, 40))}. Este lector entiende: ${SCHEMA_VERSION}. No se interpreta lo mejor posible.`);
  for (const campo of ['runId', 'threadId', 'taskId', 'cwd']) {
    if (typeof e[campo] !== 'string' || e[campo] === '') errores.push(`${campo} debe ser un texto no vacío`);
  }
  if (!e.tarea || typeof e.tarea.id !== 'string') errores.push('tarea.id ausente');
  if (!Array.isArray(e.ejecuciones)) errores.push('ejecuciones debe ser una lista');
  else for (const ej of e.ejecuciones) {
    if (!CATEGORIAS.includes(ej?.categoria)) errores.push(`categoría de ejecución desconocida: ${ej?.categoria}`);
    // Opcional: los puntos de guardado anteriores a la detección de «sin progreso» no la llevan
    if (ej?.huellaSalida !== undefined && typeof ej.huellaSalida !== 'string') errores.push('huellaSalida de una ejecución debe ser un texto');
    // Opcional: solo lo lleva una ejecución que no dejó pasar una puerta declarada (F3.3)
    if (ej?.puerta !== undefined && typeof ej.puerta !== 'string') errores.push('puerta de una ejecución debe ser un texto');
  }
  if (!Number.isInteger(e.iteracion) || e.iteracion < 0) errores.push('iteracion debe ser un entero ≥ 0');
  if (!Number.isInteger(e.maxIteraciones) || e.maxIteraciones < 1) errores.push('maxIteraciones debe ser un entero ≥ 1');
  if (!RESULTADOS.includes(e.resultado)) errores.push(`resultado desconocido: ${e.resultado}`);
  if (e.revision !== null && !MOTIVOS.includes(e.revision?.motivo)) errores.push(`motivo de revisión desconocido: ${e.revision?.motivo}`);

  if (e.memoria !== undefined && typeof e.memoria !== 'string') errores.push('memoria debe ser un texto');
  if (e.notas !== undefined && !(Array.isArray(e.notas) && e.notas.every((/** @type {any} */ n) => typeof n?.texto === 'string'))) errores.push('notas debe ser una lista de notas con texto');
  // Opcional: los puntos de guardado anteriores a la regresión (HU-006) no lo llevan
  if (e.regresion !== undefined && e.regresion?.base !== 'verde') errores.push('regresion.base debe ser "verde"');
  if (e.tarea?.no_cambiar !== undefined && !(Array.isArray(e.tarea.no_cambiar) && e.tarea.no_cambiar.every((r) => typeof r === 'string'))) errores.push('tarea.no_cambiar debe ser una lista de textos');

  // Opcional: solo la lleva una tarea con la revisión automática activada (ADR-74)
  if (e.revisionAutomatica !== undefined) {
    const r = e.revisionAutomatica;
    const estados = ['completa', 'incompleta'];
    if (!r || typeof r !== 'object' || r.version !== 1 || !estados.includes(r.estado) || typeof r.huella !== 'string'
      || typeof r.gastado_usd !== 'number' || !(r.gastado_usd >= 0)
      || !Array.isArray(r.pasos) || !r.pasos.every((/** @type {any} */ p) => typeof p?.paso === 'string' && estados.includes(p.estado) && Array.isArray(p.hallazgos))) {
      errores.push('revisionAutomatica no tiene la forma esperada');
    }
  }

  // Opcionales: los puntos de guardado anteriores a ADR-20 no los llevan
  if (e.rojo !== undefined && e.rojo !== null && !ESTADOS_ROJO.includes(e.rojo?.estado)) errores.push(`estado del rojo desconocido: ${e.rojo?.estado}`);
  if (e.mutacion !== undefined && e.mutacion !== null) {
    const m = e.mutacion;
    if (typeof m !== 'object') errores.push('mutacion debe ser un objeto o null');
    else {
      for (const campo of ['probadas', 'detectadas', 'refuerzos']) {
        if (!Number.isInteger(m[campo]) || m[campo] < 0) errores.push(`mutacion.${campo} debe ser un entero ≥ 0`);
      }
      if (m.detectadas > m.probadas) errores.push('mutacion.detectadas supera a mutacion.probadas');
      if (m.puntuacion !== null && (typeof m.puntuacion !== 'number' || !(m.puntuacion >= 0 && m.puntuacion <= 1))) errores.push('mutacion.puntuacion debe ser null o un número entre 0 y 1');
      if (typeof m.parcial !== 'boolean') errores.push('mutacion.parcial debe ser verdadero o falso');
      if (!Array.isArray(m.sobrevivientes)) errores.push('mutacion.sobrevivientes debe ser una lista');
    }
  }

  // Opcional: los puntos de guardado anteriores a los perfiles (spec perfiles-de-agente) no lo llevan
  if (e.perfiles !== undefined) {
    if (!e.perfiles || typeof e.perfiles !== 'object' || Array.isArray(e.perfiles)) errores.push('perfiles debe ser un objeto');
    else for (const [rol, perfil] of Object.entries(e.perfiles)) {
      for (const motivo of validarPerfilGuardado(perfil)) errores.push('perfiles.' + rol + ': ' + motivo);
      if (/** @type {any} */ (perfil)?.rol !== rol) errores.push('perfiles.' + rol + ': el rol no coincide');
    }
  }

  const p = e.presupuesto;
  if (!p || typeof p !== 'object') errores.push('presupuesto ausente');
  else {
    if (!ESTADOS_GASTO.includes(p.estado)) errores.push(`estado de presupuesto desconocido: ${p.estado}`);
    for (const campo of ['tope_usd', 'umbral_degradacion_usd', 'gastado_usd']) {
      if (typeof p[campo] !== 'number' || p[campo] < 0) errores.push(`presupuesto.${campo} debe ser un número ≥ 0`);
    }
    if (p.umbral_degradacion_usd > p.tope_usd) errores.push('el umbral de degradación supera el tope');
  }
  return errores;
}
