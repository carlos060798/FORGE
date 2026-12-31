// @ts-check
/**
 * para-quien-prueba.js — Cómo escribe los pasos del navegador el agente de pruebas. Lo recibe solo él, y solo si la tarea cubre un
 * criterio que se ve en la pantalla. Quien programa no puede tocarlos: están en `tests/` (core/ciclo/protocolo-archivos.js).
 */

import { criteriosActivos } from './lista.js';

/** @param {string} cwd @param {unknown[]} ids  los criterios de la tarea */
export function seccionDePasos(cwd, ids) {
  let c;
  try { c = criteriosActivos(cwd); } catch { return ''; }
  if (c.ok === false) return '';
  const dePantalla = [...new Set(ids)].filter((id) => typeof id === 'string' && c.criterios.get(id)?.pantalla === true);
  if (dePantalla.length === 0) return '';
  return `

## Pasos en el navegador
Se ven en la pantalla: ${dePantalla.join(', ')}. Además de las pruebas automáticas, escribe para cada uno el archivo \`tests/navegador/<criterio>.json\`. Fragua hará esos pasos en un navegador real:
{"criterio":"${dePantalla[0]}","pasos":[{"abrir":"/"},{"escribir":"Comprar pan {unico}","en":"Nueva tarea"},{"pulsar":"Guardar"},{"esperar_texto":"Guardado"},{"recargar":true},{"comprobar_texto":"Comprar pan {unico}"}]}
- Solo existen esos pasos y {"capturar":"nombre"}. El primero es abrir, con una ruta de la aplicación. No admite selectores, código ni direcciones de fuera.
- Los campos y botones se nombran como los lee la persona: su etiqueta o su texto. {"pulsar":"Enter"} pulsa esa tecla.
- Acaba comprobando lo que pide el criterio, no un título que ya estaba. Si algo se guarda, recarga antes de comprobarlo.
- {unico} se cambia por letras distintas cada vez: ponlo en los datos que escribas.`;
}
