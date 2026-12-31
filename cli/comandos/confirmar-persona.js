// @ts-check
/**
 * La confirmación de una persona (ADR-81: código tecleado) para la marca de `verificar --pantalla-vista`. Vive aparte
 * porque arrastra los proveedores de modelo, y `cli/verificar.js` no puede alcanzarlos: la entrega `cli/index.js`.
 */
import { confirmarConCodigo, ErrorIdentidad, leerLineaDeTerminal } from "../../core/aprobaciones-identidad.js";

/**
 * @param {(t: string) => void} escribir
 * @param {{ codigo?: string, leerLinea?: (pregunta: string) => Promise<string> }} [o]  solo para pruebas
 * @returns {Promise<boolean>} false: código equivocado o sin respuesta
 */
export async function confirmarEnTerminal(escribir, o = {}) {
  try {
    await confirmarConCodigo({ escribir, codigo: o.codigo, leerLinea: o.leerLinea ?? ((q) => leerLineaDeTerminal(process.stdin, process.stdout, q)) });
    return true;
  } catch (e) {
    if (!(e instanceof ErrorIdentidad)) throw e;
    return false;
  }
}

/** Una pregunta en el terminal de la persona. @param {string} pregunta @returns {Promise<string>} */
export const preguntarEnTerminal = (pregunta) => leerLineaDeTerminal(process.stdin, process.stdout, pregunta);
