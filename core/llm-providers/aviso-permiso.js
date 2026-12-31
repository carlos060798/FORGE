// @ts-check
/** aviso-permiso.js — Decir antes de construir que falta el permiso de la suscripción. El permiso lo sigue dando solo la persona. */
import { leerVariable } from '../entorno.js';
import { leerConfigLlm } from './index.js';
import { suscripcionPermitida } from './permiso-suscripcion.js';

/**
 * Lo que falta para que el motor pueda usar la suscripción elegida, para decirlo antes de construir. Solo lee: no llama a ningún
 * modelo ni concede nada. `null`: no hay suscripción elegida, el permiso ya está o la configuración no se puede leer.
 * @param {string} cwd @param {Record<string, string|undefined>} [env]
 * @returns {{ proveedor: string, orden: string, texto: string, hacer: string }|null}
 */
export function avisoDePermiso(cwd, env = process.env) {
  let proveedor;
  try { proveedor = String(leerVariable('LLM_PROVIDER', env) || leerConfigLlm(cwd).provider || '').toLowerCase(); } catch { return null; }
  if (proveedor !== 'suscripcion-claude' && proveedor !== 'suscripcion-codex') return null;
  if (suscripcionPermitida(cwd, proveedor, env)) return null;
  const orden = `fragua config set llm.provider ${proveedor}`;
  return { proveedor, orden, texto: `Falta tu permiso para gastar la suscripción («${proveedor}») en este equipo: fragua run no llamará al modelo.`, hacer: `ejecuta tú, en tu terminal: ${orden}` };
}
