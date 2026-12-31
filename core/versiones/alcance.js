// @ts-check
/**
 * versiones/alcance.js — Qué archivos del proyecto entran en una versión guardada y en una publicación
 * (spec 2026-12-29-volver-y-publicar, RF-001 y RF-005).
 *
 * Lo que se deja fuera se apunta siempre con su motivo: `volver` no toca nada de esa lista, porque lo que no se guardó no se
 * podría recuperar. A Git solo se le piden nombres, con las órdenes que no ejecutan nada del repositorio (core/verificar/cambios.js).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { rutaDePrograma } from '../programas.js';
import { PREFIJO_GIT, entornoGit, tieneRepositorio } from '../verificar/cambios.js';
import { canonica, esVetada } from '../ciclo/protocolo-archivos.js';
import { DESTINOS_DE_LA_HERRAMIENTA } from '../sitio/excluidos.js';
import { esArchivoSensible, lineasConSecreto } from '../sitio/comprobar.js';
import { raizDeSdd } from '../copia/raiz.js';

export const LIMITES = Object.freeze({ maxArchivos: 20_000, maxBytesArchivo: 25 * 1024 * 1024, maxBytesTotal: 300 * 1024 * 1024 });

/**
 * @typedef {'fragua'|'repositorio'|'dependencias'|'generada'|'enlace'|'entorno'|'secreto'|'datos'|'ignorado'|'grande'|'especial'} Clase
 * @typedef {{ ruta: string, clase: Clase, motivo: string }} Omitido  la ruta de una carpeta cubre todo lo que tiene dentro
 */

/** Cómo se explica cada clase. */
const MOTIVOS = /** @type {Record<Clase, string>} */ (Object.freeze({
  fragua: 'es de Fragua o de tu asistente',
  repositorio: 'es de Git',
  dependencias: 'son dependencias: se vuelven a instalar',
  generada: 'se genera a partir de tu código',
  enlace: 'es un enlace a otro sitio: no se sigue',
  entorno: 'es configuración de este equipo y puede llevar claves',
  secreto: 'tiene nombre o contenido de clave o contraseña',
  datos: 'es una base de datos de tu aplicación',
  ignorado: 'está en la lista de ignorados de Git',
  grande: 'pesa más de 25 MB',
  especial: 'no es un archivo normal',
}));

const DEPENDENCIAS = new Set(['node_modules', 'bower_components', '.venv', 'venv', '.pnpm-store', '.yarn']);
const GENERADAS = new Set(['__pycache__', '.next', '.nuxt', '.output', '.svelte-kit', '.astro', '.cache', '.parcel-cache', '.turbo', '.vite', '.nyc_output', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.tox', '.vercel', '.netlify', '.wrangler', '.gradle']);
/** Solo se generan si al lado hay un manifiesto: en una página sencilla, `dist/` puede ser el original. */
const GENERADAS_CON_MANIFIESTO = new Set(['dist', 'build', 'out', 'target', 'coverage']);
const MANIFIESTOS = ['package.json', 'pyproject.toml', 'setup.py', 'Cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'go.mod'];
const BASE_DE_DATOS = /\.(?:sqlite3?|db3?|mdb|accdb)(?:-(?:wal|shm|journal))?$/i;
const DE_ENTORNO = /^(?:\.env.*|.+\.env|\.dev\.vars|\.npmrc|\.yarnrc.*|\.config)$/i;
/** `design-tokens.json` o `tokens.json` son colores y tipografía, no claves; su contenido se mira igual. */
const FICHAS_DE_DISENO = /^(?:[\w-]+[-_.])?tokens\.(?:json|ya?ml)$/i;
/** Los que escribe Fragua para los asistentes, también dentro de una subcarpeta. Salen de los perfiles de cada herramienta. */
const INSTRUCCIONES = new Set(['.sdd', ...DESTINOS_DE_LA_HERRAMIENTA.carpetas, ...DESTINOS_DE_LA_HERRAMIENTA.archivos].filter((r) => !r.includes('/')).map((r) => r.toLowerCase()));

/**
 * La línea sin lo que solo NOMBRA un secreto: una variable (`$TOKEN`, `${TOKEN}`), una orden que lo calcula (`$(openssl …)`), un
 * campo (`r?.tokens`), el nombre de una variable de entorno o un hueco de ejemplo (`...`). Si después sigue pareciendo un secreto, lo es.
 * Un valor por defecto (`${CLAVE:-valor}`) o un secreto escrito dentro de la orden no se quitan.
 * @param {string} l
 */
const sinReferencias = (l) => l
  .replace(/\$\(([^()]*)\)/g, (m, orden) => (lineasConSecreto(orden).length === 0 ? '<>' : m))
  .replace(/\$\{[A-Za-z_]\w*\}|\$[A-Z_][A-Z0-9_]*(?!\w)/g, '<>')
  .replace(/(?<![\w$?.])[A-Za-z_$][\w$]*(?:\.[\w$]+)*(?:\?\.[A-Za-z_$][\w$]*)+/g, '<>')
  .replace(/(["'`])[A-Z]+(?:_[A-Z]+)*_(?:TOKEN|KEY|SECRET|PASSWORD|PASS|ID|URL)\1/g, '$1<>$1')
  .replace(/\.{3,}|…[\w ]{0,40}…/g, '<>')
  .replace(/(:\/\/[^\s/:@]*):(?:pass(?:word)?|contrase[ñn]a|clave|secret|changeme|x{3,}|\*+)@/gi, '$1@');

/**
 * Las líneas de un archivo de texto con aspecto de secreto: número y tipo. Un texto en UTF-16 (el de algunas consolas de Windows) también
 * se lee.
 * @param {Buffer} b
 */
export function secretosDe(b) {
  const utf16 = b[0] === 0xff && b[1] === 0xfe;
  if (!utf16 && b.subarray(0, 8192).includes(0)) return [];
  const texto = utf16 ? b.subarray(2).toString('utf16le') : b.toString('utf8');
  const sospechosas = lineasConSecreto(texto);
  if (sospechosas.length === 0) return sospechosas;
  const lineas = texto.split('\n');
  return sospechosas.filter((s) => lineasConSecreto(sinReferencias(lineas[s.linea - 1])).length > 0);
}

/** @param {string} cwd @param {string[]} args @returns {string[]|null} */
function nombresDeGit(cwd, args) {
  try {
    const proyecto = raizDeSdd(cwd);
    return execFileSync(rutaDePrograma('git', { proyecto }), [...PREFIJO_GIT, ...args], { cwd, env: entornoGit(proyecto), timeout: 30_000, maxBuffer: 64 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8').split('\0').filter(Boolean);
  } catch { return null; }
}

/**
 * Lo que Git ignora y las carpetas donde sigue algo. Sin Git, o si la propia carpeta está ignorada, nada.
 * @param {string} base
 */
function segunGit(base) {
  const nada = { ignorados: new Set(), conSeguimiento: new Set() };
  if (!tieneRepositorio(base)) return nada;
  const ignorados = nombresDeGit(base, ['ls-files', '-z', '-o', '-i', '--exclude-standard', '--directory']);
  if (ignorados === null || ignorados.includes('./')) return nada;
  /** @type {Set<string>} */ const conSeguimiento = new Set();
  for (const r of nombresDeGit(base, ['ls-files', '-z']) ?? []) {
    for (let d = path.posix.dirname(r); d !== '.' && !conSeguimiento.has(d); d = path.posix.dirname(d)) conSeguimiento.add(d);
  }
  return { ignorados: new Set(ignorados.map((r) => r.replace(/\/$/, ''))), conSeguimiento };
}

/** @param {string} nombre */
const pareceClave = (nombre) => !FICHAS_DE_DISENO.test(nombre) && (esArchivoSensible(nombre) || esVetada(nombre));

/**
 * Recorre `base` sin seguir enlaces. No lee contenidos.
 * @param {string} base  carpeta absoluta
 * @param {{ limites?: Partial<typeof LIMITES> }} [o]
 * @returns {{ archivos: { ruta: string, tam: number, modo: number }[], omitidos: Omitido[], excede: string|null }}
 */
export function recorrer(base, o = {}) {
  const limites = { ...LIMITES, ...(o.limites ?? {}) };
  const { ignorados, conSeguimiento } = segunGit(base);
  /** @type {{ ruta: string, tam: number, modo: number }[]} */ const archivos = [];
  /** @type {Omitido[]} */ const omitidos = [];
  /** @type {string|null} */ let excede = null;
  let bytes = 0;
  const fuera = (/** @type {string} */ ruta, /** @type {Clase} */ clase) => { omitidos.push({ ruta, clase, motivo: MOTIVOS[clase] }); };

  const mirar = (/** @type {string} */ dir) => {
    const entradas = fs.readdirSync(path.join(base, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    const conManifiesto = entradas.some((e) => MANIFIESTOS.includes(e.name));
    for (const ent of entradas) {
      if (excede !== null) return;
      const rel = dir === '' ? ent.name : `${dir}/${ent.name}`;
      const nombre = ent.name.toLowerCase();
      if (nombre === '.git') { fuera(rel, 'repositorio'); continue; }
      if (INSTRUCCIONES.has(nombre) || DESTINOS_DE_LA_HERRAMIENTA.carpetas.has(rel) || DESTINOS_DE_LA_HERRAMIENTA.archivos.has(rel)) { fuera(rel, 'fragua'); continue; }
      if (ent.isSymbolicLink()) { fuera(rel, 'enlace'); continue; }
      if (DE_ENTORNO.test(ent.name)) { fuera(rel, 'entorno'); continue; }
      if (ent.isDirectory()) {
        const seguida = conSeguimiento.has(rel);
        if (DEPENDENCIAS.has(nombre)) fuera(rel, 'dependencias');
        else if (!seguida && (GENERADAS.has(nombre) || (conManifiesto && GENERADAS_CON_MANIFIESTO.has(nombre)))) fuera(rel, 'generada');
        else if (pareceClave(ent.name)) fuera(rel, 'secreto');
        else if (ignorados.has(rel)) fuera(rel, 'ignorado');
        else if (fs.existsSync(path.join(base, rel, '.git'))) fuera(rel, 'repositorio');
        else mirar(rel);
        continue;
      }
      if (!ent.isFile()) { fuera(rel, 'especial'); continue; }
      if (BASE_DE_DATOS.test(ent.name)) { fuera(rel, 'datos'); continue; }
      if (ignorados.has(rel)) { fuera(rel, 'ignorado'); continue; }
      if (pareceClave(ent.name)) { fuera(rel, 'secreto'); continue; }
      const st = fs.lstatSync(path.join(base, rel));
      if (st.size > limites.maxBytesArchivo) { fuera(rel, 'grande'); continue; }
      bytes += st.size;
      if (archivos.length >= limites.maxArchivos) excede = `tiene más de ${limites.maxArchivos} archivos`;
      else if (bytes > limites.maxBytesTotal) excede = `ocupa más de ${Math.round(limites.maxBytesTotal / 1024 / 1024)} MB`;
      else archivos.push({ ruta: rel, tam: st.size, modo: st.mode & 0o777 });
    }
  };
  mirar('');
  return { archivos, omitidos, excede };
}

/** Los dos sistemas donde `Foto.png` y `foto.png` son el mismo archivo. @param {string} ruta */
export const clave = (ruta) => (process.platform === 'win32' || process.platform === 'darwin' ? canonica(ruta) : ruta);

/** ¿Está esa ruta, o una carpeta que la contiene, entre lo omitido? @param {Omitido[]} omitidos @returns {(ruta: string) => Omitido|undefined} */
export function buscadorDeOmitidos(omitidos) {
  const por = new Map(omitidos.map((x) => [clave(x.ruta), x]));
  return (ruta) => {
    for (let r = clave(ruta); r !== '.' && r !== '/'; r = path.posix.dirname(r)) { const x = por.get(r); if (x) return x; }
    return undefined;
  };
}
