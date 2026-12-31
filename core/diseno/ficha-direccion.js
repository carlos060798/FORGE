// @ts-check
/**
 * core/diseno/ficha-direccion.js — M1 del estudio de diseño (340 §3.1 y §5.2, ficha D2-B1).
 *
 * Lee la ficha de una dirección de arte (`.sdd/diseno/direcciones/X.md`) y comprueba que los 13 campos existen, no
 * están vacíos, no son marcadores sin rellenar (`<…>`) y no son solo adjetivos que no deciden nada («moderno y limpio»).
 * No juzga si la dirección es buena: solo si la ficha decide algo. Sin modelo, sin red.
 *
 * Formato (plantilla `ficha-direccion.md`): título `# Dirección X · <nombre>` y una línea `campo: valor` por campo;
 * `tokens:` va seguido de un bloque ```yaml. `para-quien-encaja:` puede llevar `riesgo:` en la misma línea.
 */

import { TAMANO_MAXIMO, esGenerico, hallazgo, estadoDe } from "./comun.js";

/** Los 13 campos de la ficha, en orden. `nombre` sale del título. */
export const CAMPOS_FICHA = Object.freeze(["nombre", "concepto", "eje-dominante", "jerarquia", "composicion", "regla-de-ruptura", "tipografia", "color", "movimiento", "voz", "estados", "para-quien-encaja", "tokens"]);

/** Los 7 ejes dominantes (340 §2.1). */
export const EJES_DOMINANTES = Object.freeze(["dato", "tiempo", "objeto", "persona", "progreso", "lugar", "palabra"]);

const CAMPOS_EN_LINEA = new Set(CAMPOS_FICHA.filter((c) => c !== "nombre"));
const NADA = /^(ninguna?|nada|n\/a|na|-+|—|\.+|tbd|pendiente|por definir)$/i;

/**
 * @param {string} texto
 * @returns {{ campos: Record<string, string>, repetidos: string[] }}
 */
export function leerFicha(texto) {
  /** @type {Record<string, string>} */ const campos = {};
  /** @type {string[]} */ const repetidos = [];
  const lineas = String(texto ?? "").replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    const t = /^#\s+Direcci[oó]n\s+\S+\s*[·:\-—]\s*(.*)$/i.exec(linea);
    if (t && campos.nombre === undefined) { campos.nombre = t[1].trim(); continue; }
    const m = /^([a-z][a-z-]*)\s*:\s?(.*)$/.exec(linea);
    if (!m || !CAMPOS_EN_LINEA.has(m[1])) continue;
    const campo = m[1];
    let valor = m[2].trim();
    if (campo === "tokens") {
      // El valor es el bloque ```yaml que sigue (o lo que haya en la línea).
      const bloque = [];
      let j = i + 1;
      while (j < lineas.length && lineas[j].trim() === "") j++;
      if (j < lineas.length && /^```/.test(lineas[j].trim())) {
        for (j = j + 1; j < lineas.length && !/^```/.test(lineas[j].trim()); j++) bloque.push(lineas[j]);
        i = j;
      }
      valor = [valor, bloque.join("\n")].filter(Boolean).join("\n").trim();
    }
    if (campos[campo] !== undefined) repetidos.push(campo);
    else campos[campo] = valor;
  }
  return { campos, repetidos };
}

/**
 * @param {string} campo @param {string} valor
 * @returns {'vacio'|'generico'|null}
 */
function defectoDe(campo, valor) {
  const v = valor.trim();
  if (v === "") return "vacio";
  if (/<[^<>]{0,80}>/.test(v) && !/^```/.test(v) && campo !== "tokens") return "vacio"; // marcador de plantilla sin rellenar
  if (campo === "movimiento") {
    if (/^ningun[oa]\b/i.test(v) && !/porque\s+\S/i.test(v)) return "vacio";
  } else if (NADA.test(v)) return "vacio";
  if (campo === "tokens") return /\S+\s*:/.test(v) ? null : "vacio";
  if (esGenerico(v)) return "generico";
  return null;
}

/**
 * M1: comprueba la ficha. Cada defecto es un hallazgo con su campo.
 * @param {string} texto @param {{ archivo?: string }} [o]
 */
export function comprobarFicha(texto, o = {}) {
  const archivo = o.archivo ?? "";
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const s = String(texto ?? "");
  if (s.length > TAMANO_MAXIMO) {
    hallazgos.push(hallazgo("M1", "DIS-M1-grande", `La ficha pasa de ${TAMANO_MAXIMO} bytes; no se analiza.`, { archivo }));
    return { estado: estadoDe(hallazgos), hallazgos, campos: {} };
  }
  const { campos, repetidos } = leerFicha(s);
  for (const campo of CAMPOS_FICHA) {
    const valor = campos[campo];
    if (valor === undefined) {
      hallazgos.push(hallazgo("M1", "DIS-M1-falta", `Falta el campo «${campo}».`, { archivo, campo }));
      continue;
    }
    const defecto = defectoDe(campo, valor);
    if (defecto === "vacio") hallazgos.push(hallazgo("M1", "DIS-M1-vacio", `El campo «${campo}» está vacío o sin rellenar.`, { archivo, campo }));
    else if (defecto === "generico") hallazgos.push(hallazgo("M1", "DIS-M1-generico", `El campo «${campo}» solo tiene adjetivos que no deciden nada: «${valor.slice(0, 80)}».`, { archivo, campo }));
  }
  const eje = (campos["eje-dominante"] ?? "").trim().toLowerCase().split(/[\s(]/)[0];
  if (campos["eje-dominante"] !== undefined && eje && !EJES_DOMINANTES.includes(eje)) {
    hallazgos.push(hallazgo("M1", "DIS-M1-eje", `«${eje}» no es uno de los 7 ejes (${EJES_DOMINANTES.join(", ")}).`, { archivo, campo: "eje-dominante" }));
  }
  if (campos.composicion && !/firma\s*:/i.test(campos.composicion) && defectoDe("composicion", campos.composicion) === null) {
    hallazgos.push(hallazgo("M1", "DIS-M1-vacio", "La composición no declara su «firma:» (el rasgo que se recuerda).", { archivo, campo: "composicion" }));
  }
  for (const campo of repetidos) hallazgos.push(hallazgo("M1", "DIS-M1-repetido", `El campo «${campo}» aparece dos veces.`, { archivo, campo }));
  return { estado: estadoDe(hallazgos), hallazgos, campos };
}
