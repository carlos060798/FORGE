/**
 * errores.js — Errores de proveedor que quien llama decide por la clase (o por `code`), nunca por el texto.
 */

/** Sin clave para el proveedor elegido: se detiene en vez de seguir con respuestas de relleno. */
export class ErrorClaveAusente extends Error {
  /** @param {string} proveedor @param {string} variable variable de entorno de la clave */
  constructor(proveedor, variable) {
    super(
      `Falta la clave del proveedor de modelos "${proveedor}": ${variable} no está definida. No se llamó a ningún modelo. ` +
      `Defínela en tu entorno, elige otro proveedor, o usa --proveedor stub solo para pruebas (sin modelo real). ` +
      `/ The key for model provider "${proveedor}" is missing: ${variable} is not set. No model was called. ` +
      'Set it in your environment, pick another provider, or use --proveedor stub for tests only (no real model).',
    );
    this.name = 'ErrorClaveAusente';
    this.code = 'clave_ausente';
    this.proveedor = proveedor;
    this.variable = variable;
  }
}

/** El stub lo pide solo el archivo del proyecto: un repositorio ajeno no puede quitarte el modelo real. */
export class ErrorStubNoPedido extends Error {
  constructor() {
    super(
      '.sdd/sdd.config.yaml pide llm.provider: stub (respuestas de relleno, sin modelo real), pero tú no lo pediste. ' +
      'Para aceptarlo añade --proveedor stub, o define FRAGUA_LLM_PROVIDER=stub en tu entorno; si no, quita esa línea. ' +
      '/ The project file asks for llm.provider: stub (filler answers, no real model) but you did not. ' +
      'To accept it add --proveedor stub or set FRAGUA_LLM_PROVIDER=stub in your environment; otherwise remove that line.',
    );
    this.name = 'ErrorStubNoPedido';
    this.code = 'stub_no_pedido';
  }
}
