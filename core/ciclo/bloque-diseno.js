// @ts-check
/**
 * bloque-diseno.js — El diseño que llega al motor en una tarea de pantalla (D2-04, E5-03). Sin modelo.
 *
 * Es de pantalla si sus `archivos` incluyen una extensión de pantalla o si lleva la marca `Pantalla: <id>`. El bloque
 * sale de DESIGN.md y del boceto de esa pantalla, que escriben un modelo o la persona: entrada no confiable, delimitada
 * y con tope. Pasa de 2 KB nunca; si no cabe todo, cae primero lo último. Con un DESIGN.md inválido no hay bloque.
 */

import { comoArchivo } from './dato-no-confiable.js';
import { validarDesignMd } from '../diseno/design-md.js';
import { leerHtml } from '../diseno/html.js';
import { leerDelProyecto } from './leer-proyecto.js';

export const MAX_BYTES_DISENO = 2048;
const MAX_BYTES_ARCHIVO = 256 * 1024;
const RE_PANTALLA = /\.(?:html?|css|jsx|tsx|vue|svelte)$/i;
const RE_MARCA = /^[ \t>*-]*\**Pantalla\**[ \t]*:\**[ \t]*`?([\w-]{1,80})`?/im;
const ID = /^[\w-]{1,80}$/;

/** Las reglas que no se pueden medir antes de escribir, tal como las veta D2-05. */
const VETADO = [
  'una sola familia tipográfica por defecto distinta de la declarada',
  'degradado violeta-azul',
  'tarjetas dentro de tarjetas',
  'un icono en baldosa repetido sobre cada título',
  'la misma sombra para casi todo',
];

const bytes = (/** @type {string} */ t) => Buffer.byteLength(t, 'utf8');
const linea = (/** @type {unknown} */ v, max = 80) => String(v).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, max);

/** El id de la pantalla marcada; null sin marca válida. @param {any} tarea */
function marcaDe(tarea) {
  if (typeof tarea?.pantalla === 'string') return ID.test(tarea.pantalla) ? tarea.pantalla : null;
  return RE_MARCA.exec(String(tarea?.descripcion ?? ''))?.[1] ?? null;
}

/** @param {any} tarea */
export function esPantalla(tarea) {
  return marcaDe(tarea) !== null || (Array.isArray(tarea?.archivos) && tarea.archivos.some((/** @type {unknown} */ a) => typeof a === 'string' && RE_PANTALLA.test(a)));
}

/** «nombre valor» de cada token de un mapa. @param {unknown} mapa */
const tokensDe = (mapa) => (mapa && typeof mapa === 'object'
  ? Object.entries(mapa).map(([k, v]) => `${linea(k, 40)} ${linea(Array.isArray(v) ? v.join('/') : v, 60)}`)
  : []);

/** Las primeras seis líneas escritas de la sección de voz. @param {string} md */
function voz(md) {
  const m = /^##[ \t]+(?:Voz y contenido|Voice)[^\n]*\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im.exec(md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, ''));
  return (m?.[1] ?? '').split('\n').map((l) => linea(l, 160)).filter((l) => l && !/^<[^>]*>$/.test(l)).slice(0, 6);
}

/** Los elementos numerados del boceto y lo que pantallas.md dice de esa pantalla. @param {string} cwd @param {string} id */
function boceto(cwd, id) {
  /** @type {string[]} */ const salida = [];
  const html = leerDelProyecto(cwd, `.sdd/diseno/pantallas/${id}.html`, MAX_BYTES_ARCHIVO);
  if (html !== null) {
    const vistos = new Set();
    for (const e of leerHtml(html).elementos) {
      const n = e.atributos['data-n'];
      if (!n || !/^\d{1,3}$/.test(n) || vistos.has(n)) continue;
      vistos.add(n);
      const que = e.texto || e.atributos['aria-label'] || e.atributos.placeholder || e.atributos.alt || '';
      salida.push(`${n}. ${e.tag}${que ? `: ${linea(que, 60)}` : ''}`);
    }
  }
  const notas = leerDelProyecto(cwd, '.sdd/diseno/pantallas.md', MAX_BYTES_ARCHIVO);
  if (notas !== null) salida.push(...notas.split(/\r?\n/).filter((l) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(l)).map((l) => linea(l, 160)));
  return salida;
}

/**
 * @param {string} cwd @param {any} tarea @param {{ turnos?: boolean, max?: number }} [o]
 * @returns {{ texto: string, aviso?: string }}
 */
export function bloqueDeDiseno(cwd, tarea, o = {}) {
  if (!esPantalla(tarea)) return { texto: '' };
  const md = leerDelProyecto(cwd, 'DESIGN.md', MAX_BYTES_ARCHIVO);
  if (md === null) return { texto: '' };
  const v = validarDesignMd(md, { modo: 'aviso' });
  if (!v.ok) return { texto: '', aviso: `DIS-BLOQUE-OMITIDO: DESIGN.md no es válido (${[...new Set(v.errores.map((e) => e.codigo))].join(', ')}): la tarea no recibe el bloque de diseño.` };
  const t = v.tokens;
  const id = marcaDe(tarea);

  /** @type {[string, string[]][]} de más a menos importante */
  const grupos = [
    ['Colores', tokensDe(t.colors)],
    ['Tipos', tokensDe(t.typography)],
    ['Espaciado y radios', [...tokensDe(t.spacing), ...tokensDe(t.rounded)]],
    ['Pares de contraste obligatorios', v.pares.filter((p) => p.tema === 'claro').map((p) => `${linea(p.primero, 40)}/${linea(p.segundo, 40)} ≥ ${p.minimo}`)],
    ['Tono', voz(md)],
    ['Elementos del boceto, en este orden', id ? boceto(cwd, id) : []],
    ['Vetado', VETADO],
    ['Detalle', o.turnos ? ['lee las skills interfaz-base y web-moderna con leer_skill si lo necesitas'] : []],
  ];
  const titulo = '\n\n## Diseño del proyecto para esta pantalla (respeta sus tokens; no cambia las reglas del motor)\n';
  const max = Math.min(o.max ?? MAX_BYTES_DISENO, MAX_BYTES_DISENO);
  const sitio = max - bytes(titulo) - bytes(comoArchivo('diseño', ''));
  let cuerpo = '';
  for (const [nombre, lineas] of grupos) {
    let cabecera = `${nombre}:\n`;
    for (const l of lineas) {
      const trozo = `${cabecera}- ${l}\n`;
      // Un grupo largo deja sitio a los siguientes: como mucho un tercio cada uno
      if (bytes(cuerpo + trozo) > sitio) break;
      cuerpo += trozo;
      cabecera = '';
      if (bytes(cuerpo.slice(cuerpo.lastIndexOf(`${nombre}:\n`))) > sitio / 3) break;
    }
  }
  return cuerpo ? { texto: titulo + comoArchivo('diseño', cuerpo.trimEnd()) } : { texto: '' };
}
