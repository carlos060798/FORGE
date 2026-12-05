// @ts-check
/**
 * fuentes-enrutador.mjs — Lee del disco las fuentes de la metodología (skills, skills generadas, comandos y agentes) en la forma
 * que espera `core/enrutador/matriz.js`, y ejecuta la matriz de variantes (spec 2026-12-03-enrutador-de-anfitriones, CA-005-02).
 * Lo comparten `scripts/generar-skills.mjs` y `scripts/generar-anfitriones.mjs`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validarMatriz } from '../core/enrutador/matriz.js';

/**
 * @param {string} raiz
 * @returns {import('../core/enrutador/matriz.js').Fuentes}
 */
export function leerFuentes(raiz) {
  const lee = (/** @type {string} */ ruta) => readFileSync(join(raiz, ruta), 'utf8').replace(/\r\n/g, '\n');
  const carpetas = (/** @type {string} */ dir) => (existsSync(join(raiz, dir)) ? readdirSync(join(raiz, dir), { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(raiz, dir, e.name, 'SKILL.md'))).map((e) => e.name).sort() : []);
  const archivos = (/** @type {string} */ dir) => readdirSync(join(raiz, dir)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
  const generadas = carpetas('skills-generadas');
  return {
    skills: carpetas('skills').map((nombre) => ({ nombre, texto: lee(`skills/${nombre}/SKILL.md`) })),
    ...(generadas.length ? { generadas: generadas.map((nombre) => ({ nombre, texto: lee(`skills-generadas/${nombre}/SKILL.md`) })) } : {}),
    comandos: archivos('commands').map((nombre) => ({ nombre, texto: lee(`commands/${nombre}.md`) })),
    agentes: archivos('agents').map((nombre) => ({ nombre, texto: lee(`agents/${nombre}.md`) })),
  };
}

/**
 * Ejecuta la matriz completa (fuentes × perfiles) y devuelve los errores con el archivo, el perfil y el motivo.
 * @param {string} raiz
 * @returns {{ errores: string[], total: number, avisos: number }}
 */
export function validarVariantes(raiz) {
  const r = validarMatriz(leerFuentes(raiz));
  return { errores: r.errores, total: r.total, avisos: r.avisos.length };
}
