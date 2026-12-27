// @ts-check
/**
 * rechazos.js — E2-01: un rechazo repetido no se paga una tercera vez
 *
 * Lo que la escritura rechaza (ruta y motivo) queda en el estado. El motivo va en el siguiente intento, sin el valor
 * rechazado (ni destino ni contenido), y el mismo rechazo dos veces seguidas detiene la tarea en una revisión.
 */

import { comoArchivo } from './dato-no-confiable.js';

/**
 * @typedef {Object} Rechazo
 * @property {string} nodo
 * @property {{ ruta: string, motivo: string }[]} archivos
 * @property {number} veces     respuestas seguidas con el mismo rechazo
 * @property {boolean} [avisado]  ya se pidió revisión por él: «continuar» concede un intento más
 */

const clave = (/** @type {{ ruta: string, motivo: string }[]} */ lista) => lista.map((x) => `${x.motivo} ${x.ruta}`).sort().join('\n');

/**
 * El rechazo que queda tras una respuesta, a partir del anterior del mismo nodo; `null` si no se rechazó nada.
 * @param {Rechazo|null} previo @param {string} nodo @param {{ ruta: string, motivo: string }[]} rechazados
 * @returns {Rechazo|null}
 */
export function siguienteRechazo(previo, nodo, rechazados) {
  if (rechazados.length === 0) return null;
  const archivos = rechazados.map(({ ruta, motivo }) => ({ ruta, motivo }));
  const veces = previo && clave(previo.archivos) === clave(archivos) ? previo.veces + 1 : 1;
  return { nodo, archivos, veces };
}

/** Lo que se le dice al modelo en el siguiente intento. Solo rutas y motivos, como dato. @param {Rechazo|null} rechazo */
export function seccionRechazo(rechazo) {
  if (!rechazo) return '';
  return '\n\n## En tu respuesta anterior se rechazó\n'
    + comoArchivo('archivos rechazados', rechazo.archivos.map((x) => `- ${x.ruta}: ${x.motivo}`).join('\n'))
    + '\nNo repitas lo rechazado: se detendrá la tarea.';
}

/** @type {Record<string, string>} */
const QUE_HACER = {
  destino_nuevo: 'usa localhost o example.com, o autoriza el destino con FRAGUA_DESTINOS_PERMITIDOS si es legítimo',
  prueba_inmutable: 'el implementador no puede escribir pruebas: si la prueba está mal, corrígela tú',
  no_es_prueba: 'el agente de pruebas solo escribe archivos de prueba: ajusta la tarea si pide otra cosa',
  ruta_vetada: 'esa ruta está protegida: si de verdad hay que cambiarla, hazlo tú',
  fuera_de_perfil: 'el perfil del rol no permite escribir ahí: revisa el perfil o la tarea',
};

/** @param {{ motivo: string }[]} lista */
const queHacer = (lista) => [...new Set(lista.map((x) => QUE_HACER[x.motivo] ?? 'revisa la ruta y la tarea'))].join('; ');

/**
 * SU-5: por qué no quedó nada escrito, para el aviso de la pausa. Solo rutas y motivos, nunca el contenido rechazado.
 * @param {{ ruta: string, motivo: string }[]} rechazados
 */
export function causaDeNadaEscrito(rechazados) {
  if (rechazados.length === 0) return 'Causa: su respuesta no traía ningún archivo.';
  return `Causa: se rechazó ${rechazados.map((x) => `${x.ruta} (${x.motivo})`).join(', ')}. Qué hacer: ${queHacer(rechazados)}.`;
}

/** Lo que se le dice a la persona: archivo, motivo y qué hacer. @param {Rechazo} rechazo */
export function detalleDeRepetido(rechazo) {
  const archivos = rechazo.archivos.map((x) => `${x.ruta} (${x.motivo})`).join(', ');
  return `El mismo rechazo salió ${rechazo.veces} veces seguidas: ${archivos}. No se gasta otro intento. Qué hacer: ${queHacer(rechazo.archivos)}. «continuar» hace un intento más; «abortar» restaura los archivos.`;
}
