// @ts-check
/**
 * cobertura.js — Comprobación sin modelo antes de arrancar (E3-03): cada criterio de aceptación tiene una tarea, y
 * todo lo que una tarea consume lo provee una tarea anterior. Solo lee `.sdd/` y compara texto.
 *
 * LÍMITE. Compara identificadores y nombres: no sabe si la tarea cumple de verdad el criterio ni si provee lo que dice.
 */

import * as fs from 'fs';
import * as path from 'path';
import { leerDatosDeTarea } from '../datos-tarea.js';
import { llano, seccionDelPlan, titulos } from './secciones-plan.js';
import { criteriosMalFormados, extraerCriterios, textoCriteriosMalFormados } from '../evidencia/criterios.js';

/** @typedef {{ codigo: 'COBERTURA-CA-FORMATO'|'COBERTURA-CA-SIN-TAREA'|'COBERTURA-CONSUMO-SIN-PROVEEDOR'|'COBERTURA-DATO-INVALIDO', texto: string }} Problema */
/** @typedef {{ problemas: Problema[], avisos: string[] }} Cobertura */

const CERRADAS = new Set(['completada', 'omitida']);
const listaDe = (/** @type {unknown} */ v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

/**
 * Posición de cada tarea en el orden de ejecución: por niveles de dependencias y, dentro de un nivel, el de la lista.
 * Un círculo de dependencias no cuelga.
 * @param {any[]} tareas @returns {Map<string, number>}
 */
function orden(tareas) {
  const porId = new Map(tareas.map((t) => [t.id, t]));
  /** @type {Map<string, number>} */ const nivel = new Map();
  /** @param {string} id @returns {number} */
  const de = (id) => {
    const ya = nivel.get(id);
    if (ya !== undefined) return ya;
    nivel.set(id, 0);   // corta el círculo
    const previas = listaDe(porId.get(id).depende_de ?? porId.get(id).dependencias).filter((d) => porId.has(d));
    const n = previas.reduce((m, d) => Math.max(m, de(d) + 1), 0);
    nivel.set(id, n);
    return n;
  };
  const ordenadas = tareas.map((t, i) => ({ id: t.id, n: de(t.id), i })).sort((a, b) => a.n - b.n || a.i - b.i);
  return new Map(ordenadas.map((t, pos) => [t.id, pos]));
}

/** Secciones de un plan que describen datos o contratos que comparten varias tareas. */
const RE_DE_DATOS = /modelo de (?:datos|dominio)|contratos?|convenciones|formatos?|tipos comunes/i;

/** Sin tildes, mayúsculas ni separadores, para comparar un nombre con un texto. */
const plano = (/** @type {string} */ s) => llano(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/[-_\s]+/g, ' ');

/** ¿Aparece el nombre, o su singular, en el texto? */
const loNombra = (/** @type {string} */ texto, /** @type {string} */ nombre) => {
  const n = plano(nombre);
  return texto.includes(n.length > 4 ? n.replace(/(?:es|s)$/, '') : n);
};

/**
 * Lo que recibirá cada tarea del plan, mirado antes de pagar (M12). Solo avisa: compara nombres y títulos, no sabe si
 * el formato está de verdad descrito.
 * @param {string} planMd @param {any[]} tareas @param {Map<string, any>} datos  @param {(a: any, b: any) => boolean} antes
 * @returns {string[]}
 */
function avisosDelPlan(planMd, tareas, datos, antes) {
  const citadasDe = (/** @type {any} */ t) => [datos.get(t.id)?.datos.seccion_plan ?? []].flat();
  if (!tareas.some((t) => citadasDe(t).length > 0)) return [];
  const lineas = planMd.replace(/\r\n?/g, '\n').split('\n');
  const todos = titulos(lineas);
  const finDe = (/** @type {{ linea: number, nivel: number }} */ yo) => todos.find((t) => t.linea > yo.linea && t.nivel <= yo.nivel)?.linea ?? lineas.length;
  /** @type {string[]} */ const avisos = [];
  /** @type {number[][]} */ const citados = [];
  for (const t of tareas) {
    /** @type {string[]} */ const textos = [];
    for (const titulo of citadasDe(t)) {
      const s = seccionDelPlan(planMd, titulo);
      if (s.ok === false) {
        if (!CERRADAS.has(t.estado)) avisos.push(`La tarea ${t.id} cita la sección «${titulo}» del plan y ${s.codigo === 'PLAN-SECCION-REPETIDA' ? 'hay más de una con ese título' : 'no existe'}: se pausará al llegar a ella.`);
        continue;
      }
      textos.push(s.texto);
      const primera = s.texto.split('\n', 1)[0];
      const yo = todos.find((x) => lineas[x.linea].trim() === primera);
      if (yo) citados.push([yo.linea, finDe(yo)]);
    }
    if (CERRADAS.has(t.estado) || textos.length === 0) continue;
    const recibe = plano(textos.join('\n'));
    for (const nombre of datos.get(t.id)?.datos.consume ?? []) {
      const dan = tareas.filter((o) => antes(o, t) && datos.get(o.id)?.datos.provee?.includes(nombre));
      const suSeccion = dan.some((o) => citadasDe(o).some((s) => citadasDe(t).some((m) => plano(m) === plano(s))));
      if (dan.length > 0 && !suSeccion && !loNombra(recibe, nombre)) {
        avisos.push(`La tarea ${t.id} consume «${nombre}» y lo que recibirá del plan no lo nombra ni incluye la sección de ${dan.map((o) => o.id).join(', ')}, que lo provee. Cita también esa sección (seccion_plan admite una lista).`);
      }
    }
  }
  // Una sección de datos o contratos que ni ella, ni una suya, ni la que la contiene cita ninguna tarea no la recibe nadie
  for (const s of todos) {
    const fin = finDe(s);
    if (!RE_DE_DATOS.test(s.texto) || !lineas.slice(s.linea + 1, fin).some((l) => l.trim() !== '' && !/^\s*(?:#|<!--)/.test(l))) continue;
    if (!citados.some(([a, b]) => a < fin && b > s.linea)) avisos.push(`La sección «${s.texto}» del plan no la cita ninguna tarea: ningún agente la recibirá.`);
  }
  return avisos.slice(0, 20);
}

/**
 * @param {{ specMd: string, planMd?: string|null, tareas: any[] }} p  `tareas`: todas las definidas, también las cerradas, con identificador único
 * @returns {Cobertura}
 */
export function comprobarCobertura({ specMd, planMd, tareas }) {
  /** @type {Problema[]} */ const problemas = [];
  /** @type {string[]} */ const avisos = [];
  const datos = new Map(tareas.map((t) => [t.id, leerDatosDeTarea(t)]));
  for (const [id, d] of datos) {
    for (const e of d.errores) problemas.push({ codigo: 'COBERTURA-DATO-INVALIDO', texto: `La tarea ${id} tiene un dato mal escrito: ${e}.` });
  }

  const enTareas = tareas.flatMap((t) => [...listaDe(t.cubre_cas), ...listaDe(t.cas)]).filter((c) => !/^CA-\d{3}-\d{2}$/.test(c));
  const malos = [...new Set([...criteriosMalFormados(specMd), ...enTareas])];
  if (malos.length > 0) problemas.push({ codigo: 'COBERTURA-CA-FORMATO', texto: `Hay ${textoCriteriosMalFormados(malos)}` });

  const criterios = extraerCriterios(specMd);
  const cubiertos = new Set(tareas.flatMap((t) => listaDe(t.cubre_cas)));
  if (criterios.length > 0 && tareas.length > 0 && cubiertos.size === 0) {
    avisos.push(`Ninguna tarea dice qué criterios cubre (cubre_cas): no se puede comprobar que los ${criterios.length} de la especificación tengan tarea.`);
  } else {
    for (const ca of criterios) {
      if (!cubiertos.has(ca)) problemas.push({ codigo: 'COBERTURA-CA-SIN-TAREA', texto: `El criterio ${ca} no tiene ninguna tarea que lo cubra.` });
    }
  }

  const posicion = orden(tareas);
  const antes = (/** @type {any} */ a, /** @type {any} */ b) => Number(posicion.get(a.id)) < Number(posicion.get(b.id));
  for (const t of tareas) {
    if (CERRADAS.has(t.estado)) continue;
    for (const nombre of datos.get(t.id)?.datos.consume ?? []) {
      const provee = tareas.some((o) => o.estado !== 'omitida' && antes(o, t) && datos.get(o.id)?.datos.provee?.includes(nombre));
      if (!provee) problemas.push({ codigo: 'COBERTURA-CONSUMO-SIN-PROVEEDOR', texto: `La tarea ${t.id} consume «${nombre}» y ninguna tarea anterior lo provee.` });
    }
  }
  if (planMd) avisos.push(...avisosDelPlan(planMd, tareas, datos, antes));
  return { problemas, avisos };
}

/** @param {string} ruta @returns {any} */
function leerJson(ruta) {
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { return null; }
}

/** Las entradas de una lista en cualquiera de sus dos formatos, con su identificador. @param {any} raw @returns {any[]} */
function entradas(raw) {
  const t = raw?.tareas ?? raw;
  if (Array.isArray(t)) return t.filter((x) => x && typeof x.id === 'string');
  if (!t || typeof t !== 'object') return [];
  return Object.entries(t).filter(([, x]) => x && typeof x === 'object').map(([id, x]) => ({ .../** @type {object} */ (x), id }));
}

/**
 * La comprobación sobre el proyecto. Null si no se aplica: sin especificación activa, sin su `spec.md` o sin su lista
 * de tareas (`.estado-tareas.json`). Cuenta las mismas listas que ejecuta el motor, más las que se le pasen.
 * @param {string} cwd
 * @param {Record<string, any>|null|undefined} estado  contenido de .sdd/estado.json
 * @param {any[]} [extra]  tareas dadas con `--tasks`
 * @returns {(Cobertura & { spec: string })|null}
 */
export function coberturaDelProyecto(cwd, estado, extra = []) {
  const spec = estado?.spec_activa ?? estado?.especificacion_activa ?? null;
  if (typeof spec !== 'string' || spec === '' || /[\\/\0]|^\.\.?$/.test(spec)) return null;
  const dir = path.join(cwd, '.sdd', 'especificaciones', spec);
  const suya = leerJson(path.join(dir, '.estado-tareas.json'));
  let specMd;
  try { specMd = fs.readFileSync(path.join(dir, 'spec.md'), 'utf8'); } catch { return null; }
  if (suya === null) return null;

  // Después de cambiar de especificación la lista común es de la anterior (core/tareas.js)
  const comun = typeof estado?.ciclo_desde === 'string' ? null : leerJson(path.join(cwd, '.sdd', 'estado-tareas.json'));
  /** @type {Map<string, any>} */ const porId = new Map();
  for (const t of [...entradas(suya), ...entradas(comun), ...entradas(extra)]) {
    const previa = porId.get(t.id);
    porId.set(t.id, previa ? { ...t, ...previa, cubre_cas: [...listaDe(previa.cubre_cas), ...listaDe(t.cubre_cas)] } : t);
  }
  let planMd = null;
  try { planMd = fs.readFileSync(path.join(dir, 'plan.md'), 'utf8'); } catch { /* sin plan: nada que mirar */ }
  return { spec, ...comprobarCobertura({ specMd, planMd, tareas: [...porId.values()] }) };
}

/** @param {Cobertura & { spec: string }} c */
export function textoCobertura(c) {
  const MAX = 30;
  const lineas = c.problemas.slice(0, MAX).map((p) => `  ${p.codigo}: ${p.texto}`);
  if (c.problemas.length > MAX) lineas.push(`  … y ${c.problemas.length - MAX} más`);
  return [
    `Las tareas de ${c.spec} no cubren lo que hace falta para empezar (comprobado sin llamar a ningún modelo):`,
    ...lineas.map((l) => l.replace(/[\p{Cf}]|(?!\n)\p{Cc}/gu, ' ')),
    'Corrige tareas.md y .estado-tareas.json (o la especificación) y vuelve a ejecutar.',
  ].join('\n');
}
