// @ts-check
/**
 * criterios-completos.js — El texto entero de cada criterio de una especificación
 *
 * Aparte y sin dependencias: lo usan el motor y `fragua verificar`, que no puede cargar proveedores de modelos.
 */

const RE_TITULO = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/;
const RE_ELEMENTO = /^[ \t]*(?:[-*+][ \t]|\d+[.)][ \t]|\|)/;
const RE_DEFINICION = /^([ \t]*)(?:(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]*)?|#{1,6}[ \t]+)?[*_`]*(CA-\d{3}-\d{2})(?![\d-])/;

/**
 * Cada criterio con todas sus líneas (continuaciones y sublistas), no solo la que cita su identificador. Un criterio sin
 * definición reconocible sale con las líneas que lo citan.
 * @param {string} specMd @param {string[]} ids
 */
export function criteriosCompletos(specMd, ids) {
  const lineas = specMd.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const sangria = (/** @type {string} */ l) => /^[ \t]*/.exec(l)?.[0].length ?? 0;
  /** @type {string[]} */ const salida = [];
  for (const id of ids) {
    const antes = salida.length;
    lineas.forEach((l, i) => {
      const d = RE_DEFINICION.exec(l);
      if (!d || d[2] !== id) return;
      const titulo = RE_TITULO.exec(l);
      const propias = [l];
      for (let j = i + 1; j < lineas.length; j++) {
        const s = lineas[j];
        const otro = RE_DEFINICION.exec(s);
        if (otro && otro[2] !== id && sangria(s) <= d[1].length) break;
        const t = RE_TITULO.exec(s);
        if (titulo) { if (t && t[1].length <= titulo[1].length) break; propias.push(s); continue; }
        if (t) break;
        if (s.trim() === '') {
          const sigue = lineas.slice(j + 1).find((x) => x.trim() !== '');
          if (sigue === undefined || sangria(sigue) <= d[1].length) break;
        } else if (sangria(s) <= d[1].length && RE_ELEMENTO.test(s)) break;
        propias.push(s);
      }
      salida.push(propias.join('\n').trimEnd());
    });
    if (salida.length === antes) salida.push(...lineas.filter((l) => new RegExp(`(?<![\\w-])${id}(?![\\d-])`).test(l)));
  }
  return salida.join('\n');
}
