/**
 * github-historias.js — Las historias de una especificación como incidencias de GitHub (ADR-73)
 *
 * Dos operaciones fijas, aparte del puerto común:
 *
 *   compararHistorias(destino, historias)  solo lee: cuáles faltan, cuáles existen y en qué difieren
 *   crearHistorias(destino, historias)     crea las que faltan; nunca modifica, cierra ni borra
 *
 * Sin duplicar: antes de crear se revisan TODAS las incidencias del repositorio, abiertas y cerradas. Una
 * historia existe si una incidencia de la cuenta del token, o de un propietario, miembro o colaborador,
 * tiene su marca en una línea propia. La marca puesta por alguien ajeno no cuenta (no puede impedir que se
 * cree la incidencia) y se informa. Si no se pueden revisar todas, o no se sabe de quién es el token, no
 * se crea ninguna. No usa la búsqueda de GitHub: su índice llega con retraso.
 *
 * Las reglas de red, token, destinos, modo y auditoría son las de `github.js`.
 */

import { pedir as pedirHttp } from '../http.js';
import { MAX_HISTORIAS } from '../historias.js';
import { MODOS } from '../puerto.js';
import { ErrorGitHub, PROVEEDOR, crearProveedorGitHub, errorDeEstadoGitHub, resolverBase } from './github.js';

export const MAX_PAGINAS_INCIDENCIAS = 50;                 // 5 000 incidencias y solicitudes de cambio
export const MAX_BYTES_PAGINA = 8 * 1024 * 1024;           // por respuesta (lo corta http.js)
export const MAX_BYTES_INCIDENCIAS = 64 * 1024 * 1024;     // suma de todas las páginas
const POR_PAGINA = 100;
const VERSION_API = '2022-11-28';
const EQUIPO = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const MARCADOR = /^historia:[A-Za-z0-9._-]{1,100}\/HU-\d{1,6}$/;
const NO_IMPRIMIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/**
 * @typedef {import('../historias.js').Historia} Historia
 * @typedef {{ numero: number, titulo: string, cuerpo: string, autor: string, asociacion: string }} Incidencia
 * @typedef {{ id: string, titulo: string, estado: 'falta'|'igual'|'distinta', numero?: number, url?: string,
 *             diferencias: string[], repetidas: number[] }} Comparada
 * @typedef {{ historias: Comparada[], ajenas: { id: string, numeros: number[] }[], completo: boolean }} Comparacion
 * @typedef {{ id: string, numero: number, url: string }} Publicada
 * @typedef {{ id: string, url?: string, creadas: Publicada[], yaExistian: Publicada[], yaExistia: boolean }} Creacion
 * @typedef {{ owner: string, repo: string, destino: string }} Destino
 * @typedef {{ opciones: any, secreto: string, base: { host: string, local: boolean }, permitidos: Set<string> }} Contexto
 */

/** @param {Contexto} c @param {string} codigo @param {string} mensaje @param {{ estado?: number }} [extra] */
function fallo(c, codigo, mensaje, extra) {
  return new ErrorGitHub(codigo, mensaje.split(c.secreto).join('[REDACTADO]').replace(/[\p{Cc}]/gu, ' ').slice(0, 600), extra);
}

/** @param {Contexto} c @param {'solo_lectura'|'proponer'} minimo */
function exigirModo(c, minimo) {
  const { modo } = c.opciones;
  if (modo === 'apagado') throw fallo(c, 'modo', 'la integración con GitHub está apagada');
  if (MODOS.indexOf(modo) < MODOS.indexOf(minimo)) throw fallo(c, 'modo', `la operación pide el modo «${minimo}» y GitHub está en «${modo}»`);
}

/** @param {Contexto} c @param {unknown} destino @returns {Destino} */
function validarDestino(c, destino) {
  const texto = typeof destino === 'string' ? destino : '';
  // La lista cerrada ya la validó github.js: estar en ella garantiza la forma owner/repo
  if (!c.permitidos.has(texto.toLowerCase())) throw fallo(c, 'destino_no_permitido', 'el destino no está en la lista de destinos permitidos');
  const [owner, repo] = texto.split('/');
  return { owner, repo, destino: texto };
}

/** @param {any} h */
const historiaValida = (h) => h !== null && typeof h === 'object'
  && typeof h.id === 'string' && typeof h.marcador === 'string' && MARCADOR.test(h.marcador) && h.marcador.endsWith(`/${h.id}`)
  && typeof h.titulo === 'string' && h.titulo.trim() !== '' && h.titulo.length <= 256 && !NO_IMPRIMIBLE.test(h.titulo)
  && typeof h.cuerpo === 'string' && h.cuerpo.endsWith(`<!-- forge:${h.marcador} -->`);

/** @param {Contexto} c @param {unknown} historias @returns {Historia[]} */
function validarHistorias(c, historias) {
  if (!Array.isArray(historias) || historias.length > MAX_HISTORIAS || !historias.every(historiaValida)
    || new Set(historias.map((h) => h.marcador)).size !== historias.length) {
    throw fallo(c, 'historias_no_validas', `las historias no tienen la forma esperada (como mucho ${MAX_HISTORIAS}, sin repetir)`);
  }
  return historias;
}

/** @param {Contexto} c @param {'GET'|'POST'} metodo @param {string} ruta @param {object} [cuerpo] */
async function peticion(c, metodo, ruta, cuerpo) {
  // El interruptor se mira antes de CADA escritura: apagar detiene también lo que queda de la tanda
  if (metodo !== 'GET') c.opciones.auditoria?.comprobarInterruptor?.();
  return (c.opciones.http ?? pedirHttp)({
    host: c.base.host,
    ruta,
    metodo,
    cabeceras: { authorization: `Bearer ${c.secreto}`, accept: 'application/vnd.github+json', 'x-github-api-version': VERSION_API },
    ...(cuerpo !== undefined ? { cuerpo } : {}),
    permitidos: [c.base.host],
    maxBytes: MAX_BYTES_PAGINA,
    _permitirLocal: c.base.local,
  });
}

/** @param {Contexto} c @param {string} texto @param {string} que */
function enJson(c, texto, que) {
  try { return JSON.parse(texto); } catch { throw fallo(c, 'respuesta_invalida', `la respuesta de GitHub al ${que} no es JSON válido`); }
}

const invalida = (/** @type {Contexto} */ c, /** @type {string} */ que) => fallo(c, 'respuesta_invalida', `la respuesta de GitHub al ${que} no tiene la forma esperada`);

/** Cuenta del token, en minúsculas, o `null` si no se puede saber. @param {Contexto} c @returns {Promise<string|null>} */
async function cuentaPropia(c) {
  try {
    const r = await peticion(c, 'GET', '/user');
    const login = r.ok ? JSON.parse(r.texto)?.login : null;
    return typeof login === 'string' && login !== '' ? login.toLowerCase() : null;
  } catch { return null; }
}

/** @param {Contexto} c @param {any} v @param {string} que @returns {Incidencia} */
function incidenciaDe(c, v, que) {
  if (!Number.isSafeInteger(v?.number) || v.number < 1 || typeof v.title !== 'string') throw invalida(c, que);
  if (v.body !== null && v.body !== undefined && typeof v.body !== 'string') throw invalida(c, que);
  return {
    numero: v.number,
    titulo: v.title,
    cuerpo: v.body ?? '',
    autor: typeof v.user?.login === 'string' ? v.user.login.toLowerCase() : '',
    asociacion: typeof v.author_association === 'string' ? v.author_association : '',
  };
}

/**
 * Todas las incidencias, de la más antigua a la más nueva, sin las solicitudes de cambio. Pagina por
 * número de página: jamás sigue el enlace de la respuesta.
 * @param {Contexto} c @param {Destino} d @returns {Promise<{ incidencias: Incidencia[], completo: boolean }>}
 */
async function listarIncidencias(c, d) {
  const que = 'listar las incidencias';
  /** @type {Incidencia[]} */
  const incidencias = [];
  let bytes = 0;
  const base = `/repos/${encodeURIComponent(d.owner)}/${encodeURIComponent(d.repo)}/issues?state=all&sort=created&direction=asc&per_page=${POR_PAGINA}`;
  for (let pagina = 1; pagina <= MAX_PAGINAS_INCIDENCIAS; pagina++) {
    const r = await peticion(c, 'GET', `${base}&page=${pagina}`);
    if (!r.ok) throw errorDeEstadoGitHub(r, que, (codigo, mensaje, extra) => fallo(c, codigo, mensaje, extra));
    bytes += Buffer.byteLength(r.texto, 'utf8');
    if (bytes > MAX_BYTES_INCIDENCIAS) return { incidencias, completo: false };
    const v = enJson(c, r.texto, que);
    if (!Array.isArray(v)) throw invalida(c, que);
    for (const x of v) if (!x?.pull_request) incidencias.push(incidenciaDe(c, x, que));
    if (v.length < POR_PAGINA) return { incidencias, completo: true };
  }
  return { incidencias, completo: false };
}

const urlDe = (/** @type {Destino} */ d, /** @type {number} */ numero) => `https://github.com/${d.owner}/${d.repo}/issues/${numero}`;
const normal = (/** @type {string} */ t) => t.replace(/\r\n?/g, '\n').trimEnd();

/** @param {Destino} d @param {Historia} h @param {Incidencia[]} propias @returns {Comparada} */
function compararUna(d, h, propias) {
  if (propias.length === 0) return { id: h.id, titulo: h.titulo, estado: 'falta', diferencias: [], repetidas: [] };
  const [primera, ...resto] = propias;
  const diferencias = [
    ...(primera.titulo === h.titulo ? [] : ['título']),
    ...(normal(primera.cuerpo) === normal(h.cuerpo) ? [] : ['cuerpo']),
  ];
  return {
    id: h.id, titulo: h.titulo, estado: diferencias.length === 0 ? 'igual' : 'distinta',
    numero: primera.numero, url: urlDe(d, primera.numero), diferencias, repetidas: resto.map((i) => i.numero),
  };
}

/**
 * @param {Contexto} c @param {Destino} d @param {Historia[]} historias
 * @returns {Promise<Comparacion & { cuenta: string|null }>}
 */
async function revisar(c, d, historias) {
  const cuenta = await cuentaPropia(c);
  const { incidencias, completo } = await listarIncidencias(c, d);
  const delEquipo = (/** @type {Incidencia} */ i) => (cuenta !== null && i.autor === cuenta) || EQUIPO.has(i.asociacion);
  /** @type {Comparada[]} */
  const comparadas = [];
  /** @type {{ id: string, numeros: number[] }[]} */
  const ajenas = [];
  for (const h of historias) {
    const marca = `<!-- forge:${h.marcador} -->`;
    const conMarca = incidencias.filter((i) => i.cuerpo.split('\n').some((l) => l.trim() === marca));
    comparadas.push(compararUna(d, h, conMarca.filter(delEquipo)));
    const deFuera = conMarca.filter((i) => !delEquipo(i)).map((i) => i.numero);
    if (deFuera.length > 0) ajenas.push({ id: h.id, numeros: deFuera });
  }
  return { historias: comparadas, ajenas, completo, cuenta };
}

/** @param {Contexto} c @param {Destino} d @param {Historia} h @returns {Promise<Publicada>} */
async function crearUna(c, d, h) {
  const que = `crear la incidencia de ${h.id}`;
  const r = await peticion(c, 'POST', `/repos/${encodeURIComponent(d.owner)}/${encodeURIComponent(d.repo)}/issues`, { title: h.titulo, body: h.cuerpo });
  if (!r.ok) throw errorDeEstadoGitHub(r, que, (codigo, mensaje, extra) => fallo(c, codigo, mensaje, extra));
  const { numero } = incidenciaDe(c, enJson(c, r.texto, que), que);
  return { id: h.id, numero, url: urlDe(d, numero) };
}

/** Crea una tras otra. Si falla a medias, dice cuáles quedaron creadas. @param {Contexto} c @param {Destino} d @param {Historia[]} faltan */
async function crearEnOrden(c, d, faltan) {
  /** @type {Publicada[]} */
  const creadas = [];
  for (const h of faltan) {
    try {
      creadas.push(await crearUna(c, d, h));
    } catch (e) {
      if (creadas.length === 0) throw e;
      const causa = /** @type {any} */ (e)?.codigo ?? 'desconocida';
      throw fallo(c, 'parcial', `Se crearon ${creadas.map((x) => `${x.id} (#${x.numero})`).join(', ')} y se detuvo en ${h.id} (causa: ${causa}). Repetir la aprobación crea solo las que falten.`);
    }
  }
  return creadas;
}

/** @param {Contexto} c @param {unknown} destino @param {unknown} historias @returns {Promise<Comparacion>} */
async function compararHistorias(c, destino, historias) {
  exigirModo(c, 'solo_lectura');
  const d = validarDestino(c, destino);
  const validas = validarHistorias(c, historias);
  return auditar(c, 'comparar_historias', d, async () => {
    const { cuenta: _c, ...comparacion } = await revisar(c, d, validas);
    return comparacion;
  });
}

/** @param {Contexto} c @param {unknown} destino @param {unknown} historias @returns {Promise<Creacion>} */
async function crearHistorias(c, destino, historias) {
  exigirModo(c, 'proponer');
  if (typeof c.opciones.auditoria?.ejecutar !== 'function') {
    throw fallo(c, 'auditoria_obligatoria', 'escribir en GitHub exige una auditoría (interruptor, tope y registro); no hay ninguna');
  }
  const d = validarDestino(c, destino);
  const validas = validarHistorias(c, historias);
  return auditar(c, 'crear_historias', d, async () => {
    const r = await revisar(c, d, validas);
    if (r.cuenta === null) throw fallo(c, 'cuenta_no_comprobable', 'no se pudo saber de qué cuenta es el token; sin eso no se reconoce lo ya publicado y no se crea nada');
    if (!r.completo) throw fallo(c, 'idempotencia_no_comprobable', 'el repositorio tiene demasiadas incidencias para revisarlas todas; no se crea ninguna para no duplicar');
    const faltan = validas.filter((h) => r.historias.find((x) => x.id === h.id)?.estado === 'falta');
    const yaExistian = r.historias.filter((x) => x.estado !== 'falta').map((x) => ({ id: x.id, numero: Number(x.numero), url: String(x.url) }));
    const creadas = await crearEnOrden(c, d, faltan);
    const primera = creadas[0] ?? yaExistian[0];
    return { id: primera ? String(primera.numero) : '', ...(primera ? { url: primera.url } : {}), creadas, yaExistian, yaExistia: creadas.length === 0 };
  });
}

/**
 * @template T
 * @param {Contexto} c @param {string} operacion @param {Destino} d @param {() => Promise<T>} accion @returns {Promise<T>}
 */
function auditar(c, operacion, d, accion) {
  const { auditoria } = c.opciones;
  return auditoria ? auditoria.ejecutar({ proveedor: PROVEEDOR, operacion, destino: d.destino, accion }) : accion();
}

/**
 * @param {import('./github.js').OpcionesGitHub} opciones  las mismas que `crearProveedorGitHub`
 */
export function crearSincronizadorGitHub(opciones = /** @type {any} */ ({})) {
  crearProveedorGitHub(opciones);                          // modo, token y destinos se exigen igual
  const { env = process.env } = opciones;
  /** @type {Contexto} */
  const c = {
    opciones,
    secreto: opciones.token.trim(),
    base: resolverBase(/** @type {any} */ (opciones), env),
    permitidos: new Set(opciones.destinos.map((d) => d.toLowerCase())),
  };
  return Object.freeze({
    compararHistorias: (/** @type {string} */ destino, /** @type {Historia[]} */ historias) => compararHistorias(c, destino, historias),
    crearHistorias: (/** @type {string} */ destino, /** @type {Historia[]} */ historias) => crearHistorias(c, destino, historias),
  });
}
