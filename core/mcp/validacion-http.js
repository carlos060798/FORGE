// @ts-check
/**
 * validacion-http.js — Qué tiene que cumplir un mensaje que llega por Streamable HTTP antes de atenderlo (spec
 * 2026-12-05-mcp-http-conforme). Funciones puras: reciben el mensaje ya leído y las cabeceras, y devuelven el error JSON-RPC con el
 * que responder 400, o null. El orden importa: forma del mensaje, época, cabeceras frente al cuerpo, `_meta` y cabeceras obligatorias.
 *
 * Fuente (revisión 2026-07-28, leída el 2026-12-05):
 *   https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
 *   https://modelcontextprotocol.io/specification/2026-07-28/basic/index
 * y, para las revisiones con saludo, https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
 */
import { ERR, META, VERSIONES, VERSIONES_SIN_ESTADO, esSinEstado, problemaDeSobre } from './protocolo.js';

/** @typedef {{ code: number, message: string, data?: unknown }} Problema */
/** @typedef {import('node:http').IncomingHttpHeaders} Cabeceras */

/** Caracteres que puede llevar el valor de una cabecera: ASCII visible, espacio y tabulador. */
const VALOR_ADMITIDO = /^[\t\x20-\x7e]*$/;
/** Forma con la que viaja en una cabecera un valor que no cabe tal cual (los marcadores distinguen mayúsculas). */
const CODIFICADO = /^=\?base64\?(.*)\?=$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
/** De qué campo de `params` sale `Mcp-Name`, en los métodos que la exigen. */
const CAMPO_DE_NOMBRE = new Map([['tools/call', 'name'], ['prompts/get', 'name'], ['resources/read', 'uri']]);
const CABECERAS_COMPROBADAS = ['MCP-Protocol-Version', 'Mcp-Method', 'Mcp-Name'];

const recorte = (/** @type {unknown} */ v) => String(v).slice(0, 80);
/** @param {Cabeceras} cabeceras @param {string} nombre @returns {string|undefined} */
const cabecera = (cabeceras, nombre) => {
  const v = cabeceras[nombre.toLowerCase()];
  return v === undefined ? undefined : String(v);
};
/** @param {string} message @returns {Problema} */
const noCoincide = (message) => ({ code: ERR.CABECERA, message });

/** @param {string} valor  @returns {string|null} el valor tal cual o descodificado; null si la codificación está mal hecha */
export function descodificarValor(valor) {
  const m = CODIFICADO.exec(valor);
  if (!m) return valor;
  if (!BASE64.test(m[1])) return null;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(m[1], 'base64')); } catch { return null; }
}

/** ¿Es una respuesta JSON-RPC enviada por el cliente? @param {any} msg */
export function esRespuesta(msg) {
  return msg.jsonrpc === '2.0' && msg.method === undefined && 'id' in msg && ('result' in msg || 'error' in msg);
}

/** Petición o aviso JSON-RPC bien formado; el id de una petición es texto o número, nunca null. @param {any} msg @returns {Problema|null} */
export function problemaDeForma(msg) {
  if (msg.jsonrpc === '2.0' && typeof msg.method === 'string' && (!('id' in msg) || typeof msg.id === 'string' || typeof msg.id === 'number')) return null;
  return { code: ERR.PETICION, message: 'Petición JSON-RPC no válida: se esperan jsonrpc "2.0", method (texto) y, en una petición, un id que sea texto o número' };
}

/**
 * ¿Las cabeceras dicen que quien llama habla la revisión sin estado? Con una versión con saludo en `MCP-Protocol-Version` no: hay
 * clientes que mandan `Mcp-Method` también en esas revisiones, que no la definen, y una cabecera de más se ignora.
 * @param {Cabeceras} cabeceras
 */
export function anunciaRevisionSinEstado(cabeceras) {
  const version = cabecera(cabeceras, 'MCP-Protocol-Version') ?? '';
  return VERSIONES_SIN_ESTADO.includes(version) || (cabeceras['mcp-method'] !== undefined && !VERSIONES.includes(version));
}

/**
 * ¿El mensaje es de la revisión sin estado? Lo es si declara su versión en `_meta`, si es un método que solo existe en ella o si
 * sus cabeceras la anuncian. `initialize` abre el saludo salvo que declare en `_meta` una revisión sin estado.
 * @param {any} msg @param {Cabeceras} cabeceras
 */
export function esDeRevisionSinEstado(msg, cabeceras) {
  if (msg.method === 'initialize') return esSinEstado(msg.method, msg.params);
  return esSinEstado(msg.method, msg.params) || anunciaRevisionSinEstado(cabeceras);
}

/**
 * Comprobaciones de la revisión sin estado. A un aviso no se le exigen cabeceras (la especificación no las define para él), pero las
 * que traiga tienen que coincidir con el cuerpo.
 * @param {any} msg @param {Cabeceras} cabeceras
 * @returns {Problema|null}
 */
export function problemaSinEstado(msg, cabeceras) {
  const esPeticion = 'id' in msg;
  const rara = CABECERAS_COMPROBADAS.find((n) => !VALOR_ADMITIDO.test(cabecera(cabeceras, n) ?? ''));
  if (rara) return noCoincide(`La cabecera ${rara} lleva caracteres no admitidos`);

  const version = cabecera(cabeceras, 'MCP-Protocol-Version');
  const declarada = msg.params?._meta?.[META.VERSION];
  if (version !== undefined && typeof declarada === 'string' && version !== declarada) {
    return noCoincide(`La cabecera MCP-Protocol-Version ("${recorte(version)}") no coincide con params._meta["${META.VERSION}"] ("${recorte(declarada)}")`);
  }

  if (esPeticion) {
    const sobre = problemaDeSobre(msg.params);
    if (sobre) {
      const ayuda = sobre.code === ERR.PARAMS ? `. La revisión sin estado (${VERSIONES_SIN_ESTADO.join(', ')}) los pide en cada petición; las revisiones con saludo (${VERSIONES.join(', ')}) abren con initialize y no llevan Mcp-Method` : '';
      return { code: sobre.code, message: sobre.message + ayuda, data: sobre.data };
    }
  } else {
    const pedida = typeof declarada === 'string' ? declarada : version;
    if (pedida !== undefined && !VERSIONES_SIN_ESTADO.includes(pedida)) {
      return { code: ERR.VERSION, message: `Versión del protocolo no admitida: "${recorte(pedida)}"`, data: { supported: [...VERSIONES_SIN_ESTADO], requested: pedida } };
    }
  }

  const metodo = cabecera(cabeceras, 'Mcp-Method');
  const nombre = cabecera(cabeceras, 'Mcp-Name');
  const campo = CAMPO_DE_NOMBRE.get(msg.method);
  const enCuerpo = campo === undefined ? undefined : msg.params?.[campo];
  if (esPeticion) {
    const faltan = [
      ...(version === undefined ? ['MCP-Protocol-Version'] : []),
      ...(!metodo ? ['Mcp-Method'] : []),
      ...(typeof enCuerpo === 'string' && !nombre ? ['Mcp-Name'] : []),
    ];
    if (faltan.length > 0) return noCoincide(`Faltan cabeceras obligatorias de la revisión sin estado: ${faltan.join(', ')}`);
  }
  if (metodo !== undefined && metodo !== msg.method) return noCoincide(`La cabecera Mcp-Method ("${recorte(metodo)}") no coincide con method ("${recorte(msg.method)}")`);
  if (campo !== undefined && nombre !== undefined) {
    const valor = descodificarValor(nombre);
    if (valor === null) return noCoincide('La cabecera Mcp-Name está mal codificada: se espera =?base64?<UTF-8 en Base64>?=');
    if (typeof enCuerpo === 'string' && valor !== enCuerpo) return noCoincide(`La cabecera Mcp-Name ("${recorte(valor)}") no coincide con params.${campo} ("${recorte(enCuerpo)}")`);
  }
  return null;
}

/**
 * `MCP-Protocol-Version` en las revisiones con saludo: si viene, tiene que ser una admitida. En `initialize` no se mira: la versión
 * se negocia en el cuerpo (la cabecera es para las peticiones posteriores).
 * @param {any} msg @param {Cabeceras} cabeceras
 * @returns {Problema|null}
 */
export function problemaConSaludo(msg, cabeceras) {
  const version = cabecera(cabeceras, 'MCP-Protocol-Version');
  if (msg.method === 'initialize' || version === undefined || VERSIONES.includes(version)) return null;
  return {
    code: ERR.VERSION,
    message: `MCP-Protocol-Version no admitida: "${recorte(version)}". Con saludo: ${VERSIONES.join(', ')}; sin estado: ${VERSIONES_SIN_ESTADO.join(', ')}`,
    data: { supported: [...VERSIONES_SIN_ESTADO, ...VERSIONES], requested: version },
  };
}
