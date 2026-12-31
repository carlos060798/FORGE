// @ts-check
/**
 * verificar/graves.js — Los avisos con los que un resultado no puede ser un éxito, y cómo los acepta una persona
 *
 * Un aviso que solo cambia el título no detiene a nadie: quien lee el código de salida ve un éxito. Aquí está la regla, sobre
 * códigos y nunca sobre el texto de los avisos:
 *
 *   pruebas_borradas          una prueba que existía ya no está, ni con otro nombre ni en otro archivo
 *   pruebas_saltadas          una prueba quedó marcada para no ejecutarse, o para que solo se ejecute ella, y no consta que corriera
 *   lineas_sin_ejecutar       parte del código que cambió no la ejecuta ninguna prueba
 *   pocos_errores_detectados  las pruebas notan menos de la mitad de los errores puestos a propósito
 *   sin_comprobaciones        lo que falla sin el cambio no contiene ninguna comprobación
 *   ejemplos_cambiados        el cambio edita o borra ejemplos acordados que ya estaban en la referencia (core/ejemplos)
 *
 * Con uno de ellos un «pasa» se convierte en «falla» con `motivoCodigo: avisos_graves` (en pantalla, NO CONCLUYENTE): no hay un
 * veredicto nuevo, así que quien ya trata lo que no es «pasa» como fallo no puede dejarlo en verde.
 *
 * Aceptarlos es de una persona: terminal real, código tecleado y un motivo, que quedan en el resultado y en el registro. Es la misma
 * mitigación que `resume --decision aceptar`, con sus límites: un programa que imite un terminal y borre las señales de su entorno la salta.
 */

import { redactar } from '../ciclo/redactar.js';
import { actorActual, deQuien } from '../actor.js';
import { confirmarConCodigo, leerLineaDeTerminal } from '../confirmacion-persona.js';
import { codigoDeSalida } from './resultado.js';

/** @typedef {'pruebas_borradas'|'pruebas_saltadas'|'lineas_sin_ejecutar'|'pocos_errores_detectados'|'sin_comprobaciones'|'ejemplos_cambiados'} CodigoGrave */
/** @typedef {{ codigo: CodigoGrave, detalle: string, archivos: string[] }} AvisoGrave  `detalle`: la misma frase que sale en `avisos` */
/** @typedef {{ stdin?: any, stdout?: any, stderr?: any, env?: Record<string, string|undefined>, leerLinea?: (p: string) => Promise<string>, codigo?: string }} Persona */

const MAX_MOTIVO = 500;

/**
 * ¿Menos de la mitad? Con muestras pequeñas la misma cuenta basta: 1 de 1 y 1 de 2 llegan (con aviso de lo que no se notó), 1 de 3 no,
 * porque ya son dos errores distintos sin notar. Cero detectados no llega aquí si no hay ninguno: eso ya es «errores_no_detectados».
 * Lo que no se pudo medir no entra: ni suma ni resta.
 * @param {number} detectados @param {number} vivos
 */
export const pocosDetectados = (detectados, vivos) => detectados + vivos > 0 && detectados * 2 < detectados + vivos;

/**
 * Quita los «saltadas» que la ejecución desmiente: una marca con condición (`skip: esWindows`) que aquí no se cumplió.
 * @param {AvisoGrave[]} graves
 * @param {{ ningunaSaltada: boolean, enteros: string[] }} visto  `enteros`: archivos que se ejecutaron sin saltar nada
 * @returns {AvisoGrave[]}
 */
export function sinLasQueCorrieron(graves, { ningunaSaltada, enteros }) {
  const corrio = new Set(enteros);
  return graves.filter((g) => g.codigo !== 'pruebas_saltadas' || !(ningunaSaltada || g.archivos.every((a) => corrio.has(a))));
}

/**
 * Convierte un «pasa» con avisos graves en un fallo.
 * @param {any} r  el resultado; se cambia @param {string} [porque]  por qué no se aceptaron, si se pidió
 */
export function impedirExito(r, porque) {
  const n = r.avisosGraves.length;
  r.veredicto = 'falla';
  r.codigoSalida = codigoDeSalida('falla');
  r.motivoCodigo = 'avisos_graves';
  r.motivo = redactar(`Las pruebas pasan, pero hay ${n === 1 ? 'un aviso grave' : `${n} avisos graves`} y así no cuenta como éxito: ${r.avisosGraves.map((/** @type {AvisoGrave} */ g) => g.detalle).join(' ')}${porque ? ` ${porque}` : ''}`);
  if (r.rojoVerde?.comprobado === true) { r.rojoVerde.comprobado = false; r.rojoVerde.motivo = 'las pruebas fallan sin el cambio, pero hay avisos graves sin aceptar.'; }
}

/** El motivo de quien acepta, en una línea y sin secretos; null si no dice nada. @param {unknown} v */
export function motivoDeAceptacion(v) {
  const t = redactar(String(v ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, MAX_MOTIVO);
  return /\p{L}{2}/u.test(t) ? t : null;
}

/**
 * Por qué no puede aceptar quien ejecuta esto, o null. Se mira antes de ejecutar nada.
 * @param {Persona} [persona]
 */
export function impedimentoParaAceptar(persona = {}) {
  const quien = actorActual(persona.env ?? process.env);
  const como = 'No se ha comprobado ni aceptado nada. Qué hacer: que la persona abra su terminal y ejecute ella la misma orden.';
  if (quien.tipo !== 'persona') return `Aceptar avisos graves lo decide una persona y esto lo ejecuta ${deQuien(quien)}. ${como}`;
  if ([persona.stdin ?? process.stdin, persona.stdout ?? process.stdout, persona.stderr ?? process.stderr].some((s) => s?.isTTY !== true)) return `Aceptar avisos graves exige un terminal interactivo y teclear un código. ${como}`;
  return null;
}

/**
 * Enseña lo que se va a aceptar y pide el código. Escribe por la salida de errores: la otra puede llevar el JSON.
 * @param {AvisoGrave[]} graves @param {string} motivo @param {Persona} [persona]
 * @returns {Promise<{ motivo: string, quien: string, cuando: string }|null>} null: no hubo código o no coincide
 */
export async function pedirAceptacion(graves, motivo, persona = {}) {
  const stderr = persona.stderr ?? process.stderr;
  const limpio = (/** @type {string} */ t) => t.replace(/[\p{Cc}\p{Cf}]/gu, ' ');
  const escribir = (/** @type {string} */ t) => { stderr.write(`${t}\n`); };
  escribir(`Vas a dar por bueno este cambio con ${graves.length === 1 ? 'un aviso grave' : `${graves.length} avisos graves`}:`);
  for (const g of graves) escribir(`  - ${limpio(g.detalle)}`);
  escribir(`Motivo que quedará escrito: ${motivo}`);
  try {
    await confirmarConCodigo({ escribir, leerLinea: persona.leerLinea ?? ((p) => leerLineaDeTerminal(process.stdin, stderr, p)), codigo: persona.codigo });
  } catch (e) {
    if (e instanceof Error && e.name === 'ErrorIdentidad') return null;
    throw e;
  }
  return { motivo, quien: actorActual(persona.env ?? process.env).id, cuando: new Date().toISOString() };
}
