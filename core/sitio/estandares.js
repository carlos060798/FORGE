// @ts-check
/**
 * sitio/estandares.js — Lo que se puede medir leyendo el código cuando el proyecto tiene un DESIGN.md con tokens
 * (330 D2-03; filas [S] de 323 §4). Sin modelo, sin red y sin navegador. Todo son avisos: no cambian el veredicto.
 * Sin ese DESIGN.md no se hace nada y `comprobar-sitio` responde como siempre.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { validarDesignMd, leerFrontmatter } from '../diseno/design-md.js';
import { leerHtml } from '../diseno/html.js';
import { leerCss, leerColor, coloresEn } from '../diseno/css.js';
import { deltaE } from '../diseno/oklab.js';
import { comprobarListaNegra } from '../diseno/lista-negra.js';

const MAX_DOC = 1024 * 1024;
/** Tolerancia de color frente a la paleta (ΔE OKLab). */
const TOLERANCIA = 0.02;
/** Filas de 323 §4 que necesitan navegador o persona: 2, 5, 6, 7, 8, 9 y 17. */
export const PARA_REVISION_HUMANA = 7;

const FILAS = Object.freeze([
  'diseno_contraste', 'color_fuera_de_paleta', 'zoom_bloqueado', 'control_sin_nombre', 'encabezados',
  'estado_solo_color', 'movimiento_sin_reduccion', 'fuente_sin_credito', 'foto_sin_credito', 'rasgo_de_plantilla',
]);

/** Formatos de foto o mapa de bits; los vectoriales y los iconos de la pestaña no se cuentan como fotos. */
const EXT_FOTO = /\.(?:jpe?g|png|webp|avif)$/i;

/** Nombre del archivo de una foto citada en `src`, o null si no lo es (datos en línea, vectorial, vacío). @param {string} src */
function nombreDeFoto(src) {
  if (/^\s*data:/i.test(src)) return null;
  let ruta = src.split('#')[0].split('?')[0].trim();
  try { ruta = decodeURIComponent(ruta); } catch { /* se deja como está */ }
  const nombre = ruta.split(/[\\/]/).pop() ?? '';
  return EXT_FOTO.test(nombre) ? nombre : null;
}

/** @param {string} ruta @returns {string|null} texto de un archivo normal del proyecto, sin seguir enlaces */
function leerPropio(ruta) {
  try {
    const st = fs.lstatSync(ruta);
    return st.isFile() && st.size <= MAX_DOC ? fs.readFileSync(ruta, 'utf8') : null;
  } catch { return null; }
}

/** DESIGN.md de la raíz del proyecto, solo si declara tokens de color. @param {string} raiz */
export function leerDisenoDelProyecto(raiz) {
  const texto = leerPropio(path.join(raiz, 'DESIGN.md'));
  if (texto === null || !leerFrontmatter(texto)) return null;
  const r = validarDesignMd(texto, { modo: 'aviso' });
  return r.tokens.colors && typeof r.tokens.colors === 'object' ? r : null;
}

/** @param {import('../diseno/html.js').Elemento} e @param {import('../diseno/html.js').Elemento[]} todos */
function textoDentro(e, todos) {
  return todos.filter((x) => { for (let p = /** @type {any} */ (x); p; p = p.padre >= 0 ? todos[p.padre] : null) if (p.i === e.i) return true; return false; })
    .map((x) => `${x.texto} ${x.atributos.alt ?? ''}`).join(' ').trim();
}

/**
 * @param {{ raiz: string, diseno: NonNullable<ReturnType<typeof leerDisenoDelProyecto>>,
 *   paginas: { archivo: string, texto: string }[], estilos: { archivo: string, texto: string }[] }} o
 */
export function comprobarEstandares(o) {
  /** @type {{ codigo: string, archivo: string|null, linea: number|null, mensaje: string }[]} */ const avisos = [];
  const aviso = (/** @type {string} */ codigo, /** @type {string|null} */ archivo, /** @type {string} */ mensaje) => {
    if (!avisos.some((a) => a.codigo === codigo && a.archivo === archivo)) avisos.push({ codigo, archivo, linea: null, mensaje });
  };

  for (const e of o.diseno.errores) if (e.codigo === 'DIS-PAR-FALLA') aviso('diseno_contraste', 'DESIGN.md', e.mensaje);

  const tokens = o.diseno.tokens;
  const paleta = [tokens.colors, tokens['colors-dark']].flatMap((m) => Object.values(m ?? {})).map((v) => leerColor(String(v))).filter(Boolean);
  const hojas = o.estilos.map((e) => ({ archivo: e.archivo, texto: e.texto, hoja: leerCss(e.texto) }));
  const paginas = o.paginas.map((p) => ({ ...p, ...leerHtml(p.texto) }));
  for (const p of paginas) hojas.push({ archivo: p.archivo, texto: p.estilos, hoja: p.hoja });

  for (const h of hojas) {
    for (const d of h.hoja.reglas.flatMap((r) => r.decls)) {
      for (const c of coloresEn(d.valor)) {
        const rgb = leerColor(c);
        // Las sombras y velos translúcidos no son colores de la paleta
        if (!rgb || /^(rgba|hsla)\(|^#(?:[0-9a-f]{4}|[0-9a-f]{8})$/i.test(c)) continue;
        if (!paleta.some((x) => deltaE(rgb, /** @type {any} */ (x)) <= TOLERANCIA)) aviso('color_fuera_de_paleta', h.archivo, `El color ${c} no está en la paleta de DESIGN.md.`);
      }
    }
  }

  const conMovimiento = hojas.find((h) => h.hoja.keyframes.length > 0 || h.hoja.reglas.some((r) => r.decls.some((d) => /^(animation|transition)(-|$)/.test(d.prop) && !/^(none|0s?)$/.test(d.valor))));
  if (conMovimiento && !hojas.some((h) => h.hoja.medias.some((m) => /prefers-reduced-motion/.test(m)))) {
    aviso('movimiento_sin_reduccion', conMovimiento.archivo, 'Hay movimiento y ninguna regla para quien pide reducirlo (prefers-reduced-motion).');
  }

  for (const p of paginas) {
    const els = p.elementos;
    const vp = els.find((e) => e.tag === 'meta' && (e.atributos.name ?? '').toLowerCase() === 'viewport')?.atributos.content ?? '';
    if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0+)?(?![.\d])/i.test(vp)) aviso('zoom_bloqueado', p.archivo, 'La página impide ampliar con los dedos.');

    const etiquetados = new Set(els.filter((e) => e.tag === 'label' && e.atributos.for).map((e) => e.atributos.for));
    const nombrado = (/** @type {import('../diseno/html.js').Elemento} */ e) => !!(e.atributos['aria-label'] || e.atributos['aria-labelledby'] || e.atributos.title);
    const dentroDeLabel = (/** @type {import('../diseno/html.js').Elemento} */ e) => { for (let i = e.padre; i >= 0; i = els[i].padre) if (els[i].tag === 'label') return true; return false; };
    for (const e of els) {
      const tipo = (e.atributos.type ?? '').toLowerCase();
      const campo = e.tag === 'select' || e.tag === 'textarea' || (e.tag === 'input' && !['hidden', 'submit', 'button', 'reset', 'image'].includes(tipo));
      if (campo && !nombrado(e) && !etiquetados.has(e.id) && !dentroDeLabel(e)) aviso('control_sin_nombre', p.archivo, `Un campo (<${e.tag}>) no tiene etiqueta.`);
      if ((e.tag === 'button' || (e.tag === 'a' && e.atributos.href !== undefined)) && !nombrado(e) && !textoDentro(e, els)) aviso('control_sin_nombre', p.archivo, `Un <${e.tag}> no tiene texto ni nombre.`);
      if (!e.texto && !nombrado(e) && e.clases.some((c) => /^(error|exito|éxito|success|danger|warning|aviso|ok)$/i.test(c)) && !textoDentro(e, els)) {
        aviso('estado_solo_color', p.archivo, `<${e.tag} class="${e.clases.join(' ')}"> marca un estado sin texto: puede depender solo del color.`);
      }
    }
    const niveles = els.filter((e) => /^h[1-6]$/.test(e.tag)).map((e) => Number(e.tag[1]));
    if (niveles.filter((n) => n === 1).length !== 1 || niveles.some((n, i) => i > 0 && n > niveles[i - 1] + 1)) {
      aviso('encabezados', p.archivo, 'Debe haber un solo encabezado de nivel 1 y no saltarse niveles.');
    }
    for (const h of comprobarListaNegra(p.texto).hallazgos) aviso('rasgo_de_plantilla', p.archivo, h.detalle);
  }

  const creditos = ['CREDITOS-TERCEROS.md', 'CREDITOS.md', 'CREDITS.md'].map((n) => leerPropio(path.join(o.raiz, n)) ?? '').join('\n').toLowerCase();
  for (const f of Array.isArray(tokens.fonts) ? tokens.fonts : []) {
    const familia = String(f?.familia ?? '');
    if (familia && f?.licencia !== 'del sistema' && !creditos.includes(familia.toLowerCase())) aviso('fuente_sin_credito', 'DESIGN.md', `La licencia de la fuente «${familia.slice(0, 60)}» no está anotada en un archivo de créditos.`);
  }

  for (const p of paginas) {
    const fotos = p.elementos.filter((e) => e.tag === 'img').map((e) => nombreDeFoto(e.atributos.src ?? ''));
    const sin = [...new Set(fotos.filter((n) => n !== null && !creditos.includes(n.toLowerCase())))];
    if (sin.length > 0) aviso('foto_sin_credito', p.archivo, `Foto sin crédito anotado en un archivo de créditos: ${sin.slice(0, 5).join(', ').slice(0, 300)}${sin.length > 5 ? ` y ${sin.length - 5} más` : ''}.`);
  }

  const fallidas = FILAS.filter((f) => avisos.some((a) => a.codigo === f)).length;
  return { avisos, resumen: { pasan: FILAS.length - fallidas, total: FILAS.length, humana: PARA_REVISION_HUMANA } };
}
