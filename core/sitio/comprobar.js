// @ts-check
/**
 * sitio/comprobar.js — Comprobación de un sitio estático LEYÉNDOLO (spec 2026-11-29-camino-ligero-sitio-estatico, RF-002).
 *
 * No ejecuta nada del sitio, no abre red, no llama a ningún modelo y no escribe: solo lee archivos de la carpeta del sitio.
 * El veredicto lo dan reglas fijas; un límite superado o un archivo que no se pudo leer NO dan éxito (falla cerrado).
 * Ningún hallazgo reproduce el valor de un secreto: solo archivo, línea y tipo.
 *
 * Es «comprobación básica»: no valida estándares ni abre el sitio en un navegador. Si el proyecto tiene un DESIGN.md con
 * tokens, añade como avisos lo que se mide leyendo el código (core/sitio/estandares.js). Lo que solo una persona puede mirar
 * (se ve bien en el móvil, el texto es correcto) va en core/sitio/manuales.js, nunca aquí.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { redactarFormatos } from '../ciclo/redactar.js';
import { buscarSecretoEnTexto } from '../evidencia/guardian-reglas.js';
import { analizarHtml } from './html.js';
import { EXT_PROGRAMA, DESTINOS_DE_LA_HERRAMIENTA, referenciasA } from './excluidos.js';
import { leerDisenoDelProyecto, comprobarEstandares } from './estandares.js';

/** Topes por defecto (propuestas sin datos, spec §6.4). */
export const LIMITES_POR_DEFECTO = Object.freeze({
  maxArchivos: 2000,
  maxBytesTexto: 2 * 1024 * 1024,
  maxBytesTotal: 200 * 1024 * 1024,
  imagenAvisoBytes: 500 * 1024,
  imagenMaxBytes: 2 * 1024 * 1024,
});

/** Carpetas que no son del sitio, a cualquier profundidad. */
export const CARPETAS_AJENAS = new Set(['.sdd', '.git', 'node_modules']);
export const EXT_TEXTO = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.txt', '.md', '.svg', '.xml', '.csv', '.map', '.webmanifest', '.yml', '.yaml', '.toml', '.ini']);
const EXT_IMAGEN = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.bmp', '.ico', '.svg']);
const EXT_PAGINA = new Set(['.html', '.htm']);
const LINEA_MAX_ESCANEO = 20_000;
const BLOQUE_ESCANEO = 8_000;

/** Nombres de archivos que no deben estar en un sitio que se publica. Sus variantes de ejemplo no cuentan. */
const NOMBRE_SENSIBLE = /^(?:\.env(?:\..+)?|\.npmrc|\.netrc|\.htpasswd|id_rsa.*|id_ed25519.*|id_ecdsa.*|credentials(?:\.json)?|.+\.(?:pem|key|p12|pfx))$/i;
const NOMBRE_DE_EJEMPLO = /^\.env\.(?:example|sample|template|dist)$/i;

/** @param {string} nombre  nombre del archivo, sin carpeta */
export const esArchivoSensible = (nombre) => NOMBRE_SENSIBLE.test(nombre) && !NOMBRE_DE_EJEMPLO.test(nombre);

/**
 * ¿Alguna línea del texto parece un secreto? (para no copiar secretos a una copia de seguridad)
 * @param {string} texto
 */
export function contieneSecreto(texto) {
  for (const l of texto.split('\n')) if (l.length >= 8 && tipoDeSecreto(l) !== null) return true;
  return false;
}

/**
 * Las líneas con aspecto de secreto: número y tipo, nunca el valor.
 * @param {string} texto @returns {{ linea: number, tipo: string }[]}
 */
export function lineasConSecreto(texto) {
  const lineas = texto.split('\n');
  /** @type {{ linea: number, tipo: string }[]} */ const halladas = [];
  // Primero por bloques: mirar cada línea por separado cuesta varias veces más y casi ningún bloque tiene nada.
  for (let i = 0; i < lineas.length;) {
    let fin = i;
    for (let largo = 0; fin < lineas.length && (fin === i || largo + lineas[fin].length < BLOQUE_ESCANEO); fin++) largo += lineas[fin].length + 1;
    if (tipoDeSecreto(lineas.slice(i, fin).join('\n')) !== null) {
      for (let j = i; j < fin; j++) { const tipo = lineas[j].length >= 8 ? tipoDeSecreto(lineas[j]) : null; if (tipo !== null) halladas.push({ linea: j + 1, tipo }); }
    }
    i = fin;
  }
  return halladas;
}

/** @param {string} l  una línea @returns {string|null} el tipo de secreto (nunca el valor) o null */
function tipoDeSecreto(l) {
  /** @type {string|null} */ let que = null;
  for (let p = 0; p < l.length && que === null; p += LINEA_MAX_ESCANEO - 200) {
    const tramo = l.slice(p, p + LINEA_MAX_ESCANEO);
    que = buscarSecretoEnTexto(tramo) ?? (redactarFormatos(tramo) !== tramo ? 'valor con aspecto de secreto' : null);
  }
  return que;
}

export class ErrorSitio extends Error {
  /** @param {'fuera_del_proyecto'|'carpeta_inexistente'|'no_es_carpeta'} code @param {string} mensaje */
  constructor(code, mensaje) { super(mensaje); this.name = 'ErrorSitio'; this.code = code; }
}

/**
 * @typedef {{ codigo: string, archivo: string | null, linea: number | null, mensaje: string }} Hallazgo
 * @typedef {{ ruta: string, motivo: 'herramienta'|'no_es_del_sitio', archivos: number, programas: number, completo: boolean }} Excluido
 * @typedef {{ sitio: string, paginas: number, archivos: number, bytes: number, incompleto: boolean,
 *   errores: Hallazgo[], avisos: Hallazgo[], excluido: Excluido[], huella: string,
 *   estandares?: { pasan: number, total: number, humana: number } }} Comprobado
 * @typedef {typeof LIMITES_POR_DEFECTO} Limites
 */

/** @param {string} base @param {string} destino */
const dentroDe = (base, destino) => { const r = path.relative(base, destino); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const posix = (/** @type {string} */ p) => p.split(path.sep).join('/');

/**
 * Carpeta del sitio, confinada al proyecto (CA-005-01). Devuelve la ruta real.
 * @param {string} raiz @param {string} sitio
 */
export function resolverSitio(raiz, sitio) {
  let raizReal;
  try { raizReal = fs.realpathSync(path.resolve(raiz)); } catch { throw new ErrorSitio('carpeta_inexistente', `No existe la carpeta del proyecto: ${raiz}`); }
  const pedida = path.resolve(raizReal, sitio);
  if (!dentroDe(raizReal, pedida)) throw new ErrorSitio('fuera_del_proyecto', 'La carpeta del sitio tiene que estar dentro del proyecto.');
  let real;
  try { real = fs.realpathSync(pedida); } catch { throw new ErrorSitio('carpeta_inexistente', `No existe la carpeta del sitio: ${sitio}`); }
  if (!dentroDe(raizReal, real)) throw new ErrorSitio('fuera_del_proyecto', 'La carpeta del sitio tiene que estar dentro del proyecto (es un enlace que sale de él).');
  if (!fs.statSync(real).isDirectory()) throw new ErrorSitio('no_es_carpeta', `${sitio} no es una carpeta.`);
  return { raizReal, real };
}

/**
 * @param {string} raiz  carpeta del proyecto
 * @param {{ sitio?: string, limites?: Partial<Limites>, publicado?: boolean }} [opciones]  `publicado`: `/x` es la raíz del sitio, como en un servidor
 * @returns {Comprobado}
 */
export function comprobarSitio(raiz, opciones = {}) {
  const limites = { ...LIMITES_POR_DEFECTO, ...(opciones.limites ?? {}) };
  const { raizReal, real: base } = resolverSitio(raiz, opciones.sitio ?? '.');
  /** @type {Hallazgo[]} */ const errores = [];
  /** @type {Hallazgo[]} */ const avisos = [];
  const error = (/** @type {string} */ codigo, /** @type {string|null} */ archivo, /** @type {number|null} */ linea, /** @type {string} */ mensaje) => errores.push({ codigo, archivo, linea, mensaje });
  const aviso = (/** @type {string} */ codigo, /** @type {string|null} */ archivo, /** @type {number|null} */ linea, /** @type {string} */ mensaje) => avisos.push({ codigo, archivo, linea, mensaje });
  let incompleto = false;

  // 1. Recorrido (ordenado, para que el resultado y la huella no dependan del sistema de archivos)
  /** @type {string[]} */ const archivos = [];
  /** @type {Set<string>} */ const carpetas = new Set(['']);
  // Lo que se deja fuera se apunta siempre: el informe lo declara (spec 2026-12-06-sitio-sin-archivos-de-la-herramienta)
  /** @type {Map<string, { archivos: string[], carpetas: string[] }>} destinos de la instalación en la raíz del sitio */
  const apartados = new Map();
  /** @type {Excluido[]} */ const ajenas = [];
  let contadasAjenas = 0;
  let apartadosLeidos = 0;
  const contarAjena = (/** @type {string} */ rel) => {
    /** @type {Excluido} */ const x = { ruta: `${rel}/`, motivo: 'no_es_del_sitio', archivos: 0, programas: 0, completo: true };
    const ver = (/** @type {string} */ dir) => {
      let entradas;
      try { entradas = fs.readdirSync(path.join(base, dir), { withFileTypes: true }); } catch { x.completo = false; return; }
      for (const ent of entradas) {
        if (contadasAjenas >= limites.maxArchivos) { x.completo = false; return; }
        if (ent.isDirectory()) { ver(`${dir}/${ent.name}`); continue; }
        contadasAjenas++; x.archivos++;
        if (EXT_PROGRAMA.has(path.posix.extname(ent.name).toLowerCase())) x.programas++;
      }
    };
    ver(rel);
    ajenas.push(x);
  };
  const recorrer = (/** @type {string} */ dir, /** @type {{ archivos: string[], carpetas: string[] } | null} */ aparte = null) => {
    let entradas;
    try { entradas = fs.readdirSync(path.join(base, dir), { withFileTypes: true }); } catch (e) {
      incompleto = true; error('lectura_fallida', dir === '' ? '.' : dir, null, `No se pudo leer la carpeta: ${e instanceof Error ? e.message : String(e)}`); return;
    }
    entradas.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const ent of entradas) {
      const rel = dir === '' ? ent.name : `${dir}/${ent.name}`;
      if (ent.isDirectory()) {
        if (CARPETAS_AJENAS.has(ent.name)) { contarAjena(rel); continue; }
        if (aparte === null && DESTINOS_DE_LA_HERRAMIENTA.carpetas.has(rel)) {
          const grupo = { archivos: [], carpetas: [rel] };
          apartados.set(`${rel}/`, grupo); recorrer(rel, grupo); continue;
        }
        if (aparte) aparte.carpetas.push(rel); else carpetas.add(rel);
        recorrer(rel, aparte); continue;
      }
      if (ent.isSymbolicLink()) {
        // Un enlace del sistema de archivos no se sigue (CA-005-01): se informa y no cuenta como archivo del sitio
        let destino = null;
        try { destino = fs.realpathSync(path.join(base, rel)); } catch { /* colgante */ }
        if (destino === null || !dentroDe(base, destino)) error('enlace_fuera_del_sitio', rel, null, 'Es un enlace del sistema de archivos que sale de la carpeta del sitio (o está roto): no se sigue.');
        else { incompleto = true; error('archivo_no_comprobado', rel, null, 'Es un enlace del sistema de archivos: no se sigue y no se comprobó.'); }
        continue;
      }
      if (!ent.isFile()) continue;
      let grupo = aparte;
      if (grupo === null && DESTINOS_DE_LA_HERRAMIENTA.archivos.has(rel)) { grupo = { archivos: [], carpetas: [] }; apartados.set(rel, grupo); }
      // Lo apartado tiene su propio cupo: no le quita sitio a la página, y si no cabe tampoco hay éxito
      if (grupo === null ? archivos.length >= limites.maxArchivos : apartadosLeidos >= limites.maxArchivos) {
        if (!incompleto || !errores.some((e) => e.codigo === 'limite_superado')) { incompleto = true; error('limite_superado', null, null, `El sitio tiene más de ${limites.maxArchivos} archivos: la comprobación es incompleta y no cuenta como éxito.`); }
        continue;
      }
      if (grupo === null) archivos.push(rel); else { grupo.archivos.push(rel); apartadosLeidos++; }
    }
  };
  recorrer('');
  const conjunto = new Set(archivos);

  // 2. Lectura de cada archivo (una sola vez): huella, secretos y, en las páginas, estructura y enlaces
  const diseno = leerDisenoDelProyecto(raizReal);
  /** @type {{ archivo: string, texto: string }[]} */ const htmlLeido = [];
  /** @type {{ archivo: string, texto: string }[]} */ const cssLeido = [];
  const hash = createHash('sha256');
  let bytes = 0;
  let paginas = 0;
  let scriptsPropios = 0;
  // Si la página usa algo apartado, deja de estarlo: se añade a la cola y se revisa entero como parte del sitio
  const incluirLoUsado = (/** @type {string} */ rel, /** @type {string} */ ext, /** @type {string} */ texto) => {
    for (const ruta of referenciasA([...apartados.keys()], rel, ext, texto)) {
      const grupo = /** @type {{ archivos: string[], carpetas: string[] }} */ (apartados.get(ruta));
      apartados.delete(ruta);
      for (const c of grupo.carpetas) carpetas.add(c);
      for (const a of grupo.archivos) { archivos.push(a); conjunto.add(a); }
      aviso('usa_carpeta_de_herramienta', rel, null, `Usa «${ruta}», donde se guardan archivos de la herramienta: se revisó entero como parte del sitio.`);
    }
  };
  // `archivos` puede crecer mientras se recorre
  for (const rel of archivos) {
    const nombre = path.posix.basename(rel);
    const ext = path.posix.extname(rel).toLowerCase();
    if (esArchivoSensible(nombre)) error('archivo_sensible', rel, null, 'Es un archivo de credenciales o de entorno: no debe estar dentro de un sitio que se publica.');
    /** @type {Buffer} */ let buf;
    try {
      const tam = fs.statSync(path.join(base, rel)).size;
      if (bytes + tam > limites.maxBytesTotal) { incompleto = true; error('limite_superado', rel, null, `Se superó el tope de bytes leídos (${limites.maxBytesTotal}): la comprobación es incompleta y no cuenta como éxito.`); break; }
      buf = fs.readFileSync(path.join(base, rel));
    } catch (e) { incompleto = true; error('lectura_fallida', rel, null, `No se pudo leer el archivo: ${e instanceof Error ? e.message : String(e)}`); continue; }
    bytes += buf.length;
    hash.update(`${rel}\0${createHash('sha256').update(buf).digest('hex')}\n`);

    if (EXT_IMAGEN.has(ext) && ext !== '.svg') {
      if (buf.length > limites.imagenMaxBytes) error('imagen_pesada', rel, null, `La imagen pesa ${kb(buf.length)}, más que el máximo de ${kb(limites.imagenMaxBytes)}: se verá lenta en el móvil.`);
      else if (buf.length > limites.imagenAvisoBytes) aviso('imagen_grande', rel, null, `La imagen pesa ${kb(buf.length)}; por encima de ${kb(limites.imagenAvisoBytes)} conviene reducirla.`);
    }
    if (!EXT_TEXTO.has(ext)) continue;
    if (buf.length > limites.maxBytesTexto) { incompleto = true; error('archivo_no_comprobado', rel, null, `El archivo pesa ${kb(buf.length)}, más que el tope de lectura de ${kb(limites.maxBytesTexto)}: no se comprobó.`); continue; }
    const texto = buf.toString('utf8');
    buscarSecretos(rel, texto, error);
    if (diseno && EXT_PAGINA.has(ext)) htmlLeido.push({ archivo: rel, texto });
    if (diseno && ext === '.css') cssLeido.push({ archivo: rel, texto });
    incluirLoUsado(rel, ext, texto);
    if (ext === '.js' || ext === '.mjs') scriptsPropios++;
    if (EXT_PAGINA.has(ext)) { paginas++; scriptsPropios += revisarPagina(rel, texto, { error, aviso, conjunto, carpetas, publicado: opciones.publicado === true }); }
  }

  // 3. Lo apartado no cuenta como sitio, pero si se publica la carpeta entera también sale: secretos y credenciales se buscan igual
  let bytesApartados = 0;
  /** @type {Excluido[]} */ const excluido = [];
  for (const [ruta, grupo] of apartados) {
    let programas = 0;
    for (const rel of grupo.archivos) {
      const ext = path.posix.extname(rel).toLowerCase();
      if (EXT_PROGRAMA.has(ext)) programas++;
      if (esArchivoSensible(path.posix.basename(rel))) error('archivo_sensible', rel, null, 'Es un archivo de credenciales o de entorno: no debe estar dentro de un sitio que se publica.');
      if (!EXT_TEXTO.has(ext)) continue;
      try {
        const tam = fs.statSync(path.join(base, rel)).size;
        if (tam > limites.maxBytesTexto) { incompleto = true; error('archivo_no_comprobado', rel, null, `El archivo pesa ${kb(tam)}, más que el tope de lectura de ${kb(limites.maxBytesTexto)}: no se comprobó.`); continue; }
        if (bytesApartados + tam > limites.maxBytesTotal) { incompleto = true; error('limite_superado', rel, null, `Se superó el tope de bytes leídos (${limites.maxBytesTotal}): la comprobación es incompleta y no cuenta como éxito.`); break; }
        bytesApartados += tam;
        buscarSecretos(rel, fs.readFileSync(path.join(base, rel), 'utf8'), error);
      } catch (e) { incompleto = true; error('lectura_fallida', rel, null, `No se pudo leer el archivo: ${e instanceof Error ? e.message : String(e)}`); }
    }
    excluido.push({ ruta, motivo: 'herramienta', archivos: grupo.archivos.length, programas, completo: true });
  }
  excluido.push(...ajenas);

  if (!conjunto.has('index.html')) error('sin_pagina_de_inicio', null, null, 'Falta la página de inicio (index.html) en la carpeta del sitio.');
  if (scriptsPropios > 0) aviso('scripts_propios', null, null, `El sitio tiene ${scriptsPropios} script(s) propio(s): tu navegador los ejecutará al abrir el sitio y esa ejecución no está aislada por Fragua.`);

  const estandares = diseno ? comprobarEstandares({ raiz: raizReal, diseno, paginas: htmlLeido, estilos: cssLeido }) : null;
  if (estandares) avisos.push(...estandares.avisos);

  return { sitio: posix(path.relative(raizReal, base)) || '.', paginas, archivos: archivos.length, bytes, incompleto, errores, avisos, excluido, huella: hash.digest('hex'), ...(estandares ? { estandares: estandares.resumen } : {}) };
}

/** @param {number} n */
function kb(n) { return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`; }

/**
 * Un hallazgo por línea con aspecto de secreto. Se usan las mismas reglas que el resto del marco (los patrones del
 * guardián y la redacción por formato y por valor de core/ciclo/redactar.js, que incluye `pareceSecreto`); las líneas muy
 * largas se miran por tramos. NUNCA se copia el valor al hallazgo.
 * @param {string} rel @param {string} texto
 * @param {(codigo: string, archivo: string|null, linea: number|null, mensaje: string) => unknown} error
 */
function buscarSecretos(rel, texto, error) {
  const lineas = texto.split('\n');
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (l.length < 8) continue;
    const que = tipoDeSecreto(l);
    if (que !== null) error('secreto', rel, i + 1, `Parece haber un secreto (${que}). No se muestra su valor: bórralo del sitio y cambia esa clave.`);
  }
}

/**
 * Estructura, enlaces, formularios y scripts de una página. Devuelve el número de scripts propios.
 * @param {string} rel @param {string} texto
 * @param {{ error: Function, aviso: Function, conjunto: Set<string>, carpetas: Set<string>, publicado: boolean }} c
 */
function revisarPagina(rel, texto, c) {
  const a = analizarHtml(texto);
  if (!a.doctype) c.error('sin_doctype', rel, null, 'Falta la declaración inicial del documento (<!doctype html>).');
  if (a.titulo === null) c.error('sin_titulo', rel, null, 'Falta el título de la página (<title>) o está vacío.');
  if (a.lang === null) c.aviso('sin_idioma', rel, null, 'Falta el idioma en la etiqueta <html lang="...">.');
  if (!a.viewport) c.aviso('sin_viewport', rel, null, 'Falta la etiqueta de vista para móvil (<meta name="viewport" ...>).');
  for (const d of a.desbalance) {
    if (d.tipo === 'sin_cerrar') c.error('etiqueta_sin_cerrar', rel, d.linea, `La etiqueta <${d.etiqueta}> se abre y no se cierra.`);
    else c.error('cierre_sobrante', rel, d.linea, `Hay un cierre </${d.etiqueta}> sin su apertura.`);
  }
  for (const n of a.imagenesSinAlt) c.aviso('imagen_sin_alt', rel, n, 'Una imagen no tiene texto alternativo (alt).');
  for (const f of a.formularios) if (esExterno(f.action)) c.aviso('formulario_externo', rel, f.linea, 'Un formulario envía los datos a otro sitio: si son datos de alumnos o clientes, se los entregas a un tercero.');
  let propios = 0;
  for (const s of a.scripts) {
    if (s.src === null) propios++;
    else if (esExterno(s.src)) c.aviso('script_externo', rel, s.linea, 'Se carga un script de otro sitio: tu navegador ejecutará código ajeno.');
  }
  const ids = new Set(a.ids);
  for (const e of a.enlaces) {
    const v = e.valor.trim();
    if (v === '' || e.etiqueta === 'script' && esExterno(v)) continue;
    if (v.startsWith('#')) {
      const ancla = decodificar(v.slice(1));
      if (ancla !== '' && ancla.toLowerCase() !== 'top' && !ids.has(ancla)) c.aviso('ancla_inexistente', rel, e.linea, `El enlace apunta a «#${ancla}» y esa ancla no existe en la página.`);
      continue;
    }
    const desdeLaRaiz = c.publicado && /^\/(?!\/)/.test(v);
    if (!desdeLaRaiz && (/^[a-zA-Z]:[\\/]/.test(v) || v.startsWith('/') && !v.startsWith('//') || v.startsWith('\\'))) {
      c.error('enlace_fuera_del_sitio', rel, e.linea, 'El enlace usa una ruta absoluta: no se sigue y no funciona al abrir el sitio desde tu equipo; usa una ruta relativa.');
      continue;
    }
    if (v.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v)) continue; // externo, correo, teléfono, datos
    const sinExtra = decodificar(v.split('#')[0].split('?')[0]);
    if (sinExtra === '') continue;
    const destino = path.posix.normalize(desdeLaRaiz ? sinExtra.replace(/^\/+/, '') || '.' : path.posix.join(path.posix.dirname(rel), sinExtra));
    if (destino.startsWith('..') || path.posix.isAbsolute(destino)) {
      c.error('enlace_fuera_del_sitio', rel, e.linea, `El enlace «${recortar(v)}» sale de la carpeta del sitio: no se sigue.`);
      continue;
    }
    const sinBarraFinal = destino.replace(/\/+$/, '');
    const comoCarpeta = sinExtra.endsWith('/') || c.carpetas.has(sinBarraFinal);
    const existe = comoCarpeta ? c.conjunto.has(sinBarraFinal === '' || sinBarraFinal === '.' ? 'index.html' : `${sinBarraFinal}/index.html`) : c.conjunto.has(destino);
    if (existe) continue;
    const ajena = destino.split('/').find((x) => CARPETAS_AJENAS.has(x));
    c.error('enlace_roto', rel, e.linea, ajena
      ? `El enlace «${recortar(v)}» apunta dentro de «${ajena}», que no forma parte de la revisión: copia lo que necesitas a otra carpeta del sitio.`
      : `El enlace «${recortar(v)}» apunta a un archivo que no existe en el sitio (se distinguen mayúsculas y minúsculas, como en la mayoría de los servidores).`);
  }
  return propios;
}

/** @param {string} v */
const esExterno = (v) => /^(?:https?:)?\/\//i.test(v.trim());
/** @param {string} v */
const recortar = (v) => (v.length > 80 ? `${v.slice(0, 77)}...` : v);
/** @param {string} v */
function decodificar(v) { try { return decodeURIComponent(v); } catch { return v; } }
