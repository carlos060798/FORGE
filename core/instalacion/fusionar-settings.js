// @ts-check
/**
 * instalacion/fusionar-settings.js — añade a un `.claude/settings.json` existente los hooks de la plantilla de Fragua y pasa
 * al registro actual los que escribió una versión anterior
 *
 * Spec 2026-11-29-instalacion-y-primer-paso-2a (CA-I01…I05) y 2026-12-04-instalacion-que-bloquea-de-verdad (CA-002; ADR-67
 * en propuesta). Funciones PURAS: no leen ni escriben archivos.
 *
 *  - Los hooks de la plantilla que falten se añaden a su evento; los que ya estén (una orden que ejecuta `hooks/<nombre>.js`,
 *    aunque con otra ruta) no se duplican. Un gancho propio con un nombre parecido no cuenta como el de Fragua (E1-07).
 *  - Solo se cambia una orden que sea EXACTAMENTE una de las que escribió Fragua (core/instalacion/guardian-claude.js).
 *  - `permissions` y todas las demás claves y hooks de la persona se conservan tal cual.
 *  - Si el JSON no se puede leer, o no tiene la forma esperada, no se toca nada y se devuelve `error`.
 */
import { posteriorAnclado, posteriorDelProyecto, registroMigrado } from "./guardian-claude.js";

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

/** Texto de la orden de una entrada (orden y argumentos), sin el escapado de JSON. @param {any} h */
const ordenDe = (h) => (esObjeto(h) ? [h.command, ...(Array.isArray(h.args) ? h.args : [])].filter((x) => typeof x === "string").join(" ") : "");

/**
 * ¿Ya está registrado el hook `n` de Fragua entre estos grupos? E1-07 (P8, 102-A2): cuenta solo una orden que ejecuta el archivo
 * `hooks/<n>.js` (o `.sh`) de una carpeta de hooks, o una entrada de Fragua que se migrará. Antes bastaba con que el nombre apareciera
 * como subcadena: un gancho propio como `scripts/my-pre-tool-guard-lint.js` dejaba el proyecto sin guardián.
 * @param {any[]} grupos @param {string} n
 */
function registrado(grupos, n) {
  const archivo = new RegExp(`hooks[\\\\/]+${n}\\.(js|sh)(?=$|[\\s"'])`);
  return grupos.some((g) => (Array.isArray(g?.hooks) ? g.hooks : []).some((/** @type {any} */ h) => archivo.test(ordenDe(h)) || (n === "pre-tool-guard" && registroMigrado(h, {}) !== null)));
}

/**
 * Pasa al registro actual los registros del guardián que escribió una versión anterior y ancla los ganchos posteriores de Fragua:
 * en la carpeta personal, allí; en un proyecto, en su raíz. Si no hay nada suyo que cambiar, o el texto no se entiende (eso lo dice la fusión),
 * devuelve el mismo texto.
 * @param {string} texto  contenido de `settings.json`
 * @param {{ global?: boolean }} [o]  global: es el de la carpeta personal
 * @returns {{ texto: string, cambiado: boolean, guardian: boolean }}  guardian: cambió el registro del guardián
 */
export function migrarSettings(texto, o = {}) {
  const igual = { texto, cambiado: false, guardian: false };
  let leido;
  try { leido = JSON.parse(texto.replace(/^﻿/, "")); } catch { return igual; }
  if (!esObjeto(leido) || !esObjeto(leido.hooks)) return igual;

  let cambiado = false;
  let guardian = false;
  /** Registros del guardián que ya constan, por filtro: dos órdenes anteriores no se convierten en dos guardianes iguales */
  const constan = new Set();
  const clave = (/** @type {any} */ grupo, /** @type {any} */ h) => JSON.stringify([grupo?.matcher ?? "", h.command, h.args]);
  for (const g of Array.isArray(leido.hooks.PreToolUse) ? leido.hooks.PreToolUse : []) {
    for (const h of Array.isArray(g?.hooks) ? g.hooks : []) if (h?.args !== undefined) constan.add(clave(g, h));
  }
  for (const [evento, grupos] of Object.entries(leido.hooks)) {
    if (!Array.isArray(grupos)) continue;
    const vaciados = new Set();
    for (const g of grupos) {
      if (!Array.isArray(g?.hooks)) continue;
      const nuevos = g.hooks.flatMap((/** @type {any} */ h) => {
        const migrado = evento === "PreToolUse" ? registroMigrado(h, o) : null;
        if (migrado) {
          cambiado = guardian = true;
          const k = clave(g, migrado);
          if (constan.has(k)) return [];
          constan.add(k);
          return [migrado];
        }
        if (o.global && h?.args === undefined && typeof h?.command === "string" && posteriorAnclado(h.command) !== h.command) {
          cambiado = true;
          return [{ ...h, command: posteriorAnclado(h.command) }];
        }
        const anclado = o.global ? null : posteriorDelProyecto(h);
        if (anclado) { cambiado = true; return [anclado]; }
        return [h];
      });
      if (nuevos.length === 0 && g.hooks.length > 0) vaciados.add(g);
      g.hooks = nuevos;
    }
    if (vaciados.size > 0) leido.hooks[evento] = grupos.filter((g) => !vaciados.has(g));
  }
  if (!cambiado) return igual;
  const sangria = /\n([ \t]+)"/.exec(texto)?.[1] ?? "  ";
  const nuevo = JSON.stringify(leido, null, sangria) + "\n";
  return { texto: texto.includes("\r\n") ? nuevo.replaceAll("\n", "\r\n") : nuevo, cambiado: true, guardian };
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
        return n === null ? !registrados.includes(JSON.stringify(h)) : !registrado(actuales, n);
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
