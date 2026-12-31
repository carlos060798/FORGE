// @ts-check
/**
 * d1-ayudas.js — Ayudas comunes de las pruebas del carril D1 (departamento de diseño; consenso3 330/340).
 * Solo leen archivos del paquete: sin red, sin modelos.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { separarCabecera } from "../core/instalacion/skills-de-comandos.js";
import { ROOT } from "./instalacion-ayudas.js";

export { ROOT };

/** Texto de un archivo del paquete con fin de línea LF. @param {...string} ruta */
export const leer = (...ruta) => readFileSync(join(ROOT, ...ruta), "utf8").replace(/\r\n/g, "\n");

/** ¿Existe el archivo del paquete? @param {...string} ruta */
export const existe = (...ruta) => existsSync(join(ROOT, ...ruta));

/** SKILL.md de una skill propia. @param {string} n */
export const skill = (n) => leer("skills", n, "SKILL.md");

/** Valor de un campo de la cabecera sin comillas. @param {string} md @param {string} campo */
export function campo(md, campo) {
  const v = separarCabecera(md).campos.get(campo);
  if (v === undefined) return undefined;
  try { return String(JSON.parse(v)); } catch { return v.replace(/^(["'])([\s\S]*)\1$/, "$2"); }
}

/** Todo el texto de una skill: SKILL.md y sus references/. @param {string} n */
export function skillCompleta(n) {
  const dir = join(ROOT, "skills", n, "references");
  const refs = existsSync(dir) ? readdirSync(dir).sort().map((f) => leer("skills", n, "references", f)) : [];
  return [skill(n), ...refs].join("\n");
}

/** Las 4 agentes del departamento de diseño (340 §2) y las skills nuevas o rehechas (340 §3 y 330 §4). */
export const AGENTES_DISENO = Object.freeze(["director-de-arte", "disenador-de-producto", "redactor-de-interfaz", "critico-visual"]);
export const SKILLS_DISENO = Object.freeze([
  "entrevista-de-diseno", "referencias-visuales", "marca-desde-cero", "direccion-de-arte", "presentar-diseno", "microtexto",
  "critica-con-ojo-externo", "interfaz-base", "web-moderna", "diagramas", "design-md", "wireframe-mvp",
]);

/** Palabras de promesa que ningún texto de diseño puede afirmar (330 §2 regla 7). */
export const PROMESAS = /\b(?:es accesible|son accesibles|cumple WCAG|cumplen WCAG|diseño único|dise[ñn]o de estudio|100\s*% accesible)\b/i;
