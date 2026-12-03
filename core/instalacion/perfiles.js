// @ts-check
/**
 * perfiles.js — Perfiles de instalación: qué comandos, agentes, skills y configuración recibe una instalación.
 *
 * `esencial`: el camino principal (idea, especificación, plan, tareas, implementación, estado), 6 comandos, y SOLO lo que
 * esos comandos usan (spec 2026-12-04-perfil-esencial-solo-lo-que-usa, ADR-55 en propuesta): los agentes activos de la
 * configuración corta y las skills que los comandos mandan usar (más las que estas necesitan).
 * `completo`: todo lo de `commands/`, `agents/` y `skills/`, y la configuración completa.
 *
 * El valor por defecto es `esencial` desde el 2026-11-09 (ADR-24, spec 2026-11-09-puerta-de-entrada-solo-dev):
 * una instalación nueva sin opciones recibe el camino principal; `--perfil completo` instala todo.
 * Las instalaciones existentes no pierden nada: `update` nunca borra y refresca lo que ya estaba.
 */

/**
 * `null` en `comandos`, `agentes` o `skills` significa «todos».
 * @type {Readonly<Record<string, { descripcion: string, comandos: readonly string[]|null, agentes: readonly string[]|null,
 *   skills: readonly string[]|null, configuracion: string }>>}
 */
export const PERFILES = Object.freeze({
  esencial: {
    descripcion: 'El camino principal: idea, especificación, plan, tareas, implementación y estado',
    comandos: Object.freeze(['forge', 'sdd.especificar', 'sdd.planificar', 'sdd.tareas', 'sdd.implementar', 'sdd.estado']),
    // Los activos en la configuración corta. Los que el proyecto o un preset activen se instalan además
    agentes: Object.freeze(['arquitecto', 'disenador-api', 'asesor-datos', 'desarrollador-backend', 'desarrollador-frontend', 'tester']),
    skills: Object.freeze([
      'modo-guiado', 'explicame', 'share-progress', 'deploy-vercel', 'vercel-deploy', // /forge (vercel-deploy la usa deploy-vercel)
      'constitucion-constraint', 'resource-selector', // /sdd.planificar
      'indexar-proyecto', 'observabilidad-consumo', // /sdd.estado
    ]),
    configuracion: 'sdd.config.esencial.yaml',
  },
  completo: { descripcion: 'Todos los comandos, agentes y skills', comandos: null, agentes: null, skills: null, configuracion: 'sdd.config.yaml' },
});

/** Skills que además recibe una persona (spec 2026-11-27-modos-de-riesgo-y-persona §6.1). */
export const SKILLS_DE_PERSONA = Object.freeze({ guiado: Object.freeze(['descubrir-idea']) });

export const PERFIL_POR_DEFECTO = 'esencial';

export const NOMBRES_PERFIL = Object.freeze(Object.keys(PERFILES));

/**
 * @param {unknown} perfil
 * @returns {{ ok: true, perfil: string } | { ok: false, error: string }}
 */
export function resolverPerfil(perfil) {
  if (typeof perfil === 'string' && Object.hasOwn(PERFILES, perfil)) return { ok: true, perfil };
  return { ok: false, error: `Perfil desconocido: ${JSON.stringify(perfil)}. Los válidos son: ${NOMBRES_PERFIL.join(', ')}.` };
}

/** @param {readonly string[]|null|undefined} lista @param {string} nombre @param {readonly string[]} extra */
const incluido = (lista, nombre, extra) => lista === null || lista === undefined || lista.includes(nombre) || extra.includes(nombre);

/**
 * ¿El comando (nombre de archivo sin `.md`, p. ej. `sdd.planificar`) entra en el perfil?
 * @param {string} perfil
 * @param {string} comando
 */
export function incluyeComando(perfil, comando) {
  return incluido(PERFILES[perfil]?.comandos, comando, []);
}

/** ¿El agente entra en el perfil? `extra`: los que el proyecto activa. @param {string} perfil @param {string} agente @param {readonly string[]} [extra] */
export function incluyeAgente(perfil, agente, extra = []) {
  return incluido(PERFILES[perfil]?.agentes, agente, extra);
}

/** ¿La skill entra en el perfil? @param {string} perfil @param {string} skill @param {readonly string[]} [extra] */
export function incluyeSkill(perfil, skill, extra = []) {
  return incluido(PERFILES[perfil]?.skills, skill, extra);
}

/**
 * Agentes con `activo: true` en la sección `agentes:` de un `sdd.config.yaml`. El texto puede venir de un repositorio
 * ajeno: solo salen nombres con la forma de un nombre de agente, y quien los usa los cruza con los del paquete.
 * @param {string} yaml
 * @returns {string[]}
 */
export function agentesActivos(yaml) {
  /** @type {Set<string>} */ const activos = new Set();
  let dentro = false;
  /** @type {string|null} */ let actual = null;
  for (const linea of String(yaml ?? '').split(/\r?\n/)) {
    if (/^\S/.test(linea) && !linea.startsWith('#')) { dentro = /^agentes\s*:\s*(#.*)?$/.test(linea); actual = null; continue; }
    if (!dentro) continue;
    const nombre = /^ {2}([a-z][a-z0-9-]*)\s*:\s*(#.*)?$/.exec(linea);
    if (nombre) { actual = nombre[1]; continue; }
    if (actual && /^ {4}activo\s*:\s*true\b/.test(linea)) activos.add(actual);
  }
  return [...activos].sort();
}
