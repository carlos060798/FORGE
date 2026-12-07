/**
 * gitlab.js — Adaptador de GitLab (API REST v4) para el puerto de integraciones
 *
 * Cuatro operaciones fijas y ninguna más (ADR-22): leer una incidencia con sus notas, comentar,
 * proponer un cambio (rama nueva `forge/…` + commit + solicitud de fusión en borrador) y comprobar
 * el alcance del token. No hay forma de «llamar a la API» desde fuera de este módulo.
 *
 * Fuente de rutas, permisos y formas: spikes/permisos-minimos.md y spikes/contratos-respuesta.md.
 * Lo que esos documentos marcan «sin confirmar» se resuelve aquí por la vía más conservadora y lleva
 * un comentario `SIN CONFIRMAR`; las pruebas contra una instancia real son opt-in
 * (`FORGE_TEST_INTEGRACIONES=1`, ver tests/integraciones-gitlab.test.js).
 *
 * Seguridad:
 *   - el token solo viaja en la cabecera `PRIVATE-TOKEN`, y solo a través de `http.js`, que ya exige
 *     HTTPS, host de la lista y enmascara el valor en sus errores. Aquí además ningún mensaje propio
 *     lo incluye y, por si algo lo arrastrara, `proteger` lo enmascara antes de que un error salga;
 *   - cada componente de ruta pasa por una expresión regular acotada y luego por `encodeURIComponent`
 *     (el «/» del espacio de nombres viaja como `%2F`);
 *   - el texto de la plataforma es un DATO: se devuelve tal cual y nunca llega a una ruta, a una
 *     orden ni a una decisión del adaptador;
 *   - nunca borra, nunca escribe en una rama que ya existe ni en la base, nunca fusiona ni cierra.
 *
 * Las operaciones son funciones del módulo que reciben el contexto de un proveedor ya construido; la
 * fábrica solo valida las opciones y entrega las cinco entradas del puerto.
 */

import { pedir } from '../http.js';
import { destinoPermitido } from '../config.js';
import { exigirHostAutorizado } from '../hosts.js';
import { motivoRutaVetada } from '../rutas.js';
import { derivarMarcador } from '../marcador.js';
import { leerBaseLocal } from '../pruebas-internas.js';

export const NOMBRE = 'gitlab';
/** Prefijo obligatorio de toda rama que FORGE crea. */
export const PREFIJO_RAMA = 'forge/';
/** Prefijo del título que GitLab documenta para marcar una solicitud como borrador. */
export const PREFIJO_BORRADOR = 'Draft: ';

const MAX_PAGINAS = 5;                     // × 100 notas
const POR_PAGINA = 100;
const MAX_BYTES_RESPUESTA = 1024 * 1024;
const MAX_BYTES_NOTAS = 4 * 1024 * 1024;   // suma de todas las páginas de notas
const MAX_TEXTO_COMENTARIO = 60000;        // caracteres; el límite de GitLab es 1 000 000 (conservador a propósito)
const MAX_DESCRIPCION = 60000;
const MAX_TITULO = 200;
const MAX_ARCHIVOS = 20;
const MAX_BYTES_ARCHIVO = 256 * 1024;
const MAX_BYTES_TOTAL = 1024 * 1024;
const MAX_RUTA_ARCHIVO = 255;

const SEGMENTO = '[A-Za-z0-9_][A-Za-z0-9._-]{0,99}';
/** `grupo/subgrupo/proyecto`: de 2 a 20 segmentos, sin `.` ni `..`. */
const RE_DESTINO = new RegExp(`^${SEGMENTO}(?:/${SEGMENTO}){1,19}$`);
const RE_REFERENCIA = new RegExp(`^(${SEGMENTO}(?:/${SEGMENTO}){1,19})#([1-9][0-9]{0,8})$`);
const RE_MARCADOR = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const RE_RAMA_DESTINO = /^forge\/[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const RE_RAMA_BASE = /^[A-Za-z0-9][A-Za-z0-9._\/-]{0,199}$/;
const RE_AMBITO = /^[a-z][a-z_]{0,39}$/;
const PROHIBIDOS = /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\u3164\u2800\u034F\u115F\u1160\uFFA0\u180E]/u;

/** Ámbitos que necesita cada modo con un token personal (permisos-minimos.md §2.2 y §2.3). */
const AMBITOS_NECESARIOS = Object.freeze({
  solo_lectura: ['read_api'],
  comentar: ['api'],
  proponer: ['api'],
});

export class ErrorGitLab extends Error {
  /**
   * @param {string} codigo  `[a-z_]{1,30}`: es lo único del error que va al evento de auditoría
   * @param {string} mensaje
   * @param {Record<string, string|number>} [extra]  datos no secretos (rama, etapa…)
   */
  constructor(codigo, mensaje, extra = {}) {
    super(mensaje);
    this.name = 'ErrorGitLab';
    this.codigo = codigo;
    Object.assign(this, extra);
  }
}

const estadoComoCodigo = (s) => (s === 401 ? 'no_autorizado' : s === 403 ? 'prohibido' : s === 404 ? 'no_encontrado' : s === 429 ? 'limite' : 'respuesta_http');

/** @param {unknown} v @returns {v is Record<string, any>} */
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Nombre de rama que se puede usar como base: acotado y sin las formas que Git rechaza.
 * @param {unknown} n
 */
function ramaBaseValida(n) {
  return typeof n === 'string' && RE_RAMA_BASE.test(n) && !n.includes('..') && !n.includes('//') && !n.endsWith('/') && !n.endsWith('.') && !n.endsWith('.lock') && !n.includes('/.') && !n.includes('@{');
}

/**
 * Valida la ruta de un archivo propuesto. Devuelve el motivo del rechazo o null.
 * @param {unknown} ruta
 * @returns {string|null}
 */
function motivoRutaInvalida(ruta) {
  // Lista COMÚN con GitHub (R3, R8): CI de las plataformas, .git y sus variantes, nombres de Windows…
  return motivoRutaVetada(ruta);
}

/**
 * @typedef {Object} OpcionesGitLab
 * @property {string} token                   valor del token (lo lee quien llama con `leerToken`); nunca se registra
 * @property {string} [host]                  host de la API sin esquema (ya validado por config.js); HTTPS siempre
 * @property {string[]} destinos              lista cerrada `grupo[/subgrupo]/proyecto`
 * @property {'apagado'|'solo_lectura'|'comentar'|'proponer'} modo  OBLIGATORIO (R4): sin valor por defecto
 * @property {Record<string, string|undefined>} [env]  entorno del que sale FORGE_INTEGRACIONES_HOSTS (por defecto process.env)
 * @property {(o: import('../http.js').OpcionesPedir) => Promise<import('../http.js').RespuestaHttp>} [http]  solo pruebas; por defecto `pedir`
 * @property {import('../auditoria.js').AuditoriaIntegraciones} [auditoria]  OBLIGATORIA para escribir (R5)
 * @property {null|'draft'|'work_in_progress'} [parametroBorrador]  además del prefijo del título, envía este parámetro (por defecto no; ver la prueba opt-in)
 * @property {number} [maxBytes]              tope de cada respuesta
 * @property {number} [timeoutMs]
 * @property {(ms: number) => Promise<void>} [_esperar]  solo pruebas
 */

/**
 * Lo que comparten las operaciones de un proveedor ya construido. No sale de este módulo: el token no es
 * una propiedad del objeto que se entrega.
 *
 * @typedef {Object} ContextoGitLab
 * @property {string} token
 * @property {string[]} destinos
 * @property {OpcionesGitLab['modo']} modo
 * @property {string} host
 * @property {boolean} local                  solo con el interruptor interno de pruebas
 * @property {NonNullable<OpcionesGitLab['http']>} http
 * @property {OpcionesGitLab['auditoria']} auditoria
 * @property {null|'draft'|'work_in_progress'} parametroBorrador
 * @property {number} maxBytes
 * @property {number} [timeoutMs]
 * @property {(ms: number) => Promise<void>} [esperar]
 *
 * @typedef {{ destino: string, base: string, rama: string, archivos: Array<{ ruta: string, contenido: string }>, marca: string, titulo: string, descripcion: string }} PropuestaValidada
 */

// ── Construcción ─────────────────────────────────────────────────────────────────────────────

/** @param {OpcionesGitLab} o */
function exigirOpciones(o) {
  const { token, destinos } = o;
  if (typeof token !== 'string' || token.trim() === '' || /[\u0000-\u001F\u007F]/.test(token)) {
    throw new TypeError('GitLab: falta el token o no es válido (no se muestra su valor)');
  }
  if (!Array.isArray(destinos) || destinos.length === 0 || !destinos.every((d) => typeof d === 'string' && RE_DESTINO.test(d))) {
    throw new TypeError('GitLab: «destinos» debe ser una lista no vacía de grupo[/subgrupo]/proyecto');
  }
  if (!['apagado', 'solo_lectura', 'comentar', 'proponer'].includes(/** @type {string} */ (o.modo))) {
    throw new TypeError('GitLab: modo es obligatorio y debe ser apagado, solo_lectura, comentar o proponer (sin valor por defecto)');
  }
}

/**
 * El host de la configuración debe ser el de defecto o estar en FORGE_INTEGRACIONES_HOSTS (R1);
 * solo el interruptor interno de pruebas admite un servidor local (R12).
 * @param {OpcionesGitLab} o
 * @returns {{ host: string, local: boolean }}
 */
function resolverHost(o) {
  const { env = process.env } = o;
  const base = leerBaseLocal(/** @type {any} */ (o), (m) => new TypeError(`GitLab: ${m}`));
  if (base) return { host: base.host, local: true };
  const pedido = typeof o.host === 'string' ? o.host.toLowerCase() : '';
  if (pedido === '') throw new TypeError('GitLab: falta el host');
  return { host: exigirHostAutorizado('gitlab', pedido, env), local: false };
}

/**
 * @param {OpcionesGitLab} o
 * @returns {ContextoGitLab}
 */
function crearContexto(o) {
  exigirOpciones(o);
  const { host, local } = resolverHost(o);
  return {
    token: o.token,
    destinos: o.destinos,
    modo: o.modo,
    host,
    local,
    http: o.http ?? pedir,
    auditoria: o.auditoria,
    parametroBorrador: o.parametroBorrador ?? null,
    maxBytes: o.maxBytes ?? MAX_BYTES_RESPUESTA,
    timeoutMs: o.timeoutMs,
    esperar: o._esperar,
  };
}

// ── Red ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Ningún error que salga de aquí lleva el token: se enmascara también lo que no viene de http.js.
 * @param {ContextoGitLab} c @param {unknown} e
 */
function proteger(c, e) {
  if (e instanceof ErrorGitLab) {
    if (e.message.includes(c.token)) e.message = e.message.split(c.token).join('[REDACTADO]');
    return e;
  }
  const mensaje = String(/** @type {any} */ (e)?.message ?? e);
  if (mensaje.includes(c.token) || !(e instanceof Error)) {
    return new ErrorGitLab('interno', mensaje.split(c.token).join('[REDACTADO]').slice(0, 300));
  }
  return e;
}

/**
 * @param {ContextoGitLab} c @param {string} metodo @param {string} ruta @param {object} [cuerpo]
 * @returns {Promise<{ estado: number, ok: boolean, cabeceras: Record<string, string>, texto: string }>}
 */
async function llamar(c, metodo, ruta, cuerpo) {
  // R9: el interruptor se mira antes de CADA petición de escritura, no solo al empezar la operación
  if (metodo !== 'GET' && metodo !== 'HEAD') c.auditoria?.comprobarInterruptor?.();
  const { http, host } = c;   // desligado del contexto: quien pide no recibe nada más que la petición
  return http({
    host, ruta, metodo,
    cabeceras: { 'PRIVATE-TOKEN': c.token, accept: 'application/json' },
    cuerpo,
    permitidos: [host],
    maxBytes: c.maxBytes,
    ...(c.timeoutMs ? { timeoutMs: c.timeoutMs } : {}),
    ...(c.esperar ? { _esperar: c.esperar } : {}),
    ...(c.local ? { _permitirLocal: true } : {}),
  });
}

/**
 * JSON de una respuesta; cualquier estado fuera de `esperados` es un error tipado SIN el cuerpo.
 * @param {Awaited<ReturnType<typeof llamar>>} r @param {number[]} esperados @param {string} que
 */
function json(r, esperados, que) {
  if (!esperados.includes(r.estado)) {
    throw new ErrorGitLab(estadoComoCodigo(r.estado), `GitLab respondió ${r.estado} al ${que}`);
  }
  try { return JSON.parse(r.texto); } catch {
    throw new ErrorGitLab('forma', `GitLab devolvió algo que no es JSON al ${que}`);
  }
}

/** @param {string} destino */
const rutaProyecto = (destino) => `/api/v4/projects/${encodeURIComponent(destino)}`;

/** URL informativa: solo si es del mismo host y esquema; nunca se sigue. @param {ContextoGitLab} c @param {unknown} v */
function urlPropia(c, v) {
  if (typeof v !== 'string' || v.length > 2048) return undefined;
  try {
    const u = new URL(v);
    if (u.protocol === (c.local ? 'http:' : 'https:') && u.host.toLowerCase() === c.host && !u.username && !u.password) return u.href;
  } catch { /* no es URL */ }
  return undefined;
}

// ── Validación de entradas (antes de cualquier petición) ─────────────────────────────────────

/**
 * Como `destinoPermitido`, pero con la lista de este adaptador (igualdad exacta, sin mayúsculas).
 * @param {ContextoGitLab} c @param {unknown} destino
 */
function exigirDestino(c, destino) {
  const lista = { nombre: /** @type {'gitlab'} */ ('gitlab'), modo: /** @type {'solo_lectura'} */ ('solo_lectura'), host: c.host, destinos: c.destinos };
  if (typeof destino !== 'string' || !RE_DESTINO.test(destino) || !destinoPermitido(lista, destino)) {
    throw new ErrorGitLab('destino', 'El destino no está en la lista de destinos permitidos de GitLab');
  }
}

/** El destino tal como figura en la lista (mayúsculas de la configuración). @param {ContextoGitLab} c @param {string} destino */
function nombreCanonico(c, destino) {
  return c.destinos.find((d) => d.toLowerCase() === destino.toLowerCase()) ?? destino;
}

/** @param {ContextoGitLab} c @param {unknown} referencia */
function leerReferencia(c, referencia) {
  const m = typeof referencia === 'string' ? RE_REFERENCIA.exec(referencia) : null;
  if (!m || /** @type {string} */ (referencia).length > 300) {
    throw new ErrorGitLab('referencia', 'La referencia debe ser grupo[/subgrupo]/proyecto#N');
  }
  const destino = m[1];
  exigirDestino(c, destino);
  return { destino: nombreCanonico(c, destino), iid: Number(m[2]) };
}

/** @param {ContextoGitLab} c @param {string} minimo */
function exigirModo(c, minimo) {
  const orden = ['apagado', 'solo_lectura', 'comentar', 'proponer'];
  if (c.modo === 'apagado') throw new ErrorGitLab('modo', 'La integración con GitLab está apagada');
  if (orden.indexOf(c.modo) < orden.indexOf(minimo)) {
    throw new ErrorGitLab('modo', `La operación pide el modo «${minimo}» y GitLab está en «${c.modo}»`);
  }
}

/** R5: escribir sin auditoría (interruptor, tope y registro) no es posible: fallo cerrado. @param {ContextoGitLab} c */
function exigirAuditoria(c) {
  if (!c.auditoria || typeof c.auditoria.ejecutar !== 'function') {
    throw new ErrorGitLab('auditoria_obligatoria', 'Escribir en GitLab exige una auditoría (interruptor, tope y registro); no hay ninguna');
  }
}

/** @param {unknown} id */
function marcadorOculto(id) {
  if (typeof id !== 'string' || !RE_MARCADOR.test(id)) {
    throw new ErrorGitLab('marcador', 'El marcador de idempotencia es obligatorio y debe ser [A-Za-z0-9_.:-], de hasta 64 caracteres');
  }
  return `<!-- forge:${id} -->`;
}

/** @template T @param {ContextoGitLab} c @param {string} operacion @param {string} destino @param {() => Promise<T>} accion @returns {Promise<T>} */
async function auditada(c, operacion, destino, accion) {
  try {
    if (!c.auditoria) return await accion();
    return await c.auditoria.ejecutar({ proveedor: NOMBRE, operacion, destino, accion });
  } catch (e) {
    throw proteger(c, e);
  }
}

// ── Notas (paginadas, con tope) ──────────────────────────────────────────────────────────────

/** Las notas de una página que escribieron personas; cualquier forma inesperada es un error. @param {unknown[]} lista */
function notasDePersonas(lista) {
  const salida = [];
  for (const n of lista) {
    if (!esObjeto(n) || (n.system !== undefined && typeof n.system !== 'boolean') || (n.system !== true && typeof n.body !== 'string')) {
      throw new ErrorGitLab('forma', 'GitLab devolvió una nota con una forma inesperada');
    }
    if (n.system !== true) salida.push(n);          // las de sistema («closed», «changed title»…) no cuentan
  }
  return salida;
}

/**
 * @param {ContextoGitLab} c @param {string} destino @param {number} iid
 * @returns {Promise<{ notas: any[], completo: boolean }>}  solo notas de personas; `completo` false si se cortó por el tope
 */
async function traerNotas(c, destino, iid) {
  /** @type {any[]} */
  let notas = [];
  let bytes = 0;
  let pagina = 1;
  for (;;) {
    const ruta = `${rutaProyecto(destino)}/issues/${iid}/notes?sort=asc&order_by=created_at&per_page=${POR_PAGINA}&page=${pagina}`;
    const r = await llamar(c, 'GET', ruta);
    const lista = json(r, [200], 'leer las notas');
    if (!Array.isArray(lista)) throw new ErrorGitLab('forma', 'GitLab devolvió las notas con una forma inesperada (no es una lista)');
    bytes += Buffer.byteLength(r.texto, 'utf8');
    notas = notas.concat(notasDePersonas(lista));
    const siguiente = r.cabeceras['x-next-page'] ?? '';
    if (siguiente === '' || lista.length === 0) return { notas, completo: true };
    // Solo se sigue la página inmediatamente posterior: nada que el servidor pueda reorientar
    if (siguiente !== String(pagina + 1)) throw new ErrorGitLab('forma', 'GitLab devolvió una paginación inesperada');
    if (pagina >= MAX_PAGINAS || bytes >= MAX_BYTES_NOTAS) return { notas, completo: false };
    pagina++;
  }
}

// ── leerElemento ─────────────────────────────────────────────────────────────────────────────

/** @param {unknown} inc @param {number} iid @returns {Record<string, any>} */
function exigirIncidencia(inc, iid) {
  if (!esObjeto(inc) || inc.iid !== iid || typeof inc.title !== 'string'
    || !(typeof inc.description === 'string' || inc.description === null || inc.description === undefined)
    || !(inc.labels === undefined || (Array.isArray(inc.labels) && inc.labels.every((e) => typeof e === 'string')))) {
    throw new ErrorGitLab('forma', 'GitLab devolvió la incidencia con una forma inesperada');
  }
  return inc;
}

/**
 * @param {ContextoGitLab} c
 * @param {string} referencia  `grupo/subgrupo/proyecto#N`
 * @returns {Promise<import('../puerto.js').ElementoDeTrabajo>}
 */
async function leerElementoDe(c, referencia) {
  exigirModo(c, 'solo_lectura');
  const { destino, iid } = leerReferencia(c, referencia);
  return auditada(c, 'leer_elemento', destino, async () => {
    const ri = await llamar(c, 'GET', `${rutaProyecto(destino)}/issues/${iid}`);
    const inc = exigirIncidencia(json(ri, [200], 'leer la incidencia'), iid);
    const { notas } = await traerNotas(c, destino, iid);   // si el tope corta, se devuelven las más antiguas
    const url = urlPropia(c, inc.web_url);
    return {
      proveedor: NOMBRE,
      destino,
      referencia: `${destino}#${iid}`,
      titulo: inc.title,
      cuerpo: inc.description ?? '',
      etiquetas: [...(inc.labels ?? [])],
      comentarios: notas.map((n) => ({ autor: typeof n.author?.username === 'string' ? n.author.username : '', cuerpo: n.body })),
      ...(url ? { url } : {}),
    };
  });
}

// ── comentar ─────────────────────────────────────────────────────────────────────────────────

/** @param {ContextoGitLab} c @param {unknown} texto */
function exigirTextoDeComentario(c, texto) {
  if (typeof texto !== 'string' || texto.trim() === '' || texto.length > MAX_TEXTO_COMENTARIO || /\u0000/.test(texto)) {
    throw new ErrorGitLab('texto', `El comentario debe ser texto no vacío de hasta ${MAX_TEXTO_COMENTARIO} caracteres`);
  }
  if (/<!--\s*forge:/i.test(texto)) throw new ErrorGitLab('texto', 'El comentario no puede traer marcadores propios de Fragua');
  if (texto.includes(c.token)) throw new ErrorGitLab('texto', 'El comentario contiene el valor del token; no se publica');
}

/**
 * Usuario propio (dueño del token), en minúsculas, o null si no se puede comprobar. R7.
 * @param {ContextoGitLab} c
 * @returns {Promise<string|null>}
 */
async function cuentaPropia(c) {
  try {
    const r = await llamar(c, 'GET', '/api/v4/user');
    if (r.estado !== 200) return null;
    const v = JSON.parse(r.texto);
    return esObjeto(v) && typeof v.username === 'string' && v.username !== '' ? v.username.toLowerCase() : null;
  } catch { return null; }
}

/**
 * Búsqueda previa (R7): solo vale la nota que escribió la cuenta del propio token. Si el marcador está en una
 * nota ajena (o no se sabe de quién es), se sigue con un marcador derivado: quien copia el marcador solo puede
 * provocar una publicación adicional, no suprimirla.
 * @param {any[]} notas @param {string|null} yo @param {string} marcador
 * @returns {{ previa: any, libre?: undefined } | { previa?: undefined, libre: string }}  la nota ya publicada o la marca que usar
 */
function buscarPublicada(notas, yo, marcador) {
  let m = marcador;
  for (let i = 0; i <= notas.length; i++) {
    const etiqueta = marcadorOculto(m);
    const halladas = notas.filter((n) => n.body.includes(etiqueta));
    const previa = yo === null ? undefined : halladas.find((n) => typeof n.author?.username === 'string' && n.author.username.toLowerCase() === yo);
    if (previa) return { previa };
    if (halladas.length === 0) break;
    m = derivarMarcador(m);
  }
  return { libre: marcadorOculto(m) };
}

/** @param {ContextoGitLab} c @param {string} destino @param {number} iid @param {string} cuerpo */
async function publicarNota(c, destino, iid, cuerpo) {
  const r = await llamar(c, 'POST', `${rutaProyecto(destino)}/issues/${iid}/notes`, { body: cuerpo });
  const nota = json(r, [200, 201], 'publicar el comentario');
  // SIN CONFIRMAR: la página de notas no trae ejemplo de respuesta de creación; se exige solo `id`.
  if (!esObjeto(nota) || !(Number.isSafeInteger(nota.id) || typeof nota.id === 'string')) {
    throw new ErrorGitLab('forma', 'GitLab devolvió la nota creada con una forma inesperada');
  }
  return { id: String(nota.id), yaExistia: false };
}

/**
 * @param {ContextoGitLab} c
 * @param {string} referencia
 * @param {string} texto
 * @param {{ marcador: string }} opciones
 * @returns {Promise<import('../puerto.js').ResultadoDePublicacion & { yaExistia: boolean }>}
 */
async function comentarEn(c, referencia, texto, opciones) {
  exigirModo(c, 'comentar');
  exigirAuditoria(c);
  const { destino, iid } = leerReferencia(c, referencia);
  marcadorOculto(opciones?.marcador);
  exigirTextoDeComentario(c, texto);
  return auditada(c, 'comentar', destino, async () => {
    const yo = await cuentaPropia(c);
    const { notas, completo } = await traerNotas(c, destino, iid);
    const hallado = buscarPublicada(notas, yo, opciones.marcador);
    if (hallado.previa) return { id: String(hallado.previa.id), yaExistia: true };
    if (!completo) {
      throw new ErrorGitLab('tope_paginas', 'La incidencia tiene más notas de las que se pueden revisar; no se publica para no arriesgar un duplicado');
    }
    return publicarNota(c, destino, iid, `${texto}\n\n${hallado.libre}`);
  });
}

// ── proponerCambio: validación ───────────────────────────────────────────────────────────────

/** @param {unknown} titulo */
function tituloDeBorrador(titulo) {
  if (typeof titulo !== 'string' || PROHIBIDOS.test(titulo) || titulo.trim() === '') {
    throw new ErrorGitLab('titulo', 'El título debe ser una línea de texto sin caracteres de control');
  }
  // Se quita un prefijo de borrador que ya trajera, para no duplicarlo ni dejar variantes
  const limpio = titulo.trim().replace(/^(?:(?:draft|wip)\s*:\s*|\[(?:draft|wip)\]\s*|\((?:draft|wip)\)\s*)+/i, '').trim();
  if (limpio === '' || limpio.length > MAX_TITULO) throw new ErrorGitLab('titulo', `El título debe tener entre 1 y ${MAX_TITULO} caracteres`);
  return limpio;
}

/**
 * @param {unknown} archivos
 * @returns {Array<{ ruta: string, contenido: string }>}
 */
function validarArchivos(archivos) {
  if (!Array.isArray(archivos) || archivos.length === 0) throw new ErrorGitLab('archivos', 'Hace falta al menos un archivo');
  if (archivos.length > MAX_ARCHIVOS) throw new ErrorGitLab('archivos', `Como máximo ${MAX_ARCHIVOS} archivos por propuesta`);
  const vistas = new Set();
  let total = 0;
  return archivos.map((a, i) => {
    if (!esObjeto(a) || typeof a.contenido !== 'string') throw new ErrorGitLab('archivos', `El archivo ${i + 1} no tiene la forma { ruta, contenido }`);
    const motivo = motivoRutaInvalida(a.ruta);
    if (motivo) throw new ErrorGitLab('ruta', `Ruta no permitida en el archivo ${i + 1}: ${motivo}`);
    const clave = a.ruta.toLowerCase();
    if (vistas.has(clave)) throw new ErrorGitLab('ruta', `Ruta repetida en el archivo ${i + 1}`);
    vistas.add(clave);
    const bytes = Buffer.byteLength(a.contenido, 'utf8');
    if (bytes > MAX_BYTES_ARCHIVO || (total += bytes) > MAX_BYTES_TOTAL) throw new ErrorGitLab('tamano', 'La propuesta supera el tope de tamaño de archivos');
    if (/\u0000/.test(a.contenido)) throw new ErrorGitLab('archivos', `El archivo ${i + 1} contiene un byte nulo (no es texto)`);
    return { ruta: a.ruta, contenido: a.contenido };
  });
}

/** @param {unknown} rama */
function exigirRamaNueva(rama) {
  if (typeof rama !== 'string' || !rama.startsWith(PREFIJO_RAMA)) {
    throw new ErrorGitLab('rama', `La rama debe empezar por «${PREFIJO_RAMA}»; Fragua no escribe en otras`);
  }
  if (!RE_RAMA_DESTINO.test(rama)) throw new ErrorGitLab('rama', 'El nombre de la rama no es válido (forge/ + letras, dígitos, «-» y «_»)');
}

/** @param {unknown} descripcion @returns {string} */
function exigirDescripcion(descripcion) {
  const d = descripcion === undefined ? '' : descripcion;
  if (typeof d !== 'string' || d.length > MAX_DESCRIPCION || /\u0000/.test(d) || /<!--\s*forge:/i.test(d)) {
    throw new ErrorGitLab('texto', `La descripción debe ser texto de hasta ${MAX_DESCRIPCION} caracteres y sin marcadores propios`);
  }
  return d;
}

/**
 * Todo lo que se comprueba antes de la primera petición, en orden.
 * @param {ContextoGitLab} c @param {unknown} propuesta
 * @returns {PropuestaValidada}
 */
function validarPropuesta(c, propuesta) {
  const d = esObjeto(propuesta) ? propuesta : /** @type {any} */ ({});
  exigirDestino(c, d.destino);
  const destino = nombreCanonico(c, d.destino);
  if (!ramaBaseValida(d.base)) throw new ErrorGitLab('base', 'El nombre de la rama base no es válido');
  exigirRamaNueva(d.rama);
  const archivos = validarArchivos(d.archivos);
  const marca = marcadorOculto(d.marcador);
  const titulo = tituloDeBorrador(d.titulo);
  const descripcion = exigirDescripcion(d.descripcion);
  if (descripcion.includes(c.token) || titulo.includes(c.token) || archivos.some((a) => a.contenido.includes(c.token))) {
    throw new ErrorGitLab('texto', 'La propuesta contiene el valor del token; no se publica');
  }
  return { destino, base: /** @type {string} */ (d.base), rama: /** @type {string} */ (d.rama), archivos, marca, titulo, descripcion };
}

// ── proponerCambio: lecturas previas ─────────────────────────────────────────────────────────

/** @param {ContextoGitLab} c @param {string} proy */
async function exigirProyectoActivo(c, proy) {
  const rp = json(await llamar(c, 'GET', proy), [200], 'leer el proyecto');
  if (!esObjeto(rp) || typeof rp.archived !== 'boolean' && rp.archived !== undefined) throw new ErrorGitLab('forma', 'GitLab devolvió el proyecto con una forma inesperada');
  if (rp.archived === true) throw new ErrorGitLab('proyecto_archivado', 'El proyecto está archivado; no se propone nada');
}

/** La base existe y la rama nueva no. @param {ContextoGitLab} c @param {string} proy @param {PropuestaValidada} p */
async function exigirRamas(c, proy, p) {
  const rb = await llamar(c, 'GET', `${proy}/repository/branches/${encodeURIComponent(p.base)}`);
  if (rb.estado === 404) throw new ErrorGitLab('base_inexistente', 'La rama base no existe en el proyecto');
  const jb = json(rb, [200], 'leer la rama base');
  if (!esObjeto(jb) || jb.name !== p.base) throw new ErrorGitLab('forma', 'GitLab devolvió la rama base con una forma inesperada');

  const rr = await llamar(c, 'GET', `${proy}/repository/branches/${encodeURIComponent(p.rama)}`);
  if (rr.estado === 200) {
    throw new ErrorGitLab('rama_existe', `La rama ${p.rama} ya existe en ${p.destino}; no se toca. Si es de un intento anterior, revísala o bórrala a mano y usa otro nombre`, { rama: p.rama });
  }
  if (rr.estado !== 404) throw new ErrorGitLab(estadoComoCodigo(rr.estado), `GitLab respondió ${rr.estado} al comprobar la rama nueva`);
}

/**
 * Create o update según el archivo exista en la base. SIN CONFIRMAR: HEAD sobre /repository/files/:ruta no se
 * leyó en el spike; si una instancia lo rechazara, la propuesta falla aquí, antes de crear nada.
 * @param {ContextoGitLab} c @param {string} proy @param {PropuestaValidada} p
 * @returns {Promise<Array<{ action: 'create'|'update', file_path: string, content: string }>>}
 */
async function prepararAcciones(c, proy, p) {
  /** @type {Array<{ action: 'create'|'update', file_path: string, content: string }>} */
  const acciones = [];
  for (const a of p.archivos) {
    const rf = await llamar(c, 'HEAD', `${proy}/repository/files/${encodeURIComponent(a.ruta)}?ref=${encodeURIComponent(p.base)}`);
    if (rf.estado !== 200 && rf.estado !== 404) throw new ErrorGitLab(estadoComoCodigo(rf.estado), `GitLab respondió ${rf.estado} al comprobar un archivo`);
    acciones.push({ action: rf.estado === 200 ? 'update' : 'create', file_path: a.ruta, content: a.contenido });
  }
  return acciones;
}

// ── proponerCambio: escrituras ───────────────────────────────────────────────────────────────

/** @param {ContextoGitLab} c @param {string} proy @param {PropuestaValidada} p */
async function crearRama(c, proy, p) {
  const rc = await llamar(c, 'POST', `${proy}/repository/branches`, { branch: p.rama, ref: p.base });
  if (rc.estado === 400 || rc.estado === 409) {
    // Carrera: alguien la creó entre la lectura y la escritura. No se escribe en ella
    throw new ErrorGitLab('rama_existe', `La rama ${p.rama} ya existe en ${p.destino}; no se toca`, { rama: p.rama });
  }
  const jr = json(rc, [201], 'crear la rama');
  if (!esObjeto(jr) || jr.name !== p.rama) throw new ErrorGitLab('forma', 'GitLab devolvió la rama creada con una forma inesperada');
}

/**
 * Un paso posterior a la creación de la rama: si falla, la rama no se borra y el error la nombra.
 * @template T @param {PropuestaValidada} p @param {string} etapa @param {() => Promise<T>} paso @returns {Promise<T>}
 */
async function conRamaCreada(p, etapa, paso) {
  try {
    return await paso();
  } catch (e) {
    const x = /** @type {any} */ (e);
    throw new ErrorGitLab('parcial',
      `La rama ${p.rama} se creó en ${p.destino} pero falló ${etapa} (${String(x?.codigo ?? 'error')}: ${String(x?.message ?? '').slice(0, 120)}). No se borra: revísala o bórrala a mano`,
      { rama: p.rama, etapa });
  }
}

/** @param {ContextoGitLab} c @param {string} proy @param {PropuestaValidada} p @param {object[]} acciones */
async function crearCommit(c, proy, p, acciones) {
  const rcm = await llamar(c, 'POST', `${proy}/repository/commits`, {
    branch: p.rama,
    commit_message: `${p.titulo}\n\nPropuesta generada por FORGE.`,
    actions: acciones,
  });
  const jc = json(rcm, [201], 'crear el commit');
  if (!esObjeto(jc) || typeof jc.id !== 'string') throw new ErrorGitLab('forma', 'GitLab devolvió el commit con una forma inesperada');
}

/**
 * @param {ContextoGitLab} c @param {string} proy @param {PropuestaValidada} p
 * @returns {Promise<Record<string, any>>}
 */
async function abrirSolicitud(c, proy, p) {
  // El título lleva SIEMPRE el prefijo `Draft: `. SIN CONFIRMAR: si la API también acepta `draft`/
  // `work_in_progress` al crear; solo se envía si `parametroBorrador` lo pide (prueba opt-in).
  const rm = await llamar(c, 'POST', `${proy}/merge_requests`, {
    source_branch: p.rama,
    target_branch: p.base,
    title: `${PREFIJO_BORRADOR}${p.titulo}`,
    description: `${p.descripcion}${p.descripcion ? '\n\n' : ''}${p.marca}`,
    remove_source_branch: false,
    squash: false,
    ...(c.parametroBorrador ? { [c.parametroBorrador]: true } : {}),
  });
  const mr = json(rm, [201], 'abrir la solicitud de fusión');
  if (!esObjeto(mr) || !Number.isSafeInteger(mr.iid) || typeof mr.title !== 'string') {
    throw new ErrorGitLab('forma', 'GitLab devolvió la solicitud con una forma inesperada');
  }
  return mr;
}

/** Solo se afirma que es borrador si GitLab lo dice. @param {ContextoGitLab} c @param {PropuestaValidada} p @param {Record<string, any>} mr */
function resultadoDeSolicitud(c, p, mr) {
  if (!(mr.draft === true || mr.work_in_progress === true)) {
    throw new ErrorGitLab('no_borrador',
      `La solicitud !${mr.iid} de ${p.destino} se creó pero GitLab no la marcó como borrador. No se fusiona nada; ciérrala o márcala a mano`,
      { rama: p.rama, etapa: 'borrador' });
  }
  const url = urlPropia(c, mr.web_url);
  return { id: String(mr.iid), ...(url ? { url } : {}), borrador: true, rama: p.rama, yaExistia: false };
}

/**
 * @param {ContextoGitLab} c
 * @param {{ destino: string, base: string, rama: string, archivos: Array<{ ruta: string, contenido: string }>, titulo: string, descripcion?: string, marcador: string }} propuesta
 * @returns {Promise<import('../puerto.js').ResultadoDePublicacion & { rama: string, yaExistia: boolean }>}
 */
async function proponerCambioEn(c, propuesta) {
  exigirModo(c, 'proponer');
  exigirAuditoria(c);
  const p = validarPropuesta(c, propuesta);
  return auditada(c, 'proponer_cambio', p.destino, async () => {
    const proy = rutaProyecto(p.destino);

    // 1. Solo lecturas: si algo no cuadra, no se deja nada a medias
    await exigirProyectoActivo(c, proy);
    await exigirRamas(c, proy, p);
    const acciones = await prepararAcciones(c, proy, p);

    // 2. Escrituras. Desde que la rama existe, un fallo la deja: se informa, no se borra
    await crearRama(c, proy, p);
    await conRamaCreada(p, 'el commit', () => crearCommit(c, proy, p, acciones));
    const mr = await conRamaCreada(p, 'la solicitud de fusión', () => abrirSolicitud(c, proy, p));
    return resultadoDeSolicitud(c, p, mr);
  });
}

// ── comprobarAlcance ─────────────────────────────────────────────────────────────────────────

/** @param {ContextoGitLab} c @param {unknown} t */
function juzgarAlcance(c, t) {
  if (!esObjeto(t) || !Array.isArray(t.scopes) || !t.scopes.every((s) => typeof s === 'string' && RE_AMBITO.test(s))) {
    throw new ErrorGitLab('forma', 'GitLab devolvió los ámbitos del token con una forma inesperada');
  }
  /** @type {string[]} */
  const ambitos = [...new Set(/** @type {string[]} */ (t.scopes))].sort();
  const necesarios = AMBITOS_NECESARIOS[c.modo] ?? [];
  return {
    estado: /** @type {const} */ ('comprobado'),
    ambitos,
    // «exceso»: tiene algún ámbito que el modo no necesita
    exceso: ambitos.some((a) => !necesarios.includes(a)),
    // «suficiente»: tiene lo que el modo pide (`api` también cubre lectura)
    suficiente: necesarios.every((n) => ambitos.includes(n)) || (c.modo === 'solo_lectura' && ambitos.includes('api')),
  };
}

/**
 * @param {ContextoGitLab} c
 * @returns {Promise<{ estado: 'comprobado', ambitos: string[], exceso: boolean, suficiente: boolean } | { estado: 'no_comprobable', motivo: string }>}
 */
async function comprobarAlcanceDe(c) {
  exigirModo(c, 'solo_lectura');
  return auditada(c, 'comprobar_alcance', 'gitlab', async () => {
    const r = await llamar(c, 'GET', '/api/v4/personal_access_tokens/self');
    // 401/404: token de proyecto o de grupo (no hay `self` para ellos: sin confirmar) o token no válido
    if (r.estado === 401 || r.estado === 404) {
      return {
        estado: /** @type {const} */ ('no_comprobable'),
        motivo: `GitLab respondió ${r.estado}: no es un token personal o no admite esta consulta (token de proyecto, de grupo, o no válido); el alcance no se puede comprobar`,
      };
    }
    return juzgarAlcance(c, json(r, [200], 'comprobar el alcance del token'));
  });
}

// ── Fábrica ──────────────────────────────────────────────────────────────────────────────────

/**
 * @param {OpcionesGitLab} opciones
 */
export function crearProveedorGitLab(opciones) {
  const c = crearContexto(opciones && typeof opciones === 'object' ? opciones : /** @type {OpcionesGitLab} */ ({}));
  return Object.freeze({
    nombre: NOMBRE,
    /** @param {string} referencia */
    leerElemento: (referencia) => leerElementoDe(c, referencia),
    /** @param {string} referencia @param {string} texto @param {{ marcador: string }} publicacion */
    comentar: (referencia, texto, publicacion) => comentarEn(c, referencia, texto, publicacion),
    /** @param {Parameters<typeof proponerCambioEn>[1]} propuesta */
    proponerCambio: (propuesta) => proponerCambioEn(c, propuesta),
    comprobarAlcance: () => comprobarAlcanceDe(c),
  });
}
