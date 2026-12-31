// @ts-check
/**
 * vigente/index.js — `.sdd/VIGENTE.md`: lo que el sistema hace hoy, en un archivo que se puede volver a componer
 *
 * Mismo contenido con los mismos cierres: sin fecha de composición ni nada del equipo. Qué quedó fuera no va en el archivo, porque
 * cambiaría con cada borrador: lo dice la orden.
 */

import { join } from 'node:path';
import { escribirArchivo, leerArchivo } from '../escritura-segura.js';
import { leerCierres, textoDeSpec } from './cierres.js';
import { claveDeArea, componer } from './componer.js';

export const ARCHIVO = '.sdd/VIGENTE.md';

/** @typedef {ReturnType<typeof componer>} Compuesto */

const origen = (/** @type {{ spec: string, id: string }} */ x) => `\`${x.spec}\` ${x.id}`;

/** @param {Compuesto} c @returns {string} */
export function textoVigente(c) {
  const l = ['# Lo que el sistema hace hoy', '', '> Lo escribe `fragua vigente` con las especificaciones cerradas que citan una firma. No lo edites: cierra otra especificación.', '> No sale lo que está en borrador, sin firmar o cerrado a la fuerza. Para verlo: `fragua vigente --detalle`.', '> Este archivo no prueba esas firmas: las comprueba la orden, en el equipo de quien firmó.', ''];
  if (c.conflictos.length > 0) {
    l.push('## Conflictos sin resolver', '', 'Fragua no elige. Se resuelve con una especificación que cambie o retire las versiones enfrentadas.', '');
    c.conflictos.forEach((k, i) => {
      l.push(`${i + 1}. ${k.detalle} (en \`${k.spec}\`)`);
      for (const v of k.versiones) l.push(`   - ${v.texto || v.id} — ${origen(v)}, ${v.papel}`);
    });
    l.push('');
  }
  if (c.parecidos.length > 0) {
    l.push('## Posibles contradicciones', '', 'Se parecen mucho y no dicen lo mismo. Puede que no pase nada: míralo tú.', '');
    for (const [a, b] of c.parecidos) l.push(`- ${a.texto} — ${origen(a)}`, `  ${b.texto} — ${origen(b)}`);
    l.push('');
  }
  /** @type {Map<string, { nombre: string, filas: import('./componer.js').Vigente[] }>} */ const areas = new Map();
  for (const r of c.requisitos) {
    const k = claveDeArea(r.area);
    if (!areas.has(k)) areas.set(k, { nombre: r.area ?? 'Sin área', filas: [] });
    areas.get(k)?.filas.push(r);
  }
  for (const k of [...areas.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a < b ? -1 : 1))) {
    const { nombre, filas } = /** @type {any} */ (areas.get(k));
    l.push(`## ${nombre}`, '');
    for (const r of filas) l.push(`- ${r.texto || r.id}`, `  De ${origen(r)}, cerrada el ${r.cuando.slice(0, 10)}${r.enConflicto ? ' · EN CONFLICTO, mira arriba' : ''}`);
    l.push('');
  }
  if (c.requisitos.length === 0) l.push('Todavía no hay ninguna especificación cerrada y firmada.', '');
  return l.join('\n');
}

/**
 * @param {string} cwd
 * @param {{ con?: string, env?: Record<string, string|undefined> }} [o]  `con`: como si esa especificación se cerrara ahora
 */
export function loVigente(cwd, o = {}) {
  const leido = leerCierres(cwd, o.env);
  if (o.con !== undefined) {
    const documento = textoDeSpec(cwd, o.con);
    if (documento === null) throw new Error(`No existe .sdd/especificaciones/${o.con.replace(/\p{Cc}/gu, ' ').slice(0, 80)}/spec.md.`);
    leido.cierres.push({ spec: o.con, cuando: new Date().toISOString(), documento });
  }
  const compuesto = componer(leido.cierres);
  return { ...leido, ...compuesto, texto: textoVigente(compuesto) };
}

/** Qué hay escrito, con finales de línea normales; null si nada. @param {string} cwd */
export function escrito(cwd) {
  const t = leerArchivo(cwd, join(cwd, ARCHIVO), { maxBytes: 16 * 1024 * 1024 });
  return t === null ? null : t.replace(/\r\n?/g, '\n');
}

/** Compone y escribe. @param {string} cwd */
export function actualizarVigente(cwd) {
  const v = loVigente(cwd);
  if (escrito(cwd) !== v.texto) escribirArchivo(cwd, join(cwd, ARCHIVO), v.texto);
  return v;
}

const cuantos = (/** @type {number} */ n, /** @type {string} */ uno, /** @type {string} */ varios) => `${n} ${n === 1 ? uno : varios}`;

/** En una línea, para quien cierra algo. @param {Compuesto} v */
export const resumenDeVigente = (v) => `${cuantos(v.requisitos.length, 'requisito', 'requisitos')}${v.conflictos.length > 0 ? `, ${cuantos(v.conflictos.length, 'conflicto', 'conflictos')} sin resolver` : ''}${v.parecidos.length > 0 ? `, ${cuantos(v.parecidos.length, 'posible contradicción', 'posibles contradicciones')}` : ''}`;
