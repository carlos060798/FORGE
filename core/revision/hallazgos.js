// @ts-check
/**
 * revision/hallazgos.js — Lo que se admite de la respuesta de un revisor (ADR-31, ADR-74)
 *
 * La respuesta es texto escrito por un modelo que ha leído código no confiable: solo se acepta lo que cumple el esquema,
 * señala una línea que de verdad se le mostró y se guarda redactado y sin caracteres de control. Nada de aquí decide el
 * flujo del ciclo (principio VI de la constitución).
 */

import { validar } from '../contrato/validar.js';
import { cola } from '../ciclo/redactar.js';
import { canonica } from '../ciclo/protocolo-archivos.js';

export const SEVERIDADES = Object.freeze(['critica', 'alta', 'media', 'baja']);
const MAX_HALLAZGOS_RESPUESTA = 200;

const ESQUEMA_RESPUESTA = {
  type: 'object', additionalProperties: false, required: ['hallazgos'],
  properties: { hallazgos: { type: 'array', maxItems: MAX_HALLAZGOS_RESPUESTA } },
};

export const ESQUEMA_HALLAZGO = {
  type: 'object', additionalProperties: false,
  required: ['severidad', 'archivo', 'linea', 'regla', 'confianza', 'mensaje'],
  properties: {
    severidad: { type: 'string', enum: [...SEVERIDADES] },
    archivo: { type: 'string', minLength: 1, maxLength: 300 },
    linea: { type: 'integer', minimum: 1 },
    regla: { type: 'string', pattern: '^[a-z0-9][a-z0-9._-]{0,63}$' },
    confianza: { type: 'number', minimum: 0, maximum: 1 },
    mensaje: { type: 'string', minLength: 1, maxLength: 1000 },
    sugerencia: { type: 'string', maxLength: 1000 },
  },
};

/**
 * @typedef {Object} Hallazgo
 * @property {'critica'|'alta'|'media'|'baja'} severidad
 * @property {string} archivo
 * @property {number} linea
 * @property {string} regla
 * @property {number} confianza
 * @property {string} mensaje
 * @property {string} [sugerencia]
 */

/** El bloque JSON de la respuesta: el primero cercado o, si no hay, de la primera llave a la última. @param {string} texto */
function bloqueJson(texto) {
  const cercado = /```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```/i.exec(texto);
  if (cercado) return cercado[1];
  const desde = texto.indexOf('{');
  const hasta = texto.lastIndexOf('}');
  return desde !== -1 && hasta > desde ? texto.slice(desde, hasta + 1) : texto;
}

/**
 * @param {string} texto  respuesta del modelo
 * @returns {{ ok: boolean, hallazgos: Hallazgo[], invalidos: number, error?: string }}
 *   `ok` solo si la respuesta entera cumple el esquema. `hallazgos`: los que lo cumplen, aunque `ok` sea falso.
 */
export function interpretarRespuesta(texto) {
  let dato;
  try { dato = JSON.parse(bloqueJson(String(texto))); } catch { return { ok: false, hallazgos: [], invalidos: 0, error: 'La respuesta no es un bloque JSON.' }; }
  const generales = validar(ESQUEMA_RESPUESTA, dato);
  if (generales.length > 0) return { ok: false, hallazgos: [], invalidos: 0, error: `La respuesta no tiene la forma pedida: ${generales.slice(0, 3).join('; ').slice(0, 300)}` };
  /** @type {Hallazgo[]} */
  const hallazgos = [];
  let invalidos = 0;
  let primero = '';
  for (const h of /** @type {{ hallazgos: any[] }} */ (dato).hallazgos) {
    const errores = validar(ESQUEMA_HALLAZGO, h);
    if (errores.length === 0) { hallazgos.push(h); continue; }
    invalidos += 1;
    primero ||= errores.slice(0, 3).join('; ').slice(0, 300);
  }
  return invalidos === 0 ? { ok: true, hallazgos, invalidos } : { ok: false, hallazgos, invalidos, error: `${invalidos} hallazgo(s) no cumplen la forma pedida: ${primero}` };
}

/** Texto del revisor en una sola línea, sin secretos reconocibles ni caracteres de control. @param {string} t */
function limpio(t) {
  return cola(t, 4096).replace(/\s+/g, ' ').trim().slice(0, 1000);
}

/** @param {string} ruta */
const clave = (ruta) => canonica(ruta.replace(/\\/g, '/').replace(/^(\.\/)+/, ''));

/**
 * Verificación sin modelo: fuera lo que señala algo que no se mostró, uno por (archivo, línea, regla), ordenado y recortado.
 * @param {Hallazgo[]} lista
 * @param {Map<string, Set<number>>} mostrado  líneas enviadas de cada archivo
 * @param {number} maximo
 */
export function filtrarHallazgos(lista, mostrado, maximo) {
  const rutas = new Map([...mostrado].map(([ruta, lineas]) => [clave(ruta), { ruta, lineas }]));
  /** @type {Hallazgo[]} */
  const dentro = [];
  let fuera = 0;
  for (const h of lista) {
    const archivo = rutas.get(clave(h.archivo));
    if (!archivo?.lineas.has(h.linea)) { fuera += 1; continue; }
    dentro.push({
      severidad: h.severidad, archivo: archivo.ruta, linea: h.linea, regla: h.regla, confianza: h.confianza,
      mensaje: limpio(h.mensaje) || '(sin texto)',
      ...(h.sugerencia && limpio(h.sugerencia) ? { sugerencia: limpio(h.sugerencia) } : {}),
    });
  }
  dentro.sort((a, b) => SEVERIDADES.indexOf(a.severidad) - SEVERIDADES.indexOf(b.severidad)
    || b.confianza - a.confianza || a.archivo.localeCompare(b.archivo) || a.linea - b.linea || a.regla.localeCompare(b.regla));
  const vistos = new Set();
  const unicos = dentro.filter((h) => {
    const k = `${h.archivo}\0${h.linea}\0${h.regla}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  return { hallazgos: unicos.slice(0, maximo), total: unicos.length, fuera_del_cambio: fuera, duplicados: dentro.length - unicos.length };
}
