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
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buscarAprobacion, hashDeArchivo, leerRegistro, specActivaDeEstado, specDeEstado } from './aprobaciones-registro.js';
import { leerTextoDeConfig } from './config-proyecto.js';
import { escribirArchivo } from './escritura-segura.js';
import { PERFILES } from './enrutador/perfiles.js';
import { constanciaDe } from './evidencia/constancias.js';
import { evidenciaPara } from './evidencia/etapas.js';
import { nombresDe, ordenDe } from './instalacion/invocacion.js';
import { hayTareasDeLaSpec, localizarPlan } from './plan-activo.js';
import { PipelineStateMachine } from './state-machine.js';
import { recorridoDelProyecto } from './modos/recorrido.js';
import { RUTAS, configuracion, leerRuta, normalizarRuta } from './ruta-del-proyecto.js';
import { leerEstadoDeRuta } from './state-store.js';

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

/** ¿Hay una tarea del ciclo parada esperando la decisión de la persona? */
async function esperaDecision(/** @type {string} */ cwd) {
  if (!existsSync(join(cwd, '.sdd', 'motor', 'sesion.json'))) return false;
  try {
    const { CicloVerificado, sesionActual } = await import('./ciclo/index.js');
    const sesion = sesionActual(cwd);
    if (!sesion) return false;
    const resumen = new CicloVerificado(/** @type {any} */ ({ cwd, runId: sesion.runId })).resumen();
    return resumen.some((t) => t.resultado === 'revision_pendiente' && t.revision && !t.revision.decision);
  } catch { return false; }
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
 *   aprobacion: string, completado: boolean }} d
 * @returns {Siguiente}
 */
function siguientePaso({ cwd, estado, etapa, hayEstado, ajeno, sinConfirmar, aprobacion, completado }) {
  const pedir = pedirAlAsistente(cwd);
  const especificar = () => pedir('especificar', 'sdd.especificar', 'escribir la especificación');
  const guiado = (/** @type {string} */ para) => pedir('guiado', 'forge', para);
  const implementar = () => pedir('implementar', 'sdd.implementar', 'construir las tareas con sus pruebas');

  // Ruta guiada: una sola firma, al final. Sin ninguna firma anterior y sin plan o tareas, antes toca prepararlos
  const firmar = () => {
    const primeraFirma = aprobacion === 'sin_aprobacion' && !estado.spec_aprobado && leerRuta(cwd) === 'guiado';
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
    case 'done': return completado || sirve(cwd, estado, 'done') ? especificar() : VERIFICAR();
    default: return especificar();
  }
}

// ── El objeto ────────────────────────────────────────────────────────────────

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

  const siguiente = await esperaDecision(cwd)
    ? enTerminal('decidir_revision', 'fragua resume', 'Una tarea espera tu decisión: léela y decide.')
    : siguientePaso({ cwd, estado, etapa: interno, hayEstado, ajeno, sinConfirmar, aprobacion: aprobacion.estado, completado });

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
