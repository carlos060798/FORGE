/**
 * runners/index.js — Factory: StackInfo → Runner
 */

export { NodeRunner, createNodeRunner } from './node-runner.js';
export { PythonRunner, createPythonRunner } from './python-runner.js';
export { GoRunner } from './go-runner.js';
export { RustRunner } from './rust-runner.js';

import { createNodeRunner } from './node-runner.js';
import { createPythonRunner } from './python-runner.js';
import { GoRunner } from './go-runner.js';
import { RustRunner } from './rust-runner.js';

/** Lenguajes con runner propio. Añadir uno exige añadir su caso en `runnerForStack`. */
export const LENGUAJES_CON_RUNNER = Object.freeze(['typescript', 'javascript', 'python', 'go', 'rust']);

/**
 * El lenguaje detectado no tiene runner. Quien llama decide por la clase o por `code`, no por el texto.
 * Antes se usaba en silencio el de Node (y se ejecutaba `npm test` en un proyecto que no es de Node).
 */
export class ErrorRunnerNoDisponible extends Error {
  /** @param {string} lenguaje el lenguaje detectado */
  constructor(lenguaje) {
    const lista = LENGUAJES_CON_RUNNER.join(', ');
    // Un sitio estático no se ejecuta: se comprueba leyéndolo (spec 2026-11-29-camino-ligero-sitio-estatico, CA-001-04)
    const pista = lenguaje === 'estatico'
      ? ' Es un sitio estático: no se ejecuta, se comprueba leyéndolo con `fragua comprobar-sitio` / It is a static site: it is not run, check it with `fragua comprobar-sitio`.'
      : '';
    super(
      `No hay runner para el lenguaje detectado: "${lenguaje}". Lenguajes con runner: ${lista}. No se ejecutó nada. ` +
      `/ No runner for the detected language: "${lenguaje}". Languages with a runner: ${lista}. Nothing was run.${pista}`,
    );
    this.name = 'ErrorRunnerNoDisponible';
    this.code = 'runner_no_disponible';
    this.lenguaje = lenguaje;
  }
}

/**
 * @param {import('../stack-detector.js').StackInfo} stack
 * @param {string} cwd
 * @returns {import('./runner.js').Runner}
 */
export function runnerForStack(stack, cwd) {
  switch (stack.lenguaje) {
    case 'typescript':
    case 'javascript':
      return createNodeRunner(cwd);
    case 'python':
      return createPythonRunner(cwd);
    case 'go':
      return new GoRunner();
    case 'rust':
      return new RustRunner();
    default:
      throw new ErrorRunnerNoDisponible(String(stack.lenguaje));
  }
}
