// @ts-check
/**
 * modos/evidencia.js — Hechos, nivel de garantía y metadatos de honestidad para el bloque `evidencia`
 * (spec 2026-11-27-nivel-de-garantia-en-evidencia HU-001/HU-004/HU-005; M7, M11 y CA-005-04 de la spec de modos).
 *
 * Lo llama core/evidencia/cadena.js al construir un informe de `fragua verificar --registrar`. Los hechos salen del
 * RESULTADO que produce el motor (`imagen`, `veredicto`, `codigoPruebas`, `puertas`) y de los modelos registrados;
 * las claves `garantia`, `rojoVerde` u otras que traiga el resultado no se aceptan como hechos (RF-003).
 *
 * Sin `--rojo-desde`, `fragua verificar` no comprueba rojo→verde y su techo es G1 (sin redondeo); con él y el rojo comprobado, G2.
 * No llama a ningún modelo: el tope de gasto se da por cumplido (no hay gasto posible).
 */

import { calcularGarantia, FIRMA_LOCAL, MARCA_STUB } from './garantia.js';
import { comprobarModo } from './puerta.js';
import { leerPersona } from './estado.js';

/** @param {unknown} v @param {number} [max] */
const t = (v, max = 200) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '?').slice(0, max) : null);

/**
 * @param {string} cwd
 * @param {Record<string, any>} resultado  el de crearResultado (core/verificar/resultado.js)
 * @param {{ env?: Record<string, string|undefined>, modelos?: Record<string, any>[], firmado?: boolean, rojoVerde?: boolean }} [o]
 * @returns {{ garantia: string, honestidad: Record<string, any>, omitidos: Record<string, string> }}
 */
export function bloqueDeGarantia(cwd, resultado, o = {}) {
  const env = o.env ?? process.env;
  /** @type {Record<string, string>} */ const omitidos = {};
  const modelos = Array.isArray(o.modelos) ? o.modelos : [];
  const proveedores = [...new Set(modelos.map((m) => t(m?.proveedor, 64)).filter((x) => x !== null))];
  const stub = proveedores.includes('stub');
  const puertas = resultado?.puertas;
  const noEvaluables = Array.isArray(puertas?.resultados)
    ? puertas.resultados.filter((/** @type {any} */ r) => r?.categoria === 'no_ejecutable').map((/** @type {any} */ r) => t(r.nombre, 40) ?? '?')
    : [];

  /** @type {Record<string, any>|null} */ let modo = null;
  /** @type {string[]} */ const marcas = [];
  /** @type {string[]} */ const bypasses = [];
  try {
    const m = comprobarModo(cwd, { env, registrar: false });
    if (m.ok) {
      modo = { riesgo: m.riesgo, efectivo: m.riesgoEfectivo, rebajado: m.rebajado, no_soportado: m.noSoportado };
      marcas.push(...m.marcas);
      if (m.rebajado) bypasses.push('modo_rebajado');
    } else {
      modo = null;
      const f = /** @type {{ codigo: string, mensaje: string }} */ (/** @type {any} */ (m));
      omitidos.modo = t(`el modo no se pudo resolver (${f.codigo}): ${f.mensaje}`, 400) ?? 'el modo no se pudo resolver';
      marcas.push(...m.marcas);
    }
  } catch (e) {
    omitidos.modo = t(`el modo no se pudo leer: ${e instanceof Error ? e.message : String(e)}`, 400) ?? 'el modo no se pudo leer';
  }
  // Una persona dio por buenos avisos graves: es un atajo, y con él no se llega a G2
  if (resultado?.aceptacion) bypasses.push('avisos_graves_aceptados');
  if (stub) { bypasses.push('stub'); marcas.push(MARCA_STUB); }

  const garantia = calcularGarantia({
    ejecutor: 'motor',
    pruebasEjecutadas: (resultado?.veredicto === 'pasa' || resultado?.veredicto === 'falla') && typeof resultado?.codigoPruebas === 'number',
    aislado: typeof resultado?.imagen === 'string' && resultado.imagen !== '',
    rojoVerde: o.rojoVerde === true,   // solo con --rojo-desde y rojo comprobado; lo pasa el verificador, no el resultado (C-04)
    topeDuro: true,             // fragua verificar no llama a ningún modelo
    noEvaluables, proveedor: stub ? 'stub' : null, bypasses,
  });
  marcas.push(FIRMA_LOCAL.es);
  return {
    garantia,
    honestidad: {
      herramienta: 'motor',
      modo,
      persona: leerPersona(env),
      proveedor: stub ? 'stub' : proveedores.length > 0 ? proveedores.join(',') : 'ninguno',
      no_evaluables: noEvaluables,
      bypasses,
      rojo_verde: o.rojoVerde === true ? 'comprobado' : 'no_comprobado',
      firma: 'local',
      marcas,
    },
    omitidos,
  };
}
