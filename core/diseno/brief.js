// @ts-check
/**
 * core/diseno/brief.js — Validación del formulario técnico de `brief.md` (330 D2-12, 323 §1.3). Sin modelo.
 * Cada campo admite «auto» (decide Fragua).
 */

import { leerBloqueTokens } from "./yaml-tokens.js";

/** Campos conocidos del formulario. */
export const CAMPOS_BRIEF = Object.freeze(["producto", "usuarios", "dispositivos", "primer-ancho", "marca", "tipografia", "nivel", "modo-oscuro", "densidad", "radio", "referencias", "evitar", "tono", "idiomas", "restricciones"]);

const OPCIONES = /** @type {Record<string, unknown[]>} */ ({
  dispositivos: ["movil", "escritorio", "ambos"], "primer-ancho": [360, 1280], nivel: ["AA", "AA+7:1-texto"],
  "modo-oscuro": ["si", "no"], densidad: ["compacta", "normal", "amplia"], radio: [0, 4, 8, 16],
});
const LICENCIAS = /^(OFL-1\.1|Apache-2\.0|CC0-1\.0|dominio público|del sistema)$/i;

/**
 * @param {string} texto contenido de brief.md
 * @returns {{ ok: boolean, errores: { codigo: string, mensaje: string }[] }}
 */
export function validarBrief(texto) {
  /** @type {{ codigo: string, mensaje: string }[]} */ const errores = [];
  const error = (/** @type {string} */ codigo, /** @type {string} */ mensaje) => errores.push({ codigo, mensaje });
  const bloque = /^```ya?ml[ \t]*\n([\s\S]*?)^```/m.exec(String(texto ?? "").replace(/\r\n?/g, "\n"));
  if (!bloque) { error("DIS-BRIEF-sin-bloque", "El brief técnico va en un bloque ```yaml."); return { ok: false, errores }; }
  // «tono: {trato: tu}» es la única forma en línea del formulario: se comprueba solo el campo
  const cuerpo = bloque[1].replace(/^(tono:)[ \t]*\{.*\}.*$/m, "$1 declarado");
  const { tokens, errores: yaml } = leerBloqueTokens(cuerpo);
  for (const e of yaml) error("DIS-BRIEF-yaml", e.mensaje);
  for (const [campo, valor] of Object.entries(tokens)) {
    if (!CAMPOS_BRIEF.includes(campo)) { error("DIS-BRIEF-campo", `Campo desconocido: «${campo.slice(0, 40)}».`); continue; }
    if (valor === "auto") continue;
    if (OPCIONES[campo] && !OPCIONES[campo].includes(valor)) error(`DIS-BRIEF-${campo}`, `«${campo}» admite ${OPCIONES[campo].join(", ")} o auto.`);
    if (campo === "marca" && Array.isArray(valor)) {
      for (const c of valor) if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c))) error("DIS-BRIEF-hex", `Color mal formado: «${String(c).slice(0, 20)}».`);
    }
    if (campo === "tipografia") {
      for (const f of /** @type {any[]} */ (Array.isArray(valor) ? valor : [valor])) {
        if (!f || typeof f !== "object" || !f.familia || !LICENCIAS.test(String(f.licencia ?? "")) || (f.licencia !== "del sistema" && !f["url-licencia"])) {
          error("DIS-BRIEF-fuente", "Cada fuente lleva familia, licencia libre (OFL-1.1, Apache-2.0 o dominio público) y url-licencia.");
        }
      }
    }
  }
  return { ok: errores.length === 0, errores };
}
