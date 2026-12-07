#!/usr/bin/env node
// @ts-check
/**
 * Trinquete de tipado estricto (spec 2026-12-04-publicacion-con-procedencia, requisito 001). Compila `core/**` en modo
 * estricto y compara los errores de cada archivo con la línea base versionada: falla si un archivo tiene más que en ella o
 * si uno que no figura trae alguno. La línea base solo se reescribe cuando nada empeora.
 *
 *   node scripts/tipos-estrictos.mjs [--actualizar] [--raiz <carpeta>]
 *
 * Salida: 0 nada empeora · 1 algo empeora · 2 no se pudo comprobar (sin compilador, configuración o línea base rotas, o un
 * resultado que no se entiende) o uso incorrecto.
 *
 * Al cambiar de versión del compilador o de los tipos las cifras pueden subir sin tocar código: rehacer la línea base
 * entonces significa borrarla y volver a crearla con `--actualizar`, y se ve en la diferencia.
 *
 * Límites: cuenta errores, no los identifica (cambiar uno por otro en el mismo archivo no se nota); solo mira `core/`, no lo
 * que esos archivos importan de fuera; las cifras dependen de las versiones del compilador y de los tipos de `package-lock.json`.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONFIGURACION = 'tsconfig.estricto.json';
export const BASE = 'tipos-estrictos.base.json';

const PROPIA = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** @typedef {{ archivo: string, antes: number, ahora: number }} Cambio */

/**
 * Errores de la salida del compilador (sin `--pretty`). Las líneas sangradas son la continuación del error anterior.
 * @param {string} salida
 */
export function leerErrores(salida) {
  /** @type {Record<string, number>} */
  const archivos = {};
  /** @type {string[]} */
  const generales = [];
  let fuera = 0;
  for (const linea of salida.split(/\r?\n/)) {
    const m = /^(\S.*?)\(\d+,\d+\): error TS\d+:/.exec(linea);
    if (!m) {
      if (/^error TS\d+:/.test(linea)) generales.push(linea);
      continue;
    }
    const archivo = m[1].replace(/\\/g, '/');
    // Un error en la propia configuración no es deuda de un archivo: la comprobación no vale
    if (archivo.endsWith('.json')) generales.push(linea);
    else if (archivo.startsWith('core/')) archivos[archivo] = (archivos[archivo] ?? 0) + 1;
    else fuera++;
  }
  return { archivos, generales, fuera };
}

/** @param {Record<string, number>} base @param {Record<string, number>} actual */
export function comparar(base, actual) {
  /** @type {Cambio[]} */ const peores = [];
  /** @type {Cambio[]} */ const nuevos = [];
  /** @type {Cambio[]} */ const mejores = [];
  for (const archivo of [...new Set([...Object.keys(base), ...Object.keys(actual)])].sort()) {
    const cambio = { archivo, antes: base[archivo] ?? 0, ahora: actual[archivo] ?? 0 };
    if (cambio.ahora < cambio.antes) mejores.push(cambio);
    else if (cambio.ahora > cambio.antes) (cambio.antes === 0 ? nuevos : peores).push(cambio);
  }
  return { peores, nuevos, mejores };
}

/** El compilador del proyecto que se mira y, si no tiene, el de este repositorio. @param {string} raiz */
function compilador(raiz) {
  for (const desde of [raiz, PROPIA]) {
    try { return createRequire(join(desde, 'package.json')).resolve('typescript/bin/tsc'); } catch { /* se prueba el siguiente */ }
  }
  throw new Error('No se encontró el compilador de tipos: instala las dependencias de desarrollo (npm ci).');
}

/** @param {string} raiz */
export function medir(raiz) {
  if (!existsSync(join(raiz, CONFIGURACION))) throw new Error(`Falta ${CONFIGURACION}.`);
  const r = spawnSync(process.execPath, [compilador(raiz), '-p', CONFIGURACION, '--pretty', 'false'], { cwd: raiz, encoding: 'utf8', timeout: 600_000, maxBuffer: 64 * 1048576 });
  if (r.error || r.status === null) throw new Error(`El compilador no terminó: ${r.error?.message ?? r.signal}`);
  const leido = leerErrores(`${r.stdout}\n${r.stderr}`);
  if (leido.generales.length > 0) throw new Error(`El compilador no pudo comprobar el proyecto:\n${leido.generales.join('\n')}`);
  if (r.status !== 0 && Object.keys(leido.archivos).length === 0 && leido.fuera === 0) {
    throw new Error(`El compilador falló (código ${r.status}) sin errores que se entiendan:\n${r.stdout}${r.stderr}`);
  }
  return leido;
}

/** @param {string} raiz @returns {Record<string, number> | null} null si no hay línea base */
function leerBase(raiz) {
  const ruta = join(raiz, BASE);
  if (!existsSync(ruta)) return null;
  const json = JSON.parse(readFileSync(ruta, 'utf8'));
  const archivos = json?.archivos;
  if (!archivos || typeof archivos !== 'object' || Object.values(archivos).some((n) => !Number.isInteger(n) || Number(n) < 0)) {
    throw new Error(`${BASE} no tiene la forma esperada.`);
  }
  return archivos;
}

/** @param {string} raiz @param {Record<string, number>} archivos */
function escribirBase(raiz, archivos) {
  const orden = Object.keys(archivos).sort();
  const contenido = {
    descripcion: 'Errores de tipado estricto admitidos por archivo. Solo puede bajar: node scripts/tipos-estrictos.mjs --actualizar',
    total: orden.reduce((s, a) => s + archivos[a], 0),
    archivos: Object.fromEntries(orden.map((a) => [a, archivos[a]])),
  };
  writeFileSync(join(raiz, BASE), `${JSON.stringify(contenido, null, 2)}\n`);
  return contenido.total;
}

const lineas = (/** @type {Cambio[]} */ c) => c.map((x) => `  ${x.archivo}: ${x.antes} -> ${x.ahora}`).join('\n');
const suma = (/** @type {Record<string, number>} */ a) => Object.values(a).reduce((s, n) => s + n, 0);

/** @param {string[]} args @returns {number} código de salida */
function ejecutar(args) {
  let raiz = PROPIA;
  let actualizar = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--actualizar') actualizar = true;
    else if (args[i] === '--raiz' && args[i + 1] !== undefined) raiz = resolve(args[++i]);
    else {
      console.error('Uso: node scripts/tipos-estrictos.mjs [--actualizar] [--raiz <carpeta>]');
      return 2;
    }
  }
  const base = leerBase(raiz);
  if (base === null && !actualizar) throw new Error(`Falta la línea base ${BASE}. Se crea con --actualizar.`);
  const actual = medir(raiz);
  const { peores, nuevos, mejores } = comparar(base ?? actual.archivos, actual.archivos);
  if (actual.fuera > 0) console.log(`(${actual.fuera} errores en archivos importados de fuera de core/, que no se cuentan)`);
  if (peores.length + nuevos.length > 0) {
    if (peores.length > 0) console.log(`Empeoran:\n${lineas(peores)}`);
    if (nuevos.length > 0) console.log(`Archivos que no figuraban y traen errores:\n${lineas(nuevos)}`);
    console.log(`Tipado estricto: FALLA.${actualizar ? ` ${BASE} no se ha tocado.` : ''} Detalle: npx tsc -p ${CONFIGURACION}`);
    return 1;
  }
  if (actualizar) {
    console.log(`Línea base ${base === null ? 'creada' : 'actualizada'}: ${escribirBase(raiz, actual.archivos)} errores en ${Object.keys(actual.archivos).length} archivos.`);
    return 0;
  }
  console.log(`Tipado estricto: nada empeora. ${suma(actual.archivos)} errores (la línea base admite ${suma(base ?? {})}).`);
  if (mejores.length > 0) console.log(`Mejoran ${mejores.length} archivos; fíjalo con --actualizar:\n${lineas(mejores)}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = ejecutar(process.argv.slice(2));
  } catch (e) {
    console.error(`Tipado estricto: no se pudo comprobar. ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 2;
  }
}
