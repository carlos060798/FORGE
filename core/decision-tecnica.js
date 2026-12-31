// @ts-check
/**
 * decision-tecnica.js — La tecnología decidida para la especificación activa (E4-03, D-14)
 *
 * Vive en `.sdd/especificaciones/<id>/decision-tecnica.yaml`, junto al plan: la especificación no nombra tecnología. Entra
 * en la firma única y el motor la lee antes de adivinar por los manifiestos. Solo se leen pares `clave: valor` de primer
 * nivel: `lenguaje` (obligatorio), `marco`, `datos` y `orden_de_pruebas`.
 *
 * El archivo lo puede escribir un modelo, así que `orden_de_pruebas` solo se usa si es una de las órdenes conocidas del
 * lenguaje: nunca se ejecuta texto libre sacado de aquí.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { leerEstadoProyecto } from './state-store.js';
import { specActiva } from './tareas.js';
import { raizDeSdd } from './copia/raiz.js';

export const NOMBRE_DECISION = 'decision-tecnica.yaml';

const ALIAS = /** @type {Record<string, string>} */ ({ js: 'javascript', node: 'javascript', ts: 'typescript', py: 'python', golang: 'go', 'c#': 'csharp', html: 'estatico', 'estático': 'estatico' });

const JS = ['npm test', 'node --test', 'npx vitest run', 'npx jest', 'npx mocha'];
/** Por lenguaje: las órdenes de prueba que se aceptan del archivo y los manifiestos que lo acreditan */
export const LENGUAJES = /** @type {Record<string, { ordenes: string[], manifiestos: (string|RegExp)[] }>} */ ({
  javascript: { ordenes: JS, manifiestos: ['package.json'] },
  typescript: { ordenes: JS, manifiestos: ['package.json'] },
  python: { ordenes: ['python -m pytest', 'python -m unittest discover'], manifiestos: ['pyproject.toml', 'setup.py', 'requirements.txt'] },
  go: { ordenes: ['go test ./...'], manifiestos: ['go.mod'] },
  rust: { ordenes: ['cargo test'], manifiestos: ['Cargo.toml'] },
  java: { ordenes: ['mvn test -q', './gradlew test'], manifiestos: ['pom.xml', 'build.gradle', 'build.gradle.kts'] },
  csharp: { ordenes: ['dotnet test'], manifiestos: [/\.(csproj|sln)$/i] },
  ruby: { ordenes: ['bundle exec rspec', 'bundle exec rake test'], manifiestos: ['Gemfile', /\.gemspec$/i] },
  php: { ordenes: ['./vendor/bin/phpunit', 'php artisan test'], manifiestos: ['composer.json'] },
  dart: { ordenes: ['dart test', 'flutter test'], manifiestos: ['pubspec.yaml'] },
  estatico: { ordenes: [], manifiestos: [] },
});

/** @typedef {{ lenguaje: string, marco: string|null, datos: string|null, orden_de_pruebas: string|null, ruta: string, texto: string }} Decision */

export class ErrorDecision extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorDecision';
  }
}

/**
 * Ruta relativa del archivo de la especificación activa; `null` si no hay especificación activa. Con `estado.json`
 * ilegible no se sabe si hay decisión: `ErrorDecision` con el motivo, nunca `null` (E1-08).
 * @param {string} cwd @param {Record<string, any>} [estado]
 */
export function rutaDeDecision(cwd, estado) {
  /** @type {any} */ let e = estado;
  if (!e) {
    try { e = leerEstadoProyecto(cwd); } catch (err) { throw new ErrorDecision(/** @type {Error} */ (err).message); }
  }
  const spec = specActiva(e);
  return spec ? `.sdd/especificaciones/${String(spec)}/${NOMBRE_DECISION}` : null;
}

/** El valor de una línea, sin comillas ni comentario. @param {string} bruto */
function valor(bruto) {
  const comillas = /^(["'])(.*?)\1/.exec(bruto);
  const v = (comillas ? comillas[2] : bruto.replace(/(^|\s)#.*$/, '')).replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, 120);
  return v === '' || /^(ninguno|ninguna|null|~|-)$/i.test(v) ? null : v;
}

/**
 * La decisión vigente, o `null` si no hay. Si el archivo existe y no se entiende, `ErrorDecision`: no se adivina.
 * @param {string} cwd @param {Record<string, any>} [estado] @returns {Decision|null}
 */
export function leerDecision(cwd, estado) {
  const ruta = rutaDeDecision(cwd, estado);
  if (ruta === null) return null;
  let texto;
  try { texto = readFileSync(join(raizDeSdd(cwd), ruta), 'utf8'); } catch (e) {
    const codigo = /** @type {NodeJS.ErrnoException} */ (e).code;
    if (codigo === 'ENOENT' || codigo === 'ENOTDIR') return null;
    throw new ErrorDecision(`No se puede leer ${ruta} (${codigo ?? 'error'}).`);
  }
  texto = texto.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  /** @type {Record<string, string|null>} */ const campos = {};
  for (const linea of texto.split('\n')) {
    const m = /^([a-z_]+)[ \t]*:[ \t]*(.*)$/.exec(linea);
    if (m) campos[m[1]] = valor(m[2]);
  }
  const dicho = String(campos.lenguaje ?? '').toLowerCase();
  const lenguaje = ALIAS[dicho] ?? dicho;
  if (!Object.hasOwn(LENGUAJES, lenguaje)) {
    throw new ErrorDecision(`${ruta} no dice un «lenguaje:» reconocido (${Object.keys(LENGUAJES).join(', ')}). Corrígelo o bórralo.`);
  }
  return { lenguaje, marco: campos.marco ?? null, datos: campos.datos ?? null, orden_de_pruebas: campos.orden_de_pruebas ?? null, ruta, texto };
}

/** @param {string} cwd @param {string} lenguaje @returns {string[]} los manifiestos de ese lenguaje que hay en la carpeta */
function manifiestosPresentes(cwd, lenguaje) {
  let nombres = [];
  try { nombres = readdirSync(cwd); } catch { return []; }
  return LENGUAJES[lenguaje].manifiestos.flatMap((m) => (typeof m === 'string' ? (existsSync(join(cwd, m)) ? [m] : []) : nombres.filter((n) => m.test(n))));
}

/**
 * Choca si la carpeta tiene un manifiesto de otro lenguaje y ninguno del decidido. Un proyecto vacío no choca.
 * @param {string} cwd @param {Decision} d @returns {string|null} el manifiesto que sobra
 */
export function choqueConManifiesto(cwd, d) {
  if (d.lenguaje === 'estatico' || manifiestosPresentes(cwd, d.lenguaje).length > 0) return null;
  for (const otro of Object.keys(LENGUAJES)) {
    const [hay] = manifiestosPresentes(cwd, otro);
    if (hay) return hay;
  }
  return null;
}
