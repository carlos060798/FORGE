// @ts-check
/**
 * sitio/asistente-casillas.js — Las casillas de una página, respondidas de una vez (spec 2026-12-29-hablar-claro-y-casillas, RF-003).
 *
 * Enseña cada comprobación y cómo hacerla, pregunta si se hizo y qué se vio, y al final pide un solo código. Solo responde una persona:
 * terminal real, y ni un agente ni la integración continua (core/actor.js). Guarda todas las respuestas a la vez o ninguna, atadas a la
 * huella de lo que se miró. «No» y «no lo sé» no son un «sí»: la casilla sigue pendiente.
 *
 * La entrada y la salida se inyectan: aquí no se lee el terminal.
 */

import { actorActual, deQuien } from '../actor.js';
import { guardarRespuestas } from './manuales.js';

/** Cómo mirar cada cosa, con pasos que no piden saber programar. @type {Record<string, string>} */
export const COMO_MIRARLO = {
  'abre-bien-en-el-movil': 'Pasa la carpeta de la página a tu móvil y ábrela, o estrecha mucho la ventana del navegador. Baja hasta el final: nada debe cortarse ni quedar encima de otra cosa.',
  'textos-sin-errores': 'Lee la página entera, en voz alta si puedes. Busca faltas, fechas o teléfonos equivocados y datos que no quieras que vea cualquiera.',
  'enlaces-importantes-en-el-navegador': 'Abre la página en el navegador y pulsa los enlaces y botones que importan. Cada uno debe llevar a donde dice.',
  'imagenes-con-derecho-de-uso': 'Repasa de dónde salió cada foto, dibujo y tipo de letra. Vale lo tuyo, lo que tenga una licencia que lo permita o lo que te hayan autorizado.',
  'sin-datos-personales-de-menores': 'Busca nombres, fotos o cualquier dato de menores. Si hay alguno, necesitas el permiso de su familia.',
  'destino-de-formularios-de-confianza': 'Si la página pide datos, pregunta a tu asistente a dónde se envían y decide si te fías. Si no hay ningún formulario, está bien.',
};
const COMO_POR_DEFECTO = 'Míralo en la página abierta en tu navegador.';

const normal = (/** @type {string} */ t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase().replace(/[.!¡¿?]+/g, '').replace(/\s+/g, ' ');
const NO_SE = new Set(['no lo se', 'no se', 'nose', 'ns', '?', 'ni idea', 'no estoy seguro', 'no estoy segura']);

/** @param {string} t @returns {'si'|'no'|'no_se'|null} */
export function leerHecha(t) {
  if (String(t ?? '').trim() === '?') return 'no_se';
  const n = normal(t);
  if (NO_SE.has(n)) return 'no_se';
  if (['s', 'si', 'ya', 'hecho', 'hecha'].includes(n)) return 'si';
  return ['n', 'no', 'todavia no', 'aun no'].includes(n) ? 'no' : null;
}

/**
 * Lo que se vio: «bien», «mal» (con o sin explicación) o «no lo sé». Cualquier otra cosa no se interpreta.
 * @param {string} t @returns {{ que: 'bien'|'mal'|'no_se', visto: string }|null}
 */
export function leerVisto(t) {
  const texto = String(t ?? '').trim();
  if (texto === '?' || NO_SE.has(normal(texto))) return { que: 'no_se', visto: '' };
  const m = /^(bien|mal)(?![\p{L}\p{N}])[\s:.,;-]*(.*)$/isu.exec(texto);
  if (!m) return null;
  // «bien, pero se corta el menú» no es un «bien»: que lo diga con «mal» o lo confirme
  if (m[1].toLowerCase() === 'bien' && /\b(?:pero|aunque|salvo|excepto|menos)\b/i.test(m[2])) return null;
  return { que: /** @type {'bien'|'mal'} */ (m[1].toLowerCase()), visto: m[2] };
}

/** Por qué no puede responder quien ejecuta la orden, o `null`. @param {boolean} terminal @param {Record<string, string|undefined>} env */
export function motivoParaNoResponder(terminal, env) {
  const quien = actorActual(env);
  if (quien.tipo !== 'persona' || env.CI) {
    return `Esto lo responde una persona en un terminal real, y la orden la ejecuta ${quien.tipo === 'persona' ? 'la integración continua' : deQuien(quien)}.`;
  }
  return terminal ? null : 'Marcar una casilla lo hace una persona en un terminal real (no un asistente, una tubería ni integración continua).';
}

const MAX_INTENTOS = 5;

/** Repite la pregunta hasta entender la respuesta. @template T @param {(p: string) => Promise<string>} leer @param {(t: string) => void} escribir @param {string} pregunta @param {(t: string) => T|null} entender @param {string} ayuda @returns {Promise<T>} */
async function preguntar(leer, escribir, pregunta, entender, ayuda) {
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const r = entender(await leer(pregunta));
    if (r !== null) return r;
    escribir(ayuda);
  }
  throw new Error('No entendí la respuesta');
}

const TEXTO = { si: 'comprobado, y está bien', no: 'hay algo mal', no_hecha: 'sin comprobar todavía', no_se: 'no lo sabes' };

/**
 * @param {string} raiz
 * @param {{ casillas: import('./manuales.js').CasillaLeida[], huella: string, volverAMirar: () => string, quien?: string,
 *   leerLinea: (pregunta: string) => Promise<string>, confirmar: (escribir: (t: string) => void) => Promise<boolean>,
 *   escribir: (t: string) => void, ahora?: () => Date }} o  `volverAMirar`: la huella de lo que hay ahora
 * @returns {Promise<number>} 0: guardado (o nada que preguntar) · 1: no se guardó nada
 */
export async function responderCasillas(raiz, o) {
  const no = (/** @type {string} */ motivo) => { o.escribir(`${motivo} No se guardó nada.`); return 1; };
  const faltan = o.casillas.filter((c) => c.estado !== 'confirmada');
  if (faltan.length === 0) { o.escribir('Ya habías confirmado todas las casillas para lo que hay ahora. Si la página cambia, habrá que mirarlas otra vez.'); return 0; }

  o.escribir([
    `Vamos a repasar ${faltan.length} cosa(s) de tu página que solo puede mirar una persona.`,
    'Ten la página abierta. Si no lo está, abre otra terminal en esta carpeta y escribe: fragua abrir',
    'Responde con tranquilidad: «no» y «no lo sé» también valen, y nada se guarda hasta el final.',
    ...(faltan.length < o.casillas.length ? [`Ya confirmaste ${o.casillas.length - faltan.length} y no han cambiado: no te las pregunto.`] : []),
  ].join('\n'));

  /** @type {{ id: string, pregunta: string, respuesta: 'si'|'no'|'no_hecha'|'no_se', visto: string }[]} */ const respuestas = [];
  let quien = String(o.quien ?? '').trim();
  try {
    if (quien === '') quien = await preguntar(o.leerLinea, o.escribir, '\n¿Cómo te llamas? (queda anotado con tus respuestas): ', (t) => t.trim() || null, 'Hace falta un nombre para anotar quién lo miró.');
    for (const [i, c] of faltan.entries()) {
      o.escribir(`\n${i + 1} de ${faltan.length}. ${c.pregunta}\n   Cómo mirarlo: ${COMO_MIRARLO[c.id] ?? COMO_POR_DEFECTO}`);
      const hecha = await preguntar(o.leerLinea, o.escribir, '   ¿Lo has comprobado? (sí / no / no lo sé): ', leerHecha, '   Escribe sí, no o no lo sé.');
      if (hecha !== 'si') { respuestas.push({ id: c.id, pregunta: c.pregunta, respuesta: hecha === 'no' ? 'no_hecha' : 'no_se', visto: '' }); continue; }
      const v = await preguntar(o.leerLinea, o.escribir, '   ¿Qué viste? (bien / mal: qué falla / no lo sé): ', leerVisto, '   Empieza por «bien» si está todo bien, o por «mal» y cuenta qué falla. Si dudas, escribe: no lo sé.');
      respuestas.push({ id: c.id, pregunta: c.pregunta, respuesta: v.que === 'bien' ? 'si' : v.que === 'mal' ? 'no' : 'no_se', visto: v.visto });
    }
  } catch { return no('No llegué a tener todas las respuestas.'); }

  o.escribir(`\nEsto es lo que has respondido, a nombre de ${quien}:\n${respuestas.map((r) => `  - ${r.pregunta}\n      → ${TEXTO[r.respuesta]}${r.visto ? `: «${r.visto}»` : ''}`).join('\n')}`);
  if (!(await o.confirmar(o.escribir))) return no('El código no coincide o no hubo respuesta (cambia en cada intento).');
  // Entre la primera pregunta y el código pudo cambiar lo que se miró
  if (o.volverAMirar() !== o.huella) return no('La página cambió mientras respondías: mírala y repite.');
  const g = guardarRespuestas(raiz, respuestas.map((r) => ({ id: r.id, respuesta: r.respuesta, visto: r.visto })), { quien, huella: o.huella, ...(o.ahora ? { ahora: o.ahora } : {}) });
  if (g.ok === false) return no(g.error);

  const cuantas = (/** @type {string} */ r) => respuestas.filter((x) => x.respuesta === r).length;
  const [bien, mal, pendientes] = [cuantas('si') + o.casillas.length - faltan.length, cuantas('no'), cuantas('no_hecha') + cuantas('no_se')];
  o.escribir(`\nGuardado. Confirmadas: ${bien} de ${o.casillas.length}. Con algo mal: ${mal}. Sin comprobar: ${pendientes}.`
    + '\nVale para la página tal como está ahora: si cambia, habrá que mirarla otra vez. No es una firma.'
    + (mal > 0 ? '\nQué hacer: cuéntale a tu asistente lo que está mal y, cuando lo arregle, repite esta orden.'
      : pendientes > 0 ? '\nQué hacer: mira lo que falta y repite esta orden; solo te preguntará eso.' : '\nQué hacer: comprueba el resto con fragua comprobar-sitio.'));
  return 0;
}

