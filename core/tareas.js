/**
 * tareas.js — Carga de tareas para el engine desde los dos formatos existentes
 *
 *   .sdd/estado-tareas.json
 *     { tareas: [ { id, agente, prompt, dependencias } ] }      (formato del engine)
 *
 *   .sdd/especificaciones/{ID}/.estado-tareas.json
 *     { tareas: { T001: { estado, agente, depende_de, cubre_cas } } }
 *     (formato que genera /sdd.tareas; el enunciado vive en tareas.md)
 *     Cada tarea puede declarar además `archivos`, `seccion_plan`, `provee` y `consume` (core/datos-tarea.js).
 */

import * as fs from 'fs';
import * as path from 'path';
import { leerDatosDeTarea } from './datos-tarea.js';

const ESTADOS_CERRADOS = new Set(['completada', 'omitida']);

/**
 * Los comandos SDD escriben `especificacion_activa`; el engine escribía `spec_activa`.
 * @param {object} estado
 * @returns {string|null}
 */
export function specActiva(estado) {
  return estado?.spec_activa ?? estado?.especificacion_activa ?? null;
}

/**
 * Extrae el texto de cada sección `## T001 — Nombre` de un tareas.md.
 * @param {string} md
 * @returns {Map<string, string>}
 */
export function seccionesDeTareas(md) {
  const secciones = new Map();
  const partes = md.split(/^(?=## T\d+\b)/m);
  for (const parte of partes) {
    const m = parte.match(/^## (T\d+)\b/);
    if (!m) continue;
    // Una sección de tarea termina en el siguiente encabezado de nivel 2
    const fin = parte.slice(3).search(/^## /m);
    secciones.set(m[1], (fin === -1 ? parte : parte.slice(0, fin + 3)).trim());
  }
  return secciones;
}

/**
 * Las dependencias de una tarea como lista. La lista la escribe un modelo: un solo identificador suelto (`"T001"`) vale por una
 * lista de uno; cualquier otra forma se dice, porque ignorarla iniciaría la tarea antes que sus previas.
 * @param {any} t @returns {string[]}
 */
export function listaDeDependencias(t) {
  const d = t?.depende_de ?? t?.dependencias ?? [];
  if (typeof d === 'string') return d.trim() === '' ? [] : [d.trim()];
  if (Array.isArray(d) && d.every((x) => typeof x === 'string')) return d;
  throw new Error(`Las dependencias de la tarea ${t?.id} deben ser una lista de identificadores. Corrige las tareas y vuelve a ejecutar.`);
}

/**
 * @param {object} raw            contenido del JSON de estado de tareas
 * @param {string} [tareasMd]     contenido de tareas.md, si existe
 * @returns {object[]}            tareas en el formato del engine
 */
export function normalizarTareas(raw, tareasMd = '') {
  const tareas = raw?.tareas;
  if (Array.isArray(tareas)) return tareas;
  if (!tareas || typeof tareas !== 'object') return [];

  const secciones = seccionesDeTareas(tareasMd);
  return Object.entries(tareas)
    .filter(([, t]) => !ESTADOS_CERRADOS.has(t?.estado))
    .map(([id, t]) => ({
      id,
      agente:       t.agente,
      modelo:       t.modelo,
      prompt:       secciones.get(id) ?? `Tarea ${id}`,
      dependencias: t.depende_de ?? t.dependencias ?? [],   // la forma la comprueba listaDeDependencias al ejecutar
      cubre_cas:    t.cubre_cas ?? [],
      // Exención del rojo obligatorio (ADR-20): la tarea parte de un comportamiento que ya existe
      ...(t.parte_de_codigo_existente === true ? { parte_de_codigo_existente: true } : {}),
      // Pruebas existentes que deben pasar antes y después del cambio (HU-006); se valida al empezar el ciclo, no aquí
      ...(t.no_cambiar !== undefined ? { no_cambiar: t.no_cambiar } : {}),
      // E3-01: archivos, sección del plan, qué provee y qué consume. Sin ellos la tarea queda como siempre
      ...leerDatosDeTarea(t).datos,
    }));
}

function leerJson(ruta) {
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { return null; }
}

/**
 * Las tareas que no constan como completadas ni omitidas en ninguna de las dos listas ni en lo que anotó el motor.
 * Una lista que existe y no se puede leer es un error, no una lista vacía: quien cierra el trabajo debe fallar cerrado.
 * @param {string} cwd
 * @param {object} estado  contenido de .sdd/estado.json
 * @param {Map<string, { estado: string }>} [segunElMotor]  estados de `.sdd/events.jsonl` que valen para el ciclo vigente
 * @param {Map<string, { estado: string }>} [todoElMotor]  los de todo el historial. Solo se usan después de cambiar de
 *   especificación (`ciclo_desde`), y solo para tareas de la lista común que la especificación activa no trae en la suya:
 *   son de lo anterior y no pueden dejar el cierre atascado
 * @param {string[]} [deLaSesion]  las tareas de la última ejecución del ciclo vigente. Solo cuentan si no hay ninguna lista
 * @returns {{ ok: true, abiertas: string[] } | { ok: false, motivo: string }}
 */
export function tareasAbiertas(cwd, estado, segunElMotor = new Map(), todoElMotor = segunElMotor, deLaSesion = []) {
  const spec = specActiva(estado);
  const comun = path.join(cwd, '.sdd', 'estado-tareas.json');
  const propia = spec ? path.join(cwd, '.sdd', 'especificaciones', String(spec), '.estado-tareas.json') : null;
  const cerradasPor = (/** @type {Map<string, { estado: string }>} */ m) => new Set([...m].filter(([, t]) => ESTADOS_CERRADOS.has(t.estado)).map(([id]) => id));
  /** @param {string} ruta @returns {{ ok: true, tareas: Map<string, boolean> } | { ok: false, motivo: string }} id → ¿cerrada en la lista? */
  const leerLista = (ruta) => {
    const tareas = leerJson(ruta)?.tareas;
    const nombre = path.relative(cwd, ruta).split(path.sep).join('/');
    if (!tareas || typeof tareas !== 'object') return { ok: false, motivo: `La lista de tareas ${nombre} no se puede leer.` };
    const entradas = Array.isArray(tareas) ? tareas.map((t) => [t?.id, t]) : Object.entries(tareas);
    const ids = new Map();
    for (const [id, t] of entradas) {
      if (typeof id !== 'string' || id === '') return { ok: false, motivo: `La lista de tareas ${nombre} tiene una tarea sin identificador.` };
      ids.set(id, ids.get(id) === true || ESTADOS_CERRADOS.has(t?.estado));
    }
    return { ok: true, tareas: ids };
  };
  const delComun = fs.existsSync(comun) ? leerLista(comun) : null;
  const delaPropia = propia && fs.existsSync(propia) ? leerLista(propia) : null;
  for (const l of [delComun, delaPropia]) if (l && l.ok === false) return { ok: false, motivo: l.motivo };
  const lComun = delComun?.ok ? delComun.tareas : new Map();
  const lPropia = delaPropia?.ok ? delaPropia.tareas : new Map();

  const motorCiclo = cerradasPor(segunElMotor);
  /** @type {string[]} */ const abiertas = [];
  // Lo que se dio con `--tasks` no está en ninguna lista: lo que espera la decisión de una persona no se cierra, y sin listas tampoco
  // lo que falló, se cortó o no llegó a empezar. (Con lista, una tarea retirada de ella no puede dejar el cierre atascado.)
  const enListas = (/** @type {string} */ id) => lComun.has(id) || lPropia.has(id);
  for (const [id, t] of segunElMotor) if (!enListas(id) && !ESTADOS_CERRADOS.has(t.estado) && (t.estado === 'en_revision' || (!delComun && !delaPropia))) abiertas.push(id);
  if (!delComun && !delaPropia) for (const id of deLaSesion) if (!segunElMotor.has(id)) abiertas.push(id);
  // Después de cambiar de especificación: lo que cerró la anterior no cierra lo de la nueva. Las tareas de su lista mandan;
  // las de la lista común que no trae son de lo anterior y valen cerradas con todo el historial
  if (typeof /** @type {{ ciclo_desde?: unknown }} */ (estado)?.ciclo_desde === 'string' && delaPropia) {
    const motorTodo = cerradasPor(todoElMotor);
    for (const [id, cerrada] of lPropia) if (!cerrada && !motorCiclo.has(id)) abiertas.push(id);
    for (const [id, cerrada] of lComun) if (!lPropia.has(id) && !cerrada && !motorTodo.has(id)) abiertas.push(id);
    return { ok: true, abiertas };
  }
  for (const id of new Set([...lComun.keys(), ...lPropia.keys()])) {
    if (!(lComun.get(id) || lPropia.get(id) || motorCiclo.has(id))) abiertas.push(id);
  }
  return { ok: true, abiertas };
}

/**
 * Identificadores que los archivos de tareas dan por cerrados (`cargarTareas` los quita de la lista).
 * @param {string} cwd
 * @param {object} estado
 * @param {any[]} [pedidas]  las que se van a ejecutar: si vienen abiertas, no están cerradas aunque otro archivo tenga una con su nombre
 * @returns {string[]}
 */
export function tareasCerradas(cwd, estado, pedidas = []) {
  const abiertas = new Set(pedidas.filter((t) => !ESTADOS_CERRADOS.has(t?.estado)).map((t) => String(t?.id)));
  const spec = specActiva(estado);
  const propia = spec ? path.join(cwd, '.sdd', 'especificaciones', String(spec), '.estado-tareas.json') : null;
  const comun = typeof /** @type {{ ciclo_desde?: unknown }} */ (estado)?.ciclo_desde === 'string' && propia && fs.existsSync(propia)
    ? null : path.join(cwd, '.sdd', 'estado-tareas.json');
  return [comun, propia].flatMap((ruta) => {
    const tareas = ruta ? leerJson(ruta)?.tareas : null;
    const entradas = Array.isArray(tareas) ? tareas.map((t) => [t?.id, t]) : Object.entries(tareas ?? {});
    return entradas.filter(([id, t]) => ESTADOS_CERRADOS.has(t?.estado) && !abiertas.has(String(id))).map(([id]) => String(id));
  });
}

/**
 * @param {string} cwd
 * @param {object} estado  contenido de .sdd/estado.json
 * @returns {{ tareas: object[], origen: string|null }}
 */
export function cargarTareas(cwd, estado) {
  // Después de cambiar de especificación, si la activa tiene su lista, es la suya y no la común del proyecto
  const spec0 = specActiva(estado);
  const suya = spec0 ? path.join(cwd, '.sdd', 'especificaciones', String(spec0), '.estado-tareas.json') : null;
  if (typeof /** @type {{ ciclo_desde?: unknown }} */ (estado)?.ciclo_desde === 'string' && suya && fs.existsSync(suya)) {
    const dir = path.dirname(suya);
    const mdPath = path.join(dir, 'tareas.md');
    const tareas = normalizarTareas(leerJson(suya), fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : '');
    return { tareas, origen: tareas.length > 0 ? suya : null };
  }
  const global = path.join(cwd, '.sdd', 'estado-tareas.json');
  if (fs.existsSync(global)) {
    const tareas = normalizarTareas(leerJson(global));
    if (tareas.length > 0) return { tareas, origen: global };
  }

  const spec = specActiva(estado);
  if (spec) {
    const dir     = path.join(cwd, '.sdd', 'especificaciones', String(spec));
    const porSpec = path.join(dir, '.estado-tareas.json');
    if (fs.existsSync(porSpec)) {
      const mdPath = path.join(dir, 'tareas.md');
      const md     = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : '';
      const tareas = normalizarTareas(leerJson(porSpec), md);
      if (tareas.length > 0) return { tareas, origen: porSpec };
    }
  }

  return { tareas: [], origen: null };
}
