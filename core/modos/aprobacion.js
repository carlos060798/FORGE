// @ts-check
/**
 * modos/aprobacion.js — `fragua aprobar modo <nuevo> --motivo "..."` (spec 2026-11-27-modos-de-riesgo-y-persona, HU-005, RF-009).
 *
 * Bajar de modo exige el mismo mecanismo que `aprobar spec` (core/aprobaciones-identidad.js): terminal real,
 * código de un solo uso y una línea firmada en `.sdd/aprobaciones.jsonl`, de tipo «modo», con el motivo.
 * La aprobación queda atada al estado del modo REGISTRADO en el estado del usuario (su firma entra en el hash):
 * no vale para otra bajada ni se puede reutilizar tras volver a subir. Subir nunca necesita aprobación.
 *
 * Límite (RF-010): el registro es un archivo del proyecto, pero cada línea va firmada con la clave local del
 * usuario, que el proyecto no puede aportar; una línea copiada de otro equipo o escrita a mano no verifica.
 */

import { ErrorIdentidad, MIN_MOTIVO, aprobarConIdentidad, buscarAprobacion, sha256De } from '../aprobaciones-identidad.js';
import { canonico } from '../estado-usuario.js';
import { RIESGOS, rangoRiesgo } from './tabla.js';
import { leerEstadoDeModo } from './estado.js';
import { leerModoDelProyecto } from './proyecto.js';
import { detectarDisparadores } from './detectores.js';
import { resolverModo } from './resolver.js';
import { ARCHIVO_CONFIG } from './lector.js';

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

/**
 * @param {{ cwd: string, nuevo: string, motivo: string|null, stdin: { isTTY?: boolean }, stdout: { isTTY?: boolean },
 *   leerLinea: (p: string) => Promise<string>, escribir: (t: string) => void, env?: Record<string, string|undefined>,
 *   codigo?: string, ahora?: Date, identidad?: (cwd: string) => import('../aprobaciones-identidad.js').Quien }} o
 */
export async function aprobarBajadaDeModo(o) {
  const env = o.env ?? process.env;
  if (!RIESGOS.includes(/** @type {any} */ (o.nuevo))) {
    throw new ErrorIdentidad('riesgo_no_valido', `Modo desconocido: «${String(o.nuevo).slice(0, 40)}». Válidos: ${RIESGOS.join(', ')}.`);
  }
  if (typeof o.motivo !== 'string' || o.motivo.trim().length < MIN_MOTIVO) {
    throw new ErrorIdentidad('sin_motivo', `Bajar de modo exige --motivo "escribe aquí el motivo" (al menos ${MIN_MOTIVO} caracteres): queda en el registro y en cada informe.`);
  }
  const previo = leerEstadoDeModo(o.cwd, env);
  if (previo === null || rangoRiesgo(o.nuevo) >= rangoRiesgo(previo.riesgo)) {
    throw new ErrorIdentidad('no_es_bajada', previo === null
      ? 'Este proyecto no tiene un modo registrado: no hay nada que bajar. Subir o fijar el primer modo no necesita aprobación.'
      : `El modo registrado es «${previo.riesgo}»: pasar a «${o.nuevo}» no es una bajada y no necesita aprobación.`);
  }
  // CA-005-03: nunca por debajo de lo que imponen los disparadores activos (declarados o detectados)
  let datos = /** @type {string[]} */ ([]);
  try { datos = leerModoDelProyecto(o.cwd).datos; } catch { /* un modo: ilegible lo rechazará la ejecución */ }
  const r = resolverModo({ riesgo: o.nuevo, datos }, detectarDisparadores(o.cwd));
  if (r.riesgoNoDeclarado.length > 0) {
    throw new ErrorIdentidad('bajo_disparadores', `No se puede bajar a «${o.nuevo}»: hay disparadores activos que exigen al menos «${r.riesgoEfectivo}» (${r.riesgoNoDeclarado.map((d) => `${d.dato} en ${d.fuente}`).join(', ')}). Ninguna aprobación baja por debajo de ellos.`);
  }
  const { id, sha256 } = idDeBajada(previo.riesgo, o.nuevo, previo.firma);
  return aprobarConIdentidad({
    cwd: o.cwd, tipo: 'modo', id, artefacto: ARCHIVO_CONFIG, sha256, motivo: o.motivo.trim(),
    stdin: o.stdin, stdout: o.stdout, leerLinea: o.leerLinea, escribir: o.escribir, codigo: o.codigo, env, ahora: o.ahora, identidad: o.identidad,
  });
}
