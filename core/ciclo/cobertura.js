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
import { extraerCriterios } from '../evidencia/criterios.js';

/** @typedef {{ codigo: 'COBERTURA-CA-SIN-TAREA'|'COBERTURA-CONSUMO-SIN-PROVEEDOR'|'COBERTURA-DATO-INVALIDO', texto: string }} Problema */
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

/**
 * @param {{ specMd: string, tareas: any[] }} p  `tareas`: todas las definidas, también las cerradas, con identificador único
 * @returns {Cobertura}
 */
export function comprobarCobertura({ specMd, tareas }) {
  /** @type {Problema[]} */ const problemas = [];
  /** @type {string[]} */ const avisos = [];
  const datos = new Map(tareas.map((t) => [t.id, leerDatosDeTarea(t)]));
  for (const [id, d] of datos) {
    for (const e of d.errores) problemas.push({ codigo: 'COBERTURA-DATO-INVALIDO', texto: `La tarea ${id} tiene un dato mal escrito: ${e}.` });
  }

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
  return { spec, ...comprobarCobertura({ specMd, tareas: [...porId.values()] }) };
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
