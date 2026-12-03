// @ts-check
/**
 * instalacion/fusionar-settings.js — añade a un `.claude/settings.json` existente los hooks de la plantilla de Fragua
 *
 * Spec 2026-11-29-instalacion-y-primer-paso-2a (CA-I01…I05). Antes, si el proyecto ya tenía `settings.json`, el
 * instalador no lo tocaba y el guardián quedaba sin registrar. Función PURA: no lee ni escribe archivos.
 *
 *  - Los hooks de la plantilla que falten se añaden a su evento; los que ya estén (aunque con otra ruta) no se duplican.
 *  - `permissions` y todas las demás claves y hooks de la persona se conservan tal cual.
 *  - Si el JSON no se puede leer, o no tiene la forma esperada, no se toca nada y se devuelve `error`.
 */

/** Hooks que Fragua registra: el nombre de archivo es lo que se busca en lo ya registrado (misma heurística que `doctor`). */
const NOMBRES_DE_HOOK = Object.freeze(["pre-tool-guard", "agent-memory", "post-write-conventions", "context-manager"]);

/** @param {any} x */
const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * Nombre de hook de Fragua que invoca una entrada de la plantilla, o null si es otra cosa.
 * @param {any} h
 */
function nombreDe(h) {
  const t = JSON.stringify(h);
  return NOMBRES_DE_HOOK.find((n) => t.includes(n)) ?? null;
}

/**
 * @param {string|null|undefined} existenteTexto  contenido de `settings.json`, o null si no existe
 * @param {any} plantillaObj  la plantilla ya leída
 * @returns {{ texto: string, cambiado: boolean, error?: string }}
 */
export function fusionarSettings(existenteTexto, plantillaObj) {
  if (existenteTexto === null || existenteTexto === undefined) {
    return { texto: JSON.stringify(plantillaObj, null, 2) + "\n", cambiado: true };
  }
  const original = existenteTexto;
  let existente;
  try { existente = JSON.parse(original.replace(/^﻿/, "")); } catch (e) {
    return { texto: original, cambiado: false, error: `no es un JSON válido (${/** @type {Error} */ (e).message})` };
  }
  if (!esObjeto(existente)) return { texto: original, cambiado: false, error: "no es un objeto JSON" };
  if (existente.hooks !== undefined && !esObjeto(existente.hooks)) return { texto: original, cambiado: false, error: "«hooks» no es un objeto" };
  for (const [ev, grupos] of Object.entries(existente.hooks ?? {})) {
    if (!Array.isArray(grupos)) return { texto: original, cambiado: false, error: `«hooks.${ev}» no es una lista` };
  }

  let cambiado = false;
  const resultado = { ...existente };
  const hooks = { ...(existente.hooks ?? {}) };
  for (const [ev, gruposPlantilla] of Object.entries(plantillaObj?.hooks ?? {})) {
    const actuales = /** @type {any[]} */ (hooks[ev] ?? []);
    const registrados = JSON.stringify(actuales);
    /** @type {any[]} */ const nuevos = [];
    for (const g of /** @type {any[]} */ (gruposPlantilla)) {
      const faltan = (g.hooks ?? []).filter((/** @type {any} */ h) => {
        const n = nombreDe(h);
        return n === null ? !registrados.includes(JSON.stringify(h)) : !registrados.includes(n);
      });
      if (faltan.length > 0) nuevos.push({ ...g, hooks: faltan });
    }
    if (nuevos.length > 0) { hooks[ev] = [...actuales, ...nuevos]; cambiado = true; }
  }
  if (cambiado) resultado.hooks = hooks;

  // `permissions` y el resto de claves de la persona no se tocan nunca
  if (!cambiado) return { texto: original, cambiado: false };
  return { texto: JSON.stringify(resultado, null, 2) + "\n", cambiado: true };
}
