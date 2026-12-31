// @ts-check
/**
 * Qué dice la especificación aprobada sobre probar en el equipo, para `fragua comprobar --sin-aislar`. Vive aparte porque
 * arrastra los proveedores de modelo, y `cli/verificar.js` no puede alcanzarlos: la entrega `cli/index.js`.
 */
import { nivelDePruebas, vigilanteDeEjecucion } from "../../core/ciclo/entorno-pruebas.js";
import { raizDeSdd } from "../../core/copia/raiz.js";
import { leerEstadoProyecto } from "../../core/state-store.js";

/** Lanza si la especificación pide el equipo y no se puede obedecer. Manda la del proyecto, también desde la copia. @param {string} carpeta */
export function eleccionDeLaSpec(carpeta) {
  const cwd = raizDeSdd(carpeta);
  const estado = leerEstadoProyecto(cwd);
  const { nivel } = nivelDePruebas(cwd, estado);
  return nivel === "local" ? { nivel, vigilar: vigilanteDeEjecucion(cwd, estado) } : { nivel };
}
