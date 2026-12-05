#!/usr/bin/env node
// @ts-check
/**
 * estilo.mjs — suelo de estilo y de errores corrientes, sin dependencias nuevas (spec 2026-12-04-higiene-ejecutable;
 * ADR-60, propuesta). No es un linter completo ni un formateador de código: el linter propuesto es el del ADR-46.
 * Usa `acorn`, que ya es dependencia del paquete.
 *
 *   node scripts/estilo.mjs [--arreglar] [--raiz <carpeta>]
 *
 * Salida: 0 sin hallazgos · 1 hallazgos · 2 uso incorrecto.
 * `--arreglar` corrige solo blancos al final de línea, salto final y marca de orden de bytes.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';

const EXTENSIONES = new Set(['.js', '.mjs', '.cjs', '.json']);
/** Carpetas que no se revisan, estén donde estén. */
const IGNORADAS = new Set(['node_modules', '.git', '.sdd', '.claude', 'dist', 'coverage', 'logs', 'FORGE']);
/** Y estas, por su ruta desde la raíz: copias de referencia byte a byte, e historia que nadie reescribe. */
const IGNORADAS_POR_RUTA = new Set(['tests/fixtures', 'docs/informes', 'docs/archivo']);
const MARCA = '﻿';

/** @typedef {{ archivo: string, linea: number, regla: string }} Hallazgo */

const esCodigo = (/** @type {string} */ ruta) => extname(ruta) !== '.json';

/** @param {string} texto sin marca de orden y con saltos LF */
function analizar(texto) {
  const base = /** @type {const} */ ({ ecmaVersion: 'latest', locations: true, allowHashBang: true });
  try { return { arbol: parse(texto, { ...base, sourceType: 'module' }), error: null }; } catch (e) {
    try { return { arbol: parse(texto, { ...base, sourceType: 'script', allowReturnOutsideFunction: true }), error: null }; } catch {
      return { arbol: null, error: /** @type {any} */ (e) };
    }
  }
}

/** @param {any} arbol @param {(nodo: any) => void} visitar */
function recorrer(arbol, visitar) {
  const pila = [arbol];
  while (pila.length > 0) {
    const n = pila.pop();
    visitar(n);
    for (const clave of Object.keys(n)) {
      const hijo = n[clave];
      for (const h of Array.isArray(hijo) ? hijo : [hijo]) if (h && typeof h.type === 'string') pila.push(h);
    }
  }
}

/** Posiciones del texto que caen dentro de una plantilla: ahí los blancos son parte de la cadena. @param {any} arbol */
function plantillas(arbol) {
  /** @type {[number, number][]} */
  const rangos = [];
  if (arbol) recorrer(arbol, (n) => { if (n.type === 'TemplateElement') rangos.push([n.start, n.end]); });
  return (/** @type {number} */ pos) => rangos.some(([a, b]) => pos >= a && pos < b);
}

/** @param {string} archivo @param {string} crudo @returns {Hallazgo[]} */
export function revisarTexto(archivo, crudo) {
  /** @type {Hallazgo[]} */
  const hallazgos = [];
  const anotar = (/** @type {string} */ regla, linea = 1) => hallazgos.push({ archivo, linea, regla });
  if (crudo.startsWith(MARCA)) anotar('marca-de-orden');
  const texto = (crudo.startsWith(MARCA) ? crudo.slice(1) : crudo).replace(/\r\n/g, '\n');
  const lineas = texto.split('\n');
  if (texto.length > 0 && !texto.endsWith('\n')) anotar('sin-salto-final', lineas.length);

  let enPlantilla = (/** @type {number} */ _pos) => false;
  if (!esCodigo(archivo)) {
    try { JSON.parse(texto); } catch { anotar('json'); }
  } else {
    const { arbol, error } = analizar(texto);
    if (!arbol) anotar('sintaxis', error?.loc?.line ?? 1);
    else {
      enPlantilla = plantillas(arbol);
      recorrer(arbol, (n) => {
        if (n.type === 'VariableDeclaration' && n.kind === 'var') anotar('var', n.loc.start.line);
        if (n.type === 'DebuggerStatement') anotar('debugger', n.loc.start.line);
        if (n.type === 'ObjectExpression') {
          const vistas = new Set();
          for (const p of n.properties) {
            if (p.type !== 'Property' || p.computed || p.kind !== 'init') continue;
            const clave = p.key.name ?? String(p.key.value);
            if (vistas.has(clave)) anotar('clave-repetida', p.loc.start.line);
            vistas.add(clave);
          }
        }
        if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.property.name === 'only'
          && ['test', 'it', 'describe'].includes(n.callee.object.name)) anotar('solo-una-prueba', n.loc.start.line);
      });
    }
  }

  let inicio = 0;
  lineas.forEach((l, i) => {
    const fin = inicio + l.length;
    if (/[ \t]+$/.test(l) && !enPlantilla(fin - 1)) anotar('espacio-final', i + 1);
    if (/^(<<<<<<<|>>>>>>>)( |$)/.test(l)) anotar('conflicto', i + 1);
    if (/^\t/.test(l) && !enPlantilla(inicio)) anotar('tabulador', i + 1);
    inicio = fin + 1;
  });
  return hallazgos.sort((a, b) => a.linea - b.linea || a.regla.localeCompare(b.regla));
}

/** @param {string} crudo @param {string} [archivo] @returns {string} */
export function arreglarTexto(crudo, archivo = 'x.js') {
  const crlf = crudo.includes('\r\n');
  const texto = (crudo.startsWith(MARCA) ? crudo.slice(1) : crudo).replace(/\r\n/g, '\n');
  const enPlantilla = plantillas(esCodigo(archivo) ? analizar(texto).arbol : null);
  let inicio = 0;
  let salida = texto.split('\n').map((l) => {
    const fin = inicio + l.length;
    inicio = fin + 1;
    return enPlantilla(fin - 1) ? l : l.replace(/[ \t]+$/, '');
  }).join('\n');
  if (salida.length > 0 && !salida.endsWith('\n')) salida += '\n';
  return crlf ? salida.replace(/\n/g, '\r\n') : salida;
}

/** @param {string} raiz @param {string} [rel] @returns {string[]} rutas desde la raíz, con `/` */
export function archivosARevisar(raiz, rel = '') {
  return readdirSync(join(raiz, rel), { withFileTypes: true }).flatMap((e) => {
    const ruta = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) return IGNORADAS.has(e.name) || IGNORADAS_POR_RUTA.has(ruta) ? [] : archivosARevisar(raiz, ruta);
    return e.isFile() && EXTENSIONES.has(extname(e.name)) ? [ruta] : [];
  });
}

/** @param {string} raiz @returns {Hallazgo[]} */
export function revisarProyecto(raiz) {
  return archivosARevisar(raiz).sort().flatMap((a) => revisarTexto(a, readFileSync(join(raiz, a), 'utf8')));
}

function main() {
  const argv = process.argv.slice(2);
  let raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  let arreglar = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--arreglar') arreglar = true;
    else if (argv[i] === '--raiz' && argv[i + 1]) raiz = resolve(argv[++i]);
    else { console.error('Uso: node scripts/estilo.mjs [--arreglar] [--raiz <carpeta>]'); process.exit(2); }
  }
  if (arreglar) {
    for (const a of archivosARevisar(raiz)) {
      const antes = readFileSync(join(raiz, a), 'utf8');
      const despues = arreglarTexto(antes, a);
      if (despues !== antes) { writeFileSync(join(raiz, a), despues); console.log(`arreglado: ${a}`); }
    }
  }
  const hallazgos = revisarProyecto(raiz);
  for (const h of hallazgos) console.log(`${h.archivo}:${h.linea}: ${h.regla}`);
  console.log(hallazgos.length === 0 ? 'Estilo: sin hallazgos.' : `Estilo: ${hallazgos.length} hallazgo(s).`);
  process.exitCode = hallazgos.length === 0 ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
