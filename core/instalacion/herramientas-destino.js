// @ts-check
/**
 * herramientas-destino.js — Tabla de herramientas de destino del instalador (spec 2026-10-13-instalacion-agnostica).
 *
 * Una integración es una herramienta de código a la que `fragua init --integracion <clave>` le
 * instala FORGE. Añadir una herramienta es añadir una fila: nada de código por herramienta.
 *
 * Solo entran herramientas con carpeta de skills CONFIRMADA en su documentación oficial
 * (spikes/carpetas-de-skills.md, consultado el 2026-10-13). Zed y Goose se confirmaron después, el 2026-11-11
 * (spikes/zed-goose.md); ambas leen `.agents/skills/`.
 *
 * Funciones puras: no leen ni escriben archivos. La escritura segura es del instalador.
 */

import { isAbsolute, relative, resolve } from 'node:path';
import { CLAVES_PERFIL, PERFILES } from '../enrutador/perfiles.js';

/**
 * @typedef {Object} Integracion
 * @property {string} clave
 * @property {string} nombre
 * @property {string|null} carpetaSkills Carpeta de skills relativa al proyecto (null: la da `--carpeta-skills`).
 * @property {boolean} nativa true: comandos, agentes y hooks con cabecera de Claude Code (solo `claude`).
 * @property {string} invocacion Cómo se invoca una skill instalada.
 * @property {string} ejemplo Ejemplo de invocación de la primera skill (`forge`).
 * @property {string} fuente URL de la documentación oficial de la carpeta.
 * @property {string} consultado Fecha de consulta de la fuente (AAAA-MM-DD).
 */

/**
 * Vista de la tabla de perfiles (core/enrutador/perfiles.js) con los campos que usa quien solo necesita saber dónde van las skills
 * de una herramienta. No se escribe a mano: añadir una herramienta es añadir su perfil.
 * `nativa`: la herramienta lee la fuente de la metodología sin adaptar (solo se conserva para quien aún la consulta).
 * @type {Readonly<Record<string, Integracion>>}
 */
export const INTEGRACIONES = Object.freeze(Object.fromEntries(CLAVES_PERFIL.map((clave) => {
  const p = PERFILES[clave];
  return [clave, Object.freeze({
    clave, nombre: p.nombre, carpetaSkills: p.skills.proyecto, nativa: p.sustituciones.textoNativo,
    invocacion: p.invocacion, ejemplo: p.ejemplo, fuente: p.fuente, consultado: p.consultado,
  })];
})));

/** La que se instala por compatibilidad cuando nadie dice nada (ver plan-instalacion.js). */
export const INTEGRACION_POR_DEFECTO = 'claude';

/**
 * Herramientas donde `init` registra el guardián y declara el servidor MCP sin pedirlo (spec 2026-12-06-agnosticismo-y-contexto-medible,
 * Fase 2); `--sin-hooks` lo evita. Solo en el proyecto: con `--global` siguen haciendo falta las opciones. Es también la lista de las que
 * admite `fragua guardian probar`. Decisión de producto: la lista vive aquí, una sola vez, y no en el instalador ni en cada orden.
 */
export const CON_HOOKS_Y_MCP_POR_DEFECTO = Object.freeze(['claude', 'codex', 'antigravity', 'opencode']);

/** Claves válidas, en el orden de la tabla. */
export const CLAVES = Object.freeze(Object.keys(INTEGRACIONES));

/**
 * Valida una clave de integración.
 * @param {unknown} clave
 * @returns {{ ok: true, integracion: Integracion } | { ok: false, error: string }}
 */
export function resolverIntegracion(clave) {
  if (typeof clave === 'string' && Object.hasOwn(INTEGRACIONES, clave)) {
    return { ok: true, integracion: INTEGRACIONES[clave] };
  }
  return {
    ok: false,
    error: `Integración desconocida: ${JSON.stringify(clave)}. Las válidas son: ${CLAVES.join(', ')}.`,
  };
}

/** ¿`ruta` está dentro de `raiz` (o es la propia raíz)? */
function dentro(raiz, ruta) {
  const mm = (s) => (process.platform === 'win32' ? s.toLowerCase() : s);
  const rel = relative(mm(resolve(raiz)), mm(resolve(ruta)));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/**
 * Valida la carpeta de la integración genérica: debe quedar dentro del proyecto o de la carpeta
 * personal del usuario, y no puede ser la raíz de ninguna de las dos.
 * @param {unknown} ruta Valor de `--carpeta-skills` (relativo al proyecto o absoluto).
 * @param {{ proyecto: string, personal: string, soloProyecto?: boolean }} contexto  `soloProyecto`: la ruta viene de un archivo del proyecto (no confiable) y solo vale dentro del proyecto
 * @returns {{ ok: true, ruta: string, raiz: string } | { ok: false, error: string }}
 */
export function validarCarpetaSkills(ruta, { proyecto, personal, soloProyecto = false }) {
  if (typeof ruta !== 'string' || ruta.trim() === '' || ruta.includes('\0')) {
    return { ok: false, error: 'La integración genérica necesita --carpeta-skills <ruta> (dentro del proyecto o de tu carpeta personal).' };
  }
  const abs = resolve(proyecto, ruta);
  if (resolve(abs) === resolve(proyecto) || resolve(abs) === resolve(personal)) {
    return { ok: false, error: `--carpeta-skills no puede ser la raíz del proyecto ni tu carpeta personal: ${ruta}` };
  }
  if (dentro(proyecto, abs)) return { ok: true, ruta: abs, raiz: resolve(proyecto) };
  // Una carpeta fuera del proyecto solo la puede pedir el USUARIO en la línea de comandos: la que trae
  // un archivo del proyecto (no confiable) haría que `update` escribiera en su carpeta personal
  if (soloProyecto) return { ok: false, error: `La carpeta de skills guardada en el proyecto ("${ruta}") queda fuera del proyecto: un archivo del proyecto no puede dirigir escrituras a tu carpeta personal. Pásala tú con --carpeta-skills.` };
  // La raíz de escritura es la propia carpeta, no toda la carpeta personal
  if (dentro(personal, abs)) return { ok: true, ruta: abs, raiz: abs };
  return { ok: false, error: `--carpeta-skills debe quedar dentro del proyecto o de tu carpeta personal; "${ruta}" queda fuera.` };
}
