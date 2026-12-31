// @ts-check
/**
 * modos/bajada-registrada.js — ¿Está aprobada una bajada de modo? Solo lectura del registro firmado.
 *
 * Vive aparte de modos/aprobacion.js (que la usa y reexporta) para que quien solo comprueba (`fragua verificar`) no
 * arrastre la firma única, y con ella los proveedores de modelo.
 */

import { buscarAprobacion, sha256De } from '../aprobaciones-registro.js';
import { canonico } from '../estado-usuario.js';

/** @param {string} de @param {string} a @param {string|null} firmaEstado */
export const idDeBajada = (de, a, firmaEstado) => ({ id: `${de}->${a}`, sha256: sha256De(canonico({ de, a, estado: firmaEstado })) });

/**
 * ¿Hay una aprobación verificable de la bajada `de → a` sobre el estado registrado?
 * @param {string} cwd @param {import('./estado.js').EstadoDeModo} previo @param {string} a @param {Record<string, string|undefined>} env
 */
export function buscarAprobacionDeBajada(cwd, previo, a, env) {
  const q = idDeBajada(previo.riesgo, a, previo.firma);
  return buscarAprobacion(cwd, { tipo: 'modo', ...q }, env);
}
