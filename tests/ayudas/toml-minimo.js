// @ts-check
/**
 * Lector mínimo de TOML para las pruebas de los comandos de Gemini CLI: solo `clave = valor` de primer nivel, con cadenas
 * básicas (`"..."`), literales (`'...'`) y sus formas de varias líneas (`"""..."""`, `'''...'''`). Lo que no entiende lanza.
 * No es un lector de TOML general ni se usa fuera de las pruebas (el proyecto no añade dependencias).
 */

/** @param {string} s cuerpo de una cadena básica, sin comillas @returns {string} */
function desescapar(s) {
  return s.replace(/\\(u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|[btnfr"\\])/g, (_m, c) => {
    if (c[0] === 'u' || c[0] === 'U') return String.fromCodePoint(parseInt(c.slice(1), 16));
    return { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' }[/** @type {'b'} */ (c)];
  });
}

/**
 * @param {string} texto
 * @returns {Record<string, string>}
 */
export function leerTomlMinimo(texto) {
  /** @type {Record<string, string>} */ const salida = {};
  let i = 0;
  const t = texto.replace(/\r\n/g, '\n');
  const saltarBlancos = () => { while (i < t.length && /[ \t\n]/.test(t[i])) i++; };
  while (true) {
    saltarBlancos();
    if (i >= t.length) break;
    if (t[i] === '#') { while (i < t.length && t[i] !== '\n') i++; continue; }
    const m = /^([A-Za-z0-9_-]+)[ \t]*=[ \t]*/.exec(t.slice(i));
    if (!m) throw new Error(`TOML: no entiendo «${t.slice(i, i + 40)}»`);
    i += m[0].length;
    const clave = m[1];
    if (Object.hasOwn(salida, clave)) throw new Error(`TOML: clave repetida «${clave}»`);
    if (t.startsWith('"""', i)) {
      const fin = buscarCierre(t, i + 3, '"""', true);
      let cuerpo = t.slice(i + 3, fin);
      if (cuerpo.startsWith('\n')) cuerpo = cuerpo.slice(1);
      if (/\\\n/.test(cuerpo.replace(/\\\\/g, ''))) throw new Error('TOML: continuación de línea no soportada');
      salida[clave] = desescapar(cuerpo);
      i = fin + 3;
    } else if (t.startsWith("'''", i)) {
      const fin = t.indexOf("'''", i + 3);
      if (fin === -1) throw new Error('TOML: cadena literal sin cerrar');
      let cuerpo = t.slice(i + 3, fin);
      if (cuerpo.startsWith('\n')) cuerpo = cuerpo.slice(1);
      salida[clave] = cuerpo;
      i = fin + 3;
    } else if (t[i] === '"') {
      const fin = buscarCierre(t, i + 1, '"', true);
      const cuerpo = t.slice(i + 1, fin);
      if (cuerpo.includes('\n')) throw new Error('TOML: cadena básica de una línea con salto');
      salida[clave] = desescapar(cuerpo);
      i = fin + 1;
    } else if (t[i] === "'") {
      const fin = t.indexOf("'", i + 1);
      if (fin === -1 || t.slice(i + 1, fin).includes('\n')) throw new Error('TOML: cadena literal mal cerrada');
      salida[clave] = t.slice(i + 1, fin);
      i = fin + 1;
    } else {
      throw new Error(`TOML: valor no soportado en «${clave}»`);
    }
    while (i < t.length && t[i] !== '\n') { if (!/[ \t]/.test(t[i])) throw new Error('TOML: texto tras el valor'); i++; }
  }
  return salida;
}

/** Índice del cierre `delim` saltando escapes `\x`. */
function buscarCierre(/** @type {string} */ t, /** @type {number} */ desde, /** @type {string} */ delim, /** @type {boolean} */ escapes) {
  for (let k = desde; k < t.length; k++) {
    if (escapes && t[k] === '\\') { k++; continue; }
    if (t.startsWith(delim, k)) return k;
  }
  throw new Error('TOML: cadena sin cerrar');
}
