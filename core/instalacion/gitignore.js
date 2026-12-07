// @ts-check
/**
 * gitignore.js — las líneas que `fragua init` añade al archivo de exclusiones del proyecto, y cómo se quitan (spec
 * 2026-12-06-quitar-fragua-del-proyecto, apartado 3.1 y CA-002-08). Puro: trabaja con texto, no toca el disco.
 *
 * Solo van archivos que Fragua escribe en `.sdd/` y que son de cada persona: el registro de aprobaciones (la guía de equipo pide
 * dejarlo fuera: está firmado con una clave local), el estado de sesiones del motor (sellado con esa misma clave), la memoria de
 * máquina, los registros de eventos y de consumo y el índice semántico. Nada que se comparta (especificaciones, decisiones,
 * configuración, constitución).
 */

/** Encabezado que marca el bloque: lo que cuelga de él lo añadió Fragua. */
export const ENCABEZADO_GITIGNORE = "# Fragua: archivos locales de cada persona (no se versionan)";

/** Las líneas, tal como se escriben. */
export const LINEAS_LOCALES = Object.freeze([
  ".sdd/aprobaciones.jsonl",
  ".sdd/events.jsonl",
  ".sdd/motor/",
  ".sdd/memoria/indice.jsonl",
  ".sdd/memoria/memoria.db*",
  ".sdd/observabilidad/",
  ".sdd/indice/",
]);

/** Para comparar: sin espacios en los extremos ni barra inicial (`/x` y `x` en la raíz son la misma regla). */
const norm = (/** @type {string} */ l) => l.trim().replace(/^\//, "");
const LOCALES_NORM = new Set(LINEAS_LOCALES.map(norm));
const finDeLinea = (/** @type {string} */ t) => (t.includes("\r\n") ? "\r\n" : "\n");

/**
 * Añade lo que falta. Lo que ya está (escrito por la persona o por una instalación anterior) no se repite, y nada de lo escrito se
 * mueve ni se cambia.
 * @param {string|null} texto  contenido actual, o null si el archivo no existe
 * @returns {{ texto: string, cambiado: boolean, anadidas: string[] }}
 */
export function anadirLineasLocales(texto) {
  const actual = texto ?? "";
  const eol = finDeLinea(actual);
  const lineas = actual.split(/\r?\n/);
  const presentes = new Set(lineas.map(norm));
  const faltan = LINEAS_LOCALES.filter((l) => !presentes.has(norm(l)));
  if (faltan.length === 0) return { texto: actual, cambiado: false, anadidas: [] };

  const idx = lineas.findIndex((l) => l.trim() === ENCABEZADO_GITIGNORE);
  if (idx !== -1) {
    // El bloque ya existe (una versión anterior con menos líneas): se completa dentro de él
    let fin = idx + 1;
    while (fin < lineas.length && lineas[fin].trim() !== "") fin++;
    lineas.splice(fin, 0, ...faltan);
    return { texto: lineas.join(eol), cambiado: true, anadidas: [...faltan] };
  }
  let base = actual;
  if (base !== "" && !/\n$/.test(base)) base += eol;
  const separador = base === "" || /(\r?\n){2}$/.test(base) ? "" : eol;
  return { texto: `${base}${separador}${[ENCABEZADO_GITIGNORE, ...faltan].join(eol)}${eol}`, cambiado: true, anadidas: [...faltan] };
}

/**
 * Quita solo lo que añadió Fragua: el encabezado y las líneas suyas que cuelgan de él. Una línea de la persona dentro del bloque se
 * queda (y con ella el encabezado). Lo que la persona escribió fuera del bloque no se mira.
 * @param {string} texto
 * @returns {{ texto: string, cambiado: boolean, quitadas: string[], vacio: boolean }}
 */
export function quitarLineasLocales(texto) {
  const eol = finDeLinea(texto);
  const lineas = texto.split(/\r?\n/);
  const idx = lineas.findIndex((l) => l.trim() === ENCABEZADO_GITIGNORE);
  if (idx === -1) return { texto, cambiado: false, quitadas: [], vacio: texto.trim() === "" };
  let fin = idx + 1;
  while (fin < lineas.length && lineas[fin].trim() !== "") fin++;
  const bloque = lineas.slice(idx + 1, fin);
  const quitadas = bloque.filter((l) => LOCALES_NORM.has(norm(l)));
  const sobran = bloque.filter((l) => !LOCALES_NORM.has(norm(l)));
  if (quitadas.length === 0 && sobran.length === bloque.length) return { texto, cambiado: false, quitadas: [], vacio: texto.trim() === "" };
  // Con líneas de la persona dentro del bloque se conserva el encabezado, que las agrupa
  const nuevas = sobran.length > 0 ? [lineas[idx], ...sobran] : [];
  const resto = [...lineas.slice(0, idx), ...nuevas, ...lineas.slice(fin)];
  // El separador en blanco que puso Fragua antes del encabezado, y los saltos sobrantes del final
  while (resto.length > 0 && resto[resto.length - 1].trim() === "") resto.pop();
  const salida = resto.length === 0 ? "" : resto.join(eol) + eol;
  return { texto: salida, cambiado: true, quitadas, vacio: salida.trim() === "" };
}
