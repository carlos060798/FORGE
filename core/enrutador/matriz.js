// @ts-check
/**
 * matriz.js — La matriz de variantes: todas las fuentes × todos los perfiles, cada variante generada y validada
 * (spec 2026-12-03-enrutador-de-anfitriones, CA-003-03, CA-003-04 y CA-005-02; ADR-48, propuesta).
 *
 * Es lo que ejecutan las puertas de CI (`scripts/generar-skills.mjs --verificar` y `scripts/generar-anfitriones.mjs --verificar`)
 * y `tests/enrutador-variantes.test.js`. Funciones puras: reciben los textos de las fuentes y no leen el disco.
 */
import { PERFILES, CLAVES_PERFIL } from './perfiles.js';
import { variantePorSkill, varianteDeSkillDeComando, varianteDeRol, varianteDeComando, varianteDeAgente } from './variantes.js';
import { validarVariante } from './validar.js';
import { nombreDeSkill } from '../instalacion/skills-de-comandos.js';

/**
 * @typedef {import('./perfiles.js').Perfil} Perfil
 * @typedef {import('./variantes.js').Variante} Variante
 * @typedef {{ nombre: string, texto: string }} Fuente
 * @typedef {Object} Fuentes
 * @property {readonly Fuente[]} skills     `skills/<nombre>/SKILL.md`
 * @property {readonly Fuente[]} [generadas]  `skills-generadas/<nombre>/SKILL.md` (si falta, se generan de los comandos)
 * @property {readonly Fuente[]} comandos   `commands/<nombre>.md`
 * @property {readonly Fuente[]} agentes    `agents/<nombre>.md`
 */

/**
 * Comandos que la prosa de la fuente cita y que NO existen (referencias rotas ya presentes antes de este generador). Son avisos, no
 * errores; `tests/enrutador-variantes.test.js` exige que cada uno siga apareciendo en la fuente (si se arregla la prosa, se quita de
 * aquí) y que la lista no crezca. Quitarlos es trabajo de la auditoría de prosa de commands/ y skills/.
 * @type {readonly string[]}
 */
export const REFERENCIAS_ROTAS_CONOCIDAS = Object.freeze(/** @type {string[]} */ ([]));

/**
 * Todas las variantes de un perfil (skills fuente, skills generadas de comandos, roles, comandos propios y agentes propios).
 * @param {Fuentes} fuentes
 * @param {Perfil} perfil
 * @param {import('./variantes.js').ContextoVariante} [extra]
 * @returns {Variante[]}
 */
export function variantesDePerfil(fuentes, perfil, extra = {}) {
  const comandos = fuentes.comandos.map((c) => c.nombre);
  const skills = [
    ...fuentes.skills.map((s) => s.nombre),
    ...(fuentes.generadas ?? fuentes.comandos).map((s) => (fuentes.generadas ? s.nombre : nombreDeSkill(s.nombre))),
    ...fuentes.agentes.map((a) => `rol-${nombreDeSkill(a.nombre)}`),
  ];
  const ctx = { referenciasConocidas: REFERENCIAS_ROTAS_CONOCIDAS, ...extra, comandos, skills };
  /** @type {Variante[]} */ const salida = [];
  for (const s of fuentes.skills) salida.push(variantePorSkill(s.texto, perfil, ctx, { origen: `skills/${s.nombre}` }));
  if (fuentes.generadas) for (const g of fuentes.generadas) salida.push(variantePorSkill(g.texto, perfil, ctx, { origen: `skills-generadas/${g.nombre}` }));
  else for (const c of fuentes.comandos) salida.push(varianteDeSkillDeComando(c.nombre, c.texto, perfil, ctx));
  for (const a of fuentes.agentes) salida.push(varianteDeRol(a.nombre, a.texto, perfil, ctx));
  for (const c of fuentes.comandos) { const v = varianteDeComando(c.nombre, c.texto, perfil, ctx); if (v) salida.push(v); }
  for (const a of fuentes.agentes) { const v = varianteDeAgente(a.nombre, a.texto, perfil, ctx); if (v) salida.push(v); }
  return salida;
}

/**
 * Genera y valida todas las variantes de las claves indicadas.
 * @param {Fuentes} fuentes
 * @param {readonly string[]} [claves]  Por defecto, todos los perfiles.
 * @returns {{ errores: string[], avisos: string[], total: number, porPerfil: Record<string, number> }}
 */
export function validarMatriz(fuentes, claves = CLAVES_PERFIL) {
  /** @type {string[]} */ const errores = [], avisos = [];
  /** @type {Record<string, number>} */ const porPerfil = {};
  let total = 0;
  const comandos = fuentes.comandos.map((c) => c.nombre);
  const skills = [
    ...fuentes.skills.map((s) => s.nombre),
    ...(fuentes.generadas ?? fuentes.comandos).map((s) => (fuentes.generadas ? s.nombre : nombreDeSkill(s.nombre))),
    ...fuentes.agentes.map((a) => `rol-${nombreDeSkill(a.nombre)}`),
  ];
  for (const clave of claves) {
    const perfil = PERFILES[clave];
    if (!perfil) { errores.push(`perfil desconocido: ${clave}`); continue; }
    const vs = variantesDePerfil(fuentes, perfil);
    porPerfil[clave] = vs.length;
    for (const v of vs) {
      total++;
      const donde = `${clave}: ${v.origen} → ${v.ruta || '(sin ruta)'}`;
      if (v.omitido) { avisos.push(`${donde}: omitido (${v.omitido})`); continue; }
      for (const e of v.errores) errores.push(`${donde}: ${e}`);
      const r = validarVariante({ tipo: v.tipo, ruta: v.ruta, contenido: v.contenido }, perfil, { comandos, skills, referenciasConocidas: REFERENCIAS_ROTAS_CONOCIDAS });
      for (const e of r.errores) errores.push(`${donde}: ${e}`);
      for (const a of r.avisos) avisos.push(`${donde}: ${a}`);
      for (const a of v.avisos) avisos.push(`${donde}: ${a}`);
    }
  }
  return { errores, avisos, total, porPerfil };
}
