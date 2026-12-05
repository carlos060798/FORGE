// GENERADO por scripts/generar-precios-guardian.mjs desde core/precios.js. NO lo edites a mano: cambia core/precios.js y regenera
// (`node scripts/generar-precios-guardian.mjs`); una prueba falla si se separan.
// Revisión de la tabla de Anthropic: 2026-12-01; OpenAI: 2026-10-17; Gemini: 2026-11-26.
/**
 * shared/precios-guardian.js — precios por modelo, en USD por token, de todos los proveedores de la lista incluida.
 *
 * Sin importaciones a propósito: `init` lo copia a `.claude/hooks/shared/` y a `.fragua/guardian/shared/`, donde no hay `core/`.
 * Ningún proveedor tiene preferencia: se busca por identificador de modelo, y uno sin precio se valora al más caro conocido.
 */

/** Precio por identificador de modelo (USD por token). Un identificador en varias tablas lleva el más caro de ellos. */
export const PRECIOS_POR_MODELO = Object.freeze({
  "claude-fable-5": Object.freeze({ input: 0.00001, output: 0.00005 }),
  "claude-fable-5-1": Object.freeze({ input: 0.00001, output: 0.00005 }),
  "claude-haiku-4-5-20251001": Object.freeze({ input: 0.000001, output: 0.000005 }),
  "claude-haiku-5-5": Object.freeze({ input: 1.0000000000000001e-7, output: 5e-7 }),
  "claude-mythos-5": Object.freeze({ input: 0.00001, output: 0.00005 }),
  "claude-mythos-5-1": Object.freeze({ input: 0.00001, output: 0.00005 }),
  "claude-opus-4-5-20251101": Object.freeze({ input: 0.000005, output: 0.000025 }),
  "claude-opus-4-6": Object.freeze({ input: 0.000005, output: 0.000025 }),
  "claude-opus-4-7": Object.freeze({ input: 0.000005, output: 0.000025 }),
  "claude-opus-4-8": Object.freeze({ input: 0.000005, output: 0.000025 }),
  "claude-opus-5": Object.freeze({ input: 0.000005, output: 0.000025 }),
  "claude-opus-5-5": Object.freeze({ input: 0.000004, output: 0.00002 }),
  "claude-sonnet-4-5-20250929": Object.freeze({ input: 0.000003, output: 0.000015 }),
  "claude-sonnet-4-6": Object.freeze({ input: 0.000003, output: 0.000015 }),
  "claude-sonnet-5": Object.freeze({ input: 0.000002, output: 0.00001 }),
  "claude-sonnet-5-5": Object.freeze({ input: 0.000002, output: 0.00001 }),
  "gemini-2.5-flash": Object.freeze({ input: 3e-7, output: 0.0000025 }),
  "gemini-2.5-flash-lite": Object.freeze({ input: 1.0000000000000001e-7, output: 4.0000000000000003e-7 }),
  "gemini-2.5-pro": Object.freeze({ input: 0.00000125, output: 0.00001 }),
  "gemini-3-flash-preview": Object.freeze({ input: 5e-7, output: 0.000003 }),
  "gemini-3.1-flash-lite": Object.freeze({ input: 2.5e-7, output: 0.0000015 }),
  "gemini-3.1-pro-preview": Object.freeze({ input: 0.000002, output: 0.000012 }),
  "gemini-3.5-flash-lite": Object.freeze({ input: 3e-7, output: 0.0000025 }),
  "gemini-3.6-flash": Object.freeze({ input: 7.5e-7, output: 0.00000375 }),
  "gpt-4.1": Object.freeze({ input: 0.000002, output: 0.000008 }),
  "gpt-4.1-mini": Object.freeze({ input: 4.0000000000000003e-7, output: 0.0000016000000000000001 }),
  "gpt-4.1-nano": Object.freeze({ input: 1.0000000000000001e-7, output: 4.0000000000000003e-7 }),
  "gpt-4o": Object.freeze({ input: 0.0000025, output: 0.00001 }),
  "gpt-4o-mini": Object.freeze({ input: 1.5e-7, output: 6e-7 }),
  "gpt-5.4": Object.freeze({ input: 0.0000025, output: 0.000015 }),
  "gpt-5.4-mini": Object.freeze({ input: 7.5e-7, output: 0.0000045 }),
  "gpt-5.4-nano": Object.freeze({ input: 2.0000000000000002e-7, output: 0.00000125 }),
  "gpt-5.5": Object.freeze({ input: 0.000005, output: 0.00003 }),
  "gpt-5.6-luna": Object.freeze({ input: 2.0000000000000002e-7, output: 0.0000012 }),
  "gpt-5.6-sol": Object.freeze({ input: 0.000004, output: 0.00002 }),
  "gpt-5.6-terra": Object.freeze({ input: 0.000002, output: 0.000012 }),
  "gpt-6-astra": Object.freeze({ input: 0.00001, output: 0.00005 }),
  "gpt-6-luna": Object.freeze({ input: 1.0000000000000001e-7, output: 5e-7 }),
  "gpt-6-sol": Object.freeze({ input: 0.000002, output: 0.00001 }),
  "gpt-6.1-sol": Object.freeze({ input: 0.000002, output: 0.00001 }),
});

/** Precio de un modelo sin precio conocido: el más caro de la lista (como el motor, core/precios.js). */
export const PRECIO_DESCONOCIDO = Object.freeze({ input: 0.00001, output: 0.00005 });

/**
 * Precio de un modelo por su identificador; sin identificador o sin precio, el más caro conocido.
 * @param {unknown} modelo
 * @returns {{ input: number, output: number }}
 */
export function precioDe(modelo) {
  return typeof modelo === "string" && Object.hasOwn(PRECIOS_POR_MODELO, modelo) ? PRECIOS_POR_MODELO[modelo] : PRECIO_DESCONOCIDO;
}
