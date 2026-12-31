// @ts-check
/**
 * sitio/manuales.js — Pruebas manuales atadas al contenido (spec 2026-11-29-camino-ligero-sitio-estatico, RF-004).
 *
 * Lo que solo puede mirar una persona (se ve bien en el móvil, el texto es correcto, las fotos se pueden usar) se guarda
 * aparte de lo que comprueba el código. Cada casilla guarda la respuesta, quién la dio, cuándo y la HUELLA del contenido
 * que se revisó: si el sitio cambia, la casilla CADUCA y se muestra como pendiente, nunca como confirmada.
 *
 * Límite que se declara: el archivo no está firmado. Quien tenga escritura en `.sdd/sitio/` puede editarlo; la huella ata la
 * respuesta al contenido, no a la persona. Por eso marcar exige un terminal real (cli/comandos/comprobar-sitio.js) y el
 * informe dice «confirmada por la persona (sin firma)», nunca más que eso.
 */

import * as path from 'node:path';
import { crearArchivo, crearDirectorio, escribirArchivo, leerArchivo, ErrorEnlace } from '../escritura-segura.js';
import { redactar } from '../ciclo/redactar.js';

export const FORMATO_MANUALES = 1;
export const RUTA_MANUALES = '.sdd/sitio/pruebas-manuales.json';
const MAX_QUIEN = 80;
const MAX_LITERAL = 300;
/** Respuestas válidas que no cierran la casilla. Una versión anterior de Fragua las lee como pendiente. */
const NO_CIERRAN = ['no_hecha', 'no_se'];

/** Lista por defecto de casillas de revisión humana (CA-004-01). */
export const CASILLAS_POR_DEFECTO = Object.freeze([
  { id: 'abre-bien-en-el-movil', pregunta: 'Abrí el sitio en un móvil y se ve bien (nada se corta ni se superpone).' },
  { id: 'textos-sin-errores', pregunta: 'Leí los textos y no tienen errores ni datos que no deba publicar.' },
  { id: 'enlaces-importantes-en-el-navegador', pregunta: 'Abrí el sitio en el navegador y los enlaces y botones importantes funcionan.' },
  { id: 'imagenes-con-derecho-de-uso', pregunta: 'Tengo derecho a usar todas las imágenes y las fuentes del sitio.' },
  { id: 'sin-datos-personales-de-menores', pregunta: 'No aparecen nombres, fotos ni otros datos personales de menores sin permiso.' },
  { id: 'destino-de-formularios-de-confianza', pregunta: 'Si hay formularios, sé a dónde van los datos y confío en ese destino (o no hay formularios).' },
]);

/**
 * @typedef {'confirmada'|'declarada'|'rechazada'|'pendiente'|'caducada'} EstadoCasilla
 * @typedef {{ id: string, pregunta: string, estado: EstadoCasilla, quien: string|null, cuando: string|null, origen: 'terminal'|'chat'|null, literal: string|null, visto?: string, dicho?: 'no_hecha'|'no_se' }} CasillaLeida
 *   `visto`: lo que la persona contó que vio · `dicho`: contestó que no lo ha comprobado o que no lo sabe (la casilla sigue pendiente)
 */

const rutaDe = (/** @type {string} */ raiz) => path.join(raiz, ...RUTA_MANUALES.split('/'));

function contenidoInicial() {
  return JSON.stringify({
    formato: FORMATO_MANUALES,
    nota: 'Lo que miró una persona. Cada respuesta guarda la huella del contenido revisado y caduca si el sitio cambia. No está firmado. Las respuestas con origen «chat» son declaraciones sin comprobar.',
    casillas: CASILLAS_POR_DEFECTO.map((c) => ({ id: c.id, pregunta: c.pregunta, respuesta: null, quien: null, cuando: null, sha256: null })),
  }, null, 2) + '\n';
}

/**
 * Crea la lista por defecto si no existe. No sobrescribe nunca.
 * @param {string} raiz
 * @returns {{ creado: boolean, ruta: string }}
 */
export function crearPruebasManuales(raiz) {
  crearDirectorio(raiz, path.dirname(rutaDe(raiz)));
  const creado = crearArchivo(raiz, rutaDe(raiz), contenidoInicial());
  return { creado, ruta: RUTA_MANUALES };
}

/** @returns {{ ok: true, datos: { casillas: Record<string, any>[] } | null } | { ok: false, aviso: string }} */
function leerCrudo(/** @type {string} */ raiz) {
  let texto;
  try { texto = leerArchivo(raiz, rutaDe(raiz)); } catch (e) {
    return { ok: false, aviso: `No se pudo leer ${RUTA_MANUALES} (${e instanceof ErrorEnlace ? e.message : 'error de lectura'}): todas las casillas se tratan como pendientes.` };
  }
  if (texto === null) return { ok: true, datos: null };
  let datos;
  try { datos = JSON.parse(texto); } catch { return { ok: false, aviso: `${RUTA_MANUALES} no es un JSON legible: todas las casillas se tratan como pendientes.` }; }
  if (!datos || typeof datos !== 'object' || datos.formato !== FORMATO_MANUALES || !Array.isArray(datos.casillas)) {
    return { ok: false, aviso: `${RUTA_MANUALES} tiene un formato que esta versión no conoce: todas las casillas se tratan como pendientes.` };
  }
  return { ok: true, datos };
}

/**
 * Estado de cada casilla frente al contenido actual (`huella`). Solo lee; nunca crea el archivo.
 * @param {string} raiz @param {string} huella
 * @returns {{ casillas: CasillaLeida[], aviso: string|null }}
 */
export function leerPruebasManuales(raiz, huella) {
  const pendientes = () => CASILLAS_POR_DEFECTO.map((c) => ({ id: c.id, pregunta: c.pregunta, estado: /** @type {EstadoCasilla} */ ('pendiente'), quien: null, cuando: null, origen: null, literal: null }));
  const l = leerCrudo(raiz);
  if ('aviso' in l) return { casillas: pendientes(), aviso: l.aviso };
  if (l.datos === null) return { casillas: pendientes(), aviso: null };
  const guardadas = new Map(l.datos.casillas.filter((c) => c && typeof c.id === 'string').map((c) => [String(c.id), c]));
  const ids = [...CASILLAS_POR_DEFECTO.map((c) => c.id), ...[...guardadas.keys()].filter((id) => !CASILLAS_POR_DEFECTO.some((c) => c.id === id))];
  /** @type {CasillaLeida[]} */
  const casillas = ids.map((id) => {
    const defecto = CASILLAS_POR_DEFECTO.find((c) => c.id === id);
    const g = guardadas.get(id);
    const pregunta = typeof g?.pregunta === 'string' && g.pregunta !== '' ? g.pregunta : (defecto?.pregunta ?? id);
    const completa = g && (g.respuesta === 'si' || g.respuesta === 'no') && typeof g.quien === 'string' && g.quien.trim() !== '' && typeof g.cuando === 'string' && typeof g.sha256 === 'string';
    // «No la he comprobado» y «no lo sé» no cierran la casilla: sigue pendiente, y se conserva lo que contestó
    const dicho = g && NO_CIERRAN.includes(g.respuesta) && g.sha256 === huella ? { dicho: g.respuesta } : {};
    if (!completa) return { id, pregunta, estado: /** @type {EstadoCasilla} */ ('pendiente'), quien: null, cuando: null, origen: null, literal: null, ...dicho };
    // Un registro sin `origen` es anterior a ADR-45: se respondió con terminal real
    const origen = g.origen === 'chat' ? 'chat' : 'terminal';
    const literal = origen === 'chat' && typeof g.respuesta_literal === 'string' ? g.respuesta_literal : null;
    const estado = g.sha256 !== huella ? 'caducada' : g.respuesta === 'no' ? 'rechazada' : origen === 'chat' ? 'declarada' : 'confirmada';
    const visto = typeof g.visto === 'string' && g.visto !== '' ? { visto: enUnaLinea(g.visto) } : {};
    return { id, pregunta, estado: /** @type {EstadoCasilla} */ (estado), quien: g.quien, cuando: g.cuando, origen, literal, ...visto };
  });
  return { casillas, aviso: null };
}

/**
 * Guarda la respuesta de una casilla atada a la huella del contenido que se revisó (con terminal real: origen «terminal»).
 * @param {string} raiz
 * @param {{ id: string, respuesta: string, quien: string, huella: string, ahora?: () => Date }} o
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function marcarCasilla(raiz, o) {
  return guardarRespuesta(raiz, o, 'terminal', null);
}

/** Texto de una persona: sin secretos ni caracteres de control, en una línea y acotado. @param {unknown} t */
const enUnaLinea = (t) => String(redactar(String(t ?? ''))).replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LITERAL);

/**
 * Las respuestas del asistente de casillas, en una sola escritura: se guardan todas o ninguna.
 * @param {string} raiz
 * @param {{ id: string, respuesta: 'si'|'no'|'no_hecha'|'no_se', visto?: string }[]} respuestas
 * @param {{ quien: string, huella: string, ahora?: () => Date }} o
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function guardarRespuestas(raiz, respuestas, o) {
  return guardar(raiz, respuestas.map((r) => ({ id: r.id, respuesta: r.respuesta, visto: enUnaLinea(r.visto) })), o, 'terminal', null);
}

/**
 * Declaración en el chat (spec 2026-11-30-camino-ligero-accesible, ADR-45 en propuesta): la persona respondió dentro del chat
 * del asistente, sin terminal. Es evidencia de SEGUNDA CLASE: se guarda con `origen: "chat"` y el texto literal, y el informe
 * nunca la llama «confirmada» ni «verificada». El código no puede saber quién escribió la respuesta.
 * @param {string} raiz
 * @param {{ id: string, respuesta: string, quien: string, literal: string, huella: string, ahora?: () => Date }} o
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function declararCasilla(raiz, o) {
  const literal = enUnaLinea(o.literal);
  if (literal === '') return { ok: false, error: 'Hace falta la respuesta tal como la dio la persona (--literal "<lo que dijo>").' };
  return guardarRespuesta(raiz, o, 'chat', literal);
}

/**
 * @param {string} raiz
 * @param {{ id: string, respuesta: string, quien: string, huella: string, ahora?: () => Date }} o
 * @param {'terminal'|'chat'} origen @param {string|null} literal
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
function guardarRespuesta(raiz, o, origen, literal) {
  if (o.respuesta !== 'si' && o.respuesta !== 'no') return { ok: false, error: 'La respuesta tiene que ser «si» o «no».' };
  return guardar(raiz, [{ id: o.id, respuesta: o.respuesta, visto: '' }], o, origen, literal);
}

/**
 * @param {string} raiz @param {{ id: string, respuesta: string, visto: string }[]} respuestas
 * @param {{ quien: string, huella: string, ahora?: () => Date }} o
 * @param {'terminal'|'chat'} origen @param {string|null} literal
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
function guardar(raiz, respuestas, o, origen, literal) {
  // eslint-disable-next-line no-control-regex
  const quien = String(o.quien ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_QUIEN);
  if (quien === '') return { ok: false, error: 'Hace falta decir quién revisó (--quien "<nombre>").' };
  if (typeof o.huella !== 'string' || !/^[0-9a-f]{64}$/.test(o.huella)) return { ok: false, error: 'No hay una huella válida del contenido revisado.' };
  try {
    crearPruebasManuales(raiz);
    const l = leerCrudo(raiz);
    if ('aviso' in l) return { ok: false, error: `${l.aviso} No se modifica.` };
    const datos = /** @type {{ casillas: Record<string, any>[] }} */ (l.datos);
    const casillas = [...datos.casillas];
    const cuando = (o.ahora ?? (() => new Date()))().toISOString();
    for (const r of respuestas) {
      const defecto = CASILLAS_POR_DEFECTO.find((c) => c.id === r.id);
      const i = casillas.findIndex((c) => c?.id === r.id);
      if (!defecto && i === -1) return { ok: false, error: `No existe la casilla «${String(r.id).slice(0, 60)}». Las que hay: ${[...new Set([...CASILLAS_POR_DEFECTO.map((c) => c.id), ...datos.casillas.map((c) => String(c?.id))])].join(', ')}.` };
      const { visto: _anterior, ...previa } = i === -1 ? { id: r.id, pregunta: defecto?.pregunta ?? r.id } : casillas[i];
      const nueva = { ...previa, respuesta: r.respuesta, quien, cuando, sha256: o.huella, origen, respuesta_literal: literal, ...(r.visto ? { visto: r.visto } : {}) };
      if (i === -1) casillas.push(nueva); else casillas[i] = nueva;
    }
    escribirArchivo(raiz, rutaDe(raiz), JSON.stringify({ ...datos, casillas }, null, 2) + '\n');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `No se pudo guardar la respuesta: ${e instanceof Error ? e.message : String(e)}` };
  }
}
