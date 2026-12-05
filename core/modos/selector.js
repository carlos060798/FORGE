// @ts-check
/**
 * modos/selector.js — Las preguntas del asistente guiado y la regla que las convierte en un modo de riesgo recomendado
 * (specs 2026-11-27-asistente-guiado-multiplataforma, HU-003, y 2026-12-04-asistente-guiado-en-cualquier-sistema).
 *
 * PURO: sin E/S, sin modelo, sin red (misma entrada, misma salida). Quien pregunta es cli/comandos/asistente.js.
 * Regla común (CA-004-06): «No sé» — o cualquier respuesta que no sea un «no» explícito — cuenta como «Sí».
 * La pregunta sobre programar fija la persona y NO entra en la recomendación.
 */

import { DATOS, NOMBRES_RIESGO, rangoRiesgo, RIESGOS } from './tabla.js';
import { resolverModo } from './resolver.js';

/** @typedef {'si'|'no'|'no_se'} Respuesta */
/** @typedef {{ valor: string, texto: string }} Opcion */
/** @typedef {{ id: string, texto: string, opciones: readonly Opcion[], porDefecto: string }} Pregunta */
/** @typedef {{ dato: string, fuente: string, detalle: string }} Disparador */

const op = (/** @type {string} */ valor, /** @type {string} */ texto) => Object.freeze({ valor, texto });
const SI = op('si', 'Sí');
const NO = op('no', 'No');
const NO_SE = op('no_se', 'No sé');
/** @returns {Pregunta} */
const pregunta = (/** @type {string} */ id, /** @type {string} */ texto, /** @type {Opcion[]} */ opciones, /** @type {string} */ porDefecto) =>
  Object.freeze({ id, texto, opciones: Object.freeze(opciones), porDefecto });

/** Las seis preguntas de riesgo, en orden. La opción por defecto es la que más protege. */
export const PREGUNTAS = Object.freeze([
  pregunta('usuarios', '¿Quién lo va a usar?', [op('yo', 'Solo yo'), op('conocidos', 'Gente que conozco'), op('publico', 'Clientes o público')], 'publico'),
  pregunta('datos', '¿Guardará datos de personas (nombres, correos, teléfonos, documentos, salud)?', [SI, NO, NO_SE], 'no_se'),
  pregunta('pagos', '¿Cobra dinero o mueve pagos?', [SI, NO], 'si'),
  pregunta('sesion', '¿Hay inicio de sesión o cuentas de usuario?', [SI, NO, NO_SE], 'no_se'),
  pregunta('borrado', '¿Puede borrar o cambiar datos que importan (inventario, contabilidad, registros de otros)?', [SI, NO], 'si'),
  pregunta('esfuerzo', '¿Cuánto vale esto en días de tu esfuerzo?', [op('tarde', 'Una tarde'), op('semana', 'Una semana'), op('mes', 'Un mes o más')], 'semana'),
]);

/** Séptima pregunta, aparte: fija la persona (cómo te guía Fragua y qué órdenes ves), nunca las exigencias. */
export const PREGUNTA_PROGRAMAS = pregunta('programas', '¿Programas? (solo cambia la guía y las órdenes que ves, no la protección)',
  [op('diario', 'Sí, a diario (se instalan todas las órdenes)'), op('poco', 'Un poco'), op('no', 'No')], 'poco');

/** @param {string} respuesta @returns {import('./tabla.js').Persona} */
export function personaDeRespuesta(respuesta) {
  return respuesta === 'diario' ? 'experto' : respuesta === 'no' ? 'guiado' : 'individual';
}

/**
 * @param {Partial<Record<import('./tabla.js').Dato, Respuesta>>} respuestas
 * @returns {Disparador[]}
 */
export function disparadoresDeRespuestas(respuestas) {
  /** @type {Disparador[]} */ const r = [];
  for (const [dato, respuesta] of Object.entries(respuestas ?? {})) {
    if (!DATOS.includes(/** @type {any} */ (dato))) throw new Error(`Pregunta desconocida del selector: «${dato}». Válidas: ${DATOS.join(', ')}.`);
    if (respuesta === 'no') continue;
    r.push({ dato, fuente: 'selector', detalle: respuesta === 'si' ? 'respuesta: sí' : 'respuesta: no sé (cuenta como sí)' });
  }
  return r;
}

/** Qué dato declara cada pregunta y cómo se explica (la misma frase para «sí» y «no sé»). */
const CAUSAS = Object.freeze([
  { id: 'datos', dato: 'personales', frase: 'puede que guardes datos de otras personas' },
  { id: 'pagos', dato: 'pagos', frase: 'cobra dinero o mueve pagos' },
  { id: 'sesion', dato: 'auth', frase: 'puede que tenga cuentas de usuario' },
  { id: 'borrado', dato: 'borrado', frase: 'puede borrar o cambiar datos que importan' },
]);

const NOMBRE_DE_DATO = Object.freeze({ personales: 'datos de personas', pagos: 'pagos', auth: 'cuentas de usuario', publico: 'publicación en internet', borrado: 'borrado de datos', mensajeria: 'envío de mensajes' });

const enumerar = (/** @type {string[]} */ l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);

const FUERA_DE_ALCANCE = 'Si va a funcionar de forma continua para clientes con esos datos o pagos, eso es «Producto en marcha», un nivel que Fragua no cubre todavía: '
  + 'además de lo que pide «MVP serio», consigue por tu cuenta una revisión del código por otra persona, un análisis de seguridad y un plan para recuperar los datos si algo falla.';

/**
 * Modo recomendado a partir de las respuestas. Nunca recomienda un boceto ni un nivel sin soporte; un `minimo` (lo que el
 * proyecto ya declaraba) y las señales detectadas en sus archivos solo suben.
 * @param {Record<string, string>} respuestas  por id de PREGUNTAS
 * @param {{ detectados?: readonly Disparador[], minimo?: string }} [o]
 * @returns {{ modo: import('./tabla.js').Riesgo, datos: import('./tabla.js').Dato[], motivo: string, fueraDeAlcance: string|null }}
 */
export function recomendarModo(respuestas, o = {}) {
  /** @type {string[]} */ const causas = [];
  /** @type {Set<string>} */ const datos = new Set();
  const usuarios = respuestas.usuarios === 'yo' ? 'yo' : respuestas.usuarios === 'conocidos' ? 'conocidos' : 'publico';
  if (usuarios !== 'yo') {
    datos.add('publico');
    causas.push(usuarios === 'conocidos' ? 'lo usará gente que conoces' : 'lo usarán clientes o público');
  }
  for (const c of CAUSAS) {
    if (respuestas[c.id] === 'no') continue;
    datos.add(c.dato);
    causas.push(c.frase);
  }
  const detectado = resolverModo({ riesgo: 'personal' }, o.detectados ?? []);
  for (const d of detectado.riesgoNoDeclarado) {
    causas.push(`en ${d.fuente} hay señales de ${/** @type {any} */ (NOMBRE_DE_DATO)[d.dato] ?? d.dato}`);
  }
  let modo = /** @type {import('./tabla.js').Riesgo} */ (causas.length ? 'mvp' : 'personal');
  let porque = causas.length ? enumerar(causas) : 'solo lo usarás tú y no guarda datos de otras personas, no cobra, no tiene cuentas ni borra datos que importen';
  if (o.minimo !== undefined && rangoRiesgo(o.minimo) > rangoRiesgo(modo)) {
    modo = RIESGOS[rangoRiesgo(o.minimo)];
    porque = `el proyecto ya está en ese nivel y el asistente no lo baja${causas.length ? ` (además, ${porque})` : ''}`;
  }
  const arriba = usuarios === 'publico' && (respuestas.datos !== 'no' || respuestas.pagos !== 'no');
  return {
    modo,
    datos: /** @type {import('./tabla.js').Dato[]} */ (DATOS.filter((d) => datos.has(d))),
    motivo: `Te recomiendo «${NOMBRES_RIESGO[modo].es}» (${modo}) porque ${porque}.`,
    fueraDeAlcance: arriba && modo === 'mvp' ? FUERA_DE_ALCANCE : null,
  };
}
