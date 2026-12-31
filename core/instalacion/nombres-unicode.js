// @ts-check
/**
 * nombres-unicode.js — Nombres de archivo con tildes o eñes (spec 2026-12-29-nombres-unicode-al-instalar).
 *
 * `sdd.diseñar.md` se puede guardar con la eñe en un carácter (NFC) o en dos (NFD: `n` y la tilde). Se ven iguales y son textos
 * distintos; al extraer, copiar o sincronizar una carpeta puede llegar cualquiera de los dos. Los nombres se comparan en NFC.
 */
import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { nombreDeSkill } from "./skills-de-comandos.js";

/** El nombre en la forma con la que se compara. @param {string} nombre */
export const nombreNormal = (nombre) => nombre.normalize("NFC");

/**
 * La ruta relativa (con `/`) tal como está escrita en el disco, aunque lo esté en la otra forma; null si no existe.
 * @param {string} raiz @param {string} rel @returns {string|null}
 */
export function rutaEnDisco(raiz, rel) {
  /** @type {string[]} */ const hechas = [];
  for (const parte of rel.split("/")) {
    const dir = join(raiz, ...hechas);
    let nombre = /** @type {string|undefined} */ (parte);
    try { lstatSync(join(dir, parte)); } catch {
      nombre = undefined;
      // Un nombre sin tildes solo tiene una forma: no hace falta mirar la carpeta
      if (/[^\x00-\x7F]/.test(parte)) try { nombre = readdirSync(dir).find((n) => nombreNormal(n) === nombreNormal(parte)); } catch { /* sin carpeta */ }
    }
    if (nombre === undefined) return null;
    hechas.push(nombre);
  }
  return hechas.join("/");
}

/** Nombres (sin extensión, comparables) de lo que hay en una carpeta y en sus subcarpetas directas. @param {string|null} dir @returns {Set<string>} */
function presentes(dir) {
  /** @type {Set<string>} */ const r = new Set();
  if (!dir) return r;
  try {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) { r.add(nombreDeSkill(e.name.replace(/(\.agent)?\.[a-z]+$/, ""))); continue; }
      const dentro = readdirSync(join(dir, e.name));
      if (dentro.includes("SKILL.md")) r.add(nombreDeSkill(e.name));
      // Gemini guarda `sdd.diseñar` como `sdd/disenar.toml`
      for (const n of dentro) r.add(nombreDeSkill(`${e.name}/${n.replace(/\.[a-z]+$/, "")}`));
    }
  } catch { /* sin carpeta: no hay nada */ }
  return r;
}

/**
 * De las piezas que se iban a instalar, las que no están en el disco. Para decir lo que quedó instalado y no lo que se pidió.
 * @param {{ comandos: string|null, agentes: string|null, skills: string|null }} carpetas  las de una herramienta
 * @param {{ comandos: readonly string[], agentes: readonly string[], skills: readonly string[] }} piezas
 * @returns {{ comandos: string[], agentes: string[], skills: string[] }}
 */
export function piezasQueFaltan(carpetas, piezas) {
  const comandos = presentes(carpetas.comandos), agentes = presentes(carpetas.agentes), skills = presentes(carpetas.skills);
  return {
    comandos: piezas.comandos.filter((n) => !comandos.has(nombreDeSkill(n)) && !skills.has(nombreDeSkill(n))),
    agentes: piezas.agentes.filter((n) => !agentes.has(nombreDeSkill(n)) && !skills.has(`rol-${nombreDeSkill(n)}`)),
    skills: piezas.skills.filter((n) => !skills.has(nombreDeSkill(n))),
  };
}
