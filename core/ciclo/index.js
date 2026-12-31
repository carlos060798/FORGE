/**
 * ciclo/index.js — Fachada del ciclo verificado
 *
 * Ejecuta una tarea de código hasta que sus pruebas pasan o hasta que hace
 * falta la decisión de una persona. Reanuda desde el último punto de guardado.
 */

import * as fs from 'fs';
import * as path from 'path';
import { LlmAgentAdapter, estimarTokens } from '../agent-registry.js';
import { esSuscripcion } from '../precio-llamada.js';
import { consumoDeHoyDe, topesDeSuscripcion } from '../libro-costos.js';
import { crearProvider, OllamaProvider } from '../llm-providers/index.js';
import { crearRecuperador } from '../recuperacion/recuperador.js';
import { leerEstadoProyecto } from '../state-store.js';
import { GuardadorArchivos } from './checkpoint-archivos.js';
import { leerConfigCiclo } from './config.js';
import { nivelDePruebas } from './entorno-pruebas.js';
import { Diario, claveDe, LibroDeGasto } from './diario.js';
import { registrarMemoriaDeTarea } from './memoria-tarea.js';
import { podarIndice } from '../../guardian/shared/memoria-consulta.js';
import { sesionSellada } from './sello.js';
import { ARCHIVO_SESION, dirMotorBase, dirRespaldo, ID_VALIDO, sesionActual } from './sesion.js';
import { estadoInicial } from './estado.js';
import { INICIO, REVISION } from './grafo.js';
import { elegirMotor } from './motores/index.js';
import { costoDe, estadoDe, MAX_TOKENS_ESTIMADOS, sinPrecioConocido } from './presupuesto.js';
import { esRecuentoValido, esSinCosto } from '../session-budget.js';
import { Respaldo } from './respaldo.js';
import { costeMaximo, Reservas, textoSinSitio } from '../gasto/reservas.js';
import { intentoAnteriorCortado, restaurarIntentos, situacionDeLaConstruccion } from './interrumpida.js';
import { calcularMetricas, lineasMetricas } from './metricas.js';
import { textoDeRevision } from '../revision/texto.js';
import { leerEventosDe } from '../mantenimiento.js';
import { lineasDeTareas } from '../salida-guiada.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { lineasDeNoNotados, medicionDelCiclo } from './errores-no-notados.js';
import { raizDeCodigo } from '../copia/raiz.js';


export { dirMotorBase, sesionActual } from './sesion.js';

/**
 * Tareas del ciclo sin terminar en CUALQUIER sesion del proyecto. Una sesion nueva sobrescribe
 * `sesion.json`, pero el codigo que dejo el modelo sigue en el proyecto: la guarda del modo clasico
 * no puede fiarse solo de la ultima.
 * @param {string} cwd
 * @returns {string[]}
 */
export function tareasSinTerminarEnElProyecto(cwd) {
  const pendientes = [];
  let sesiones = [];
  try { sesiones = fs.readdirSync(dirMotorBase(cwd), { withFileTypes: true }).filter((d) => d.isDirectory() && ID_VALIDO.test(d.name)); } catch { return []; }
  for (const d of sesiones) {
    try {
      const ciclo = new CicloVerificado(/** @type {any} */ ({ cwd, runId: d.name }));
      const resumen = ciclo.resumen();
      for (const t of resumen) {
        if (!RESULTADOS_FINALES.includes(t.resultado)) pendientes.push(t.taskId);
      }
      // Una carpeta de hilo sin ningun punto valido (dañado): no se sabe en que estaba, se trata como sin terminar
      const hilos = fs.existsSync(ciclo.guardador.dir) ? fs.readdirSync(ciclo.guardador.dir).length : 0;
      if (hilos > resumen.length) pendientes.push(`(${hilos - resumen.length} punto(s) de guardado dañado(s) en ${d.name})`);
    } catch { /* una sesion ilegible no impide mirar las demas */ }
  }
  return [...new Set(pendientes)];
}

/**
 * @param {string} cwd
 * @param {(dirMotor: string) => void} [antes]  lo que la sesión debe tener ya en disco cuando pase a ser la actual (un corte no la deja a medias)
 */
export function nuevaSesion(cwd, antes) {
  const sesion = { runId: `run-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${process.pid}`, modo: 'ciclo', creada: new Date().toISOString() };
  fs.mkdirSync(dirMotorBase(cwd), { recursive: true });
  antes?.(path.join(dirMotorBase(cwd), sesion.runId));
  fs.writeFileSync(path.join(dirMotorBase(cwd), ARCHIVO_SESION), JSON.stringify(sesionSellada(sesion), null, 2), 'utf8');
  return sesion;
}

/**
 * ¿Tiene esta tarea puntos de guardado del ciclo en la sesión? Si los tiene,
 * hay que reanudarla con el ciclo: relanzarla en modo clásico ejecutaría en el
 * equipo anfitrión código que escribió un modelo.
 * @param {string} cwd @param {string} runId @param {string} taskId
 */
export function tienePuntosDeGuardado(cwd, runId, taskId) {
  if (!ID_VALIDO.test(runId)) return false;
  return new GuardadorArchivos(path.join(dirMotorBase(cwd), runId)).ultimo(`${runId}:${taskId}`).punto !== null;
}

/**
 * En qué quedó la tarea en esa sesión: esperando una decisión, a medias, o sin punto de guardado.
 * @param {string} cwd @param {string} runId @param {string} taskId @returns {'revision'|'a_medias'|null}
 */
export function puntoDeTarea(cwd, runId, taskId) {
  if (!ID_VALIDO.test(runId)) return null;
  const { punto } = new GuardadorArchivos(path.join(dirMotorBase(cwd), runId)).ultimo(`${runId}:${taskId}`);
  return punto === null ? null : punto.siguiente === REVISION ? 'revision' : 'a_medias';
}


/**
 * Tareas que pidieron otras sesiones desde esa fecha (el nombre de la sesión lleva la suya, en UTC).
 * @param {string} cwd @param {string|undefined} runId  la sesión actual, que no se mira @param {unknown} desde  `ciclo_desde`
 * @returns {string[]}
 */
export function tareasDeOtrasSesiones(cwd, runId, desde) {
  const minimo = typeof desde === 'string' ? `run-${desde.replace(/\D/g, '').slice(0, 14)}` : '';
  try {
    return fs.readdirSync(dirMotorBase(cwd), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== runId && d.name >= minimo).flatMap((d) => {
      try {
        const t = JSON.parse(fs.readFileSync(path.join(dirMotorBase(cwd), d.name, 'tareas.json'), 'utf8'));
        return Array.isArray(t) ? t.map((x) => x?.id).filter((id) => typeof id === 'string') : [];
      } catch { return []; }
    });
  } catch { return []; }
}

/**
 * ¿En qué sesión del proyecto, distinta de la dada, tiene esta tarea puntos de guardado? La más reciente, o null.
 * @param {string} cwd @param {string|undefined} runId @param {string} taskId
 */
export function otraSesionConPuntos(cwd, runId, taskId) {
  let nombres = [];
  try { nombres = fs.readdirSync(dirMotorBase(cwd), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== runId).map((d) => d.name); } catch { return null; }
  return nombres.sort().reverse().find((n) => tienePuntosDeGuardado(cwd, n, taskId)) ?? null;
}

/**
 * Llamador por defecto: los agentes de agents/*.md a través del proveedor configurado.
 * @param {import('../agent-registry.js').AgentRegistry} registry
 * @param {string|undefined} apiKey
 * @param {string} cwd
 * @param {{ proveedor?: object }} [opciones]  `proveedor`: uno ya creado, para pruebas (por defecto, el configurado)
 */
export function crearLlamador(registry, apiKey, cwd, opciones = {}) {
  // ADR-21. Un proveedor por cada destino, creado al primer uso: el configurado y el local de la degradación
  /** @type {Record<string, any>} */
  const proveedores = {};
  const proveedorDe = (local) => proveedores[local ? 'local' : 'configurado'] ??= local
    ? new OllamaProvider()
    : (opciones.proveedor ?? crearProvider({ cwd, config: apiKey ? { api_key: apiKey } : {} }));
  return {
    /**
     * ¿Admite conversaciones con herramientas el proveedor que atendería esta llamada?
     * @param {{ agente?: string, proveedorLocal?: boolean }} [peticion]
     */
    admiteHerramientas: ({ proveedorLocal } = {}) => proveedorDe(Boolean(proveedorLocal)).admiteHerramientas === true,
    /**
     * Un turno del implementador por turnos: mismo agente y mismo prompt de sistema que `llamar`.
     * @param {{ agente: string, modeloAlias: string, mensajes: any[], herramientas: any[], extraContext?: string, proveedorLocal?: boolean, antesDeReintentar?: () => boolean }} peticion
     */
    conversar: async ({ agente, modeloAlias, mensajes, herramientas, extraContext, proveedorLocal, antesDeReintentar }) => {
      const def = registry.get(agente);
      if (!def) return { ok: false, error: `Agente desconocido: "${agente}"` };
      const adaptador = new LlmAgentAdapter({ ...def, model: modeloAlias }, apiKey, undefined, cwd, proveedorDe(Boolean(proveedorLocal)));
      const r = /** @type {any} */ (await /** @type {any} */ (adaptador).conversar({ mensajes, herramientas, extraContext, antesDeReintentar }));
      const cache = typeof r.cacheCreationTokens === 'number' || typeof r.cacheReadTokens === 'number'
        ? { cacheCreationTokens: r.cacheCreationTokens ?? 0, cacheReadTokens: r.cacheReadTokens ?? 0 }
        : {};
      return { ok: r.ok, contenido: r.contenido, stopReason: r.stopReason, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ...cache, modelo: r.modelo, proveedor: r.provider, error: r.error, ...(r.abortada ? { abortada: true, tokensEstimados: r.tokensEstimados } : {}), ...(typeof r.tokensEntradaEstimados === 'number' && !(esRecuentoValido(r.inputTokens) && esRecuentoValido(r.outputTokens)) ? { tokensEntradaEstimados: r.tokensEntradaEstimados } : {}), ...(r.tokensEstimadosCancelados > 0 ? { tokensEstimadosCancelados: r.tokensEstimadosCancelados, intentosCancelados: r.intentosCancelados } : {}), ...(r.topeAlcanzado ? { topeAlcanzado: true } : {}) };
    },
    /**
     * Proveedor y modelo que atenderían una petición, antes de llamar (para estimar lo que costaría).
     * @param {{ modeloAlias: string, proveedorLocal?: boolean }} peticion
     */
    destino: ({ modeloAlias, proveedorLocal }) => {
      const p = proveedorDe(Boolean(proveedorLocal));
      return { proveedor: String(p.nombre), modelo: String(p.resolveModelId?.(modeloAlias) ?? modeloAlias) };
    },
    /** Lo que ocupan las instrucciones propias del agente, que van en cada llamada. @param {string} agente */
    tokensDeAgente: (agente) => { const def = registry.get(agente); return def ? estimarTokens(def.systemPrompt, def.goal) : 0; },
    /** @param {string} agente */
    aliasDe: (agente) => registry.get(agente)?.model ?? 'sonnet',
    /**
     * `proveedorLocal`: usar un modelo local (Ollama) en lugar del proveedor configurado;
     * es a donde lleva la degradación con `presupuesto.degradar_a: local`.
     * @param {{ agente: string, modeloAlias: string, userPrompt: string, extraContext?: string, proveedorLocal?: boolean, antesDeReintentar?: () => boolean }} peticion
     */
    llamar: async ({ agente, modeloAlias, userPrompt, extraContext, proveedorLocal, antesDeReintentar }) => {
      const def = registry.get(agente);
      if (!def) return { ok: false, error: `Agente desconocido: "${agente}"` };
      const adaptador = new LlmAgentAdapter({ ...def, model: modeloAlias }, apiKey, undefined, cwd, proveedorDe(Boolean(proveedorLocal)));
      const r = /** @type {any} */ (await adaptador.execute({ cwd, userPrompt, extraContext, antesDeReintentar }));
      // Los tokens de caché solo viajan si el proveedor los informó: sin ellos la respuesta no cambia de forma
      const cache = typeof r.cacheCreationTokens === 'number' || typeof r.cacheReadTokens === 'number'
        ? { cacheCreationTokens: r.cacheCreationTokens ?? 0, cacheReadTokens: r.cacheReadTokens ?? 0 }
        : {};
      return { ok: r.ok, output: r.output, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ...cache, modelo: r.modelo, proveedor: r.provider, error: r.error, ...(r.abortada ? { abortada: true, tokensEstimados: r.tokensEstimados } : {}), ...(typeof r.tokensEntradaEstimados === 'number' && !(esRecuentoValido(r.inputTokens) && esRecuentoValido(r.outputTokens)) ? { tokensEntradaEstimados: r.tokensEntradaEstimados } : {}), ...(r.tokensEstimadosCancelados > 0 ? { tokensEstimadosCancelados: r.tokensEstimadosCancelados, intentosCancelados: r.intentosCancelados } : {}), ...(r.topeAlcanzado ? { topeAlcanzado: true } : {}) };
    },
  };
}

/** Por suscripción no se mide dinero: se dicen llamadas y tokens contra su tope. @param {{ usd: number, llamadas: number }} gasto @param {number} tope */
export function lineaDeGasto(gasto, tope) {
  const s = /** @type {any} */ (gasto);
  const enDolares = `  Gasto: $${gasto.usd.toFixed(4)} de $${tope.toFixed(2)} · ${gasto.llamadas} llamadas`;
  if (!s.llamadas_suscripcion) return enDolares;
  const topes = topesDeSuscripcion();
  const hoy = consumoDeHoyDe(s);
  const plan = `  Suscripción: ${hoy.llamadas_suscripcion} de ${topes.llamadas} llamadas · ${hoy.tokens_suscripcion} de ${topes.tokens} tokens · importe no medido`;
  return gasto.llamadas > s.llamadas_suscripcion ? `${enDolares}${String.fromCharCode(10)}${plan}` : plan;
}

/**
 * Estado del ciclo verificado para `fragua status`. Vacío si no hay sesión.
 * @param {string} cwd @param {{ claro?: boolean }} [o]  `claro`: para quien no programa, sin motivos internos ni métricas
 * @returns {string[]}
 */
export function lineasEstadoCiclo(cwd, o = {}) {
  const sesion = sesionActual(cwd);
  if (!sesion) return [];
  const ciclo  = new CicloVerificado(/** @type {any} */ ({ cwd, runId: sesion.runId }));
  const tareas = ciclo.resumen();
  if (tareas.length === 0) return [];

  const gasto  = ciclo.libro.total();
  const tope   = ciclo.libro.tope() ?? tareas[0].presupuesto.tope_usd;
  // Una tarea sin cerrar no está «en curso» si nadie trabaja en ella
  /** @type {string[]} */ let cortadas = [];
  /** @type {Record<string, any>} */ let estado = {};
  try { estado = leerEstadoProyecto(cwd); cortadas = situacionDeLaConstruccion(cwd, estado).cortadas; } catch { /* un registro ilegible no rompe `status` */ }
  const quedoCodigo = (/** @type {any} */ t) => t.revision?.motivo === 'pruebas_no_fallan' && intentoAnteriorCortado(cwd, estado, t.taskId) !== null;
  if (o.claro) return ['Última construcción:', lineaDeGasto(gasto, tope), ...lineasDeTareas(tareas, { cortadas, quedoCodigo })];
  const lineas = [
    `Ciclo verificado · sesión ${sesion.runId}`,
    lineaDeGasto(gasto, tope),
  ];
  const exentas = tareas.filter((t) => t.exentaDelRojo);
  if (exentas.length > 0) {
    lineas.push(`  Exentas del rojo obligatorio (parte_de_codigo_existente): ${exentas.length} de ${tareas.length} · ${exentas.map((t) => t.taskId).join(', ')} · sus pruebas pueden pasar antes de implementar; revisa que sea cierto`);
  }
  const porTarea = ciclo.libro.porTarea();
  if ('tokens_cache_escritura' in gasto) {
    lineas.push(`  Caché de prompts: ${gasto.tokens_cache_lectura} tokens reutilizados · ${gasto.tokens_cache_escritura} guardados · ${gasto.tokens_in} a precio normal`);
  }
  for (const t of tareas) {
    const situacion = t.revision && !t.revision.decision
      ? `espera decisión (${t.revision.motivo})${quedoCodigo(t) ? ': queda código de un intento anterior que se cortó' : ''}`
      : cortadas.includes(t.taskId) ? `se cortó a medias, ${t.siguiente ? `siguiente paso: ${t.siguiente}` : 'solo faltaba anotar que terminó'} (retómala con fragua resume)`
      : t.siguiente ? `en curso, siguiente paso: ${t.siguiente}` : t.resultado;
    // CA-004-04: con el implementador por turnos, cuántos turnos y cuánto gasto lleva la tarea
    const turnos = t.implementador === 'turnos'
      ? ` · ${t.turnos ?? 0} turno${t.turnos === 1 ? '' : 's'} · $${(porTarea[t.taskId]?.usd ?? 0).toFixed(4)}`
      : '';
    lineas.push(`  ${t.taskId}: iteración ${t.iteracion}/${t.maxIteraciones} · ${situacion}${turnos}${textoMutacion(t.mutacion)}${textoDeRevision(t.revisionAutomatica)}`);
  }
  // Indicadores del flujo (spec 2026-10-27-flujo-nativo-de-ia): un registro ilegible no debe romper `status`
  /** @type {any[]} */
  let eventos = [];
  try { eventos = leerEventosDe(cwd); } catch { /* sin tiempos medidos */ }
  lineas.push(...lineasMetricas(calcularMetricas({ tareas, eventos, gasto })));
  return lineas;
}

/**
 * Lo que las pruebas no notaron en todo el ciclo vigente (todas sus sesiones), para `fragua status`.
 * @param {string} cwd @param {{ detalle?: boolean }} [o] @returns {string[]}
 */
export function lineasDeLoNoNotado(cwd, { detalle = false } = {}) {
  try {
    return lineasDeNoNotados(medicionDelCiclo(eventosDelCiclo(leerEventosDe(cwd), leerEstadoProyecto(cwd))), { detalle, verTodos: 'fragua status --detalle los enseña todos' });
  } catch { return []; }   // un registro ilegible no rompe `status`
}

/**
 * Puntuación de la medición por mutación de una tarea, para `fragua status`. Vacío si no se midió.
 * @param {import('./estado.js').Mutacion|null|undefined} m
 */
export function textoMutacion(m) {
  if (!m) return '';
  const descartadas = (m.noConcluyentes ? `, ${m.noConcluyentes} descartadas por no compilar o no cargar` : '')
    + (m.tiempoAgotado ? `, ${m.tiempoAgotado} con el tiempo agotado (no cuentan)` : '');
  // N-02: sin cobertura del ejecutor la muestra no está filtrada por lo que ejecutan las pruebas
  if (m.sinCobertura) return ` · mutación: ${m.detectadas}/${m.probadas} detectadas${typeof m.puntuacion === 'number' ? ` (${Math.round(m.puntuacion * 100)} %)` : ''}, SIN COBERTURA: no cuenta como evidencia${descartadas}`;
  if (typeof m.puntuacion !== 'number') {
    const porque = m.omitida ? 'nada que alterar' : m.motivoParcial === 'linea_base' ? 'las pruebas fallan sin alterar nada' : m.motivoParcial === 'infraestructura' ? 'falló el entorno' : 'ninguna alteración concluyente';
    return ` · mutación: no medida (${porque}${descartadas})`;
  }
  return ` · mutación: ${m.detectadas}/${m.probadas} detectadas (${Math.round(m.puntuacion * 100)} %${m.parcial ? ', parcial' : ''}${descartadas})`;
}

/**
 * Línea de `fragua status`: qué mecanismo de aislamiento usará el ciclo (`sandbox.runtime`).
 * No consulta a Docker (eso lo hace `fragua doctor`): solo dice lo configurado.
 * @param {string} cwd
 * @returns {string}
 */
export function lineaAislamiento(cwd) {
  // Fuera del try: un estado ilegible no es «configuración no válida» ni «sin elección» (E1-08)
  const estado = leerEstadoProyecto(cwd);
  try {
    try {
      if (nivelDePruebas(cwd, estado).nivel === 'local') return 'Aislamiento: ninguno; las pruebas corren en tu equipo (pruebas_en: equipo en la especificación activa)';
    } catch (e) {
      // Antes de aprobar es lo normal: la elección todavía no se aplica y se dice por qué
      return `Aislamiento: la elección de la especificación no se aplica todavía (${e instanceof Error ? e.message : e})`;
    }
    const runtime = leerConfigCiclo(cwd).sandbox.runtime;
    return runtime
      ? `Aislamiento: Docker con el mecanismo "${runtime}" (sandbox.runtime)`
      : 'Aislamiento: Docker con su mecanismo por defecto (sandbox.runtime sin indicar)';
  } catch (e) {
    return `Aislamiento: configuración no válida (${e instanceof Error ? e.message : e})`;
  }
}

/** @type {Record<string, 'completada'|'en_revision'|'abortada'>} */
const ESTADO_POR_RESULTADO = {
  exito: 'completada',
  aceptada_por_humano: 'completada',
  abortada: 'abortada',
  revision_pendiente: 'en_revision',
  en_curso: 'en_revision',
};

/** Resultados con los que una tarea ya no necesita nada más. */
export const RESULTADOS_FINALES = ['exito', 'aceptada_por_humano', 'abortada'];

export class CicloVerificado {
  /**
   * @param {{
   *   cwd: string,
   *   runId: string,
   *   config: ReturnType<typeof import('./config.js').leerConfigCiclo>,
   *   log: { append: Function },
   *   llamar: Function,
   *   aliasDe: (agente: string) => string,
   *   runner: { test: (cwd: string) => Promise<any> },
   *   testCmd: string,
   *   specPath?: string,
   *   vetadas?: string[],
   *   recuperar?: Function,
   *   conversar?: Function,
   *   memoriaDeCiclo?: boolean,
   *   admiteHerramientas?: (peticion: { agente: string, proveedorLocal?: boolean }) => boolean,
   *   destino?: (peticion: { modeloAlias: string, proveedorLocal?: boolean }) => { proveedor: string, modelo: string },
   *   tokensDeAgente?: (agente: string) => number,
   *   observar?: (llamada: object) => void,
   * }} opciones
   *   `destino`: proveedor y modelo de una petición, para estimar una llamada cortada en vuelo (sin él no se supone ningún
   *   proveedor: se anota como desconocido y se valora al precio más caro conocido).
   *   `conversar` y `admiteHerramientas`: solo para el implementador por turnos (ADR-21); sin ellos, modo de bloque.
   *   `memoriaDeCiclo`: al cerrar con éxito, deja memoria por archivo en .sdd/memoria/indice.jsonl (memoria-tarea.js, determinista: no llama a un modelo); la activa `fragua run`.
   */
  constructor(opciones) {
    if (typeof opciones.runId !== 'string' || !ID_VALIDO.test(opciones.runId)) {
      throw new Error(`Identificador de sesión no válido: "${opciones.runId}"`);
    }
    this.o         = opciones;
    // La sesión, el gasto y los respaldos viven en el proyecto; el código puede estar en una copia de trabajo (ADR-100)
    this.dirMotor  = path.join(dirMotorBase(opciones.cwd), opciones.runId);
    this.guardador = new GuardadorArchivos(this.dirMotor);
    this.diario    = new Diario(this.dirMotor);
    this.libro     = new LibroDeGasto(this.dirMotor);
    this.reservas  = new Reservas(this.dirMotor);
    // Un punto guardado cierra lo que había en vuelo: el diario ya no hace falta
    this.guardador.alGuardar = (threadId) => this.diario.limpiar(threadId);
  }

  /**
   * Gasto real de la sesión: lo suma el libro llamada a llamada, así que no depende
   * de que ninguna tarea llegue a guardar su estado.
   */
  _ajustarGasto(presupuesto) {
    const t = this.libro.total();
    const cache = 'tokens_cache_escritura' in t ? { tokens_cache_escritura: t.tokens_cache_escritura, tokens_cache_lectura: t.tokens_cache_lectura } : {};
    const s = /** @type {any} */ (t);
    const plan = s.llamadas_suscripcion ? { llamadas_suscripcion: s.llamadas_suscripcion, tokens_suscripcion: s.tokens_suscripcion } : {};
    const ajustado = { ...presupuesto, gastado_usd: t.usd, llamadas: t.llamadas, tokens_in: t.tokens_in, tokens_out: t.tokens_out, ...cache, ...plan };
    // El tope de la suscripción es por día: lo de ayer no impide retomar hoy
    return { ...ajustado, estado: estadoDe({ ...ajustado, ...consumoDeHoyDe(t) }) };
  }

  /**
   * Llama al modelo con diario y libro de gasto. Una respuesta ya recibida de una
   * ejecución cortada se recupera del diario: no se vuelve a pagar.
   */
  _llamador(threadId, taskId) {
    return async (peticion) => {
      const clave = claveDe(peticion);
      const previa = this.diario.obtener(threadId, clave);
      if (previa) return previa;

      const rechazo = this._rechazoSinPrecio(peticion);
      if (rechazo) return rechazo;
      const entrada = estimarTokens(peticion.userPrompt, peticion.extraContext);
      return this._conReserva(threadId, taskId, clave, peticion, entrada, async (antesDeReintentar) => {
        const desde = Date.now();
        const r = await this.o.llamar({ ...peticion, antesDeReintentar });
        this._observar(taskId, peticion, r, desde);
        return { r, salida: () => estimarTokens(r.output) };
      });
    };
  }

  /**
   * El único paso hacia un modelo: aparta lo que puede costar, llama, anota lo que costó y suelta. Con el tope alcanzado, o si
   * la llamada no cabe entera, no llama y contesta `topeAlcanzado` (spec 2026-12-29-gasto-antes-y-con-tope).
   * @param {string} threadId @param {string} taskId @param {string} clave @param {any} peticion @param {number} entrada  tokens, sin las instrucciones del agente
   * @param {(antesDeReintentar: () => boolean) => Promise<{ r: any, salida: () => number }>} llamar
   */
  async _conReserva(threadId, taskId, clave, peticion, entrada, llamar) {
    const destino = this._destinoDe(peticion);
    const usd = costeMaximo(destino, entrada + (this.o.tokensDeAgente?.(peticion.agente) ?? 0), { precios: this.o.config?.precios });
    // Antes de apartar: si una ejecución anterior se cortó con esta llamada en vuelo, su gasto se anota aquí y ya cuenta
    const abierta = this._abrirIntencion(threadId, taskId, clave, peticion, entrada, destino);
    const cerrar = (/** @type {boolean} */ ok) => this.diario.anotarIntencion(threadId, clave, abierta, { cerrada: true, ok });
    const reserva = this.reservas.apartar({ usd, tope: this._topeVigente ?? this.libro.tope() ?? this.o.config?.presupuesto?.tope_usd, gastado: () => this.libro.total().usd });
    if (reserva.ok === false) {
      cerrar(false);
      const error = textoSinSitio(reserva);
      this.o.log?.append('ciclo:llamada_no_cabe', { gastado_usd: reserva.gastado, apartado_usd: reserva.apartado, tope_usd: reserva.tope, maximo_usd: reserva.usd }, { taskId });
      return { ok: false, topeAlcanzado: true, error, modelo: destino.modelo, proveedor: destino.proveedor };
    }
    try {
      const { r, salida } = await llamar(() => reserva.ampliar(usd));
      cerrar(Boolean(r?.ok));
      if (r.ok) {
        this._anotarCanceladasPrevias(taskId, r, peticion.agente);
        this._anotarRespuesta(taskId, r, entrada, salida(), peticion.agente);
        this.diario.anotar(threadId, clave, r);
      } else {
        this._anotarAbortada(taskId, r, peticion.agente);
      }
      return r;
    } finally {
      reserva.soltar();
    }
  }

  /** Quién atendería la petición. @param {any} peticion @returns {{ proveedor: string, modelo: string }} */
  _destinoDe(peticion) {
    // Un proveedor local no cobra: no hay nada que estimar
    return peticion?.proveedorLocal === true
      ? { proveedor: 'ollama', modelo: String(peticion?.modeloAlias ?? '') }
      : (this.o.destino?.(peticion) ?? { proveedor: 'desconocido', modelo: String(peticion?.modeloAlias ?? 'medio') });
  }

  /**
   * Avisa a quien observe (la telemetría, ADR-76) de una llamada hecha de verdad; las recuperadas del diario no lo son.
   * Observar nunca interrumpe ni cambia la ejecución.
   * @param {string} taskId @param {any} peticion @param {any} r @param {number} inicio
   */
  _observar(taskId, peticion, r, inicio) {
    if (typeof this.o.observar !== 'function') return;
    try {
      const fin = Date.now();
      let destino;
      let usd;
      try { destino = this.o.destino?.(peticion); } catch { /* sin destino conocido */ }
      try { if (r?.ok && esRecuentoValido(r.inputTokens) && esRecuentoValido(r.outputTokens)) usd = costoDe(r, { precios: this.o.config?.precios }); } catch { /* sin precio válido */ }
      this.o.observar({ taskId, peticion, destino, r, inicio, fin, usd });
    } catch { /* un observador roto no detiene el trabajo */ }
  }

  /**
   * Anota en el libro una respuesta ok. Con consumo válido, su costo real. Sin él (el proveedor no lo
   * informó o lo informó roto), una ESTIMACIÓN de entrada y salida marcada `estimado`, para que el tope
   * muerda: si no, cada `continuar` pagaría otra llamada real con el libro en cero (N-06). Un proveedor
   * sin costo (local) sigue contando cero.
   * @param {string} taskId @param {any} r @param {number} entradaPropia @param {number} salidaPropia
   */
  _anotarRespuesta(taskId, r, entradaPropia, salidaPropia, /** @type {string|undefined} */ agente) {
    const conConsumo = esRecuentoValido(r.inputTokens) && esRecuentoValido(r.outputTokens);
    if (conConsumo) {
      // Cada tipo de token a su precio: entrada normal, escritura de caché, lectura de caché y salida
      const usd = costoDe(r, { precios: this.o.config?.precios });
      this.libro.anotar({
        taskId, agente, usd, proveedor: r.proveedor, modelo: r.modelo, inputTokens: r.inputTokens, outputTokens: r.outputTokens,
        cacheCreationTokens: r.cacheCreationTokens, cacheReadTokens: r.cacheReadTokens,
      });
      return;
    }
    if (esSinCosto(r.proveedor)) {
      this.libro.anotar({ taskId, agente, usd: 0, proveedor: r.proveedor, modelo: r.modelo, inputTokens: 0, outputTokens: 0 });
      return;
    }
    const entrada = esRecuentoValido(r.inputTokens) ? r.inputTokens : (esRecuentoValido(r.tokensEntradaEstimados) ? r.tokensEntradaEstimados : entradaPropia);
    const salida = esRecuentoValido(r.outputTokens) ? r.outputTokens : salidaPropia;
    let usd = 0;
    try {
      usd = costoDe({ proveedor: r.proveedor, modelo: r.modelo, inputTokens: entrada, outputTokens: salida }, { precios: this.o.config?.precios });
    } catch { /* un precio roto: el nodo lo trata como error de consumo */ }
    this.libro.anotar({ taskId, agente, usd, proveedor: r.proveedor, modelo: r.modelo, inputTokens: entrada, outputTokens: salida, estimado: true });
    this.o.log?.append('ciclo:consumo_estimado', {
      modelo: r.modelo, proveedor: r.proveedor, tokensEntrada: entrada, tokensSalida: salida, usdEstimado: usd,
      aviso: 'El proveedor respondió sin datos de consumo válidos. Se anotó una estimación (por lo alto) para que el tope de gasto siga contando; el costo real puede diferir.',
    }, { taskId });
  }

  /**
   * Intentos que el adaptador canceló por tiempo antes de una respuesta correcta: pudieron cobrarse.
   * @param {string} taskId @param {any} r
   */
  _anotarCanceladasPrevias(taskId, r, /** @type {string|undefined} */ agente) {
    if (!(r?.tokensEstimadosCancelados > 0) || !esRecuentoValido(r.tokensEstimadosCancelados) || r.tokensEstimadosCancelados > MAX_TOKENS_ESTIMADOS) return;
    this._anotarAbortada(taskId, { abortada: true, tokensEstimados: r.tokensEstimadosCancelados, intentosCancelados: r.intentosCancelados, modelo: r.modelo, proveedor: r.proveedor }, agente);
  }

  /**
   * Una llamada cancelada por tiempo pudo llegar al proveedor y cobrarse (se ha visto: la llamada
   * siguiente leyó de la caché lo que solo pudo escribir la cancelada). El consumo real no se conoce,
   * así que se anota una estimación de la entrada a su precio: el gasto de la sesión nunca queda
   * por debajo de lo que el proveedor cobra como mínimo por esa petición. La salida no se puede estimar.
   * @param {string} taskId
   * @param {any} r
   */
  _anotarAbortada(taskId, r, /** @type {string|undefined} */ agente) {
    if (r?.abortada !== true || !esRecuentoValido(r.tokensEstimados) || r.tokensEstimados > MAX_TOKENS_ESTIMADOS) return;
    const usd = costoDe({ proveedor: r.proveedor, modelo: r.modelo, inputTokens: r.tokensEstimados, outputTokens: 0 }, { precios: this.o.config?.precios });
    this.libro.anotar({ taskId, agente, usd, proveedor: r.proveedor, modelo: r.modelo, inputTokens: r.tokensEstimados, outputTokens: 0, estimado: true });
    this.o.log?.append('ciclo:llamada_abortada', {
      modelo: r.modelo, proveedor: r.proveedor, tokensEstimados: r.tokensEstimados, usdEstimado: usd,
      ...(r.intentosCancelados > 1 ? { intentosCancelados: r.intentosCancelados } : {}),
      aviso: 'La llamada se canceló por tiempo. El proveedor pudo procesarla y cobrarla: se anotó una estimación de la entrada; la salida no se conoce.',
    }, { taskId });
  }

  /**
   * Anota la INTENCIÓN de una llamada antes de hacerla (H-10, reduce el pago doble tras un corte).
   * Si el proceso muere con la petición en vuelo, al reanudar queda una intención sin cerrar: la
   * llamada pudo cobrarse sin que la respuesta llegara al diario. Entonces se anota ahora en el libro
   * una estimación de su entrada (marcada `estimado`), de modo que el gasto no quede por debajo de
   * lo cobrado aunque se vuelva a pagar. No evita el pago doble: lo hace visible y contado.
   * @param {string} threadId @param {string} taskId @param {string} clave @param {any} peticion @param {number} tokensEntrada
   * @param {{ proveedor: string, modelo: string }} destino
   * @returns {number} número de esta intención
   */
  _abrirIntencion(threadId, taskId, clave, peticion, tokensEntrada, destino = this._destinoDe(peticion)) {
    const previas = this.diario.intenciones(threadId, clave);
    for (const i of previas) {
      if (i.cerrada) continue;
      const dato = i.dato ?? {};
      this.diario.anotarIntencion(threadId, clave, i.numero, { cerrada: true, huerfana: true });
      if (!esRecuentoValido(dato.tokensEntrada) || esSinCosto(dato.proveedor)) continue;
      let usd = 0;
      try { usd = costoDe({ proveedor: dato.proveedor, modelo: dato.modelo, inputTokens: dato.tokensEntrada, outputTokens: 0 }, { precios: this.o.config?.precios }); } catch { /* sin precio válido */ }
      this.libro.anotar({ taskId, agente: typeof dato.agente === 'string' ? dato.agente : undefined, usd, proveedor: dato.proveedor, modelo: dato.modelo, inputTokens: dato.tokensEntrada, outputTokens: 0, estimado: true });
      this.o.log?.append('ciclo:llamada_huerfana', {
        modelo: dato.modelo, proveedor: dato.proveedor, tokensEstimados: dato.tokensEntrada, usdEstimado: usd,
        aviso: 'Una ejecución anterior se cortó con esta llamada en vuelo: pudo cobrarse sin que la respuesta llegara. Se anotó una estimación de la entrada; la petición se repite y se pagará de nuevo.',
      }, { taskId });
    }
    const numero = previas.length + 1;
    this.diario.anotarIntencion(threadId, clave, numero, { proveedor: destino.proveedor, modelo: destino.modelo, tokensEntrada, ...(peticion?.agente ? { agente: peticion.agente } : {}) });
    return numero;
  }

  /**
   * `presupuesto.sin_precio: rechazar` (CA-004-03): una llamada a un modelo sin precio conocido no se
   * hace y no cuesta nada; el error dice qué claves de `precios:` faltan. Con `avisar` (por defecto)
   * no hace nada: el modelo se cuenta al más caro conocido y se avisa.
   * @param {any} peticion
   * @returns {{ ok: false, error: string } | null}
   */
  _rechazoSinPrecio(peticion) {
    if (this.o.config?.presupuesto?.sin_precio !== 'rechazar') return null;
    let destino;
    try { destino = this.o.destino?.(peticion); } catch { return null; }
    if (!destino || esSuscripcion(destino.proveedor) || !sinPrecioConocido(destino, this.o.config?.precios)) return null;
    return {
      ok: false,
      error: `El modelo "${destino.modelo}" (${destino.proveedor}) no tiene precio conocido y presupuesto.sin_precio es "rechazar": no se llama. Añade ${destino.modelo}_entrada y ${destino.modelo}_salida (USD por millón de tokens) en precios: de sdd.config.yaml; si no cuesta nada, decláralo con 0 en ambas.`,
    };
  }

  /**
   * Un turno del implementador por turnos, con diario y libro de gasto. La clave no es la huella
   * del prompt (que aquí es la conversación entera) sino la posición del turno: la pone turnos.js.
   * La respuesta se anota antes de devolverla, es decir, antes de ejecutar ninguna herramienta.
   */
  _conversador(threadId, taskId) {
    return async (/** @type {any} */ { clave, ...peticion }) => {
      const previa = this.diario.obtener(threadId, clave);
      if (previa) return { ...previa, delDiario: true };
      if (typeof this.o.conversar !== 'function') return { ok: false, error: 'No hay un proveedor de modelos con herramientas configurado.' };

      const entrada = estimarTokens(JSON.stringify(peticion.mensajes ?? []), JSON.stringify(peticion.herramientas ?? []), peticion.extraContext);
      const rechazo = this._rechazoSinPrecio(peticion);
      if (rechazo) return rechazo;
      return this._conReserva(threadId, taskId, clave, peticion, entrada, async (antesDeReintentar) => {
        const desde = Date.now();
        const r = await /** @type {any} */ (this.o).conversar({ ...peticion, antesDeReintentar });
        this._observar(taskId, peticion, r, desde);
        return { r, salida: () => estimarTokens(JSON.stringify(r.contenido ?? [])) };
      });
    };
  }

  /**
   * Avance de la medición por mutación de una tarea (ADR-20): el resultado de cada alteración ya
   * probada. Si el proceso se corta a mitad de la medición, al reanudar no se repiten.
   * @param {string} taskId
   */
  _avanceMutacion(taskId) {
    const archivo = path.join(this.dirMotor, 'mutacion', `${taskId.replace(/[^\w.-]/g, '_')}.json`);
    return {
      leer: () => { try { return JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { return null; } },
      guardar: (dato) => {
        // Escritura atómica: un corte a mitad no deja un archivo a medias
        fs.mkdirSync(path.dirname(archivo), { recursive: true });
        const temporal = `${archivo}.${process.pid}.tmp`;
        fs.writeFileSync(temporal, JSON.stringify(dato), 'utf8');
        fs.renameSync(temporal, archivo);
      },
    };
  }

  /**
   * @param {{ id: string, agente: string, prompt?: string, archivos?: string[], cubre_cas?: string[], parte_de_codigo_existente?: boolean }} tarea
   * @param {{ decision: string, iteracionesExtra?: number, presupuestoExtra?: number, nota?: string }} [decision]
   * @returns {Promise<{ status: 'completada'|'en_revision'|'abortada', estado: import('./estado.js').EstadoCiclo, reanudada: boolean, motor: 'propio', restaurado?: import('./interrumpida.js').Restauracion }>}
   */
  async ejecutar(tarea, decision) {
    const { cwd: proyecto, runId, config, log } = this.o;
    const cwd = raizDeCodigo(proyecto);
    const threadId = `${runId}:${tarea.id}`;
    const liberar  = this.guardador.bloquear(threadId);

    try {
      const { punto, descartados } = this.guardador.ultimo(threadId);
      for (const d of descartados) {
        log.append('custom', { message: `Punto de guardado dañado, se ignora: ${d.archivo} (${d.motivo})` }, { taskId: tarea.id });
      }

      let estado;
      let desde;
      if (punto) {
        // Un punto de guardado de otra sesión o de otro proyecto no se obedece:
        // los nodos usan estado.cwd para leer, copiar y escribir
        const mismoProyecto = path.resolve(punto.estado.cwd).toLowerCase() === path.resolve(cwd).toLowerCase();
        if (!mismoProyecto || punto.estado.runId !== runId || punto.estado.taskId !== tarea.id) {
          throw new Error(`El punto de guardado de "${tarea.id}" no pertenece a esta sesión o a este proyecto: se ignora. Bórralo o inicia una sesión nueva.`);
        }
        // D2-08 y E3-02: el alcance y la sección del plan son los de la tarea de ahora (corregirlos y continuar debe valer)
        const seccion = /** @type {any} */ (tarea).seccion_plan;
        estado = { ...punto.estado, tarea: { ...punto.estado.tarea, archivos: tarea.archivos ?? punto.estado.tarea.archivos, ...(seccion ? { seccion_plan: seccion } : {}) } };
        desde  = punto.siguiente;
      } else {
        estado = estadoInicial(tarea, {
          runId, cwd,
          maxIteraciones: config.motor.max_iteraciones,
          tope_usd: this.libro.tope() ?? config.presupuesto.tope_usd,
          umbral_degradacion_usd: config.presupuesto.umbral_degradacion_usd,
        });
        desde = INICIO;
      }

      // Una decisión solo tiene sentido si la tarea está esperándola
      if (decision && desde !== REVISION) {
        throw new Error(`La tarea "${tarea.id}" no está en revisión: no hay nada que decidir.`);
      }

      // El presupuesto es de la sesión: el gasto y el tope ampliado vienen del libro
      const tope = Math.max(estado.presupuesto.tope_usd, this.libro.tope() ?? 0);
      estado = { ...estado, presupuesto: this._ajustarGasto({ ...estado.presupuesto, tope_usd: tope }) };
      // Con el que se aparta cada llamada: la ampliación que se acaba de conceder ya cuenta
      this._topeVigente = tope + (decision?.decision === 'continuar' ? Math.max(0, Number(decision.presupuestoExtra) || 0) : 0);

      /** @type {import('./interrumpida.js').Restauracion|undefined} */ let restaurado;
      const deps = {
        llamar: this._llamador(threadId, tarea.id),
        respondida: (peticion) => this.diario.obtener(threadId, claveDe(peticion)) !== null,
        // ADR-21: implementador por turnos
        conversar: this._conversador(threadId, tarea.id),
        admiteHerramientas: (peticion) => typeof this.o.conversar === 'function' && this.o.admiteHerramientas?.(peticion) === true,
        destino: this.o.destino,
        diario: {
          obtener: (clave) => this.diario.obtener(threadId, clave),
          anotar: (clave, valor) => this.diario.anotar(threadId, clave, valor),
          claves: () => this.diario.claves(threadId),
        },
        aliasDe: this.o.aliasDe,
        ajustarGasto: (p) => this._ajustarGasto(p),
        runner: this.o.runner,
        recuperar: this.o.recuperar ?? crearRecuperador(config.motor.recuperador),
        respaldo: this._respaldo(tarea.id, decision),
        // Abortar devuelve también lo que dejaron las sesiones anteriores que se cortaron en esta tarea
        restaurar: () => (restaurado = restaurarIntentos(proyecto, leerEstadoProyecto(proyecto), tarea.id, runId)),
        log, config,
        testCmd: this.o.testCmd,
        avanceMutacion: this._avanceMutacion(tarea.id),
        specPath: this.o.specPath,
        vetadas: this.o.vetadas,
      };

      const motor = await elegirMotor(config.motor.grafo, (aviso) => log.append('custom', { message: aviso }, { taskId: tarea.id }));
      estado = await motor.ejecutar({ estado, desde, deps, guardador: this.guardador, decision });
      // Memoria del ciclo (CA-005, ADR-77): determinista, sin llamar a un modelo; no lanza ni cambia el resultado
      if (estado.resultado === 'exito' && this.o.memoriaDeCiclo === true) {
        const m = await registrarMemoriaDeTarea(estado, deps);
        // Techo del índice (CA-005-04): se poda aquí, dentro del propio ciclo, tras escribir; nunca lanza ni cambia el resultado
        if (m.escritas > 0) {
          const p = podarIndice(proyecto);
          if (p.podada) log.append('ciclo:memoria_podada', { antes: p.antes, despues: p.despues, caducadas: p.caducadas, futuras: p.futuras, por_tope: p.porTope, ilegibles: p.ilegibles }, { taskId: estado.taskId });
        }
      }

      // Una ampliación del tope vale para el resto de la sesión, no solo para esta tarea
      if (estado.presupuesto.tope_usd > (this.libro.tope() ?? 0)) this.libro.guardarTope(estado.presupuesto.tope_usd);
      return { status: ESTADO_POR_RESULTADO[estado.resultado], estado, reanudada: Boolean(punto), motor: motor.nombre, ...(restaurado ? { restaurado } : {}) };
    } finally {
      liberar();
    }
  }

  /** El respaldo de la tarea. Uno que no se puede leer no impide abortar: se dirá qué no se restauró. */
  _respaldo(/** @type {string} */ taskId, /** @type {any} */ decision) {
    try { return new Respaldo(raizDeCodigo(this.o.cwd), dirRespaldo(this.dirMotor, taskId)); } catch (e) {
      if (decision?.decision === 'abortar') return undefined;
      throw e;
    }
  }

  /**
   * Resumen de cada tarea de la sesión, para `fragua status`.
   * @returns {{ taskId: string, nodo: string, siguiente: string|null, iteracion: number, maxIteraciones: number, resultado: string, revision: any, presupuesto: any, implementador?: string, turnos?: number, mutacion: import('./estado.js').Mutacion|null, revisionAutomatica?: import('./estado.js').RevisionAutomatica, exentaDelRojo: boolean }[]}
   */
  resumen() {
    if (!fs.existsSync(this.guardador.dir)) return [];
    return fs.readdirSync(this.guardador.dir)
      .map((carpeta) => this._ultimoDeCarpeta(carpeta))
      .filter(Boolean)
      .map((p) => ({
        taskId: p.estado.taskId, nodo: p.nodo, siguiente: p.siguiente,
        iteracion: p.estado.iteracion, maxIteraciones: p.estado.maxIteraciones,
        resultado: p.estado.resultado, revision: p.estado.revision, presupuesto: p.estado.presupuesto,
        // ADR-21: modo del implementador en este hilo y turnos respondidos
        ...(p.estado.implementador ? { implementador: String(p.estado.implementador), turnos: Number(p.estado.turnos ?? 0) } : {}),
        mutacion: p.estado.mutacion ?? null,
        ...(p.estado.revisionAutomatica ? { revisionAutomatica: p.estado.revisionAutomatica } : {}),
        // H-07: la exención del rojo obligatorio la declara quien define la tarea; se muestra para que se vea
        exentaDelRojo: p.estado.tarea?.parte_de_codigo_existente === true,
      }));
  }

  /** Último punto válido de una carpeta de hilo (el nombre de carpeta lleva una huella, no es el threadId). */
  _ultimoDeCarpeta(carpeta) {
    const dir = path.join(this.guardador.dir, carpeta);
    let archivos;
    try { archivos = fs.readdirSync(dir).filter((f) => /^\d{6}\.json$/.test(f)).sort().reverse(); } catch { return null; }
    for (const archivo of archivos) {
      try {
        const punto = JSON.parse(fs.readFileSync(path.join(dir, archivo), 'utf8'));
        const hilo = `${punto.estado.runId}:${punto.estado.taskId}`;
        const valido = this.guardador.ultimo(hilo).punto;
        if (valido) return valido;
      } catch { /* siguiente */ }
    }
    return null;
  }
}
