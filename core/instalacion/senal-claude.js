// @ts-check
/**
 * instalacion/senal-claude.js — ¿hay otra señal de que se usa Claude Code aunque su CLI no esté en el `PATH`?
 * (spec 2026-11-30-camino-ligero-accesible, CA-005-03).
 *
 * Solo cuentan las variables que define el propio Claude Code. El terminal de un editor (`TERM_PROGRAM=vscode`) no es una señal:
 * lo tiene igual quien usa en él cualquier otra herramienta (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-002-03,
 * que cambia a propósito la CA-005-03 de 2026-11-30-camino-ligero-accesible). Es puro (recibe el entorno) para probarlo sin tocar
 * `process.env`.
 */

/**
 * @param {Record<string, string | undefined>} env
 * @returns {boolean}
 */
export function hayOtraSenalDeClaude(env) {
  const hay = (/** @type {string} */ k) => typeof env[k] === 'string' && env[k] !== '';
  return hay('CLAUDECODE') || hay('CLAUDE_CODE_ENTRYPOINT');
}
