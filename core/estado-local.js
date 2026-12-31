// @ts-check
/**
 * estado-local.js — En qué punto está el cambio y cuál es el siguiente paso (E2-06; contrato `estado-cambio` 1.0).
 *
 * Un solo lector: `fragua` sin argumentos, `fragua status`, el panel y la herramienta MCP `estado` pintan el objeto que
 * sale de aquí, así que no pueden contar cosas distintas. Solo lee. No decide nada: quién puede avanzar lo siguen
 * diciendo la máquina de etapas, la aprobación firmada y la evidencia.
 *
 * Lo que viene de archivos del proyecto es dato no confiable: solo salen identificadores saneados, huellas y fechas. La
 * orden y el texto del siguiente paso son siempre de las listas de este archivo, nunca de un archivo.
 *
 * También vive aquí la ruta (J-04): `guiado` (por defecto) o `tecnico`, guardada en `.sdd/sdd.config.yaml`. Cambia
 * palabras, ayuda y órdenes visibles. NO cambia ninguna garantía: nada que decida un avance la lee.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { motivoDeFirma } from './aprobaciones-identidad.js';
import { buscarAprobacion, hashDeArchivo, leerRegistro, specActivaDeEstado, specDeEstado } from './aprobaciones-registro.js';
import { leerTextoDeConfig } from './config-proyecto.js';
import { ErrorCopia, copiaActiva } from './copia/raiz.js';
import { escribirArchivo } from './escritura-segura.js';
import { PERFILES } from './enrutador/perfiles.js';
import { constanciaDe } from './evidencia/constancias.js';
import { evidenciaPara } from './evidencia/etapas.js';
import { nombresDe, ordenDe } from './instalacion/invocacion.js';
import { PUERTA } from './instalacion/puerta-de-entrada.js';
import { hayTareasDeLaSpec, localizarPlan } from './plan-activo.js';
import { PipelineStateMachine } from './state-machine.js';
import { recorridoDelProyecto } from './modos/recorrido.js';
import { RUTAS, configuracion, leerRuta, normalizarRuta } from './ruta-del-proyecto.js';
import { leerEstadoDeRuta } from './state-store.js';
import { situacionDeTareas } from './tareas-hechas.js';
import { specActiva } from './tareas.js';

export { RUTAS, leerRuta, normalizarRuta };

export const VERSION_ESTADO_CAMBIO = '1.0';

// ── Ruta ─────────────────────────────────────────────────────────────────────

/**
 * Anota la ruta en la configuración del proyecto.
 * @param {string} cwd @param {unknown} valor
 * @returns {{ ok: true, ruta: 'guiado'|'tecnico' } | { ok: false, motivo: string }}
 */
export function guardarRuta(cwd, valor) {
  const ruta = normalizarRuta(valor);
  if (ruta === null) return { ok: false, motivo: `Ruta no válida. Valores: ${RUTAS.join(' o ')}.` };
  const archivo = join(cwd, '.sdd', 'sdd.config.yaml');
  if (!existsSync(archivo)) return { ok: false, motivo: 'No hay .sdd/sdd.config.yaml: ejecuta primero fragua init.' };
  try {
    const texto = leerTextoDeConfig(cwd);
    const eol = texto.includes('\r\n') ? '\r\n' : '\n';
    const linea = /^ruta:[^\r\n]*/m;
    const nuevo = linea.test(texto) ? texto.replace(linea, `ruta: ${ruta}`) : `${texto.replace(/(\r?\n)*$/, '')}${eol}ruta: ${ruta}${eol}`;
    escribirArchivo(cwd, archivo, nuevo);
  } catch (e) { return { ok: false, motivo: `No se pudo escribir la configuración: ${e instanceof Error ? e.message : String(e)}` }; }
  return { ok: true, ruta };
}

// ── Pasos ────────────────────────────────────────────────────────────────────

/** Los cinco pasos que ve la persona, calculados desde las nueve etapas internas. */
export const PASOS = Object.freeze([
  { id: 'idea', nombre: 'Idea', internos: ['idea', 'discovery'] },
  { id: 'acordar', nombre: 'Acordar', internos: ['ir', 'design', 'spec'] },
  { id: 'preparar', nombre: 'Preparar', internos: ['plan', 'tasks'] },
  { id: 'construir', nombre: 'Construir', internos: ['code'] },
  { id: 'cerrar', nombre: 'Cerrar', internos: ['done'] },
]);

const CON_APROBACION = Object.freeze(['plan', 'tasks', 'code', 'done']);

/** @param {string} etapa @returns {number} 1 a 5 */
export const numeroDePaso = (etapa) => Math.max(0, PASOS.findIndex((p) => p.internos.includes(etapa))) + 1;

/** Texto de un archivo del proyecto, sin caracteres de control y acotado. */
const limpio = (/** @type {unknown} */ v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').slice(0, max);
const fecha = (/** @type {unknown} */ v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(v) ? v : null);

// ── Aprobación y constancia ──────────────────────────────────────────────────

/**
 * Solo el registro firmado dice si hay aprobación: los booleanos de estado.json no cuentan.
 * @param {string} cwd @param {Record<string, any>} estado @param {Record<string, string|undefined>} env
 */
function aprobacionDe(cwd, estado, env) {
  const nada = (/** @type {'sin_spec'|'sin_aprobacion'|'no_comprobable'} */ e, /** @type {string|null} */ huella = null) => ({ estado: /** @type {string} */ (e), huella, huellaAprobada: /** @type {string|null} */ (null), cuando: /** @type {string|null} */ (null) });
  if (!specActivaDeEstado(estado) && !estado.spec_draft_path) return nada('sin_spec');
  try {
    const { ruta, id } = specDeEstado(cwd, estado);
    const huella = hashDeArchivo(cwd, ruta);
    if (huella === null) return nada('sin_spec');
    const registro = leerRegistro(cwd, env);
    if (registro.errores.length > 0) return nada('no_comprobable', huella);
    const vigente = buscarAprobacion(cwd, { tipo: 'spec', id, sha256: huella }, env);
    const ultima = vigente ?? registro.registros.filter((r) => r.tipo === 'spec' && r.id === id).at(-1);
    if (!ultima) return nada('sin_aprobacion', huella);
    return { estado: vigente ? 'vigente' : 'desactualizada', huella, huellaAprobada: ultima.sha256, cuando: fecha(ultima.cuando) };
  } catch { return nada('no_comprobable'); }
}

/** ¿Sirve la evidencia registrada para dar ese paso? Cualquier duda es que no. */
function sirve(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado, /** @type {'code'|'done'} */ paso) {
  try { return evidenciaPara(cwd, estado, paso).ok === true; } catch { return false; }
}

/** La última comprobación registrada (en rojo o en verde) y si todavía sirve para avanzar. */
function ultimaConstancia(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado) {
  try {
    const hay = /** @type {const} */ (['rojo', 'verde']).map((tipo) => ({ tipo, c: constanciaDe(cwd, tipo).constancia })).filter((x) => x.c);
    hay.sort((a, b) => String(a.c?.cuando).localeCompare(String(b.c?.cuando)));
    const ultima = hay.at(-1);
    if (!ultima) return null;
    return {
      tipo: ultima.tipo,
      cuando: fecha(ultima.c?.cuando),
      origen: ultima.c?.origen === 'ciclo' || ultima.c?.origen === 'verificar' ? ultima.c.origen : null,
      sirveParaAvanzar: sirve(cwd, estado, ultima.tipo === 'rojo' ? 'code' : 'done'),
    };
  } catch { return null; }
}

/**
 * Lo que manda sobre cualquier otro paso: otro proceso trabaja, algo se cortó o una tarea espera la decisión de la persona.
 * @param {string} cwd @param {Record<string, any>} estado @param {string} etapa @param {string} aprobacion
 * @param {{ motivo: string, orden: string }|null} firma  por qué ya no vale lo firmado, si es así
 * @returns {Promise<Siguiente|null>}
 */
async function pasoDelMotor(cwd, estado, etapa, aprobacion, firma) {
  if (!existsSync(join(cwd, '.sdd', 'motor')) && !existsSync(join(cwd, '.sdd', 'events.jsonl'))) return null;
  const { situacionDeLaConstruccion, textoDeCorte, intentoAnteriorCortado, TEXTO_INTENTO_ANTERIOR } = await import('./ciclo/interrumpida.js');
  /** @type {import('./ciclo/interrumpida.js').Situacion} */
  let s = { viva: null, cortadas: [], restos: [], sinEmpezar: [] };
  try { s = situacionDeLaConstruccion(cwd, estado); } catch { /* sin registro legible no se puede decir más */ }
  if (s.viva) return enTerminal('esperar', 'fragua status', `Fragua está trabajando ahora mismo en este proyecto en otro proceso (número ${s.viva.pid}). Espera a que termine y vuelve a mirarlo.`);
  const esperando = await esperaDecision(cwd);
  if (esperando) {
    const anterior = esperando.motivo === 'pruebas_no_fallan' && intentoAnteriorCortado(cwd, estado, esperando.taskId);
    return enTerminal('decidir_revision', 'fragua resume', anterior ? `${esperando.taskId} espera tu decisión: ${TEXTO_INTENTO_ANTERIOR}.` : 'Una tarea espera tu decisión: léela y decide.');
  }
  if (s.cortadas.length > 0 || s.sinEmpezar.length > 0) {
    const texto = s.cortadas.length > 0 ? `${textoDeCorte(s)} Si prefieres descartarla: fragua resume --decision abortar.`
      : 'La construcción se interrumpió antes de empezar la tarea siguiente. Retómala y sigue donde estaba.';
    // Sin una firma que valga, retomar no arranca: se dice lo que pasó y lo que toca antes
    if (CON_APROBACION.includes(etapa) && (aprobacion === 'desactualizada' || aprobacion === 'sin_aprobacion')) {
      return enTerminal('aprobar_spec', 'fragua aprobar spec', `${texto} Antes hace falta tu firma, porque la especificación no está aprobada como está ahora.`);
    }
    if (firma) return enTerminal('aprobar_spec', firma.orden, `${texto} Antes hace falta que vuelvas a firmar. ${firma.motivo}`);
    return enTerminal('retomar', 'fragua resume', texto);
  }
  if (s.restos.length > 0) {
    return enTerminal('restaurar', 'fragua resume --decision abortar', `${s.restos.join(', ')} se abortó, pero quedan en el proyecto restos de un intento que se cortó antes. Esta orden devuelve esos archivos a como estaban.`);
  }
  return null;
}

/** Lo construido está en una copia de trabajo y ya no queda nada por hacer en ella: falta traerlo (ADR-100). @param {string} cwd @returns {Siguiente|null} */
function pasoDeLaCopia(cwd) {
  try {
    if (copiaActiva(cwd) === null) return null;
    const avance = avanceDeTareas(cwd);
    if (avance === null || avance.terminadas < avance.total) return null;
  } catch (e) {
    if (!(e instanceof ErrorCopia)) return null;
    return enTerminal('traer_copia', 'fragua copia', e.message.split('\n')[0]);
  }
  return enTerminal('traer_copia', 'fragua copia', 'Lo construido está en una copia aparte y tu carpeta sigue igual. Mira qué cambió y decide si lo traes.');
}

/** La primera tarea del ciclo parada esperando la decisión de la persona, o null. */
async function esperaDecision(/** @type {string} */ cwd) {
  if (!existsSync(join(cwd, '.sdd', 'motor', 'sesion.json'))) return null;
  try {
    const { CicloVerificado, sesionActual } = await import('./ciclo/index.js');
    const sesion = sesionActual(cwd);
    if (!sesion) return null;
    const resumen = new CicloVerificado(/** @type {any} */ ({ cwd, runId: sesion.runId })).resumen();
    const t = resumen.find((x) => x.resultado === 'revision_pendiente' && x.revision && !x.revision.decision);
    return t ? { taskId: t.taskId, motivo: String(t.revision.motivo) } : null;
  } catch { return null; }
}

// ── Avance de las tareas ─────────────────────────────────────────────────────

/**
 * Cuántas tareas están terminadas, contadas desde lo anotado al construir (la lista firmada no se escribe), y por qué no se
 * puede cerrar. `null` si no hay tareas o no se puede saber.
 * @param {string} cwd
 * @returns {{ terminadas: number, total: number, bloqueo: string|null }|null}
 */
export function avanceDeTareas(cwd) {
  try {
    const estado = leerEstadoDeRuta(join(cwd, '.sdd', 'estado.json'));
    const spec = specActiva(estado);
    const rutas = [join(cwd, '.sdd', 'estado-tareas.json'), ...(spec ? [join(cwd, '.sdd', 'especificaciones', String(spec), '.estado-tareas.json')] : [])];
    const ids = new Set();
    const marcadas = new Set();
    for (const ruta of rutas) {
      if (!existsSync(ruta)) continue;
      const tareas = JSON.parse(readFileSync(ruta, 'utf8'))?.tareas ?? {};
      for (const [clave, t] of Object.entries(tareas)) {
        const id = String(Array.isArray(tareas) ? /** @type {any} */ (t)?.id : clave);
        ids.add(id);
        if (/** @type {any} */ (t)?.estado === 'completada') marcadas.add(id);
      }
    }
    const s = situacionDeTareas(cwd, estado);
    for (const id of [...s.vigentes, ...s.porConfirmar, ...s.cambiadas, ...s.descartadas]) ids.add(id);
    if (ids.size === 0) return null;
    const terminadas = [...ids].filter((id) => marcadas.has(id) || s.vigentes.includes(id)).length;
    let bloqueo = null;
    if (estado.pipeline_step === 'code') {
      const r = evidenciaPara(cwd, estado, 'done');
      if (r.ok === false) bloqueo = r.motivo;
    }
    return { terminadas, total: ids.size, bloqueo };
  } catch { return null; }
}

/** ¿Quedan tareas terminadas que la persona tiene que confirmar firmando? Cualquier duda es que no. */
function faltaConfirmar(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado) {
  try { return situacionDeTareas(cwd, estado).porConfirmar.length > 0; } catch { return false; }
}

// ── Siguiente paso ───────────────────────────────────────────────────────────

/** @typedef {{ actor: 'persona'|'asistente', accion: string, donde: 'terminal'|'herramienta', orden: string, texto: string }} Siguiente */

/** La herramienta instalada, para escribir sus órdenes como ella las pide. */
function herramientaDe(/** @type {string} */ cwd) {
  const clave = /^instalacion:[^\n]*\n(?:[ \t]+[^\n]*\n)*?[ \t]+integracion:[ \t]*["']?([\w-]+)/m.exec(configuracion(cwd))?.[1];
  return clave && Object.hasOwn(PERFILES, clave) ? PERFILES[clave] : null;
}

/**
 * ¿Eligió «una página sencilla» al instalar y aún no ha empezado un trabajo por pasos? (`instalacion.tipo`)
 * @param {string} cwd
 */
export function esPaginaSencilla(cwd) {
  return !existsSync(join(cwd, '.sdd', 'estado.json'))
    && /^instalacion:[^\n]*\n(?:[ \t]+[^\n]*\n)*?[ \t]+tipo:[ \t]*["']?pagina\b/m.test(configuracion(cwd));
}

/** @returns {Siguiente} */
const enTerminal = (/** @type {string} */ accion, /** @type {string} */ orden, /** @type {string} */ texto) => ({ actor: 'persona', accion, donde: 'terminal', orden, texto });

/** @param {string} cwd */
function pedirAlAsistente(cwd) {
  const perfil = herramientaDe(cwd);
  const donde = nombresDe(perfil ? [perfil] : []);
  return (/** @type {string} */ accion, /** @type {string} */ comando, /** @type {string} */ para) => {
    const orden = ordenDe(perfil, comando);
    return /** @type {Siguiente} */ ({ actor: 'asistente', accion, donde: 'herramienta', orden, texto: `En ${donde}, pide ${orden} para ${para}.` });
  };
}

const APROBAR = () => enTerminal('aprobar_spec', 'fragua aprobar spec', 'Lee la especificación y apruébala tú, en tu terminal.');
const AVANZAR = (/** @type {string} */ etapa) => enTerminal('avanzar', `fragua step ${etapa}`, 'Anota que se pasa a la etapa siguiente.');
const VERIFICAR = () => enTerminal('verificar', 'fragua verificar --registrar', 'Comprueba lo que hay ahora y deja constancia.');

/**
 * Un solo siguiente paso. `ajeno`: la etapa es de otra especificación.
 * @param {{ cwd: string, estado: Record<string, any>, etapa: string, hayEstado: boolean, ajeno: boolean, sinConfirmar: boolean,
 *   aprobacion: string, completado: boolean, firma: { motivo: string, orden: string }|null }} d
 * @returns {Siguiente}
 */
function siguientePaso({ cwd, estado, etapa, hayEstado, ajeno, sinConfirmar, aprobacion, completado, firma }) {
  const pedir = pedirAlAsistente(cwd);
  const ruta = leerRuta(cwd);
  const guiado = (/** @type {string} */ para) => pedir('guiado', PUERTA.guiado.comando, para);
  // Por dónde se empieza lo dice una sola fuente, la misma de `init` y `doctor`
  const especificar = (idea = 'tu idea') => (ruta === 'guiado' ? guiado(`contar ${idea}; ${PUERTA.guiado.resumen}`)
    : pedir('especificar', PUERTA.tecnico.comando, `escribir la especificación; ${PUERTA.tecnico.resumen}`));
  const implementar = () => pedir('implementar', 'sdd.implementar', 'construir las tareas con sus pruebas');

  // Ruta guiada: una sola firma, al final. Sin ninguna firma anterior y sin plan o tareas, antes toca prepararlos
  const firmar = () => {
    const primeraFirma = aprobacion === 'sin_aprobacion' && !estado.spec_aprobado && ruta === 'guiado';
    return primeraFirma && !(localizarPlan(cwd, estado).ok && hayTareasDeLaSpec(cwd, estado))
      ? guiado('preparar el plan y las tareas: después lo firmas todo junto, una sola vez') : APROBAR();
  };

  if (ajeno) return aprobacion === 'vigente' ? AVANZAR('plan') : firmar();
  if (!hayEstado && esPaginaSencilla(cwd)) {
    return existsSync(join(cwd, 'index.html'))
      ? enTerminal('comprobar_sitio', 'fragua comprobar-sitio', 'Comprueba tu página: no la ejecuta ni la publica.')
      : guiado('describir tu página con tus palabras: qué cuenta y para quién');
  }
  if (!hayEstado) return especificar();
  if (sinConfirmar) return AVANZAR(etapa);
  if (CON_APROBACION.includes(etapa) && aprobacion !== 'vigente') return aprobacion === 'sin_spec' ? especificar() : APROBAR();
  // Seguir construyendo o cerrar se pararía en el mismo sitio: lo primero es volver a firmar
  if (firma) return enTerminal('aprobar_spec', firma.orden, `${firma.motivo} Revísalo y, si lo quieres así, vuelve a firmar tú, en tu terminal.`);
  if ((etapa === 'tasks' || etapa === 'code') && faltaConfirmar(cwd, estado)) {
    return enTerminal('aprobar_spec', 'fragua aprobar spec', 'Di qué tareas ya terminadas siguen valiendo con lo que hay ahora.');
  }
  switch (etapa) {
    case 'discovery': return estado.ir_generado ? AVANZAR('ir') : guiado('terminar de entender la idea');
    case 'ir': return estado.ir_path ? AVANZAR('design') : guiado('ordenar los requisitos');
    case 'design': return estado.product_design_aprobado ? AVANZAR('spec') : guiado('acordar el diseño');
    case 'spec':
      if (aprobacion === 'sin_spec') return especificar();
      return aprobacion === 'vigente' && estado.spec_aprobado ? AVANZAR('plan') : firmar();
    case 'plan': return localizarPlan(cwd, estado).ok ? AVANZAR('tasks') : pedir('planificar', 'sdd.planificar', 'escribir el plan');
    case 'tasks': {
      if (sirve(cwd, estado, 'code')) return AVANZAR('code');
      const hayTareas = estado.tareas_generadas || existsSync(join(cwd, '.sdd', 'estado-tareas.json'))
        || hayTareasDeLaSpec(cwd, estado);
      return hayTareas ? implementar() : pedir('tareas', 'sdd.tareas', 'partir el plan en tareas');
    }
    case 'code': return sirve(cwd, estado, 'done') ? AVANZAR('done') : implementar();
    case 'done': return completado || sirve(cwd, estado, 'done') ? especificar('otra idea: esta ya está cerrada') : VERIFICAR();
    default: return especificar();
  }
}

// ── El objeto ────────────────────────────────────────────────────────────────

/** Lo que crean las órdenes que no piden `fragua init`. */
const DE_ORDENES_SUELTAS = new Set(['ejemplos', 'especificaciones', 'historial', 'verificaciones', 'motor', 'versiones', 'aprobaciones.jsonl', 'events.jsonl', 'VIGENTE.md']);
/** ¿`.sdd/` tiene solo eso, y al menos algo? @param {string} cwd */
function soloOrdenesSueltas(cwd) {
  const hay = readdirSync(join(cwd, '.sdd'));
  return hay.some((n) => n !== 'especificaciones') && hay.every((n) => DE_ORDENES_SUELTAS.has(n));
}

/**
 * @param {string} cwd
 * @param {{ env?: Record<string, string|undefined> }} [o]
 */
export async function estadoCambio(cwd, o = {}) {
  const env = o.env ?? process.env;
  const base = {
    schemaVersion: VERSION_ESTADO_CAMBIO,
    lectura: /** @type {'ok'|'sin_proyecto'|'ilegible'} */ ('ok'),
    ruta: leerRuta(cwd),
    recorrido: /** @type {'completo'|'pequeno'} */ ('completo'),
    cambio: /** @type {string|null} */ (null),
    paso: /** @type {{ numero: number, total: number, id: string, nombre: string, interno: string }|null} */ (null),
    pasos: /** @type {{ numero: number, id: string, nombre: string, situacion: string }[]} */ ([]),
    completado: false,
    sinConfirmar: false,
    forzados: /** @type {{ de: string, a: string, cuando: string|null }[]} */ ([]),
    aprobacion: { estado: 'sin_spec', huella: /** @type {string|null} */ (null), huellaAprobada: /** @type {string|null} */ (null), cuando: /** @type {string|null} */ (null) },
    constancia: /** @type {{ tipo: string, cuando: string|null, origen: string|null, sirveParaAvanzar: boolean }|null} */ (null),
  };
  let carpeta = false;
  try { carpeta = statSync(join(cwd, '.sdd')).isDirectory(); } catch { /* sin proyecto */ }
  if (!carpeta) {
    return { ...base, lectura: /** @type {const} */ ('sin_proyecto'), siguiente: enTerminal('instalar', 'fragua init', 'Instala Fragua en este proyecto.') };
  }

  const rutaEstado = join(cwd, '.sdd', 'estado.json');
  const hayEstado = existsSync(rutaEstado);
  // `ejemplos`, `defecto`, `versiones` o `comprobar --registrar` crean `.sdd/` sin instalar nada: aquí `/forge` no existe todavía
  if (!hayEstado && soloOrdenesSueltas(cwd)) {
    return { ...base, lectura: /** @type {const} */ ('sin_proyecto'), siguiente: enTerminal('instalar', 'fragua init', 'Aquí solo has usado órdenes sueltas, y siguen sirviendo. Para construir con una especificación, instala Fragua en este proyecto.') };
  }
  /** @type {Record<string, any>} */
  let estado;
  try { estado = hayEstado ? leerEstadoDeRuta(rutaEstado) : {}; } catch {
    return { ...base, lectura: /** @type {const} */ ('ilegible'), siguiente: enTerminal('reparar_estado', 'fragua doctor', 'No se puede leer .sdd/estado.json: revísalo antes de seguir.') };
  }

  // La máquina de etapas, sobre una copia de solo lectura: quién manda en la etapa sigue siendo ella
  const fsm = new PipelineStateMachine(/** @type {any} */ ({ read: () => estado }), /** @type {any} */ ({ append() {} }));
  const etapa = String(fsm.currentStep());
  const numero = numeroDePaso(etapa);
  const interno = PASOS[numero - 1].internos.includes(etapa) ? etapa : 'idea';
  const ajeno = fsm.cicloAjeno() !== null;
  const sinConfirmar = fsm.sinConfirmar();
  const aprobacion = aprobacionDe(cwd, estado, env);
  const desde = String(estado.ciclo_desde ?? '');
  const forzados = (Array.isArray(estado.avances_forzados) ? estado.avances_forzados : [])
    .filter((f) => f && typeof f === 'object' && String(f.cuando ?? '') >= desde)
    .slice(-20)
    .map((f) => ({ de: limpio(f.from, 20), a: limpio(f.to, 20), cuando: fecha(f.cuando) }));
  const completado = interno === 'done' && forzados.length === 0 && !ajeno && !sinConfirmar && aprobacion.estado === 'vigente';
  const spec = specActivaDeEstado(estado) ?? estado.spec_draft_path;

  // Al construir, cambiar el plan, la constitución o el diseño también deja sin valor la firma, aunque la especificación sea la misma
  const firma = interno === 'code' && !ajeno && !sinConfirmar && aprobacion.estado === 'vigente' ? motivoDeFirma(cwd, estado, /** @type {any} */ (env), { soloDocumentos: true }) : null;
  const siguiente = await pasoDelMotor(cwd, estado, interno, aprobacion.estado, firma) ?? pasoDeLaCopia(cwd)
    ?? siguientePaso({ cwd, estado, etapa: interno, hayEstado, ajeno, sinConfirmar, aprobacion: aprobacion.estado, completado, firma });

  return {
    ...base,
    cambio: spec ? limpio(spec) : null,
    recorrido: recorridoDelProyecto(cwd, estado),
    paso: { numero, total: PASOS.length, id: PASOS[numero - 1].id, nombre: PASOS[numero - 1].nombre, interno },
    pasos: PASOS.map((p, i) => ({ numero: i + 1, id: p.id, nombre: p.nombre, situacion: i + 1 < numero || completado ? 'hecho' : i + 1 === numero ? 'actual' : 'pendiente' })),
    completado,
    sinConfirmar,
    forzados,
    aprobacion,
    constancia: ultimaConstancia(cwd, estado),
    siguiente,
  };
}

/**
 * Lo que dice `fragua` sin argumentos: dónde se está y un solo siguiente paso.
 * @param {Awaited<ReturnType<typeof estadoCambio>>} e
 * @returns {string}
 */
export function resumenDeCambio(e) {
  const quien = e.siguiente.actor === 'persona' ? 'tú, en tu terminal' : 'en tu herramienta de código';
  const titulo = e.paso ? `Fragua — Paso ${e.paso.numero} de ${e.paso.total} — ${e.paso.nombre}`
    : e.lectura === 'ilegible' ? 'Fragua — el estado de este proyecto no se puede leer' : 'Fragua — aún no está instalado en este proyecto';
  const corto = e.recorrido === 'pequeno' ? ['Recorrido: cambio pequeño (menos documentos; las mismas comprobaciones).'] : [];
  return [titulo, ...corto, '', `Siguiente paso (${quien}): ${e.siguiente.orden}`, `  ${e.siguiente.texto}`, '', 'Más órdenes: fragua --help'].join('\n');
}
