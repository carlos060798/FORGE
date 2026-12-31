// @ts-check
/**
 * modos/escritura.js — Cambios en el TEXTO de `.sdd/sdd.config.yaml` que hace `init` sobre la sección `modo:`
 * (specs 2026-12-04-asistente-guiado-en-cualquier-sistema y 2026-12-04-modos-en-init-y-diagnostico). Puro: sin disco.
 *
 * Edita en su sitio: no borra comentarios ni otras claves. `datos` se UNE a lo ya declarado (nunca quita un disparador).
 * El resultado se vuelve a leer con el lector estricto: si no se entendiera, se lanza y no se escribe nada.
 */

import { leerModoDeYaml } from './lector.js';
import { compararCampo, resolverModo } from './resolver.js';
import { DATOS } from './tabla.js';

/** Umbrales de `motor:` que la plantilla trae escritos y un modo puede exigir más altos. */
const UMBRALES = /** @type {const} */ (['mutacion', 'mutacion_minima', 'mutacion_max', 'mutacion_max_archivos', 'mutacion_min_concluyentes', 'mutacion_timeout_s']);

/**
 * Sube al mínimo del modo lo que la sección `motor:` declare por debajo, para que la instalación no nazca avisando de su
 * propia configuración. Nunca baja nada y conserva los comentarios.
 * @param {string} yaml @param {{ riesgo: string, datos?: readonly string[] }} modo @returns {string}
 */
export function subirUmbralesEnYaml(yaml, modo) {
  const minimos = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (resolverModo(modo).exigencias));
  const eol = yaml.includes('\r\n') ? '\r\n' : '\n';
  let enMotor = false;
  return yaml.split(/\r\n?|\n/).map((linea) => {
    if (/^[^\s#]/.test(linea)) { enMotor = /^\uFEFF?motor\s*:/.test(linea); return linea; }
    const m = enMotor ? /^(\s+)(\w+)(\s*:\s*)([^\s#]+)(.*)$/.exec(linea) : null;
    const campo = UMBRALES.find((c) => c === m?.[2]);
    if (!m || !campo) return linea;
    const texto = m[4].replace(/^(["'])(.*)\1$/, '$2');
    const valor = /^\d*\.?\d+$/.test(texto) ? Number(texto) : texto;
    // Un valor que no se entiende se deja: lo dice quien lee la configuración
    if (campo !== 'mutacion' && typeof valor !== 'number') return linea;
    if (compararCampo(campo, valor, minimos[campo]) >= 0) return linea;
    return `${m[1]}${m[2]}${m[3]}${minimos[campo]}${m[5]}`;
  }).join(eol);
}

/**
 * @param {string} yaml
 * @param {{ riesgo: string, datos?: readonly string[] }} modo
 * @returns {string}
 */
export function escribirModoEnYaml(yaml, modo) {
  const previo = leerModoDeYaml(yaml);
  const eol = yaml.includes('\r\n') ? '\r\n' : '\n';
  const datos = DATOS.filter((d) => previo.datos.includes(d) || (modo.datos ?? []).includes(d));
  const lineaDatos = `  datos: [${datos.join(', ')}]`;
  const lineas = yaml.split(/\r\n?|\n/);
  // La cabecera puede llevar delante la marca de orden de bytes y el nombre entre comillas: es la misma sección
  const cabecera = lineas.findIndex((l) => /^(["']?)modo\1\s*:\s*(#.*)?$/.test(l.replace(/^\uFEFF+/, '')));
  if (cabecera === -1) {
    const bloque = [
      '# Modo de riesgo: lo que está en juego en este proyecto; fija las puertas. Bajarlo exige «fragua aprobar modo».',
      'modo:',
      `  riesgo: ${modo.riesgo}`,
      ...(datos.length ? [lineaDatos] : []),
    ];
    const cuerpo = lineas.join(eol).replace(/(\r?\n)*$/, '');
    const nuevo = `${cuerpo}${cuerpo ? eol + eol : ''}${bloque.join(eol)}${eol}`;
    leerModoDeYaml(nuevo);
    return nuevo;
  }
  let fin = cabecera + 1;
  while (fin < lineas.length && !/^[^\s#]/.test(lineas[fin])) fin++;
  const dentro = (/** @type {string} */ clave) => lineas.findIndex((l, i) => i > cabecera && i < fin && new RegExp(`^  ${clave}\\s*:`).test(l));
  let iRiesgo = dentro('riesgo');
  if (iRiesgo === -1) {
    lineas.splice(cabecera + 1, 0, `  riesgo: ${modo.riesgo}`);
    iRiesgo = cabecera + 1;
    fin++;
  } else {
    const comentario = /\s+#.*$/.exec(lineas[iRiesgo])?.[0] ?? '';
    lineas[iRiesgo] = `  riesgo: ${modo.riesgo}${comentario}`;
  }
  const iDatos = dentro('datos');
  if (iDatos !== -1) lineas[iDatos] = lineaDatos;
  else if (datos.length) lineas.splice(iRiesgo + 1, 0, lineaDatos);
  const nuevo = lineas.join(eol);
  leerModoDeYaml(nuevo);
  return nuevo;
}
