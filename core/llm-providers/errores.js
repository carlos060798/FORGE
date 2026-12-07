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

/**
 * Hay clave, pero el cliente del proveedor (dependencia opcional) no está instalado. No es «falta la clave»: se dice qué instalar.
 * No se cae a otro proveedor ni a respuestas de relleno (spec 2026-12-04-sdk-anthropic-opcional, C-10).
 */
export class ErrorSdkAusente extends Error {
  /** @param {string} proveedor @param {string} paquete */
  constructor(proveedor, paquete) {
    super(
      `El proveedor de modelos "${proveedor}" necesita el paquete opcional ${paquete}, que no está instalado. No se llamó a ningún modelo. ` +
      `Instálalo junto a Fragua (npm install ${paquete}) o elige otro proveedor. ` +
      `/ Model provider "${proveedor}" needs the optional package ${paquete}, which is not installed. No model was called. ` +
      `Install it next to Fragua (npm install ${paquete}) or pick another provider.`,
    );
    this.name = 'ErrorSdkAusente';
    this.code = 'sdk_ausente';
    this.proveedor = proveedor;
    this.paquete = paquete;
  }
}

/**
 * No hay proveedor configurado ni credenciales de ninguno: se detiene en vez de elegir uno por su cuenta (Principio III: ningún
 * módulo fija un proveedor; decisión D4 del dueño, spec 2026-12-01-independencia-del-anfitrion).
 */
export class ErrorProveedorNoConfigurado extends Error {
  constructor() {
    super(
      'No hay proveedor de modelos configurado ni credencial, así que no se llamó a ningún modelo. Fragua no elige uno por ti.\n' +
      'Qué hacer: fragua config set llm.provider <anthropic|openai|ollama|gemini> (o FRAGUA_LLM_PROVIDER en tu entorno), o define ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY u OLLAMA_BASE_URL.',
    );
    this.name = 'ErrorProveedorNoConfigurado';
    this.code = 'proveedor_no_configurado';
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

/**
 * Se pidió el implementador por turnos (`motor.implementador: turnos`) y el proveedor elegido no sabe conversar con
 * herramientas. No se cae al modo de bloque ni a otro proveedor: se detiene y se dice cómo seguir.
 */
export class ErrorSinHerramientas extends Error {
  /** @param {string} proveedor */
  constructor(proveedor) {
    super(
      `El proveedor de modelos "${proveedor}" no admite conversaciones con herramientas y motor.implementador es "turnos": no se ejecuta nada. ` +
      'No se pasa al modo de bloque ni a otro proveedor. Elige un proveedor que las admita (anthropic, openai, ollama o gemini con su clave) ' +
      'o pon motor.implementador: bloque (o quita FRAGUA_IMPLEMENTADOR). ' +
      `/ Model provider "${proveedor}" does not support tool conversations and motor.implementador is "turnos": nothing was run. ` +
      'It does not fall back to block mode or to another provider. Pick a provider with tools support, or set motor.implementador: bloque.',
    );
    this.name = 'ErrorSinHerramientas';
    this.code = 'sin_herramientas';
    this.proveedor = proveedor;
  }
}
