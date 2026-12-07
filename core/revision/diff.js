// @ts-check
/**
 * revision/diff.js — El cambio de una tarea, tal como lo lee el revisor (ADR-31, ADR-74)
 *
 * Se compara cada archivo que escribió el ciclo con la copia que guardó antes de tocarlo. Cada línea va numerada, para que
 * un hallazgo pueda señalarla y se compruebe que se mostró. Se envía redactado y delimitado como dato no confiable.
 * Lo que no se envía se dice: una revisión que no lo vio todo no está completa.
 */

import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { lineasCambiadas } from '../ciclo/mutacion.js';
import { canonica, validarRuta } from '../ciclo/protocolo-archivos.js';
import { ocultarCuerposDeClave, redactarFormatos } from '../ciclo/redactar.js';
import { comoArchivo } from '../ciclo/dato-no-confiable.js';

const MARGEN = 3;
const MAX_LINEA = 500;
const MAX_ARCHIVO = 1024 * 1024;

/** @param {string} texto @returns {string[]} */
function lineasDe(texto) {
  const l = texto.split(/\r?\n/);
  if (l.length > 0 && l[l.length - 1] === '') l.pop();
  return l;
}

/** @param {string[]} lineas */
function sinSecretos(lineas) {
  return ocultarCuerposDeClave(lineas).lineas.map((l) => {
    const r = redactarFormatos(l);
    return r.length > MAX_LINEA ? `${r.slice(0, MAX_LINEA)}…` : r;
  });
}

/**
 * Texto numerado de un archivo cambiado, con unas líneas de contexto.
 * @param {string|null} original @param {string} nuevo
 */
function comparar(original, nuevo) {
  const antes = original === null ? [] : lineasDe(original);
  const ahora = lineasDe(nuevo);
  const puestas = new Set(original === null ? ahora.map((_, i) => i + 1) : lineasCambiadas(original, nuevo));
  const quitadas = new Set(original === null ? [] : lineasCambiadas(nuevo, original));
  const [viejas, nuevas] = [sinSecretos(antes), sinSecretos(ahora)];
  /** @type {{ cambio: boolean, texto: string, numero?: number }[]} */
  const filas = [];
  for (let i = 1, j = 1; i <= antes.length || j <= ahora.length;) {
    if (i <= antes.length && (quitadas.has(i) || j > ahora.length)) { filas.push({ cambio: true, texto: `     - ${viejas[i - 1]}` }); i += 1; continue; }
    const puesta = puestas.has(j) || i > antes.length;
    filas.push({ cambio: puesta, texto: `${String(j).padStart(5)}${puesta ? '+' : ' '} ${nuevas[j - 1]}`, numero: j });
    if (!puesta) i += 1;
    j += 1;
  }
  const visibles = new Set();
  filas.forEach((f, k) => { if (f.cambio) for (let x = Math.max(0, k - MARGEN); x <= Math.min(filas.length - 1, k + MARGEN); x++) visibles.add(x); });
  const salida = [];
  /** @type {Set<number>} */
  const mostradas = new Set();
  let previa = -1;
  for (const k of [...visibles].sort((a, b) => a - b)) {
    if (k !== previa + 1) salida.push('     …');
    salida.push(filas[k].texto);
    const n = filas[k].numero;
    if (n !== undefined) mostradas.add(n);
    previa = k;
  }
  return { texto: salida.join('\n'), mostradas, nuevo: original === null };
}

/**
 * @param {import('../ciclo/estado.js').EstadoCiclo} estado
 * @param {{ original: (ruta: string) => string|null }} respaldo
 * @param {{ maxBytes: number, vetadas?: string[] }} opciones
 * @returns {{ texto: string, mostrado: Map<string, Set<number>>, archivos: string[], omitidos: { ruta: string, motivo: 'ruta_no_permitida'|'no_se_puede_leer'|'no_es_texto'|'tope' }[], huella: string }}
 */
export function cambioDeLaTarea(estado, respaldo, opciones) {
  /** @type {string[]} */
  const bloques = [];
  /** @type {Map<string, Set<number>>} */
  const mostrado = new Map();
  /** @type {{ ruta: string, motivo: 'ruta_no_permitida'|'no_se_puede_leer'|'no_es_texto'|'tope' }[]} */
  const omitidos = [];
  const vistos = new Set();
  let usados = 0;
  // Primero la implementación: si algo no cabe, que sean las pruebas
  for (const { ruta } of [...estado.implementacion.archivos, ...estado.pruebas.archivos]) {
    const v = validarRuta(estado.cwd, String(ruta), { vetadas: opciones.vetadas });
    const nombre = v.ok === false ? String(ruta) : v.rutaPosix;
    if (vistos.has(canonica(nombre))) continue;
    vistos.add(canonica(nombre));
    if (v.ok === false) { omitidos.push({ ruta: nombre, motivo: 'ruta_no_permitida' }); continue; }
    let contenido;
    try {
      if (statSync(v.absoluta).size > MAX_ARCHIVO) { omitidos.push({ ruta: nombre, motivo: 'tope' }); continue; }
      contenido = readFileSync(v.absoluta, 'utf8');
    } catch { omitidos.push({ ruta: nombre, motivo: 'no_se_puede_leer' }); continue; }
    const original = respaldo.original(nombre);
    if (original === contenido) continue;
    if (contenido.includes('\0') || original?.includes('\0')) { omitidos.push({ ruta: nombre, motivo: 'no_es_texto' }); continue; }
    const c = comparar(original, contenido);
    if (c.texto === '') continue;
    const bloque = `### ${c.nuevo ? 'Archivo nuevo' : 'Archivo modificado'}\n${comoArchivo(nombre, c.texto)}`;
    const bytes = Buffer.byteLength(bloque, 'utf8');
    if (usados + bytes > opciones.maxBytes) { omitidos.push({ ruta: nombre, motivo: 'tope' }); continue; }
    usados += bytes;
    bloques.push(bloque);
    mostrado.set(nombre, c.mostradas);
  }
  const texto = bloques.join('\n\n');
  return { texto, mostrado, archivos: [...mostrado.keys()], omitidos, huella: createHash('sha256').update(JSON.stringify({ texto, omitidos })).digest('hex') };
}
