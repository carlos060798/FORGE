/**
 * preparar-imagen.js — Imagen con las dependencias declaradas del proyecto (ADR-03)
 *
 * Dos fases separadas: aquí se instala, con red, solo lo que declaran los
 * manifiestos (el contexto de construcción no contiene código del proyecto);
 * el código generado se ejecuta después sobre esta imagen, sin red.
 *
 * Las dependencias quedan en /deps y la copia de trabajo se monta en /deps/work:
 * la resolución de módulos sube de carpeta y las encuentra sin tocar la copia.
 */

import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import { problemaConPytest } from '../pytest-deteccion.js';

export const DIR_DEPS    = '/deps';
export const DIR_TRABAJO = '/deps/work';

// Las bases van fijadas por digest (`etiqueta@sha256:…`, índice multi-arquitectura) para que una etiqueta movida en el registro
// no cambie lo que juzga las pruebas (informe SEGURIDAD-CIBER C-08). Digests obtenidos el 2026-11-06 con `docker pull` + `docker image inspect`.
// Fijar congela también los parches de seguridad: para actualizar, repite el pull y sustituye el digest aquí (Dependabot no ve este archivo).
export const IMAGENES_BASE = {
  javascript: 'node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202',
  typescript: 'node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202',
  python:     'python:3.12-slim@sha256:4840d514c583a4d3d8cad3940e68dee6f0f6f3635c12fcd0a3d74c21a5b93a54',
  go:         'golang:1.23-alpine@sha256:383395b794dffa5b53012a212365d40c8e37109a626ca30d6151c8348d380b5f',
};

const MANIFIESTOS = {
  javascript: ['package.json', 'package-lock.json'],
  typescript: ['package.json', 'package-lock.json'],
  python:     ['requirements.txt'],
  go:         ['go.mod', 'go.sum'],
};

/** Etiqueta corta del lenguaje en el nombre de la imagen preparada. */
const ETIQUETA = { javascript: 'node', typescript: 'node', python: 'python', go: 'go' };

const SOPORTADOS = 'JavaScript/TypeScript, Python y Go';

export class ErrorPreparacion extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorPreparacion';
  }
}

/**
 * Problemas que se pueden detectar antes de gastar nada: lenguaje sin soporte, o
 * dependencias declaradas donde la imagen preparada no las lee.
 * @param {string} cwd @param {string} lenguaje
 * @returns {string|null} descripción del problema, o null si todo va bien
 */
export function comprobarProyecto(cwd, lenguaje, testCmd) {
  if (!lenguajeCubierto(lenguaje)) {
    return `El ciclo verificado no cubre todavía proyectos en "${lenguaje}" (solo ${SOPORTADOS}).`;
  }
  if (lenguaje === 'go' && !fs.existsSync(path.join(cwd, 'go.mod'))) {
    return 'El proyecto Go no tiene go.mod en la raíz: el ciclo lo necesita para resolver los módulos.';
  }
  if (lenguaje === 'python' && !fs.existsSync(path.join(cwd, 'requirements.txt')) && fs.existsSync(path.join(cwd, 'pyproject.toml'))) {
    return 'El proyecto Python declara sus dependencias solo en pyproject.toml; el ciclo las instala únicamente desde requirements.txt. Añade un requirements.txt.';
  }
  // Elegir pytest sin que la imagen lo instale gastaría todas las iteraciones en un fallo que nadie puede arreglar
  if (lenguaje === 'python') {
    const problema = problemaConPytest(cwd, testCmd) ?? requisitosDelProyecto(cwd);
    if (problema) return problema;
  }
  return null;
}

// Lo único que se admite en requirements.txt (E2-05). pip aplica las opciones del archivo DESPUÉS de las de la orden: un
// `--no-binary` anula `--only-binary=:all:` y construye desde el código fuente, que ejecuta `setup.py` con red. Lista cerrada
// (y nombres completos, porque pip acepta abreviaturas): lo que no se reconoce, no se construye.
// `--only-binary :none:` vacía la lista que pone la orden, así que tampoco vale
const OPCION_ADMITIDA = /^--only-binary[= \t]+(?!\S*:none:)\S+$|^(--require-hashes|--prefer-binary|--no-index)$/;
/** CA-001-14 (decisión 540 §3.17): por qué no se admite cada una; el resto recibe el motivo general. @type {[RegExp, string][]} */
const MOTIVOS_DE_RECHAZO = [
  [/^(-i|--index-url|--extra-index-url|-f|--find-links)/, 'cambia de dónde se descargan los paquetes'],
  [/^--trusted-host/, 'deja de comprobar el certificado de ese servidor'],
  [/^--pre(\s|$)/, 'permite instalar versiones preliminares'],
  [/^(-e|--editable)/, 'instala en modo editable, construyendo el código de esa carpeta o repositorio'],
  [/^(--no-binary|--only-binary)/, 'obliga o permite construir desde el código fuente, que ejecuta setup.py con red'],
];
const REQUISITO = /^[A-Za-z0-9][A-Za-z0-9._-]*[ \t]*(\[[A-Za-z0-9._, \t-]*\])?[ \t]*(\(?[ \t]*([<>=!~]{1,3}[ \t]*[A-Za-z0-9.*+!_]+[ \t]*,?[ \t]*)+\)?)?[ \t]*(;[^@]*)?$/;
/** Una rueda ya construida por dirección: no ejecuta nada al instalarse. */
const RUEDA = /^[A-Za-z0-9][A-Za-z0-9._-]*[ \t]*(\[[A-Za-z0-9._, \t-]*\])?[ \t]*@[ \t]*https?:\/\/\S+\.whl(#sha256=[0-9a-f]+)?[ \t]*(;[^@]*)?$/;
/** pip corta las líneas con las mismas marcas que Python, no solo con el salto de línea. */
const FIN_DE_LINEA = /\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/;

/**
 * @param {string} texto  contenido de requirements.txt
 * @returns {string|null} qué línea no se admite, o null si todas valen
 */
export function problemaConRequisitos(texto) {
  const lineas = texto.replace(/^\uFEFF/, '').split(FIN_DE_LINEA);
  const no = (/** @type {number} */ i, /** @type {string} */ por) => `requirements.txt, línea ${i + 1}: ${por}. La imagen solo instala paquetes ya construidos (--only-binary): quita esa línea o deja un requisito normal («nombre==versión»).`;
  for (let i = 0; i < lineas.length; i++) {
    if (i < 2 && /^[ \t\f]*#.*coding[:=][ \t]*(?!utf-?8)[-\w.]+/i.test(lineas[i])) return no(i, 'declara otra codificación y pip leería un texto distinto del que se ve');
    let linea = lineas[i];
    const inicio = i;
    while (linea.endsWith('\\') && !/^\s*#/.test(linea) && i + 1 < lineas.length) linea = linea.slice(0, -1) + lineas[++i];
    linea = linea.replace(/(^|\s+)#.*$/, '').trim();
    if (!linea) continue;
    if (linea.startsWith('-')) {
      if (!OPCION_ADMITIDA.test(linea)) return no(inicio, `es una opción de pip que no se admite${MOTIVOS_DE_RECHAZO.filter(([re]) => re.test(linea)).map(([, motivo]) => `: ${motivo}`)[0] ?? ''}`);
      continue;
    }
    const sinHashes = linea.replace(/[ \t]+--hash[= ]sha(256|384|512):[0-9a-f]+/g, '').trim();
    if (!REQUISITO.test(sinHashes) && !RUEDA.test(sinHashes)) return no(inicio, 'no es un requisito por nombre y versión ni una rueda (.whl)');
  }
  return null;
}

/** @param {string} cwd @returns {string|null} */
function requisitosDelProyecto(cwd) {
  const ruta = path.join(cwd, 'requirements.txt');
  return fs.existsSync(ruta) ? problemaConRequisitos(fs.readFileSync(ruta, 'utf8')) : null;
}

/** @param {string} lenguaje */
export function lenguajeCubierto(lenguaje) {
  return lenguaje in IMAGENES_BASE;
}

/**
 * @param {string} cwd
 * @param {string} lenguaje
 * @returns {string[]} manifiestos presentes en la raíz del proyecto
 */
export function manifiestosPresentes(cwd, lenguaje) {
  return (MANIFIESTOS[lenguaje] ?? []).filter((m) => fs.existsSync(path.join(cwd, m)));
}

/** ¿Declara el proyecto alguna dependencia que haya que instalar? */
function declaraDependencias(cwd, lenguaje, presentes) {
  if (presentes.length === 0) return false;
  if (lenguaje === 'python') return fs.readFileSync(path.join(cwd, 'requirements.txt'), 'utf8').split(/\r?\n/).some((l) => l.trim() && !l.trim().startsWith('#'));
  if (lenguaje === 'go') {
    // Hay algo que descargar si go.mod exige módulos (en bloque o en línea)
    const mod = fs.readFileSync(path.join(cwd, 'go.mod'), 'utf8').replace(/\/\/.*$/gm, '');
    return /^\s*require\s*\(?\s*\S+\s+v\S+/m.test(mod) || /^\s*require\s*\(\s*$/m.test(mod);
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
    return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length > 0;
  } catch {
    return false;
  }
}

/**
 * @param {string} lenguaje
 * @param {string} base
 * @param {string[]} presentes
 * @param {boolean} [conHashes] requirements.txt trae hashes (--hash=sha256:…): se exigen
 */
export function dockerfile(lenguaje, base, presentes, conHashes = false) {
  const lineas = [`FROM ${base}`, `WORKDIR ${DIR_DEPS}`, `COPY ${presentes.join(' ')} ./`];
  if (lenguaje === 'python') {
    // --only-binary: sin ruedas no se ejecuta setup.py (código ajeno con red durante la instalación)
    lineas.push(`RUN pip install --no-cache-dir --disable-pip-version-check --only-binary=:all:${conHashes ? ' --require-hashes' : ''} -r requirements.txt`);
  } else if (lenguaje === 'go') {
    // Los módulos se descargan aquí, con red; después se ejecuta sin red y de solo lectura
    lineas.push(`ENV GOMODCACHE=${DIR_DEPS}/gomod GOTOOLCHAIN=local GOFLAGS=-buildvcs=false GOCACHE=${DIR_DEPS}/gocache CGO_ENABLED=0`);
    lineas.push('RUN go mod download');
    // Sin esto, cada ejecucion compilaria la biblioteca estandar (70-95 s con 1 CPU). La cache se copia a /tmp al arrancar
    lineas.push('RUN go build testing fmt os io bufio bytes strings errors sort strconv time sync context math unicode/utf8 encoding/json path/filepath');
    // `go build` no deja en la caché lo que solo usan las pruebas (el arranque de `testing`, lo que mira `go vet`): un `go test`
    // trivial seguía tardando 33 s en cada contenedor nuevo y 2 s el segundo (medido el 2026-12-04). Se ejecuta una prueba de verdad
    // en un módulo desechable, fuera del proyecto, que no queda en la imagen.
    lineas.push('RUN mkdir -p /tmp/calienta && cd /tmp/calienta && go mod init calienta && printf \'package calienta\\n\' > c.go && printf \'package calienta\\n\\nimport "testing"\\n\\nfunc TestC(t *testing.T) {}\\n\' > c_test.go && go test ./... && cd / && rm -rf /tmp/calienta');
  } else {
    // --ignore-scripts: los scripts de instalación de un paquete son código ajeno con red
    const instalar = presentes.includes('package-lock.json') ? 'npm ci' : 'npm install';
    const base = `${instalar} --ignore-scripts --no-audit --no-fund`;
    // Sin lockfile, `npm install` de npm 10 puede morir resolviendo pares con «Cannot read properties of null (reading 'edgesOut')»
    // (bug de arborist, reproducido con vitest 5.0.3 + vite 8.3.4). Solo si falla se reintenta con --legacy-peer-deps;
    // con lockfile (`npm ci`) no se resuelve nada y no hace falta.
    lineas.push(instalar === 'npm install' ? `RUN ${base} || ${base} --legacy-peer-deps` : `RUN ${base}`);
    lineas.push(`ENV PATH=${DIR_DEPS}/node_modules/.bin:$PATH`);
  }
  return lineas.join('\n') + '\n';
}

/**
 * `dirConstruccion` es una carpeta temporal para el contexto; se elimina al terminar.
 *
 * @param {{
 *   cwd: string,
 *   lenguaje: string,
 *   cli: import('./docker-cli.js').DockerCli,
 *   dirConstruccion: string,
 *   base?: string,
 *   descargarBase?: boolean,   // descargar la imagen base (con red) si no esta en el equipo; solo lo pide el CLI
 * }} opciones
 * @returns {Promise<{ imagen: string, construida: boolean, huella: string|null }>}
 */
export async function prepararImagen(opciones) {
  const { cwd, lenguaje, cli, dirConstruccion } = opciones;
  if (!lenguajeCubierto(lenguaje)) {
    throw new ErrorPreparacion(`El ciclo verificado no cubre todavía proyectos en "${lenguaje}" (solo ${SOPORTADOS}).`);
  }
  const problema = lenguaje === 'python' ? requisitosDelProyecto(cwd) : null;
  if (problema) throw new ErrorPreparacion(problema);
  const base      = opciones.base ?? IMAGENES_BASE[lenguaje];
  const presentes = manifiestosPresentes(cwd, lenguaje);

  // Sin dependencias declaradas no hay nada que instalar: se usa la imagen base
  // Go siempre usa imagen propia: lleva la cache de compilacion de la biblioteca estandar ya calentada
  if (lenguaje !== 'go' && !declaraDependencias(cwd, lenguaje, presentes)) {
    // La ejecucion usa --pull never: en un equipo que nunca ha descargado la base, la primera vez fallaria
    if (opciones.descargarBase && !(await cli.existeImagen(base))) {
      const p = await cli.descargar(base);
      if (!p.ok) throw new ErrorPreparacion(`No se pudo descargar la imagen base ${base}: ${p.error}`);
    }
    return { imagen: base, construida: false, huella: null };
  }

  const conHashes = lenguaje === 'python' && /--hash=sha256:/.test(fs.readFileSync(path.join(cwd, 'requirements.txt'), 'utf8'));
  const texto  = dockerfile(lenguaje, base, presentes, conHashes);
  const hash   = createHash('sha256').update(texto);
  for (const m of presentes) hash.update(m).update(fs.readFileSync(path.join(cwd, m)));
  const huella = hash.digest('hex').slice(0, 16);
  const imagen = `forge-sbx:${ETIQUETA[lenguaje] ?? 'node'}-${huella}`;

  if (await cli.existeImagen(imagen)) return { imagen, construida: false, huella };

  fs.rmSync(dirConstruccion, { recursive: true, force: true });
  fs.mkdirSync(dirConstruccion, { recursive: true });
  try {
    for (const m of presentes) fs.copyFileSync(path.join(cwd, m), path.join(dirConstruccion, m));
    fs.writeFileSync(path.join(dirConstruccion, 'Dockerfile'), texto, 'utf8');
    const r = await cli.build(imagen, dirConstruccion);
    if (!r.ok) throw new ErrorPreparacion(`No se pudo preparar la imagen con las dependencias: ${r.error}`);
  } finally {
    fs.rmSync(dirConstruccion, { recursive: true, force: true });
  }
  return { imagen, construida: true, huella };
}
