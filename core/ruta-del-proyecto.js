/**
 * ruta-del-proyecto.js — La ruta (guiada o técnica) que declara `.sdd/sdd.config.yaml`. Solo lectura.
 */
import { leerTextoDeConfig, normalizarYaml } from './config-proyecto.js';

export const RUTAS = Object.freeze(['guiado', 'tecnico']);
/** `perfil:` es el nombre anterior de la clave y `experto` el de la ruta técnica: se siguen leyendo. */
const ALIAS_DE_RUTA = Object.freeze({ guiado: 'guiado', tecnico: 'tecnico', 'técnico': 'tecnico', experto: 'tecnico' });

/** @param {unknown} v @returns {'guiado'|'tecnico'|null} */
export function normalizarRuta(v) {
  const k = String(v ?? '').trim().toLowerCase();
  return Object.hasOwn(ALIAS_DE_RUTA, k) ? /** @type {any} */ (ALIAS_DE_RUTA)[k] : null;
}

/** @param {string} cwd */
export function configuracion(cwd) {
  try { return normalizarYaml(leerTextoDeConfig(cwd)); } catch { return ''; }
}

/** La ruta que dice la configuración, o null si no la dice. @param {string} cwd @returns {'guiado'|'tecnico'|null} */
export function rutaEscrita(cwd) {
  const yaml = configuracion(cwd);
  const de = (/** @type {string} */ clave) => normalizarRuta(new RegExp(`^${clave}:[ \\t]*["']?([\\p{L}]+)["']?[ \\t]*(?:#.*)?$`, 'mu').exec(yaml)?.[1]);
  return de('ruta') ?? de('perfil');
}

/** @param {string} cwd @returns {'guiado'|'tecnico'} */
export const leerRuta = (cwd) => rutaEscrita(cwd) ?? 'guiado';
