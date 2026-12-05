// @ts-check
/**
 * sitio/html.js — Lectura básica de una página (spec 2026-11-29-camino-ligero-sitio-estatico, CA-002-02, CA-002-03, CA-002-07).
 *
 * PURO y sin dependencias: recibe el texto, devuelve hechos. NO es un validador de estándares ni un analizador completo:
 * mira las etiquetas, los atributos que importan al camino ligero y el equilibrio de apertura y cierre. Lo que no entiende
 * lo deja pasar sin inventar un error; el informe lo presenta como «comprobación básica».
 */

/** Etiquetas sin contenido: no se cierran. */
const VACIAS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

/** Etiquetas cuyo cierre es opcional en el lenguaje de marcado: no se informa que falte. */
const CIERRE_OPCIONAL = new Set(['html', 'head', 'body', 'p', 'li', 'dt', 'dd', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'option', 'optgroup', 'colgroup', 'rt', 'rp']);

/** Etiquetas que un elemento igual abierto cierra solo (`<li>` tras `<li>`). */
const SE_CIERRAN_SOLAS = new Set(['p', 'li', 'dt', 'dd', 'tr', 'td', 'th', 'option']);

/** Etiquetas con atributos que apuntan a otro archivo. */
const ATRIBUTO_DE_ENLACE = /** @type {Record<string, string>} */ ({
  a: 'href', link: 'href', img: 'src', script: 'src', source: 'src', iframe: 'src', audio: 'src', video: 'src', embed: 'src', track: 'src',
});

const RE_ETIQUETA = new RegExp([
  '<!--[\\s\\S]*?-->',                                                       // comentario
  '<(script|style|textarea)\\b((?:"[^"]*"|\'[^\']*\'|[^\'">])*)>([\\s\\S]*?)</\\1\\s*>', // 1,2,3: contenido en bruto
  '<!doctype[^>]*>',                                                         // doctype
  '<(/?)([a-zA-Z][\\w:-]*)((?:"[^"]*"|\'[^\']*\'|[^\'">])*)>',                // 4,5,6: apertura o cierre
].join('|'), 'gi');

const RE_ATRIBUTO = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/**
 * @param {string} texto  atributos tal como están dentro de la etiqueta
 * @returns {Map<string, string|true>}
 */
function atributos(texto) {
  /** @type {Map<string, string|true>} */
  const m = new Map();
  RE_ATRIBUTO.lastIndex = 0;
  let a;
  while ((a = RE_ATRIBUTO.exec(texto)) !== null) {
    const nombre = a[1].toLowerCase();
    if (nombre === '/') continue;
    if (!m.has(nombre)) m.set(nombre, a[2] ?? a[3] ?? a[4] ?? true);
  }
  return m;
}

/**
 * @typedef {{ linea: number, etiqueta: string, atributo: string, valor: string }} EnlaceHtml
 * @typedef {{ tipo: 'sin_cerrar' | 'sobrante', etiqueta: string, linea: number }} DesbalanceHtml
 * @typedef {{ doctype: boolean, lang: string | null, titulo: string | null, viewport: boolean,
 *   desbalance: DesbalanceHtml[], imagenesSinAlt: number[], enlaces: EnlaceHtml[], ids: string[],
 *   formularios: { linea: number, action: string }[], scripts: { linea: number, src: string | null }[] }} AnalisisHtml
 */

/**
 * @param {string} texto
 * @returns {AnalisisHtml}
 */
export function analizarHtml(texto) {
  /** @type {AnalisisHtml} */
  const r = { doctype: false, lang: null, titulo: null, viewport: false, desbalance: [], imagenesSinAlt: [], enlaces: [], ids: [], formularios: [], scripts: [] };
  // Cálculo incremental de la línea: las posiciones llegan en orden creciente
  let posLinea = 0; let nLinea = 1;
  const lineaEn = (/** @type {number} */ pos) => {
    for (let i = texto.indexOf('\n', posLinea); i !== -1 && i < pos; i = texto.indexOf('\n', posLinea)) { nLinea++; posLinea = i + 1; }
    return nLinea;
  };

  /** @type {{ etiqueta: string, linea: number }[]} */
  const pila = [];
  const apuntar = (/** @type {string} */ etiqueta, /** @type {Map<string, string|true>} */ attrs, /** @type {number} */ n) => {
    const nombreAttr = ATRIBUTO_DE_ENLACE[etiqueta];
    const valor = nombreAttr ? attrs.get(nombreAttr) : undefined;
    if (typeof valor === 'string') r.enlaces.push({ linea: n, etiqueta, atributo: nombreAttr, valor });
    const id = attrs.get('id');
    if (typeof id === 'string' && id !== '') r.ids.push(id);
  };

  RE_ETIQUETA.lastIndex = 0;
  let m;
  while ((m = RE_ETIQUETA.exec(texto)) !== null) {
    const n = lineaEn(m.index);
    const entero = m[0];
    if (entero.startsWith('<!--')) continue;
    if (/^<!doctype/i.test(entero)) { if (/^<!doctype\s+html\b/i.test(entero)) r.doctype = true; continue; }
    if (m[1] !== undefined) {
      // script, style o textarea: el contenido no se interpreta como etiquetas
      const etiqueta = m[1].toLowerCase();
      const attrs = atributos(m[2] ?? '');
      if (etiqueta === 'script') {
        const src = attrs.get('src');
        r.scripts.push({ linea: n, src: typeof src === 'string' ? src : null });
      }
      apuntar(etiqueta, attrs, n);
      continue;
    }
    const cierre = m[4] === '/';
    const etiqueta = String(m[5]).toLowerCase();
    if (cierre) {
      const i = pila.map((p) => p.etiqueta).lastIndexOf(etiqueta);
      if (i === -1) { r.desbalance.push({ tipo: 'sobrante', etiqueta, linea: n }); continue; }
      while (pila.length - 1 > i) {
        const abierta = /** @type {{ etiqueta: string, linea: number }} */ (pila.pop());
        if (!CIERRE_OPCIONAL.has(abierta.etiqueta)) r.desbalance.push({ tipo: 'sin_cerrar', etiqueta: abierta.etiqueta, linea: abierta.linea });
      }
      pila.pop();
      continue;
    }
    const attrs = atributos(m[6] ?? '');
    if (etiqueta === 'html') { const l = attrs.get('lang'); if (typeof l === 'string' && l.trim() !== '') r.lang = l.trim(); }
    if (etiqueta === 'meta' && typeof attrs.get('name') === 'string' && String(attrs.get('name')).toLowerCase() === 'viewport') r.viewport = true;
    if (etiqueta === 'img' && !attrs.has('alt')) r.imagenesSinAlt.push(n);
    if (etiqueta === 'form') { const a = attrs.get('action'); if (typeof a === 'string' && a.trim() !== '') r.formularios.push({ linea: n, action: a.trim() }); }
    apuntar(etiqueta, attrs, n);
    const autoCerrada = /\/\s*$/.test(String(m[6] ?? ''));
    if (VACIAS.has(etiqueta) || autoCerrada) continue;
    if (SE_CIERRAN_SOLAS.has(etiqueta) && pila.length > 0 && pila[pila.length - 1].etiqueta === etiqueta) pila.pop();
    pila.push({ etiqueta, linea: n });
  }
  for (const abierta of pila) if (!CIERRE_OPCIONAL.has(abierta.etiqueta)) r.desbalance.push({ tipo: 'sin_cerrar', etiqueta: abierta.etiqueta, linea: abierta.linea });

  // Título: el primero, sin las etiquetas de dentro; vacío cuenta como ausente
  const sinComentarios = texto.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
  const t = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(sinComentarios);
  if (t) { const limpio = t[1].replace(/<[^>]*>/g, '').trim(); r.titulo = limpio === '' ? null : limpio; }
  return r;
}
