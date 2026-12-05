// @ts-check
/**
 * modos/estado.js — Lo que de los modos vive en el estado del USUARIO, fuera del repositorio
 * (spec 2026-11-27-modos-de-riesgo-y-persona, CA-001-01, HU-005; core/estado-usuario.js).
 *
 *   <raíz de estado>/../persona.json   persona del usuario (eje B). No es por proyecto ni se firma: no cambia
 *                                      ninguna exigencia, solo guía y comandos visibles.
 *   <estado del proyecto>/modo.json    último modo de riesgo registrado de ESTE proyecto, con la última bajada
 *                                      aprobada; firmado con la clave local (HMAC). Un archivo editado a mano o
 *                                      sin firma válida se trata como «el modo más alto» (falla cerrado).
 */

import { lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { claveLocal, directorioDeEstado, existeEstado, firmar, firmaValida, raizDeEstado, rutaDeEstado } from '../estado-usuario.js';
import { PERSONAS, PERSONA_POR_DEFECTO, RIESGOS } from './tabla.js';

/** @typedef {Record<string, string|undefined>} Entorno */
/** @typedef {{ de: string, a: string, motivo: string, cuando: string }} Rebajado */
/** @typedef {{ riesgo: import('./tabla.js').Riesgo, rebajado: Rebajado|null, cuando: string|null, firma: string|null, invalido: boolean }} EstadoDeModo */

const ARCHIVO_MODO = 'modo.json';
const ARCHIVO_PERSONA = 'persona.json';

/** @param {string} ruta @param {string} texto */
function escribirAtomico(ruta, texto) {
  const tmp = `${ruta}.${process.pid}.tmp`;
  writeFileSync(tmp, texto, { flag: 'w', mode: 0o600 });
  renameSync(tmp, ruta);
}

/** @param {string} ruta @returns {string|null} */
function leerNormal(ruta) {
  try {
    const st = lstatSync(ruta);
    if (!st.isFile() || st.isSymbolicLink() || st.size > 65536) return null;
    return readFileSync(ruta, 'utf8');
  } catch { return null; }
}

// ── Persona ───────────────────────────────────────────────────────────────────────────────

/** @param {Entorno} env */
const rutaPersona = (env) => join(dirname(raizDeEstado(env)), ARCHIVO_PERSONA);

/**
 * Persona del usuario; sin estado o con un valor que no es de la lista, la de por defecto.
 * @param {Entorno} [env] @returns {import('./tabla.js').Persona}
 */
export function leerPersona(env = process.env) {
  const t = leerNormal(rutaPersona(env));
  if (t === null) return PERSONA_POR_DEFECTO;
  try {
    const p = JSON.parse(t)?.persona;
    return PERSONAS.includes(p) ? p : PERSONA_POR_DEFECTO;
  } catch { return PERSONA_POR_DEFECTO; }
}

/**
 * Guarda la persona en el estado del usuario (nunca en el repo).
 * @param {import('./tabla.js').Persona} persona @param {Entorno} [env]
 */
export function guardarPersona(persona, env = process.env) {
  if (!PERSONAS.includes(persona)) throw new Error(`persona desconocida: «${String(persona).slice(0, 40)}». Válidas: ${PERSONAS.join(', ')}.`);
  const ruta = rutaPersona(env);
  mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 });
  escribirAtomico(ruta, `${JSON.stringify({ persona })}\n`);
}

// ── Último modo registrado del proyecto ──────────────────────────────────────────────────

/**
 * @param {string} cwd @param {Entorno} [env] @returns {EstadoDeModo|null}  null si el proyecto no tiene modo registrado
 */
export function leerEstadoDeModo(cwd, env = process.env) {
  if (!existeEstado(cwd, env)) return null;
  const t = leerNormal(join(rutaDeEstado(cwd, env), ARCHIVO_MODO));
  if (t === null) return null;
  const invalido = /** @type {EstadoDeModo} */ ({ riesgo: RIESGOS[RIESGOS.length - 1], rebajado: null, cuando: null, firma: null, invalido: true });
  try {
    const j = JSON.parse(t);
    const { firma, ...cuerpo } = j ?? {};
    const clave = claveLocal(directorioDeEstado(cwd, env));
    if (!RIESGOS.includes(cuerpo.riesgo) || !firmaValida(clave, cuerpo, firma)) return invalido;
    return { riesgo: cuerpo.riesgo, rebajado: cuerpo.rebajado ?? null, cuando: cuerpo.cuando ?? null, firma, invalido: false };
  } catch { return invalido; }
}

/**
 * @param {string} cwd @param {{ riesgo: string, rebajado: Rebajado|null }} e @param {{ env?: Entorno, ahora?: Date }} [o]
 */
export function guardarEstadoDeModo(cwd, e, o = {}) {
  const env = o.env ?? process.env;
  const dir = directorioDeEstado(cwd, env);
  const cuerpo = { riesgo: e.riesgo, rebajado: e.rebajado ?? null, cuando: (o.ahora ?? new Date()).toISOString() };
  escribirAtomico(join(dir, ARCHIVO_MODO), `${JSON.stringify({ ...cuerpo, firma: firmar(claveLocal(dir), cuerpo) })}\n`);
}
