// @ts-check
/**
 * gitattributes.js — las líneas que `fragua init` añade al `.gitattributes` del proyecto para que Git NO convierta el fin de línea de
 * la copia del guardián, y cómo se quitan (verificación de cierre 2026-12-05, V2-3). Puro: trabaja con texto, no toca el disco.
 *
 * Por qué hace falta. `fragua guardian probar` y `fragua doctor` comparan cada archivo del guardián con el del paquete BYTE A BYTE; el
 * hook, en cada llamada, compara la copia con su propio sello. Un clon con `core.autocrlf=true` (lo normal en Windows) reescribe esos
 * archivos con CRLF al sacarlos, y entonces ya no coinciden: en Codex y Antigravity, donde la herramienta deja pasar si el hook falla y es
 * la orden de Fragua la que convierte el fallo en bloqueo, se bloqueaban TODAS las acciones.
 *
 * Por qué es seguro. `-text` le dice a Git que no convierta nada en esos archivos, en ninguna configuración (`core.autocrlf`,
 * `text=auto`, `eol=`): lo que se versiona y lo que se saca son los mismos bytes. La comprobación NO se relaja: sigue exigiendo igualdad
 * exacta, así que no se puede esconder código en una diferencia de fin de línea (un `\r` suelto separa líneas en JavaScript y cambiaría
 * el hash). Lo único que cambia es que Git deja de ser quien modifica la copia.
 *
 * Solo van las rutas que Fragua escribe y compara, nunca una carpeta entera que pueda ser de la persona (`.claude/hooks/` sí puede llevar
 * hooks suyos: de ella solo se nombran los archivos del guardián).
 */

import { PERFILES } from "../enrutador/perfiles.js";

/** Encabezado que marca el bloque: lo que cuelga de él lo añadió Fragua. */
export const ENCABEZADO_GITATTRIBUTES = "# Fragua: copias del guardián, byte a byte (sin conversión de fin de línea: la comprobación de integridad las compara con las del paquete)";

/** La carpeta propia del guardián: toda ella es de Fragua, así que se marca entera. */
const CARPETA_PROPIA = ".fragua/guardian";

/**
 * Las carpetas donde algún perfil deja la copia del guardián (`perfil.copiaDelGuardian`): el dato sale de los perfiles, no de aquí.
 * @returns {string[]}
 */
const carpetasDeCopia = () => [...new Set(Object.values(PERFILES).filter((p) => p.hooks).map((p) => p.copiaDelGuardian))];

/**
 * Las líneas de cada carpeta de copia. La propia de Fragua se marca entera; una carpeta compartida con la herramienta (puede llevar
 * hooks de la persona) solo nombra los archivos del guardián.
 * @param {string} carpeta @returns {string[]}
 */
const lineasDe = (carpeta) => (carpeta === CARPETA_PROPIA
  ? [`${carpeta}/** -text`]
  : [`${carpeta}/pre-tool-guard.js -text`, `${carpeta}/package.json -text`, `${carpeta}/shared/** -text`]);

/** Las líneas de cada carpeta donde una herramienta deja la copia del guardián. */
export const LINEAS_POR_COPIA = Object.freeze(/** @type {Record<string, readonly string[]>} */ (
  Object.fromEntries(carpetasDeCopia().map((c) => [c, lineasDe(c)]))));

/** Un archivo que solo existe si esa copia del guardián está instalada (para marcar solo las copias que hay). */
export const ARCHIVO_DE_CADA_COPIA = Object.freeze(/** @type {Record<string, string>} */ (
  Object.fromEntries(carpetasDeCopia().map((c) => [c, c === CARPETA_PROPIA ? "entrada.js" : "pre-tool-guard.js"]))));

/** Todas las líneas que Fragua puede haber escrito (para reconocerlas al quitar, aunque la instalación de ahora lleve menos). */
const TODAS = Object.values(LINEAS_POR_COPIA).flat();

/** Las líneas que corresponden a estas carpetas de copia. @param {string[]} carpetas @returns {string[]} */
export function lineasDeCopias(carpetas) {
  return [...new Set(carpetas.flatMap((c) => LINEAS_POR_COPIA[c] ?? []))];
}

/** Para comparar: espacios colapsados y sin barra inicial (`/x -text` y `x -text` en la raíz son la misma regla). */
const norm = (/** @type {string} */ l) => l.trim().replace(/\s+/g, " ").replace(/^\//, "");
const MIAS = new Set(TODAS.map(norm));
const finDeLinea = (/** @type {string} */ t) => (t.includes("\r\n") ? "\r\n" : "\n");

/**
 * Añade lo que falta. Lo que ya está (escrito por la persona o por una instalación anterior) no se repite, y nada de lo escrito se
 * mueve ni se cambia.
 * @param {string|null} texto  contenido actual, o null si el archivo no existe
 * @param {readonly string[]} lineas  las que deben estar
 * @returns {{ texto: string, cambiado: boolean, anadidas: string[] }}
 */
export function anadirLineasDeCopias(texto, lineas) {
  const actual = texto ?? "";
  const eol = finDeLinea(actual);
  const filas = actual.split(/\r?\n/);
  const presentes = new Set(filas.map(norm));
  const faltan = lineas.filter((l) => !presentes.has(norm(l)));
  if (faltan.length === 0) return { texto: actual, cambiado: false, anadidas: [] };

  const idx = filas.findIndex((l) => l.trim() === ENCABEZADO_GITATTRIBUTES);
  if (idx !== -1) {
    // El bloque ya existe (una instalación anterior con menos líneas): se completa dentro de él
    let fin = idx + 1;
    while (fin < filas.length && filas[fin].trim() !== "") fin++;
    filas.splice(fin, 0, ...faltan);
    return { texto: filas.join(eol), cambiado: true, anadidas: [...faltan] };
  }
  let base = actual;
  if (base !== "" && !/\n$/.test(base)) base += eol;
  const separador = base === "" || /(\r?\n){2}$/.test(base) ? "" : eol;
  return { texto: `${base}${separador}${[ENCABEZADO_GITATTRIBUTES, ...faltan].join(eol)}${eol}`, cambiado: true, anadidas: [...faltan] };
}

/**
 * Quita solo lo que añadió Fragua: el encabezado y las líneas suyas que cuelgan de él. Una línea de la persona dentro del bloque se
 * queda (y con ella el encabezado). Lo que la persona escribió fuera del bloque no se mira.
 * @param {string} texto
 * @returns {{ texto: string, cambiado: boolean, quitadas: string[], vacio: boolean }}
 */
export function quitarLineasDeCopias(texto) {
  const eol = finDeLinea(texto);
  const filas = texto.split(/\r?\n/);
  const idx = filas.findIndex((l) => l.trim() === ENCABEZADO_GITATTRIBUTES);
  if (idx === -1) return { texto, cambiado: false, quitadas: [], vacio: texto.trim() === "" };
  let fin = idx + 1;
  while (fin < filas.length && filas[fin].trim() !== "") fin++;
  const bloque = filas.slice(idx + 1, fin);
  const quitadas = bloque.filter((l) => MIAS.has(norm(l)));
  const sobran = bloque.filter((l) => !MIAS.has(norm(l)));
  if (quitadas.length === 0 && sobran.length === bloque.length) return { texto, cambiado: false, quitadas: [], vacio: texto.trim() === "" };
  const nuevas = sobran.length > 0 ? [filas[idx], ...sobran] : [];
  const resto = [...filas.slice(0, idx), ...nuevas, ...filas.slice(fin)];
  while (resto.length > 0 && resto[resto.length - 1].trim() === "") resto.pop();
  const salida = resto.length === 0 ? "" : resto.join(eol) + eol;
  return { texto: salida, cambiado: true, quitadas, vacio: salida.trim() === "" };
}
