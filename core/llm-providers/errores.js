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

/** La vía por suscripción necesita el programa oficial de la herramienta y no se encuentra. */
export class ErrorProgramaAusente extends ErrorSdkAusente {
  /** @param {string} proveedor @param {string} programa @param {string} variable */
  constructor(proveedor, programa, variable) {
    super(proveedor, programa);
    this.message = `"${proveedor}" usa tu suscripción a través del programa «${programa}», y no se encuentra. No se llamó a ningún modelo. ` +
      `Instálalo e inicia sesión en él, indica su ruta con ${variable} en tu entorno, o elige otra forma (fragua config set llm.provider <nombre>).`;
    this.name = 'ErrorProgramaAusente';
  }
}

/** La suscripción no se puede usar ahora: falta el permiso de la persona o se alcanzó el tope. */
export class ErrorSuscripcion extends Error {}

/** Se alcanzó el tope del día de la vía por suscripción. */
export class ErrorTopeDeSuscripcion extends ErrorSuscripcion {
  /** @param {string} detalle */
  constructor(detalle) {
    super();
    this.message = `Tope de la suscripción alcanzado: ${detalle}. No se llamó a ningún modelo. ` +
      'Lo hecho está guardado. Sigue mañana con fragua resume --decision continuar, o súbelo tú en tu terminal (te pedirá un código): fragua config set suscripcion.llamadas_dia <N> (o suscripcion.tokens_dia).';
    this.name = 'ErrorTopeDeSuscripcion';
  }
}

/** El proyecto pide la suscripción y la persona no la ha elegido en este equipo: no se gasta. */
export class ErrorSuscripcionSinPermiso extends ErrorSuscripcion {
  /** @param {string} proveedor */
  constructor(proveedor) {
    super();
    this.message = `Este proyecto pide «${proveedor}», que gasta TU suscripción, y no lo has elegido en este equipo. No se llamó a ningún modelo. ` +
      `Si lo quieres, ejecuta tú en tu terminal (te pedirá un código): fragua config set llm.provider ${proveedor}`;
    this.name = 'ErrorSuscripcionSinPermiso';
  }
}

/**
 * No hay proveedor configurado ni credenciales de ninguno: se detiene en vez de elegir uno por su cuenta (Principio III: ningún
 * módulo fija un proveedor; decisión D4 del dueño, spec 2026-12-01-independencia-del-anfitrion).
 */
export class ErrorProveedorNoConfigurado extends Error {
  constructor() {
    super(
      'No hay proveedor de modelos configurado ni credencial: no se llamó a ninguno y Fragua no elige por ti.' + String.fromCharCode(10) +
      'Qué hacer: fragua config set llm.provider <suscripcion-claude|suscripcion-codex|anthropic|openai|gemini|ollama> (o FRAGUA_LLM_PROVIDER), o define ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY u OLLAMA_BASE_URL.',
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
