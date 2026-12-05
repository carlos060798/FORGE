#!/usr/bin/env node
/**
 * Prepara la copia pública (spec 2026-12-06-publicar-sin-enlaces-rotos): un commit con el contenido de un origen menos lo
 * listado en `docs/no-publicables.txt`, colocado a continuación de la entrega anterior. No envía nada a ningún sitio y no
 * toca la rama, el índice ni los archivos de trabajo: usa un índice temporal.
 *
 *   node scripts/copia-publica.mjs --padre <commit> [--origen <commit>] [--mensaje <texto>]
 *
 * Imprime el identificador del commit. Salida 0; 1 si no se puede generar (p. ej. un documento publicable enlaza uno que no
 * se publica); 2 si faltan datos. El origen es lo CONFIRMADO (HEAD si no se indica): lo que esté sin confirmar no entra.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Lista de lo que no se publica: una ruta por línea desde la raíz; las carpetas acaban en «/»; «#» comenta. */
export const LISTA = 'docs/no-publicables.txt';
/** Archivo que solo existe en una copia pública: lo escribe este guion. */
export const MARCA = 'docs/COPIA-PUBLICA.txt';
export const REPOSITORIO = 'https://github.com/carlos060798/FORGE';

const TEXTO_DE_MARCA = `Esta es una copia pública de Fragua, generada con scripts/copia-publica.mjs.
No lleva lo que lista ${LISTA}. Las comprobaciones que lo leen se omiten aquí y dicen por qué.
`;

/** @param {string} texto */
export function leerLista(texto) {
  const rutas = texto.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'));
  for (const r of rutas) {
    if (r.startsWith('/') || r.includes('\\') || r.split('/').includes('..') || r === './') throw new Error(`${LISTA}: ruta no válida «${r}»`);
  }
  return rutas;
}

/** ¿La ruta (desde la raíz, con «/») está en la lista, ella o una carpeta que la contiene? @param {string} ruta @param {string[]} lista */
export function esNoPublicable(ruta, lista) {
  const limpia = ruta.replace(/\/+$/, '');
  return lista.some((e) => (e.endsWith('/') ? `${limpia}/`.startsWith(e) : limpia === e));
}

/**
 * Por qué una comprobación puede omitir `ruta`, o null si tiene que exigirla. Solo se omite en una copia marcada como
 * pública, para algo listado y que de verdad no está.
 * @param {string} raiz @param {string} ruta
 * @returns {string | null}
 */
export function motivoDeOmision(raiz, ruta) {
  if (!existsSync(join(raiz, MARCA)) || !existsSync(join(raiz, LISTA)) || existsSync(join(raiz, ruta))) return null;
  if (!esNoPublicable(ruta, leerLista(readFileSync(join(raiz, LISTA), 'utf8')))) return null;
  return `copia pública: ${ruta} no se publica (${LISTA})`;
}

/** Destinos de los enlaces, imágenes, referencias y etiquetas HTML de un Markdown, sin contar el código. @param {string} texto */
export function destinos(texto) {
  const sinCodigo = texto.replace(/\r\n/g, '\n')
    .replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1[ \t]*$/gm, '')
    .replace(/(`+)[^\n]*?\1/g, '``');
  const patrones = [
    /!?\[(?:[^[\]]|\[[^[\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g,
    /^ {0,3}\[[^\]^]+\]:[ \t]+<?([^\s>]+)>?/gm,
    /<(?:a|img)\b[^>]*?\b(?:href|src)="([^"]+)"/g,
  ];
  return patrones.flatMap((p) => [...sinCodigo.matchAll(p)].map((m) => m[1]));
}

/** Rutas citadas como dirección del repositorio público (`…/blob/main/<ruta>` o `…/tree/main/<ruta>`). @param {string} texto */
export function rutasDelRepositorio(texto) {
  const base = REPOSITORIO.replace(/[.]/g, '\\.');
  return [...texto.matchAll(new RegExp(`${base}/(?:blob|tree)/(?:main|HEAD)/([^\\s)"'<>#?\`]+)`, 'g'))]
    .map((m) => m[1].replace(/[.,;:/]+$/, ''));
}

/**
 * Enlaces de documentos publicables hacia algo que no se publica. Las carpetas cuentan si todo lo que hay en la lista las
 * cubre (la propia carpeta listada).
 * @param {{ ruta: string, texto: string }[]} documentos @param {string[]} lista
 * @param {string[]} [archivos] todos los archivos del origen: sirve para ver carpetas que se quedarían vacías
 * @returns {string[]} «documento -> enlace»
 */
export function enlacesAlNoPublicable(documentos, lista, archivos = []) {
  const vaciada = (/** @type {string} */ carpeta) => {
    const dentro = archivos.filter((a) => a.startsWith(`${carpeta}/`));
    return dentro.length > 0 && dentro.every((a) => esNoPublicable(a, lista));
  };
  const malos = [];
  for (const { ruta, texto } of documentos) {
    const relativos = destinos(texto)
      .filter((d) => !/^([a-z][a-z0-9+.-]*:|#)/i.test(d))
      .map((d) => {
        let camino = d.split('#')[0].split('?')[0];
        try { camino = decodeURIComponent(camino); } catch { /* se compara tal cual */ }
        return { d, destino: camino === '' ? '' : posix.normalize(posix.join(posix.dirname(ruta), camino)).replace(/\/+$/, '') };
      });
    const absolutos = rutasDelRepositorio(destinos(texto).join('\n')).map((r) => ({ d: r, destino: r }));
    for (const { d, destino } of [...relativos, ...absolutos]) {
      if (destino !== '' && destino !== '.' && (esNoPublicable(destino, lista) || vaciada(destino))) malos.push(`${ruta} -> ${d}`);
    }
  }
  return malos;
}

/** @param {string} raiz @param {string[]} args @param {{ entrada?: string, env?: NodeJS.ProcessEnv, binario?: boolean }} [opciones] */
function git(raiz, args, { entrada, env, binario = false } = {}) {
  const r = spawnSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: raiz, input: entrada, env: env ?? process.env, encoding: binario ? undefined : 'utf8', maxBuffer: 256 * 1048576 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falló: ${String(r.stderr || r.error?.message).trim()}`);
  return r.stdout;
}

/** Documentos Markdown publicables de un commit, con su texto. @param {string} raiz @param {string} commit @param {string[]} lista */
function contenidoDe(raiz, commit, lista) {
  const entradas = String(git(raiz, ['ls-tree', '-r', '-z', '--full-tree', commit])).split('\0').filter(Boolean).map((l) => {
    const [datos, ruta] = l.split('\t');
    return { objeto: datos.split(' ')[2], ruta };
  });
  const md = entradas.filter((e) => e.ruta.endsWith('.md') && !esNoPublicable(e.ruta, lista));
  const salida = /** @type {Buffer} */ (/** @type {unknown} */ (git(raiz, ['cat-file', '--batch'], { entrada: md.map((e) => `${e.objeto}\n`).join(''), binario: true })));
  let posicion = 0;
  const documentos = md.map((e) => {
    const finDeCabecera = salida.indexOf(10, posicion);
    const largo = Number(salida.subarray(posicion, finDeCabecera).toString('utf8').split(' ')[2]);
    const texto = salida.subarray(finDeCabecera + 1, finDeCabecera + 1 + largo).toString('utf8');
    posicion = finDeCabecera + 1 + largo + 1;
    return { ruta: e.ruta, texto };
  });
  return { documentos, archivos: entradas.map((e) => e.ruta) };
}

/**
 * Genera el commit de la copia pública. No mueve ninguna rama.
 * @param {{ raiz: string, padre: string, origen?: string, mensaje?: string }} opciones
 * @returns {string} identificador del commit
 */
export function prepararCopia({ raiz, padre, origen = 'HEAD', mensaje }) {
  const resolver = (/** @type {string} */ r) => String(git(raiz, ['rev-parse', '--verify', '--end-of-options', `${r}^{commit}`])).trim();
  const desde = resolver(origen);
  const anterior = resolver(padre);
  const lista = leerLista(String(git(raiz, ['show', `${desde}:${LISTA}`])));
  const { documentos, archivos } = contenidoDe(raiz, desde, lista);
  const malos = enlacesAlNoPublicable(documentos, lista, archivos);
  if (malos.length > 0) throw new Error(`no se genera la copia: documentos publicables enlazan lo que no se publica:\n  ${malos.join('\n  ')}`);

  const temporal = mkdtempSync(join(tmpdir(), 'fragua-copia-publica-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(temporal, 'indice') };
    git(raiz, ['read-tree', desde], { env });
    // -f solo salta la comparación con el trabajo en curso; con --cached no se borra ningún archivo del disco
    if (lista.length > 0) git(raiz, ['--literal-pathspecs', 'rm', '--cached', '-r', '-f', '-q', '--ignore-unmatch', '--', ...lista], { env });
    const marca = String(git(raiz, ['hash-object', '-w', '--stdin'], { entrada: TEXTO_DE_MARCA, env })).trim();
    git(raiz, ['update-index', '--add', '--cacheinfo', `100644,${marca},${MARCA}`], { env });
    const arbol = String(git(raiz, ['write-tree'], { env })).trim();
    const quedan = String(git(raiz, ['ls-tree', '-r', '-z', '--name-only', '--full-tree', arbol])).split('\0').filter((a) => a && esNoPublicable(a, lista));
    if (quedan.length > 0) throw new Error(`la copia todavía lleva lo que no se publica: ${quedan.join(', ')}`);
    return String(git(raiz, ['commit-tree', arbol, '-p', anterior, '-m', mensaje ?? 'Copia pública de Fragua, sin los informes internos.'])).trim();
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
}

/** @param {string[]} args */
function opciones(args) {
  /** @type {Record<string, string>} */
  const o = {};
  for (let i = 0; i < args.length; i += 2) {
    const nombre = /^--(padre|origen|mensaje)$/.exec(args[i])?.[1];
    if (!nombre || args[i + 1] === undefined) return null;
    o[nombre] = args[i + 1];
  }
  return o.padre ? o : null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = opciones(process.argv.slice(2));
  if (!o) {
    process.stderr.write('Uso: node scripts/copia-publica.mjs --padre <commit de la entrega anterior> [--origen <commit>] [--mensaje <texto>]\n');
    process.exit(2);
  }
  try {
    const raiz = String(git(process.cwd(), ['rev-parse', '--show-toplevel'])).trim();
    const commit = prepararCopia({ raiz, padre: o.padre, origen: o.origen, mensaje: o.mensaje });
    process.stdout.write(`${commit}\n`);
    process.stderr.write('Copia preparada. No se ha enviado nada ni se ha movido ninguna rama; enviarla es una decisión del dueño.\n');
  } catch (e) {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  }
}
