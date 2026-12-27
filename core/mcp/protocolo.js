/**
 * protocolo.js — Servidor MCP sobre entrada y salida estándar, sin dependencias (ADR-12)
 *
 * JSON-RPC 2.0 con un mensaje por línea. Cubre lo que necesita un servidor de
 * herramientas: initialize, notifications/initialized, ping, tools/list y tools/call.
 * Toma la entrada y la salida como flujos, así que se prueba entero en memoria.
 *
 * Habla las dos épocas del protocolo (spec 2026-10-09-puesta-al-dia, HU-002; informe en
 * .sdd/especificaciones/2026-10-09-puesta-al-dia/spikes/mcp-revision-vigente.md):
 *
 *   - Con saludo (`VERSIONES`, hasta 2025-11-25): el cliente abre con `initialize` y la
 *     versión vale para todo el proceso. Nada cambia respecto a lo que ya había.
 *   - Sin estado (`VERSIONES_SIN_ESTADO`, desde 2026-07-28): no hay saludo. Cada petición
 *     trae su versión y las capacidades del cliente en `params._meta`, y cada resultado
 *     lleva `resultType`. El servidor elige la época petición a petición, según cómo
 *     llegue: es lo que la especificación llama un servidor de las dos épocas.
 *
 * Fuente: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
 *
 * Solo los mensajes del protocolo salen por `salida`; los avisos van a `avisar`
 * (stderr en el servidor real): un cliente que lee stdout no debe ver nada más.
 */


/** Revisiones con saludo `initialize`, de la más reciente a la más antigua. */
export const VERSIONES = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/**
 * Con `initialize` de versión desconocida o ausente se responde con la más reciente que el servidor
 * soporta. Especificación 2025-11-25, basic/lifecycle, «Version Negotiation»: «Otherwise, the server
 * MUST respond with another protocol version it supports. This SHOULD be the latest version supported
 * by the server» (y el cliente que no la soporte debe desconectar). Antes respondía 2025-06-18 (N-10).
 * Las versiones soportadas se siguen devolviendo tal cual, sin cambios.
 */
export const VERSION_POR_DEFECTO = VERSIONES[0];

/** Tope de suscripciones (`subscriptions/listen`) abiertas a la vez en una conexión. */
export const MAX_SUSCRIPCIONES = 64;

/** Revisiones sin estado: la versión viaja en cada petición. */
export const VERSIONES_SIN_ESTADO = ['2026-07-28'];

/** Claves reservadas de `_meta` en las revisiones sin estado. */
export const META = {
  VERSION:      'io.modelcontextprotocol/protocolVersion',
  CAPACIDADES:  'io.modelcontextprotocol/clientCapabilities',
  CLIENTE:      'io.modelcontextprotocol/clientInfo',
  SERVIDOR:     'io.modelcontextprotocol/serverInfo',
  SUSCRIPCION:  'io.modelcontextprotocol/subscriptionId',
};

/** Resultado interno: la petición queda abierta y no recibe respuesta (`subscriptions/listen`). */
const SIN_RESPUESTA = Symbol('sin respuesta');

/**
 * Códigos de error de JSON-RPC 2.0 y, de los que reserva el protocolo (-32020 a -32099), los dos que este servidor emite:
 * cabeceras que no coinciden con el cuerpo (solo por red) y versión no admitida. El tercero, -32021 (falta una capacidad
 * del cliente), no se emite porque ninguna herramienta pide capacidades.
 * https://modelcontextprotocol.io/specification/2026-07-28/basic/index#error-codes
 */
export const ERR = { PARSE: -32700, PETICION: -32600, METODO: -32601, PARAMS: -32602, INTERNO: -32603, CABECERA: -32020, VERSION: -32022 };

/**
 * Cuánto puede dar por buena un cliente la lista de herramientas (revisiones sin estado).
 * La lista es fija mientras vive el proceso; cinco minutos, como el ejemplo de la especificación.
 */
const TTL_LISTA_MS = 300_000;

/** Una línea mayor que esto se descarta: es un cliente roto o hostil. */
const MAX_LINEA = 10 * 1024 * 1024;

/**
 * @typedef {Object} Herramienta
 * @property {string} name
 * @property {string} description
 * @property {{ type: 'object', properties: Record<string, any>, required?: string[], additionalProperties?: boolean }} inputSchema
 * @property {Record<string, any>} [outputSchema]  esquema de `estructurado` (MCP 2025-06-18 y posteriores)
 * @property {(args: any, senal?: AbortSignal) => Promise<{ texto: string, error?: boolean, estructurado?: Record<string, any> }>} ejecutar
 */

/**
 * Comprueba UN valor contra su definición: string, boolean, integer, number, array (con `items`,
 * `minItems`, `maxItems`) y object (con `properties`, `required`, `additionalProperties`). Devuelve el problema
 * o null. Los arrays se validan elemento a elemento y los objetos campo a campo.
 */
function validarValor(def, valor, nombre) {
  if (def.type === 'string' && typeof valor !== 'string') return `"${nombre}" debe ser texto`;
  if (def.type === 'boolean' && typeof valor !== 'boolean') return `"${nombre}" debe ser verdadero o falso`;
  if (def.type === 'integer' || def.type === 'number') {
    if (typeof valor !== 'number' || !Number.isFinite(valor) || (def.type === 'integer' && !Number.isInteger(valor))) {
      return `"${nombre}" debe ser un número${def.type === 'integer' ? ' entero' : ''}`;
    }
    if (typeof def.minimum === 'number' && valor < def.minimum) return `"${nombre}" debe ser al menos ${def.minimum}`;
    if (typeof def.maximum === 'number' && valor > def.maximum) return `"${nombre}" debe ser como máximo ${def.maximum}`;
  }
  if (def.type === 'array') {
    if (!Array.isArray(valor)) return `"${nombre}" debe ser una lista`;
    if (typeof def.minItems === 'number' && valor.length < def.minItems) return `"${nombre}" necesita al menos ${def.minItems} elemento(s)`;
    if (typeof def.maxItems === 'number' && valor.length > def.maxItems) return `"${nombre}" admite como máximo ${def.maxItems} elemento(s)`;
    if (def.items) {
      for (let i = 0; i < valor.length; i++) {
        const p = validarValor(def.items, valor[i], `${nombre}[${i}]`);
        if (p) return p;
      }
    }
  }
  // E1-06 (P6): un objeto se valida campo a campo, con los mismos tamaños; antes se dejaba pasar entero (3 MB al guardián)
  if (def.type === 'object') {
    if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return `"${nombre}" debe ser un objeto`;
    const props = def.properties ?? {};
    for (const campo of def.required ?? []) if (!Object.hasOwn(valor, campo)) return `falta "${nombre}.${campo}"`;
    for (const [campo, v] of Object.entries(valor)) {
      if (!Object.hasOwn(props, campo)) {
        if (def.additionalProperties === false) return `argumento desconocido: "${nombre}.${campo}"`;
        continue;
      }
      /** @type {string|null} */ const p = validarValor(props[campo], v, `${nombre}.${campo}`);
      if (p) return p;
    }
  }
  if (def.enum && !def.enum.includes(valor)) return `"${nombre}" debe ser uno de: ${def.enum.join(', ')}`;
  if (def.maxLength && typeof valor === 'string' && valor.length > def.maxLength) return `"${nombre}" supera el máximo de ${def.maxLength} caracteres`;
  return null;
}

/** Comprueba los argumentos contra el subconjunto de JSON Schema que usan las herramientas. */
export function validarArgumentos(schema, args) {
  if (args === undefined) args = {};
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return 'los argumentos deben ser un objeto';
  for (const campo of schema.required ?? []) {
    if (!Object.hasOwn(args, campo)) return `falta el argumento "${campo}"`;
  }
  for (const [campo, valor] of Object.entries(args)) {
    const def = Object.hasOwn(schema.properties ?? {}, campo) ? schema.properties[campo] : undefined;
    if (!def) return `argumento desconocido: "${campo}"`;
    const p = validarValor(def, valor, campo);
    if (p) return p;
  }
  return null;
}

export class ServidorMcp {
  /**
   * @param {{
   *   nombre: string, version: string, instrucciones?: string,
   *   herramientas: Herramienta[],
   *   entrada: import('node:stream').Readable,
   *   salida: import('node:stream').Writable,
   *   avisar?: (mensaje: string) => void,
   * }} opciones
   */
  constructor(opciones) {
    this.o = opciones;
    this.herramientas = new Map(opciones.herramientas.map((h) => [h.name, h]));
    this.avisar = opciones.avisar ?? (() => {});
    this.inicializado = false;
    this.pendientes = new Set();
    /** Peticiones sin estado en curso y las que el cliente canceló: de estas no sale respuesta */
    this.enCurso = new Set();
    this.canceladas = new Set();
    /** Señal de cada petición sin estado en curso; se aborta con notifications/cancelled (H-09) */
    this.abortos = new Map();
    /** Suscripciones abiertas (`subscriptions/listen`), por el id de su petición */
    this.suscripciones = new Set();
  }

  /** Empieza a atender. Se resuelve cuando se cierra la entrada y terminan las peticiones en curso. */
  iniciar() {
    return new Promise((resolver) => {
      const entrada = this.o.entrada;
      entrada.setEncoding?.('utf8');
      let resto = '';
      let descartando = false;   // true mientras se tira el resto de una línea demasiado grande
      let cerrada = false;

      const procesar = (linea) => {
        if (linea.trim() === '') return;
        const p = this._atender(linea).catch((e) => this.avisar('error interno: ' + (e instanceof Error ? e.message : e)));
        this.pendientes.add(p);
        p.finally(() => this.pendientes.delete(p));
      };

      // Se divide por saltos de línea a mano: así una línea sin fin nunca se acumula más allá del tope
      entrada.on('data', (trozo) => {
        let datos = resto + trozo;
        resto = '';
        let i;
        while ((i = datos.indexOf('\n')) !== -1) {
          const linea = datos.slice(0, i).replace(/\r$/, '');
          datos = datos.slice(i + 1);
          if (descartando) { descartando = false; continue; }
          if (linea.length > MAX_LINEA) { this._lineaGrande(linea.length); continue; }
          procesar(linea);
        }
        if (descartando) return;
        if (datos.length > MAX_LINEA) { this._lineaGrande(datos.length); descartando = true; return; }
        resto = datos;
      });

      const cerrar = async () => {
        if (cerrada) return;
        cerrada = true;
        if (resto.trim() !== '' && !descartando) procesar(resto.replace(/\r$/, ''));
        await Promise.allSettled([...this.pendientes]);
        resolver(undefined);
      };
      entrada.on('end', cerrar);
      entrada.on('close', cerrar);
    });
  }

  _lineaGrande(bytes) {
    this.avisar('línea de más de ' + bytes + ' caracteres descartada');
    this._enviar({ jsonrpc: '2.0', id: null, error: { code: ERR.PETICION, message: 'Mensaje demasiado grande' } });
  }

  _enviar(mensaje) {
    this.o.salida.write(JSON.stringify(mensaje) + '\n');
  }

  _responder(id, result) { this._enviar({ jsonrpc: '2.0', id, result }); }
  _fallar(id, code, message, data) { this._enviar({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } }); }

  async _atender(linea) {
    let msg;
    try {
      msg = JSON.parse(linea);
    } catch {
      this._fallar(null, ERR.PARSE, 'JSON no válido');
      return;
    }
    if (Array.isArray(msg)) {
      // El agrupado de mensajes se retiró en la versión 2025-06-18 del protocolo
      this._fallar(null, ERR.PETICION, 'No se admiten mensajes agrupados');
      return;
    }
    if (msg === null || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      // Una respuesta del cliente (no hacemos peticiones) o un mensaje que no es JSON-RPC
      if (msg && typeof msg === 'object' && ('result' in msg || 'error' in msg)) return;
      this._fallar(msg && typeof msg === 'object' && 'id' in msg ? msg.id : null, ERR.PETICION, 'Petición no válida');
      return;
    }

    const esNotificacion = !('id' in msg);
    const id = msg.id;
    if (!esNotificacion && (typeof id !== 'string' && typeof id !== 'number')) {
      this._fallar(null, ERR.PETICION, 'El id debe ser texto o número');
      return;
    }

    // La época la decide cada petición: con versión en _meta (o server/discover, que solo existe
    // en las revisiones sin estado) se atiende sin estado; `initialize` y todo lo demás, como siempre
    const sinEstado = !esNotificacion && esSinEstado(msg.method, msg.params);
    // E1-06: toda petición con id se puede cancelar, con saludo o sin él (antes, con saludo, la herramienta seguía hasta el final)
    const seguida = !esNotificacion && !this.enCurso.has(id);
    if (seguida) { this.enCurso.add(id); this.abortos.set(id, new AbortController()); }

    try {
      const resultado = sinEstado
        ? await this._despacharSinEstado(msg.method, msg.params, id)
        : await this._despachar(msg.method, msg.params, esNotificacion, seguida ? this.abortos.get(id)?.signal : undefined);
      if (resultado === SIN_RESPUESTA) return;
      // Sin estado, una petición cancelada no recibe ningún mensaje más
      if (!esNotificacion && !this.canceladas.has(id)) this._responder(id, resultado);
    } catch (e) {
      if (esNotificacion) { this.avisar(`notificación "${msg.method}" falló: ${e instanceof Error ? e.message : e}`); return; }
      if (!(e instanceof ErrorProtocolo)) this.avisar(`error interno en "${msg.method}": ${e instanceof Error ? e.stack : e}`);
      if (this.canceladas.has(id)) return;
      if (e instanceof ErrorProtocolo) this._fallar(id, e.code, e.message, e.data);
      else this._fallar(id, ERR.INTERNO, 'Error interno del servidor');
    } finally {
      if (seguida) { this.enCurso.delete(id); this.canceladas.delete(id); this.abortos.delete(id); }
    }
  }

  /**
   * Revisiones sin estado (2026-07-28): cada petición se valida y se atiende sola, sin
   * apoyarse en ninguna anterior. No existen `initialize` ni `ping`.
   */
  async _despacharSinEstado(metodo, params, id) {
    const mal = problemaDeSobre(params);
    if (mal) throw mal;

    const identidad = { _meta: { [META.SERVIDOR]: { name: this.o.nombre, version: this.o.version } } };
    switch (metodo) {
      case 'server/discover':
        return {
          resultType: 'complete',
          supportedVersions: [...VERSIONES_SIN_ESTADO],
          capabilities: { tools: { listChanged: false } },
          ...(this.o.instrucciones ? { instructions: this.o.instrucciones } : {}),
          ttlMs: TTL_LISTA_MS,
          cacheScope: 'public',
          ...identidad,
        };
      case 'tools/list':
        return {
          resultType: 'complete',
          // Siempre en el mismo orden: el cliente puede guardar la lista
          tools: [...this.herramientas.values()].map(({ name, description, inputSchema, outputSchema }) => ({ name, description, inputSchema, ...(outputSchema ? { outputSchema } : {}) })),
          ttlMs: TTL_LISTA_MS,
          cacheScope: 'public',
          ...identidad,
        };
      case 'tools/call':
        return { resultType: 'complete', ...(await this._llamar(params, this.abortos.get(id)?.signal)), ...identidad };
      case 'subscriptions/listen':
        // La lista de herramientas no cambia mientras vive el proceso (listChanged: false) y no hay
        // recursos ni prompts: se acepta la suscripción con el filtro vacío, que es decirle al cliente
        // que no llegará ningún aviso. Queda abierta, sin respuesta, hasta que el cliente la cancele
        // o cierre la entrada.
        if (this.suscripciones.has(id)) throw new ErrorProtocolo(ERR.PARAMS, `Ya hay una suscripción abierta con el id ${JSON.stringify(id)}`);
        if (this.suscripciones.size >= MAX_SUSCRIPCIONES) throw new ErrorProtocolo(ERR.PARAMS, `Demasiadas suscripciones abiertas (máximo ${MAX_SUSCRIPCIONES}); cancela alguna antes de abrir otra`);
        this.suscripciones.add(id);
        this._enviar({ jsonrpc: '2.0', method: 'notifications/subscriptions/acknowledged', params: { _meta: { [META.SUSCRIPCION]: id }, notifications: {} } });
        return SIN_RESPUESTA;
      default:
        throw new ErrorProtocolo(ERR.METODO, `Método no encontrado: ${metodo}`);
    }
  }

  /** @param {AbortSignal} [senal] */
  async _despachar(metodo, params, esNotificacion, senal) {
    switch (metodo) {
      case 'initialize': {
        const pedida = params?.protocolVersion;
        this.inicializado = true;
        return {
          protocolVersion: VERSIONES.includes(pedida) ? pedida : VERSION_POR_DEFECTO,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: this.o.nombre, version: this.o.version },
          ...(this.o.instrucciones ? { instructions: this.o.instrucciones } : {}),
        };
      }
      case 'notifications/initialized':
        return undefined;
      case 'notifications/cancelled':
        this.cancelar(params?.requestId);
        return undefined;
      case 'ping':
        return {};
      case 'tools/list':
        return {
          tools: [...this.herramientas.values()].map(({ name, description, inputSchema, outputSchema }) => ({ name, description, inputSchema, ...(outputSchema ? { outputSchema } : {}) })),
        };
      case 'tools/call':
        // E1-06: un aviso (sin id) no ejecuta la herramienta: nadie recibiría el resultado y en `verificar` gastaría cupo
        if (esNotificacion) { this.avisar('tools/call sin id ignorado: una herramienta solo se ejecuta como petición con id'); return undefined; }
        return this._llamar(params, senal);
      default:
        if (esNotificacion) return undefined;   // una notificación desconocida se ignora
        throw new ErrorProtocolo(ERR.METODO, `Método no encontrado: ${metodo}`);
    }
  }

  /**
   * Cancela una petición en curso (con saludo o sin él) o una suscripción: de ella no sale ningún mensaje más y la herramienta
   * recibe la señal (E1-06). Por stdio la dispara `notifications/cancelled`; por red,
   * la desconexión del cliente.
   * @param {string|number} id
   */
  cancelar(id) {
    if (this.suscripciones.delete(id)) return;
    if (this.enCurso.has(id)) { this.canceladas.add(id); this.abortos.get(id)?.abort(); }
  }

  /**
   * Cierre ordenado por decisión del servidor: cada suscripción abierta recibe su respuesta final.
   * https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
   */
  cerrarSuscripciones() {
    for (const id of this.suscripciones) {
      this._responder(id, { resultType: 'complete', _meta: { [META.SUSCRIPCION]: id, [META.SERVIDOR]: { name: this.o.nombre, version: this.o.version } } });
    }
    this.suscripciones.clear();
  }

  async _llamar(params, senal) {
    if (!params || typeof params.name !== 'string') throw new ErrorProtocolo(ERR.PARAMS, 'Falta el nombre de la herramienta');
    const h = this.herramientas.get(params.name);
    if (!h) throw new ErrorProtocolo(ERR.PARAMS, `Herramienta desconocida: ${params.name}`);

    // Los argumentos mal formados son un error de la herramienta, no del protocolo: el agente puede corregirlos
    const problema = validarArgumentos(h.inputSchema, params.arguments);
    if (problema) return { content: [{ type: 'text', text: `Argumentos no válidos: ${problema}` }], isError: true };

    try {
      if (senal?.aborted) return { content: [{ type: 'text', text: 'Petición cancelada' }], isError: true };
      const r = await h.ejecutar(params.arguments ?? {}, senal);
      // El texto va siempre (clientes sin salida estructurada); el objeto, solo si la herramienta anuncia su esquema
      return { content: [{ type: 'text', text: r.texto }], ...(h.outputSchema && r.estructurado ? { structuredContent: r.estructurado } : {}), ...(r.error ? { isError: true } : {}) };
    } catch (e) {
      this.avisar(`la herramienta "${h.name}" lanzó: ${e instanceof Error ? e.stack : e}`);
      return { content: [{ type: 'text', text: `La herramienta falló: ${e instanceof Error ? e.message : String(e)}` }], isError: true };
    }
  }
}

/**
 * ¿Es una petición de las revisiones sin estado? Lo es si declara su versión en
 * `params._meta`, o si es `server/discover`, que no existe en las revisiones con saludo.
 * `initialize` abre el saludo, salvo que declare en `_meta` una revisión sin estado: entonces
 * es una petición de esa revisión, donde el método no existe.
 * @param {string} metodo
 * @param {any} params
 */
export function esSinEstado(metodo, params) {
  const meta = params && typeof params === 'object' ? params._meta : undefined;
  const declara = Boolean(meta) && typeof meta === 'object' && META.VERSION in meta;
  if (metodo === 'initialize') return declara && VERSIONES_SIN_ESTADO.includes(meta[META.VERSION]);
  // Ambos existen solo en las revisiones sin estado: sin _meta es una petición mal formada (-32602),
  // no un método desconocido. El resto de métodos sin _meta se atienden como siempre (H-08)
  return declara || metodo === 'server/discover' || metodo === 'subscriptions/listen';
}

/**
 * Lo que toda petición sin estado debe traer en `params._meta`, y su versión. La comparten el servidor (stdio) y el
 * transporte por red, que además tiene que traducirlo a un 400.
 * @param {any} params
 * @returns {ErrorProtocolo|null}
 */
export function problemaDeSobre(params) {
  const meta = params && typeof params === 'object' && params._meta && typeof params._meta === 'object' ? params._meta : {};
  const pedida = meta[META.VERSION];
  const capacidades = meta[META.CAPACIDADES];
  // Faltar un campo obligatorio de _meta es una petición mal formada: -32602
  if (typeof pedida !== 'string' || capacidades === null || typeof capacidades !== 'object' || Array.isArray(capacidades)) {
    return new ErrorProtocolo(ERR.PARAMS, `Faltan campos obligatorios en params._meta: "${META.VERSION}" (texto) y "${META.CAPACIDADES}" (objeto)`);
  }
  if (VERSIONES_SIN_ESTADO.includes(pedida)) return null;
  // `supported` trae solo las que sirven para reintentar tal cual; las de saludo se nombran en el mensaje
  return new ErrorProtocolo(
    ERR.VERSION,
    `Versión del protocolo no admitida: "${pedida}". Sin saludo se admite: ${VERSIONES_SIN_ESTADO.join(', ')}. Abriendo con "initialize" se admiten además: ${VERSIONES.join(', ')}`,
    { supported: [...VERSIONES_SIN_ESTADO], requested: pedida },
  );
}

export class ErrorProtocolo extends Error {
  /** @param {number} code @param {string} message @param {any} [data] */
  constructor(code, message, data) {
    super(message);
    this.code = code;
    this.data = data;
  }
}
