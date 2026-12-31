// @ts-check
/**
 * preparar.js — El manifiesto mínimo de un proyecto vacío con la tecnología ya decidida (E4-04, ADR-98). Sin modelo.
 *
 * El implementador no puede crear manifiestos (contratos.js), así que un proyecto vacío no tenía con qué arrancar. Aquí
 * se crea el del lenguaje decidido, sin ninguna dependencia: instalar algo lo sigue decidiendo una persona. Con cualquier
 * manifiesto ya presente no se escribe nada, y nunca se sobrescribe un archivo.
 */

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PRESENTES = ['package.json', 'pyproject.toml', 'setup.py', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'Gemfile', 'composer.json', 'pubspec.yaml'];

const PAQUETE = `${JSON.stringify({ name: 'app', version: '0.0.0', private: true, type: 'module', scripts: { test: 'node --test' } }, null, 2)}\n`;

/** @type {Record<string, [string, string]>} */
const MINIMOS = {
  javascript: ['package.json', PAQUETE],
  typescript: ['package.json', PAQUETE],
  // Sin uv.lock ni poetry.lock, el ciclo instala desde requirements.txt (preparar-imagen.js): un pyproject.toml a secas se rechaza
  python: ['requirements.txt', '# Sin dependencias. Añade aquí las que apruebes, una por línea.\n'],
  go: ['go.mod', 'module app\n\ngo 1.23\n'],
};

/** El manifiesto que falta, si falta alguno. @param {string} cwd @param {{ lenguaje: string } | null} decision */
function porCrear(cwd, decision) {
  const minimo = decision && Object.hasOwn(MINIMOS, decision.lenguaje) ? MINIMOS[decision.lenguaje] : null;
  return !minimo || PRESENTES.some((m) => existsSync(join(cwd, m))) ? null : minimo;
}

/**
 * Los guiones que tendrá el `package.json` que se va a crear: la firma los cubre desde antes de crearlo, para que el
 * paso preparar no parezca un cambio de lo aprobado.
 * @param {string} cwd @param {{ lenguaje: string } | null} decision @returns {Record<string, string>}
 */
export function guionesPrevistos(cwd, decision) {
  const minimo = porCrear(cwd, decision);
  return minimo?.[0] === 'package.json' ? JSON.parse(minimo[1]).scripts : {};
}

/**
 * @param {string} cwd @param {{ lenguaje: string } | null} decision  la decisión de tecnología vigente (E4-03)
 * @returns {string[]} los archivos creados
 */
export function prepararProyecto(cwd, decision) {
  const minimo = porCrear(cwd, decision);
  if (!minimo) return [];
  const [ruta, texto] = minimo;
  writeFileSync(join(cwd, ruta), texto, { flag: 'wx' });
  return [ruta];
}
