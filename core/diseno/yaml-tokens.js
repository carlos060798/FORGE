// @ts-check
/**
 * core/diseno/yaml-tokens.js — Lector del subconjunto de YAML que admiten los tokens de DESIGN.md (330 D2-02).
 *
 * Admite: mapas anidados por sangría de espacios, escalares (texto, número, «#hex»), listas «- x», listas de mapas,
 * listas en línea «[a, b]» de escalares y referencias «{ruta.al.token}» (se devuelven como texto). No admite anclas,
 * alias, etiquetas, bloques «|» o «>» ni mapas en línea: cada uno es un error con su línea. Entrada no confiable:
 * tope de líneas y de anidamiento, y las claves peligrosas se descartan.
 */

const MAX_LINEAS = 2000;
const MAX_NIVEL = 8;
const PROHIBIDAS = new Set(["__proto__", "constructor", "prototype"]);

/** @typedef {{ codigo: string, linea: number, mensaje: string }} ErrorTokens */

/** Quita el comentario final (un «#» precedido de espacio, fuera de comillas y que no abre el valor). @param {string} s */
function sinComentario(s) {
  let comilla = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (comilla) { if (c === comilla) comilla = ""; continue; }
    if (c === '"' || c === "'") { comilla = c; continue; }
    if (c !== "#" || i === 0 || !/\s/.test(s[i - 1])) continue;
    const antes = s.slice(0, i).trimEnd();
    if (/(^|:|-|\[|,)$/.test(antes)) continue; // «clave: #1F2A37»
    return antes;
  }
  return s;
}

/** Parte por comas que no estén entre comillas. @param {string} s */
function partirLista(s) {
  /** @type {string[]} */ const partes = [];
  let comilla = "", actual = "";
  for (const c of s) {
    if (comilla) { if (c === comilla) comilla = ""; actual += c; continue; }
    if (c === '"' || c === "'") comilla = c;
    if (c === ",") { partes.push(actual); actual = ""; } else actual += c;
  }
  partes.push(actual);
  return partes.map((x) => x.trim()).filter((x) => x !== "");
}

/**
 * @param {string} v @param {number} linea @param {ErrorTokens[]} errores
 * @returns {unknown}
 */
function escalar(v, linea, errores) {
  const s = v.trim();
  const q = /^"([\s\S]*)"$/.exec(s) ?? /^'([\s\S]*)'$/.exec(s);
  if (q) return q[1];
  if (/^\{[\w-]+(\.[\w-]+)*\}$/.test(s)) return s;
  const lista = /^\[([^[\]{}]*)\]$/.exec(s);
  if (lista) return partirLista(lista[1]).map((x) => escalar(x, linea, errores));
  if (/^[&*!|>{[]/.test(s)) {
    errores.push({ codigo: "DIS-YAML-NO-SOPORTADO", linea, mensaje: `Línea ${linea}: «${s.slice(0, 40)}» usa una forma de YAML que no se admite (anclas, alias, etiquetas, bloques o llaves).` });
    return null;
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

/**
 * @param {string} texto
 * @param {{ primeraLinea?: number }} [o]
 * @returns {{ tokens: Record<string, any>, errores: ErrorTokens[] }}
 */
export function leerBloqueTokens(texto, o = {}) {
  const base = o.primeraLinea ?? 1;
  /** @type {ErrorTokens[]} */ const errores = [];
  const lineas = String(texto ?? "").replace(/\r\n?/g, "\n").split("\n").slice(0, MAX_LINEAS)
    .map((l, i) => ({ n: base + i, sangria: l.length - l.trimStart().length, texto: sinComentario(l.trim()) }))
    .filter((l) => l.texto !== "" && !l.texto.startsWith("#"));
  let i = 0;
  const esElemento = (/** @type {string} */ t) => t === "-" || t.startsWith("- ");
  const fallo = (/** @type {number} */ linea, /** @type {string} */ que) => errores.push({ codigo: "DIS-YAML-NO-SOPORTADO", linea, mensaje: `Línea ${linea}: ${que}` });

  /** @param {number} sangria @param {number} nivel @returns {any} */
  const bloque = (sangria, nivel) => {
    const esLista = esElemento(lineas[i].texto);
    /** @type {any} */ const r = esLista ? [] : {};
    while (i < lineas.length && lineas[i].sangria >= sangria) {
      const l = lineas[i];
      if (l.sangria > sangria || nivel > MAX_NIVEL || esLista !== esElemento(l.texto)) {
        // Una lista a la misma sangría que su clave termina cuando vuelve una clave
        if (esLista && l.sangria === sangria && !esElemento(l.texto)) break;
        fallo(l.n, "sangría o forma que no se entiende.");
        i++;
        continue;
      }
      if (esLista) {
        const resto = l.texto.slice(1).trim();
        if (/^[\w-]+:(\s|$)/.test(resto)) {
          // «- clave: valor» abre un mapa cuya sangría es la del texto tras el guion
          const col = sangria + (l.texto.length - resto.length);
          lineas[i] = { n: l.n, sangria: col, texto: resto };
          r.push(bloque(col, nivel + 1));
        } else { r.push(escalar(resto, l.n, errores)); i++; }
        continue;
      }
      const m = /^("[^"]*"|'[^']*'|[^:]+?)\s*:(\s+(.*))?$/.exec(l.texto);
      if (!m) { fallo(l.n, "se esperaba «clave: valor»."); i++; continue; }
      const clave = m[1].replace(/^["']|["']$/g, "");
      const valor = (m[3] ?? "").trim();
      i++;
      let v = null;
      if (valor !== "") v = escalar(valor, l.n, errores);
      else if (i < lineas.length && (lineas[i].sangria > sangria || (lineas[i].sangria === sangria && esElemento(lineas[i].texto)))) v = bloque(lineas[i].sangria, nivel + 1);
      if (!PROHIBIDAS.has(clave)) r[clave] = v;
    }
    return r;
  };

  /** @type {Record<string, any>} */ const tokens = {};
  while (i < lineas.length) {
    const antes = i;
    const r = bloque(lineas[i].sangria, 0);
    if (!Array.isArray(r)) Object.assign(tokens, r);
    if (i === antes) i++;
  }
  return { tokens, errores };
}
