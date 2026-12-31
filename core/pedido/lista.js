// @ts-check
/**
 * lista.js — Lo que pediste frente a lo que se comprobó: una fila por criterio, con tus palabras (N5). Solo lee; sin modelo
 *
 *   comprobado     se hizo en un navegador y salió, o una prueba automática que nombra el criterio pasó sobre lo que hay ahora
 *   no_cumple      se hizo en un navegador y la aplicación no hizo lo que pide el criterio
 *   miralo_tu      no se puede saber sin una persona: tiene pantalla y no hay pasos que lo demuestren, o no hay navegador
 *   sin_comprobar  no hay prueba, o la que hay no consta que haya pasado con lo que hay ahora
 *
 * Un criterio sin prueba nunca sale comprobado. Uno que se ve en la pantalla (marcado `[pantalla]` o con pasos) solo sale comprobado
 * por el navegador: sus pruebas automáticas no miran la pantalla. LÍMITE: que una prueba nombre un criterio no demuestra que lo
 * compruebe bien; se dice qué prueba es para que se pueda mirar.
 */

import { join } from 'node:path';
import { estadoDeEjemplos, resumenDeEjemplos } from '../ejemplos/estado.js';
import { codigoOProyecto, raizDeSdd } from '../copia/raiz.js';
import { criteriosCompletos } from '../evidencia/criterios-completos.js';
import { leerArchivo } from '../escritura-segura.js';
import { constanciaDe, especificacionVigente } from '../evidencia/constancias.js';
import { huellaDeContenido } from '../evidencia/contenido.js';
import { extraerCriterios, leerArchivosDePrueba, matrizDelProyecto } from '../evidencia/criterios.js';
import { leerEstadoProyecto } from '../state-store.js';
import { esArchivoDePasos, guionesDelProyecto } from './pasos.js';
import { fotoDelProyecto, huellasDe, leerGuardado, sha } from './resultado.js';

/** @typedef {'comprobado'|'no_cumple'|'miralo_tu'|'sin_comprobar'} Estado */
/** @typedef {{ criterio: string, texto: string, pantalla: boolean, estado: Estado, porque: string, con: { tipo: 'navegador'|'pruebas', detalle: string[] }|null, capturas: string[], siguiente: string|null }} Fila */
/** @typedef {{ ok: true, spec: string, filas: Fila[], resumen: Record<Estado, number>, probadoEl: string|null, ejemplos?: ReturnType<typeof estadoDeEjemplos> } | { ok: false, motivo: string }} Lista */

const PROBAR = 'fragua pedido --probar';

/** El criterio como lo escribió la persona: sin identificador, marcas ni la ruta del boceto. @param {string} bloque @param {string} id */
export function enSusPalabras(bloque, id) {
  const t = bloque.split('\n').map((l) => l.replace(/^[ \t]*(?:>[ \t]*)*(?:(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]*)?|#{1,6}[ \t]+|\|[ \t]*)/, '')).join(' ')
    .replace(new RegExp(`[*_\`\\[]*(?:Criterio[ \\t]+)?${id}[*_\`\\]]*`, 'g'), ' ')
    .replace(/\[pantalla\]/g, ' ').replace(/\(?`?(?:\.sdd\/diseno\/)?pantallas\/[\w.-]+\.html`?\)?/g, ' ')
    .replace(/\*\*|__|`/g, '').replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(?:[\s:|·—–-])+/, '').replace(/[\s|]+$/, '');
  return t.length > 400 ? `${t.slice(0, 399)}…` : t;
}

/** Dónde está lo que pidió la persona y dónde lo construido: con una copia de trabajo no es la misma carpeta (ADR-100). @param {string} cwd */
export function lugaresDe(cwd) {
  const proyecto = raizDeSdd(cwd);
  return { proyecto, codigo: proyecto === cwd ? codigoOProyecto(cwd) : cwd };
}

/** Los criterios de la especificación activa, siempre los del proyecto. @param {string} cwd */
export function criteriosActivos(cwd) {
  const estado = leerEstadoProyecto(cwd);
  const { proyecto, codigo } = lugaresDe(cwd);
  const m = matrizDelProyecto(codigo, proyecto);
  if (m.ok === false) return { ok: /** @type {const} */ (false), motivo: m.motivo };
  const md = (leerArchivo(proyecto, join(proyecto, '.sdd', 'especificaciones', m.spec, 'spec.md')) ?? '').replace(/<!--[\s\S]*?-->/g, '');
  /** @type {Map<string, { bloque: string, texto: string, pantalla: boolean }>} */ const criterios = new Map();
  for (const id of extraerCriterios(md)) {
    const bloque = criteriosCompletos(md, [id]);
    criterios.set(id, { bloque, texto: enSusPalabras(bloque, id), pantalla: bloque.replace(/`[^`\n]*`/g, '').includes('[pantalla]') });
  }
  return { ok: /** @type {const} */ (true), spec: m.spec, estado, criterios, matriz: m.matriz };
}

const textos = (/** @type {Map<string, { bloque: string }>} */ c) => new Map([...c].map(([id, x]) => [id, x.bloque]));
/** Los pasos preparados, por criterio. @param {string} cwd @param {Map<string, { bloque: string }>} criterios */
export const guionesDe = (cwd, criterios) => guionesDelProyecto(cwd, textos(criterios));

/** ¿Nombra el archivo el criterio en algo que se ejecuta? Una prueba saltada no cuenta. @param {string} cwd @param {string} ruta @param {string} id */
function loNombra(cwd, ruta, id) {
  if (esArchivoDePasos(ruta)) return false;
  try {
    const lineas = (leerArchivo(cwd, join(cwd, ruta), { maxBytes: 1024 * 1024 }) ?? '').split('\n').filter((l) => l.includes(id));
    return lineas.some((l) => !/\b(?:skip|todo|xit|xtest|xdescribe|skipif)\b/i.test(l));
  } catch { return false; }
}

const LISTA_PRUEBAS = (/** @type {string[]} */ a) => (a.length > 3 ? `${a.slice(0, 3).join(', ')} y ${a.length - 3} más` : a.join(', '));

/**
 * @param {string} cwd @param {{ env?: Record<string, string|undefined>, hayNavegador?: boolean }} [o]
 * @returns {Lista}
 */
export function listaDelPedido(cwd, o = {}) {
  let c, proyecto, codigo;
  try { ({ proyecto, codigo } = lugaresDe(cwd)); c = criteriosActivos(cwd); } catch (e) { return { ok: false, motivo: e instanceof Error ? e.message : String(e) }; }
  if (c.ok === false) return c;
  if (c.criterios.size === 0) return { ok: false, motivo: `La especificación ${c.spec} no tiene criterios con la forma CA-001-01: no hay lista que enseñar.` };

  const guiones = guionesDe(codigo, c.criterios);
  const g = leerGuardado(proyecto, c.spec, o.env);
  const foto = g ? fotoDelProyecto(codigo) : null;
  const h = g && foto ? huellasDe(foto, g.datos) : null;
  const mismoCodigo = g !== null && h !== null && h.codigo === g.codigo;

  // El último verde vale si es de esta especificación y de lo que hay ahora
  const { constancia: verde } = constanciaDe(proyecto, 'verde');
  const ahora = verde ? huellaDeContenido(codigo) : null;
  const spec = especificacionVigente(proyecto, c.estado);
  const suyo = verde !== null && spec !== null && verde.especificacion?.id === spec.id && verde.especificacion?.sha256 === spec.sha256;
  const sigue = verde !== null && ahora?.ok === true && (verde.contenido === ahora.contenido || (mismoCodigo && h?.pruebas === g?.pruebas && verde.contenido === g?.contenidoAntes));
  const diaDe = (/** @type {unknown} */ t) => String(t).slice(0, 10);

  // La matriz solo mira las pruebas de criterios que alguna tarea cubre; aquí una prueba cuenta aunque ninguna tarea lo declare
  const sueltas = c.matriz.criterios.some((x) => x.estado === 'sin_tarea') ? leerArchivosDePrueba(codigo) : [];
  /** @type {Fila[]} */ const filas = [];
  for (const [id, { bloque, texto, pantalla: marcada }] of c.criterios) {
    const guion = guiones.get(id);
    const pantalla = marcada || guion !== undefined;
    const fila = (/** @type {Estado} */ estado, /** @type {string} */ porque, /** @type {Partial<Fila>} */ mas = {}) => { filas.push({ criterio: id, texto, pantalla, estado, porque, con: null, capturas: [], siguiente: null, ...mas }); };
    const suya = c.matriz.criterios.find((x) => x.id === id);
    const nombran = suya === undefined || suya.estado === 'sin_tarea' ? sueltas.filter((a) => a.ids.has(id)).map((a) => a.ruta).sort() : suya.archivos;
    const citan = nombran.filter((r) => loNombra(codigo, r, id));
    const pasan = citan.length > 0 && suyo && sigue;

    if (!pantalla) {
      if (pasan) fila('comprobado', `La prueba ${LISTA_PRUEBAS(citan)} lo nombra y pasó el ${diaDe(verde?.cuando)}.`, { con: { tipo: 'pruebas', detalle: citan } });
      else if (citan.length > 0) fila('sin_comprobar', verde ? 'Tiene prueba, pero algo cambió desde la última vez que pasó.' : 'Tiene prueba, pero no consta que haya pasado.', { siguiente: 'fragua verificar --registrar' });
      else fila('sin_comprobar', 'Ninguna prueba lo comprueba.', { siguiente: `pide a tu asistente: «escribe una prueba para ${id}»` });
      continue;
    }
    const ademas = pasan ? ' Sus pruebas automáticas pasan, pero no miran la pantalla.' : '';
    const ver = 'fragua abrir';
    if (guion === undefined) { fila('miralo_tu', `Se ve en la pantalla y nadie ha escrito los pasos para probarlo.${ademas}`, { siguiente: ver }); continue; }
    if ('error' in guion) { fila('miralo_tu', `Los pasos de ${guion.archivo} no sirven: ${guion.error}.`, { siguiente: ver }); continue; }
    if (guion.debilidad) { fila('miralo_tu', `Los pasos preparados no bastan: ${guion.debilidad}.`, { siguiente: ver }); continue; }
    const p = g?.criterios.find((x) => x.criterio === id);
    if (p === undefined) { fila('sin_comprobar', 'Los pasos están preparados y todavía no se han hecho.', { siguiente: PROBAR }); continue; }
    if (!mismoCodigo || p.textoSha !== sha(bloque) || p.pasosSha !== sha(JSON.stringify(guion.pasos))) { fila('sin_comprobar', 'Algo cambió desde que se probó en el navegador.', { siguiente: PROBAR }); continue; }
    const con = /** @type {const} */ ({ tipo: 'navegador', detalle: p.hecho });
    if (p.estado === 'comprobado') fila('comprobado', `En un navegador (${g?.navegador}), el ${diaDe(g?.cuando)}: ${p.hecho.join(', ')}.`, { con, capturas: p.capturas });
    else if (p.estado === 'no_cumple') fila('no_cumple', p.motivo, { con, capturas: p.capturas, siguiente: `pide a tu asistente: «${id} no se cumple: ${p.motivo.replace(/[«»]/g, '"').replace(/\.$/, '')}. Arréglalo»` });
    else fila('miralo_tu', p.motivo, { con: p.hecho.length > 0 ? con : null, capturas: p.capturas, siguiente: ver });
  }
  const resumen = { comprobado: 0, no_cumple: 0, miralo_tu: 0, sin_comprobar: 0 };
  for (const f of filas) resumen[f.estado]++;
  // Los ejemplos que alguien acordó, si hay: no son de un criterio, así que no cambian ninguna fila
  const ej = estadoDeEjemplos(cwd, o.env);
  const hayEjemplos = ej.total + ej.errores.length + ej.cambiados.length > 0;
  return { ok: true, spec: c.spec, filas, resumen, probadoEl: g?.cuando ?? null, ...(hayEjemplos ? { ejemplos: ej } : {}) };
}

export const ROTULO = Object.freeze(/** @type {Record<Estado, string>} */ ({ comprobado: 'COMPROBADO', no_cumple: 'NO CUMPLE', miralo_tu: 'MÍRALO TÚ', sin_comprobar: 'SIN COMPROBAR' }));
const SIGNO = Object.freeze(/** @type {Record<Estado, string>} */ ({ comprobado: '✓', no_cumple: '✗', miralo_tu: '?', sin_comprobar: '·' }));

/** @param {Record<Estado, number>} r */
export const resumenEnTexto = (r) => `${r.comprobado} ${r.comprobado === 1 ? 'comprobado' : 'comprobados'}, ${r.no_cumple} ${r.no_cumple === 1 ? 'no cumple' : 'no cumplen'}, ${r.miralo_tu} para mirarlo tú, ${r.sin_comprobar} sin comprobar`;

/**
 * @param {Extract<Lista, { ok: true }>} l
 * @param {{ detalle?: boolean, breve?: boolean }} [o]  `breve`: sin las comprobadas ni capturas, para el final de otra orden
 */
export function textoDeLista(l, o = {}) {
  const t = [`Lo que pediste y lo que se comprobó: ${resumenEnTexto(l.resumen)}.`];
  for (const f of l.filas) {
    t.push('', `  ${SIGNO[f.estado]} ${ROTULO[f.estado]}  ${f.texto || f.criterio}${o.detalle || !f.texto ? ` (${f.criterio})` : ''}`);
    if (o.breve && f.estado === 'comprobado') { t.push(`      Con: ${f.con?.tipo === 'navegador' ? 'un navegador' : LISTA_PRUEBAS(f.con?.detalle ?? [])}`); continue; }
    t.push(`      ${f.porque}`);
    if (f.estado !== 'comprobado' && f.con && f.con.detalle.length > 0) t.push(`      Qué se hizo: ${f.con.detalle.join(', ')}.`);
    if (!o.breve && f.capturas.length > 0 && (o.detalle || f.estado !== 'comprobado')) for (const c of o.detalle ? f.capturas : f.capturas.slice(-1)) t.push(`      Captura: ${c}`);
    if (f.siguiente) t.push(`      Qué hacer: ${f.siguiente}`);
  }
  if (l.ejemplos) t.push('', ...resumenDeEjemplos(l.ejemplos).map((x) => `  ${x}`));
  return t.join('\n');
}
