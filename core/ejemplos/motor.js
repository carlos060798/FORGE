// @ts-check
/**
 * ejemplos/motor.js — Los ejemplos acordados dentro de `fragua run`: una puerta más, después de las pruebas (CA-001-10)
 *
 * Solo cuentan para una tarea los ejemplos del código que ha escrito: otro puede ser de una tarea que todavía no se ha hecho. Los demás
 * los mira `fragua comprobar` sobre el cambio entero.
 *
 * Quien programa no puede leer ni escribir `.sdd` (protocolo-archivos.js), y aquí NUNCA recibe la salida acordada, tampoco después de
 * fallar: con ella delante, lo más corto es devolver ese valor para esa entrada. Recibe la regla con las palabras de la persona, la
 * entrada y lo que dio su código.
 */

import { ejecutarEjemplos, juzgar } from './ejecutar.js';
import { firmadosQueFaltan, leerFirmas } from './firma.js';
import { leerEjemplos, llamada } from './formato.js';
import { cola, redactar } from '../ciclo/redactar.js';
import { raizDeSdd } from '../copia/raiz.js';
import { detectStack } from '../stack-detector.js';

/**
 * @param {string} cwd @param {string[]} escritos  los archivos que ha escrito la tarea
 * @param {Record<string, string|undefined>} [env]
 * @returns {{ ejemplos: import('./formato.js').Ejemplo[], falta: string|null }}  `falta`: lo que tiene que arreglar una persona, no el agente
 */
export function ejemplosDeLaTarea(cwd, escritos, env = process.env) {
  const proyecto = raizDeSdd(cwd);   // en una copia de trabajo, lo acordado sigue en la carpeta de la persona (ADR-100)
  const { ejemplos, errores } = leerEjemplos(proyecto);
  const cambiados = firmadosQueFaltan(leerFirmas(proyecto, env).firmas, ejemplos);
  const falta = errores.length > 0 ? `No se entienden los ejemplos acordados: ${errores.map((e) => `${e.en}, ${e.motivo}`).join('; ')}. Corrígelos y continúa.`
    : cambiados.length > 0 ? 'Cambiaron ejemplos que una persona ya había firmado. Míralos con «fragua ejemplos», fírmalos de nuevo o recupéralos, y continúa.' : null;
  const suyos = new Set(escritos);
  return { ejemplos: ejemplos.filter((e) => suyos.has(e.codigo)), falta };
}

/**
 * El resultado, con la forma de una puerta. Nunca lanza: un fallo del entorno es `infra_error`.
 * @param {{ cwd: string, ejemplos: import('./formato.js').Ejemplo[], runner: any }} o
 */
export async function puertaDeEjemplos({ cwd, ejemplos, runner }) {
  const da = (/** @type {'pass'|'fail'|'infra_error'} */ categoria, /** @type {string} */ salida, cumplen = 0) => ({ nombre: 'ejemplos', categoria, exitCode: null, salida, total: ejemplos.length, cumplen });
  try {
    const { dados, infra } = await ejecutarEjemplos({ cwd, ejemplos, runner, lenguaje: detectStack(cwd).lenguaje });
    if (infra) return da('infra_error', infra);
    const juicios = ejemplos.map((e, i) => ({ e, j: juzgar(e, dados[i]) }));
    const mal = juicios.filter(({ j }) => j.estado !== 'cumple');
    if (mal.length === 0) return da('pass', '', ejemplos.length);
    return da('fail', cola([
      'Una persona acordó antes ejemplos de lo que tiene que hacer este código, y no se cumplen todos. No se te enseña la salida que acordó: corrige la regla, no el caso.',
      ...mal.map(({ e, j }) => redactar(`- ${e.que} · ${e.codigo}: ${llamada(e)} ${j.obtenido !== null ? `dio ${j.obtenido}, y no es lo acordado` : `no dio un resultado: ${j.motivo}`}`)),
    ].join('\n'), 8192), ejemplos.length - mal.length);
  } catch (e) { return da('infra_error', e instanceof Error ? e.message : String(e)); }
}
