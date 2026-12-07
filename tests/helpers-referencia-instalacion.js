// @ts-check
/**
 * Ayudas de las pruebas que comparan lo que Fragua instala o dice con una referencia guardada (no es una prueba): el entorno sin nada que
 * cambie el resultado y la normalización del texto (rutas temporales, versión, fechas) para que valga en cualquier máquina.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

/**
 * Entorno sin nada que cambie lo que se instala o se dice: sin variables de otras herramientas ni de Fragua, y sin una
 * orden `claude` o `fragua` en el PATH (si las hay en esta máquina, el texto de salida sería otro).
 * @param {string} casa @param {string|null} [delanteEnElPath]  una carpeta que se pone la primera en el PATH (una orden falsa para una prueba)
 */
export function entornoLimpio(casa, delanteEnElPath = null) {
  /** @type {Record<string, string>} */ const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined) continue;
    if (/^(CLAUDE|ANTHROPIC|FRAGUA|FORGE|GIT_|CODEX|GEMINI|OPENCODE|CURSOR|COPILOT|WINDSURF|KIRO|ZED|GOOSE|ANTIGRAVITY|NO_COLOR|FORCE_COLOR|CI$)/i.test(k)) continue;
    env[k] = v;
  }
  const nombreDelPath = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH";
  const extensiones = ["", ".cmd", ".exe", ".bat", ".ps1"];
  const limpio = (process.env[nombreDelPath] ?? "").split(delimiter).filter((d) => d && !["claude", "fragua"].some((o) => extensiones.some((e) => existsSync(join(d, o + e)))));
  env[nombreDelPath] = (delanteEnElPath ? [delanteEnElPath, ...limpio] : limpio).join(delimiter);
  Object.assign(env, { HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, ".fragua-estado"), FORGE_LLM_PROVIDER: "stub" });
  return env;
}

/** Variantes con las que una ruta aparece en la salida (separadores de Windows o de Unix, ruta real o no). @param {string} ruta */
function variantes(ruta) {
  const reales = new Set([ruta, realpathSync(ruta)]);
  const todas = new Set();
  for (const r of reales) { todas.add(r); todas.add(r.replace(/\\/g, "/")); todas.add(r.replace(/\//g, "\\")); }
  return [...todas].sort((a, b) => b.length - a.length);
}

/**
 * Deja el texto igual en cualquier máquina: rutas temporales y del paquete, versión del paquete, fechas, el número de
 * documentos copiados (crece cuando se escribe uno) y separadores.
 * @param {string} texto @param {string} proyecto @param {string} casa
 */
export function normalizar(texto, proyecto, casa) {
  let t = texto.replace(/\r\n/g, "\n");
  // casa antes que proyecto: está dentro de la misma carpeta base
  for (const [ruta, marca] of /** @type {[string, string][]} */ ([[casa, "<CASA>"], [proyecto, "<PROYECTO>"], [ROOT, "<PAQUETE>"]])) {
    for (const v of variantes(ruta)) t = t.split(v).join(marca);
  }
  t = t.split(VERSION).join("<VERSION>");
  t = t.replace(/\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?/g, "<FECHA>");
  t = t.replace(/\((\d+) documentos\)/g, "(<N> documentos)");
  // Después de las rutas: lo que quede con separadores de Windows (p. ej. `.claude\hooks`) pasa a Unix
  return t.replace(/\\/g, "/");
}
