// @ts-check
/**
 * Dónde está el plan de la especificación activa y si está escrito: lo que exige pasar de `plan` a `tasks`
 * (spec 2026-12-04-recorrido-por-comandos-sin-atascos). Se mira el archivo, no lo que diga `.sdd/estado.json`: el campo
 * `plan_activo` lo puede escribir cualquiera con acceso al estado. No juzga la calidad del plan.
 */
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { specActivaDeEstado, specDeEstado } from './aprobaciones-identidad.js';

const COMO = 'Escríbelo con la orden de planificar (sdd.planificar) y repite.';

/** ¿Está `ruta` dentro de `carpeta`? Las dos ya resueltas. */
const dentro = (/** @type {string} */ carpeta, /** @type {string} */ ruta) => {
  const r = relative(carpeta, ruta);
  return r !== '' && r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r);
};

/** ¿Tiene algo más que cabecera, títulos, comentarios y huecos de plantilla entre corchetes? */
export function tieneContenido(/** @type {string} */ texto) {
  const cuerpo = texto
    .replace(/^﻿/, '')
    .replace(/\r\n/g, '\n')
    .replace(/^---\n[\s\S]*?\n---[ \t]*(\n|$)/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^[ \t]*(?:[-*>]|\d+\.)?[ \t]*\[[^\]]*\][ \t]*$/gm, '');
  return cuerpo.split('\n').some((l) => !/^\s*(#|```|~~~|-{3,}\s*$|$)/.test(l));
}

/**
 * @param {string} cwd @param {Record<string, any>} estado
 * @returns {{ ok: true, ruta: string } | { ok: false, motivo: string }}  `ruta`: relativa al proyecto, con `/`
 */
export function localizarPlan(cwd, estado) {
  const activa = specActivaDeEstado(estado);
  const falta = (/** @type {string} */ motivo) => ({ ok: /** @type {const} */ (false), motivo });
  if (!activa && !estado?.spec_draft_path) return falta(`No hay especificación activa, así que no se sabe qué plan.md mirar. ${COMO}`);
  // El plan vive junto a la especificación: en su carpeta, o al lado del borrador cuando solo hay borrador
  const especificaciones = join(cwd, '.sdd', 'especificaciones');
  const ruta = activa ? join(especificaciones, String(activa), 'plan.md') : join(dirname(specDeEstado(cwd, estado).ruta), 'plan.md');
  const limite = activa ? especificaciones : cwd;
  const nombre = relative(cwd, ruta).split(sep).join('/');
  if (activa && (/[\\/]/.test(String(activa)) || !dentro(especificaciones, ruta))) {
    return falta(`La especificación activa «${activa}» no es el nombre de una carpeta de .sdd/especificaciones: no se busca su plan.md.`);
  }
  let texto;
  try {
    // Resuelta de verdad: un enlace hacia fuera no presta el plan de otro sitio
    const real = realpathSync(ruta);
    if (!dentro(realpathSync(limite), real) || !statSync(real).isFile()) return falta(`${nombre} no es un archivo de la especificación activa. ${COMO}`);
    texto = readFileSync(real, 'utf8');
  } catch {
    return falta(`Falta el plan de la especificación activa: no se puede leer ${nombre}. ${COMO}`);
  }
  if (!tieneContenido(texto)) return falta(`${nombre} no tiene un plan escrito: solo cabecera, títulos o huecos de plantilla. ${COMO}`);
  return { ok: true, ruta: nombre };
}
