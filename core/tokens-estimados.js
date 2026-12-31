// @ts-check
/**
 * tokens-estimados.js — Cuántos tokens puede ocupar un texto. Módulo puro: lo alcanza `fragua verificar`, que no puede importar los
 * proveedores de modelo.
 */

/**
 * Tokens de entrada de una petición, por lo alto. Solo se usa cuando no hay consumo real (llamada
 * cancelada por tiempo o respuesta sin consumo válido): el proveedor pudo cobrarla.
 *
 * ASCII: tres caracteres por token. No se baja a 3,5: el código y el JSON, con muchos símbolos,
 * rondan 3 y una estimación que se queda corta deja el gasto por debajo de lo cobrado (Principio VIII).
 * Fuera de ASCII (CJK, emoji, acentos): la mitad de los bytes UTF-8 del tramo, porque un carácter CJK
 * ocupa 3 bytes y suele costar 1 o 2 tokens, y un emoji 4 bytes y 2 o 3 tokens.
 * @param {...unknown} textos
 */
export function estimarTokens(...textos) {
  let ascii = 0;
  let bytesNoAscii = 0;
  for (const t of textos) {
    const s = String(t ?? '');
    const resto = s.replace(/[\x00-\x7f]/g, '');
    ascii += s.length - resto.length;
    if (resto.length > 0) bytesNoAscii += Buffer.byteLength(resto, 'utf8');
  }
  return Math.ceil(ascii / 3) + Math.ceil(bytesNoAscii / 2);
}
