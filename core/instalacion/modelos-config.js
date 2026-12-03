// @ts-check
/**
 * modelos-config.js — ¿son aceptables los `modelo:` de un `sdd.config.yaml`? Lo usan `fragua doctor` y `fragua config validate`
 * (spec 2026-12-02-restos-de-la-auditoria). Sin lista propia de identificadores (spec 2026-11-12-proveedor-no-fijado).
 */
import { esNivel } from "../llm-providers/niveles.js";
import { tablaPorToken } from "../precios.js";

/**
 * Un nivel neutral (alto, medio, economico), un alias heredado (opus, sonnet, haiku) o un identificador presente en la tabla
 * de precios de cualquier proveedor.
 * @param {unknown} valor
 */
export function modeloValido(valor) {
  const v = String(valor ?? "");
  if (v === "") return false;
  if (esNivel(v)) return true;
  return Object.values(tablaPorToken()).some((tabla) => Object.hasOwn(tabla, v));
}

/** El valor de una línea `modelo:` sin el comentario del final ni las comillas. */
function valorDeModelo(/** @type {unknown} */ crudo) {
  let v = String(crudo ?? "").trim();
  if (v.startsWith("#")) return "";
  v = v.replace(/\s+#.*$/, "").trim();
  if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1).trim();
  return v;
}

/**
 * Los `modelo:` que no son un nivel ni un modelo de la tabla de precios, sin repetidos y en orden. Solo cuenta la clave exacta
 * `modelo:`: `embeddings_modelo:`, `modelos:` y los comentarios no.
 * @param {string} yaml
 * @returns {string[]}
 */
export function modelosInvalidos(yaml) {
  /** @type {Set<string>} */ const invalidos = new Set();
  for (const m of String(yaml).replace(/\r\n/g, "\n").matchAll(/^[ \t]*modelo:[ \t]*(.*)$/gm)) {
    const v = valorDeModelo(m[1]);
    if (v !== "" && !modeloValido(v)) invalidos.add(v);
  }
  return [...invalidos];
}
