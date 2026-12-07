// @ts-check
/**
 * Lo que `fragua init` admite en su línea de órdenes. Una opción mal escrita no puede ignorarse: la instalación saldría
 * distinta de la pedida sin que nadie se enterara (spec 2026-12-05-recorrido-de-usuario-nuevo, CA-005).
 */

const SIN_VALOR = Object.freeze(["--global", "-g", "--guided", "--ui", "--con-hooks", "--sin-hooks", "--con-mcp", "--help", "-h"]);
const CON_VALOR = Object.freeze(["--preset", "--template", "--integracion", "--perfil", "--carpeta-skills", "--modo", "--persona"]);

/**
 * El primer argumento que `init` no conoce, o null. El valor de una opción puede ir pegado (`--perfil=completo`) o
 * detrás; si falta o no vale, lo dice quien lee esa opción.
 * @param {string[]} args  lo que sigue a `init`
 * @returns {string|null}
 */
export function argumentoDesconocido(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (SIN_VALOR.includes(a)) continue;
    const [nombre, ...pegado] = a.split("=");
    if (!CON_VALOR.includes(nombre)) return a;
    if (pegado.length === 0 && args[i + 1] !== undefined && !args[i + 1].startsWith("-")) i++;
  }
  return null;
}
