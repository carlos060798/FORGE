// @ts-check
/**
 * copia/sitio.js — En qué sitio se va a construir: la carpeta de la persona o una copia (ADR-100). Lo usa `fragua run`.
 */

import * as path from 'node:path';
import { cambiosDeLaCopia } from './cambios.js';
import { crearCopiaDeTrabajo, guardarEnLaRama, loQueFalta, retirarCopia, sinConfirmar } from './crear.js';
import { ErrorCopia, copiaUtilizable } from './raiz.js';

/** @typedef {import('./raiz.js').Copia} Copia */

const algunos = (/** @type {string[]} */ l, n = 5) => `${l.slice(0, n).join(', ')}${l.length > n ? ` y ${l.length - n} más` : ''}`;

/**
 * @param {string} proyecto
 * @param {{ copia: boolean, sinCopia: boolean, ajuste: string, hechas: { id: string, archivos: string[] }[] }} o
 *   `ajuste`: `motor.trabajar_en`; `hechas`: las tareas ya terminadas en este ciclo y los archivos que declaran
 * @returns {Promise<{ copia: Copia|null, nueva: boolean, avisos: string[] }>}
 */
export async function elegirSitio(proyecto, o) {
  if (o.copia && o.sinCopia) throw new ErrorCopia('--copia y --sin-copia se contradicen: usa solo una. No se ha cambiado nada.');
  const activa = copiaUtilizable(proyecto);
  if (activa !== null) {
    if (o.sinCopia) throw new ErrorCopia('Ya hay una copia de trabajo abierta: construir a la vez en tu carpeta mezclaría las dos cosas. No se ha cambiado nada.\n  Qué hacer: tráela (fragua copia traer) o descártala (fragua copia descartar).');
    return { copia: activa, nueva: false, avisos: [`Se sigue en la copia de trabajo (rama ${activa.ficha.rama}). Tu carpeta no se toca.`] };
  }
  if (!(o.copia || (o.ajuste === 'copia' && !o.sinCopia))) return { copia: null, nueva: false, avisos: [] };

  const copiaDe = path.resolve(proyecto);
  let pendientes;
  try { pendientes = await sinConfirmar(copiaDe); } catch (e) {
    // Sin repositorio o sin commits hay una explicación mejor: la da quien crea la copia
    if (!(e instanceof ErrorCopia)) throw e;
    pendientes = /** @type {string[]} */ ([]);
  }
  // Lo ya construido y sin guardar en Git no estaría en la copia: las tareas siguientes se harían sin ello
  const sinBase = o.hechas.filter((t) => pendientes.some((r) => t.archivos.length === 0 || t.archivos.includes(r)));
  if (sinBase.length > 0) {
    throw new ErrorCopia(`Las tareas ya terminadas (${algunos(sinBase.map((t) => t.id))}) tienen archivos sin guardar en un commit, y la copia parte del último: se seguiría sin ellos.\n  No se ha cambiado nada. Qué hacer: guárdalos en Git (git add y git commit) y repite, o construye en tu carpeta: fragua run --sin-copia.`);
  }
  const copia = crearCopiaDeTrabajo(copiaDe);
  const faltan = loQueFalta(copiaDe);
  return {
    copia, nueva: true, avisos: [
      `Se construye en una copia aparte (rama ${copia.ficha.rama}). Puedes seguir editando tu carpeta: no se toca.`,
      ...(pendientes.length > 0 ? [`La copia parte de tu último commit: no lleva lo que tienes sin confirmar (${algunos(pendientes)}).`] : []),
      ...(faltan.length + copia.ficha.quitados.length > 0 ? [`No se copian claves ni archivos que Git ignora (${algunos([...new Set([...copia.ficha.quitados, ...faltan])])}). Si las pruebas necesitan alguno, dales un valor de ejemplo dentro de las propias pruebas.`] : []),
      'Las dependencias que ya tienes instaladas se usan sin copiarlas.',
    ],
  };
}

/** Una copia recién creada en la que no se llegó a empezar no se deja. @param {Copia} c */
export function deshacerSiNoSeUso(c) {
  try { if (cambiosDeLaCopia(c).cambios.length === 0) retirarCopia(c); } catch { /* queda, y `fragua copia` la enseña */ }
}

/**
 * Tras cada tarea terminada, su resultado queda en la rama de la copia.
 * @param {string} proyecto @param {string} mensaje @returns {string|null} qué no se pudo, o null
 */
export function guardarResultado(proyecto, mensaje) {
  const c = copiaUtilizable(proyecto);
  if (c === null) return null;
  const r = guardarEnLaRama(c, mensaje);
  if (r.ok === false) return `Lo construido está en la copia, pero no se pudo guardar en su rama: ${r.motivo}.`;
  return r.fuera.length > 0 ? `En la rama no se guardó ${algunos(r.fuera)}: parece llevar una clave. Sigue en la copia y «fragua copia traer» sí lo trae.` : null;
}
