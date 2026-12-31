/**
 * core/adapters/documentos-del-cambio.js — La especificación y el plan DE ESTE cambio, tal como están en disco (E2-08).
 * Una sola regla para `fragua export` y para el traspaso del adaptador «speckit».
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { specActivaDeEstado, specDeEstado } from '../aprobaciones-identidad.js';
import { verificarRuta } from '../escritura-segura.js';
import { specDelCiclo } from '../spec-del-ciclo.js';

/** Más que esto no es una especificación ni un plan. */
const MAX_DOCUMENTO = 8 * 1024 * 1024;

/**
 * Los bytes tal como están en disco: no se reescribe ni una línea. Sin enlaces y sin salir del proyecto.
 * @param {string} cwd @param {string} ruta
 * @returns {{ ruta: string, contenido: Buffer }|null} `ruta` relativa al proyecto, con `/`
 */
export function leerDocumento(cwd, ruta) {
  if (!existsSync(ruta)) return null;
  const destino = verificarRuta(cwd, ruta);
  const st = statSync(destino);
  const nombre = relative(resolve(cwd), destino).split(sep).join('/');
  if (!st.isFile() || st.size > MAX_DOCUMENTO) throw new Error(`${nombre} no es un archivo de texto normal: no se exporta.`);
  return { ruta: nombre, contenido: readFileSync(destino) };
}

/** El nombre de una especificación es el de su carpeta: sin separadores ni «..». */
const nombreSimple = (/** @type {unknown} */ v) => typeof v === 'string' && v !== '' && !/[\\/]/.test(v) && v !== '.' && v !== '..';

/** La especificación activa o, si solo hay borrador, el borrador. @param {string} cwd @param {Record<string, any>} estado */
export function leerSpec(cwd, estado) {
  const activa = specActivaDeEstado(estado);
  if (!activa && !estado.spec_draft_path) return null;
  if (!estado.spec_draft_path && !nombreSimple(activa)) throw new Error(`La especificación activa «${activa}» no es el nombre de una carpeta de .sdd/especificaciones: no se exporta.`);
  const doc = leerDocumento(cwd, specDeEstado(cwd, estado).ruta);
  return doc ? { id: String(activa ?? doc.ruta), ...doc } : null;
}

const planAjeno = (/** @type {string} */ delPlan, /** @type {string} */ activa) => new Error(
  `El plan anotado es de la especificación «${delPlan}» y la activa es «${activa}»: no se exporta un plan de otro cambio. Escribe el plan de la activa (sdd.planificar) o activa «${delPlan}».`,
);

/**
 * El plan DE ESTE cambio. Primero el que vive junto a su especificación; si no, el que anota el estado, siempre que no
 * sea de otra. Nunca «el primero que haya» en arquitectura/.
 * @param {string} cwd @param {Record<string, any>} estado
 */
export function leerPlan(cwd, estado) {
  const activa = specActivaDeEstado(estado);
  const junto = nombreSimple(activa)
    ? join(cwd, '.sdd', 'especificaciones', String(activa), 'plan.md')
    : (!activa && estado.spec_draft_path ? join(dirname(specDeEstado(cwd, estado).ruta), 'plan.md') : null);
  const propio = junto ? leerDocumento(cwd, junto) : null;
  if (propio) return propio;

  const anotado = typeof estado.plan_activo === 'string' ? estado.plan_activo.replace(/\\/g, '/') : '';
  if (!anotado) return null;
  const enCarpeta = /^(?:\.\/)?\.sdd\/especificaciones\/([^/]+)\/plan\.md$/.exec(anotado);
  if (enCarpeta) {
    if (activa && enCarpeta[1] !== activa) throw planAjeno(enCarpeta[1], activa);
    return activa ? null : leerDocumento(cwd, join(cwd, anotado));
  }
  const delCiclo = specDelCiclo(estado);
  if (delCiclo && activa && delCiclo !== activa) throw planAjeno(delCiclo, activa);
  // Proyectos antiguos: un nombre en arquitectura/ o una ruta dentro de .sdd/
  if (nombreSimple(anotado)) return leerDocumento(cwd, join(cwd, '.sdd', 'arquitectura', `${anotado.replace(/\.md$/, '')}.md`));
  const ruta = resolve(cwd, anotado);
  return ruta.startsWith(join(resolve(cwd), '.sdd') + sep) && ruta.endsWith('.md') ? leerDocumento(cwd, ruta) : null;
}
