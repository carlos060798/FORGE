// @ts-check
/**
 * instalacion/senal-entorno.js — ¿se está trabajando desde la herramienta aunque su orden no esté en el `PATH`? y ¿de qué
 * herramientas falta la orden? (spec 2026-12-06-herramienta-solo-como-dato, CA-004-02).
 *
 * Antes la comprobación estaba escrita para una sola herramienta y se aplicaba a todas: una variable de entorno de esa herramienta
 * apagaba el aviso de cualquier otra. Ahora cada perfil dice sus propias variables (`senalesDeEntorno`, las que la herramienta define al
 * arrancar; no el terminal de un editor, que lo tiene igual quien usa cualquier otra). Son puras: reciben el entorno y la forma de buscar
 * la orden, para probarlas sin tocar `process.env` ni el PATH.
 */

/**
 * @param {{ senalesDeEntorno?: readonly string[] }} perfil
 * @param {Record<string, string | undefined>} env
 * @returns {boolean}
 */
export function hayOtraSenal(perfil, env) {
  return (perfil.senalesDeEntorno ?? []).some((k) => typeof env[k] === 'string' && env[k] !== '');
}

/**
 * Las herramientas con orden de terminal que no está en el PATH, y si alguna señal de su entorno dice que se usa igualmente.
 * @template {{ ejecutable?: string|null, senalesDeEntorno?: readonly string[] }} P
 * @param {readonly P[]} perfiles
 * @param {{ env: Record<string, string | undefined>, enPath: (orden: string) => boolean }} contexto
 * @returns {{ perfil: P, porEntorno: boolean }[]}
 */
export function ordenesQueFaltan(perfiles, { env, enPath }) {
  return perfiles
    .filter((p) => typeof p.ejecutable === 'string' && p.ejecutable !== '' && !enPath(p.ejecutable))
    .map((perfil) => ({ perfil, porEntorno: hayOtraSenal(perfil, env) }));
}
