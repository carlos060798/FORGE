// @ts-check
/**
 * transporte-http.js — Servidor MCP por Streamable HTTP (specs 2026-12-02-mcp-http, mcp-desplegable y 2026-12-05-mcp-http-conforme;
 * ADR-12, ADR-13, ADR-50, ADR-71).
 *
 * Una petición `POST /mcp` por mensaje JSON-RPC y SIEMPRE sin sesión: cada POST se atiende con un `ServidorMcp` propio sobre dos
 * flujos en memoria (es el mismo servidor que habla por stdio, sin segunda implementación). Dos épocas del protocolo:
 *
 *   - Sin estado (2026-07-28): cabeceras `MCP-Protocol-Version`, `Mcp-Method` y `Mcp-Name` contrastadas con el cuerpo; método
 *     inexistente 404; `subscriptions/listen` responde con un flujo de eventos; desconectarse cancela la petición.
 *     https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
 *   - Con saludo (hasta 2025-11-25): `initialize`, notificaciones (202), `tools/list`, `tools/call` y `ping`, con respuesta JSON. No se
 *     emite `Mcp-Session-Id` (la especificación lo deja a elección del servidor), no hay flujo `GET` (`GET` y `DELETE`: 405) y una
 *     `MCP-Protocol-Version` no admitida se rechaza con 400.
 *     https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
 *
 * Alcance, dicho sin adornos: escucha en 127.0.0.1 salvo `--host` explícito; exige un secreto (`Authorization: Bearer`); rechaza
 * `Origin` y un `Host` que no esté declarado (`acceso-http.js`); solo expone el perfil `verificacion` (no escribe, no gasta, con
 * cupos). No hay TLS ni OAuth 2.1: fuera de la máquina va detrás de un proxy TLS y, para terceros, haría falta un servidor de
 * recursos OAuth (RFC 9728) que no está implementado. Qué parte de la especificación no se cubre: docs/servidor-mcp.md.
 * Sin dependencias nuevas.
 */
import { createServer } from 'node:http';
import { isIPv6 } from 'node:net';
import { PassThrough } from 'node:stream';
import * as path from 'node:path';
import { ServidorMcp, ERR, MAX_SUSCRIPCIONES } from './protocolo.js';
import { anunciaRevisionSinEstado, esDeRevisionSinEstado, esRespuesta, problemaConSaludo, problemaDeForma, problemaSinEstado } from './validacion-http.js';
import { herramientasDelPerfil, instruccionesDe, versionDelPaquete } from './servidor.js';
import { resolverPerfil } from './perfiles.js';
import { esInterfazLocal, mismoSecreto, resolverAcceso } from './acceso-http.js';

export { TOKEN_MIN, TOKEN_MIN_EXPUESTO } from './acceso-http.js';

/** Tamaño máximo del cuerpo de una petición, en bytes (una llamada a `verificar` con 5 rutas cabe de sobra). */
export const MAX_CUERPO = 1024 * 1024;
export const RUTA = '/mcp';
export const PUERTO_POR_DEFECTO = 3003;
const PERFILES_POR_RED = Object.freeze(['verificacion']);
/** Plazos para RECIBIR una petición (no limitan lo que tarde la herramienta) y tope de conexiones: contra clientes lentos o acaparadores. */
const PLAZO_CABECERAS_MS = 15_000;
const PLAZO_PETICION_MS = 30_000;
const MAX_CONEXIONES = 256;
/** Cada cuánto se escribe una señal de vida en una suscripción abierta, y cuánto espera el cierre a que se vacíen. */
const LATIDO_MS = 15_000;
const PLAZO_CIERRE_MS = 1000;

/** @param {import('node:http').ServerResponse} res @param {number} estado @param {unknown} [cuerpo] @param {Record<string,string>} [cabeceras] */
function responder(res, estado, cuerpo, cabeceras = {}) {
  // Si se responde sin haber leído el cuerpo (rechazo temprano), se cierra la conexión: así el cliente no reutiliza un socket a medio leer
  const base = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(res.req?.complete === false ? { Connection: 'close' } : {}), ...cabeceras };
  if (cuerpo === undefined) { res.writeHead(estado, base); res.end(); return; }
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', ...base });
  res.end(JSON.stringify(cuerpo));
}

/** Un error JSON-RPC como cuerpo de una respuesta HTTP de error. Si el id no se pudo leer, no lleva ninguno. */
const errorRpc = (/** @type {unknown} */ id, /** @type {number} */ code, /** @type {string} */ message, /** @type {unknown} */ data = undefined) => ({
  jsonrpc: '2.0', ...(typeof id === 'string' || typeof id === 'number' ? { id } : {}), error: { code, message, ...(data === undefined ? {} : { data }) },
});

/** ¿El cliente cerró ya la conexión? @param {import('node:http').ServerResponse} res */
const cortada = (res) => res.destroyed || res.req.socket.destroyed;

/**
 * Lee el cuerpo hasta MAX_CUERPO bytes; más allá, devuelve `null` (el llamador responde 413).
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<string|null>}
 */
function leerCuerpo(req) {
  return new Promise((resolver) => {
    /** @type {Buffer[]} */ let trozos = [];
    let bytes = 0, excedido = false;
    // Al exceder, se sigue consumiendo (y descartando) hasta el final para responder 413 sin cortar la conexión al cliente
    req.on('data', (d) => {
      if (excedido) return;
      bytes += d.length;
      if (bytes > MAX_CUERPO) { excedido = true; trozos = []; } else trozos.push(d);
    });
    const fin = () => resolver(excedido ? null : Buffer.concat(trozos).toString('utf8'));
    req.on('end', fin);
    req.on('error', fin);
  });
}

/** @typedef {{ herramientas: import('./protocolo.js').Herramienta[], instrucciones: string, version: string, avisar: (m: string) => void }} Contexto */

/** Un ServidorMcp nuevo sobre flujos en memoria, ya escuchando. @param {Contexto} o */
function servidorEnMemoria(o) {
  const entrada = new PassThrough();
  const salida = new PassThrough();
  const servidor = new ServidorMcp({ nombre: 'fragua', version: o.version, instrucciones: o.instrucciones, herramientas: o.herramientas, entrada, salida, avisar: o.avisar });
  return { servidor, entrada, salida, fin: servidor.iniciar() };
}

/**
 * Atiende UN mensaje y devuelve las líneas que el servidor escribió.
 * @param {Contexto} o @param {any} msg
 * @param {import('node:http').ServerResponse|null} cancelable  en la revisión sin estado, la respuesta cuya desconexión cancela la
 *   petición; con saludo, `null`: la especificación pide no interpretar así una desconexión
 * @returns {Promise<string[]>}
 */
async function atenderMensaje(o, msg, cancelable) {
  if (cancelable && cortada(cancelable)) return [];
  const { servidor, entrada, salida, fin } = servidorEnMemoria(o);
  let crudo = '';
  salida.on('data', (d) => (crudo += d));
  const alCortar = () => servidor.cancelar(msg.id);
  cancelable?.once('close', alCortar);
  entrada.end(JSON.stringify(msg) + '\n');
  await fin;
  cancelable?.off('close', alCortar);
  return crudo.split('\n').filter(Boolean);
}

/**
 * `subscriptions/listen` por red: la respuesta es un flujo de eventos que queda abierto. El primero es el acuse del servidor; como la
 * lista de herramientas no cambia, después solo van señales de vida hasta que el cliente se desconecta o el servidor se detiene, y
 * entonces sale la respuesta final.
 * https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
 * @param {Contexto} o @param {any} msg @param {import('node:http').ServerResponse} res @param {number} latidoMs
 * @returns {() => Promise<void>} cierre ordenado; se resuelve cuando la respuesta está cerrada
 */
function abrirSuscripcion(o, msg, res, latidoMs) {
  const { servidor, entrada, salida } = servidorEnMemoria(o);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff' });
  const latido = setInterval(() => res.write(': sigo\n\n'), latidoMs);
  latido.unref();
  const cerrado = new Promise((resolver) => res.once('close', () => {
    clearInterval(latido);
    servidor.cancelar(msg.id);
    entrada.end();
    resolver(undefined);
  }));
  salida.on('data', (d) => {
    for (const linea of String(d).split('\n').filter(Boolean)) {
      res.write(`event: message\ndata: ${linea}\n\n`);
      // Lo único con id es la respuesta a la propia suscripción: cierra el flujo
      if (JSON.parse(linea).id !== undefined) { clearInterval(latido); res.end(); }
    }
  });
  entrada.write(JSON.stringify(msg) + '\n');
  return async () => { servidor.cerrarSuscripciones(); await cerrado; };
}

/**
 * @param {{
 *   cwd: string, perfil?: string, herramientas?: import('./protocolo.js').Herramienta[], env?: Record<string, string|undefined>,
 *   port?: number, host?: string, hostsPermitidos?: string[], origenesPermitidos?: string[], token?: string, avisar?: (m: string) => void,
 *   latidoMs?: number,
 * }} opciones  `herramientas` y `latidoMs` solo los inyectan las pruebas; por defecto, las del perfil (`verificacion`) y 15 s.
 * @returns {Promise<{ url: string, token: string, puerto: number, interfaz: string, expuesto: boolean, hosts: string[], cerrar: () => Promise<void> }>}
 */
export async function crearServidorMcpHttp(opciones) {
  const env = opciones.env ?? process.env;
  const cwd = path.resolve(opciones.cwd);
  const avisar = opciones.avisar ?? ((m) => process.stderr.write(`[fragua mcp] ${m}\n`));
  // El acceso se decide antes de construir nada: una exposición mal pedida no llega a escuchar
  const acceso = resolverAcceso({ host: opciones.host, hostsPermitidos: opciones.hostsPermitidos, origenesPermitidos: opciones.origenesPermitidos, token: opciones.token, env });
  const { token, interfaz } = acceso;

  let herramientas = opciones.herramientas;
  let perfil = 'verificacion';
  if (!herramientas) {
    const p = resolverPerfil({ argumento: opciones.perfil ?? 'verificacion', env });
    if (p.ok === false) throw new Error(p.error);
    perfil = p.perfil;
    if (!PERFILES_POR_RED.includes(perfil)) throw new Error(`Por HTTP solo se expone el perfil "verificacion" (no escribe ni gasta); "${perfil}" sigue disponible por stdio.`);
    herramientas = herramientasDelPerfil({ cwd, perfil, env });
  }
  const contexto = { herramientas, instrucciones: instruccionesDe(perfil), version: versionDelPaquete(), avisar };

  /** @type {Set<string>} */ let permitidos = new Set();
  const origenes = new Set(acceso.origenes);
  /** Suscripciones abiertas en este servidor, cada una con su cierre ordenado. @type {Set<() => Promise<void>>} */
  const suscripciones = new Set();
  let deteniendose = false;

  async function manejar(/** @type {import('node:http').IncomingMessage} */ req, /** @type {import('node:http').ServerResponse} */ res) {
    // 1. Quién llama: ni orígenes ni nombres de equipo sin declarar (DNS rebinding)
    if (req.headers.origin !== undefined && !origenes.has(String(req.headers.origin).toLowerCase())) {
      return responder(res, 403, { error: 'Se rechazan las peticiones con cabecera Origin (navegadores) salvo los orígenes declarados con --origen-permitido o FRAGUA_MCP_ORIGENES' });
    }
    if (req.rawHeaders.filter((h, i) => i % 2 === 0 && h.toLowerCase() === 'host').length > 1) return responder(res, 400, { error: 'Cabecera Host repetida' });
    if (!permitidos.has(String(req.headers.host ?? '').toLowerCase())) {
      return responder(res, 403, { error: 'Host no permitido. Si se llega a este servidor por otro nombre (proxy, red), decláralo al arrancar con --host-permitido <nombre[:puerto]> o en FRAGUA_MCP_HOSTS' });
    }
    // 2. Secreto, antes de decir si la ruta existe
    const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization ?? ''));
    if (!m || !mismoSecreto(m[1], token)) return responder(res, 401, { error: 'Falta el secreto o no es válido' }, { 'WWW-Authenticate': 'Bearer' });
    // 3. Ruta y método: una sola ruta, solo POST (sin flujo SSE ni sesiones que cerrar)
    const ruta = (req.url ?? '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (ruta !== RUTA) return responder(res, 404, { error: `Ruta desconocida; el servidor MCP atiende en ${RUTA}` });
    if (req.method !== 'POST') return responder(res, 405, { error: 'Solo POST: este servidor no ofrece flujo GET ni sesiones que cerrar' }, { Allow: 'POST' });
    if (!/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) return responder(res, 415, { error: 'El Content-Type debe ser application/json' });
    const cuerpo = await leerCuerpo(req);
    if (cuerpo === null) return responder(res, 413, { error: `Cuerpo de más de ${MAX_CUERPO} bytes` });
    /** @type {any} */ let msg;
    try { msg = JSON.parse(cuerpo); } catch { return responder(res, 400, errorRpc(null, ERR.PARSE, 'JSON no válido')); }
    if (Array.isArray(msg)) return responder(res, 400, errorRpc(null, ERR.PETICION, 'No se admiten mensajes agrupados (lotes): envía un mensaje por petición'));
    if (msg === null || typeof msg !== 'object') return responder(res, 400, errorRpc(null, ERR.PETICION, 'Petición JSON-RPC no válida'));
    // Una respuesta del cliente solo existe en las revisiones con saludo: este servidor no pregunta nada, así que se acepta y se ignora
    if (esRespuesta(msg)) {
      if (anunciaRevisionSinEstado(req.headers)) return responder(res, 400, errorRpc(null, ERR.PETICION, 'En la revisión sin estado el cliente no envía respuestas'));
      const mal = problemaConSaludo(msg, req.headers);
      return mal ? responder(res, 400, errorRpc(null, mal.code, mal.message, mal.data)) : responder(res, 202);
    }
    const forma = problemaDeForma(msg);
    if (forma) return responder(res, 400, errorRpc(msg.id, forma.code, forma.message));
    // 4. Época del mensaje y sus comprobaciones
    const esPeticion = 'id' in msg;
    const sinEstado = esDeRevisionSinEstado(msg, req.headers);
    const problema = sinEstado ? problemaSinEstado(msg, req.headers) : problemaConSaludo(msg, req.headers);
    if (problema) return responder(res, 400, errorRpc(msg.id, problema.code, problema.message, problema.data));
    // 5. Atenderlo
    if (sinEstado && esPeticion && msg.method === 'subscriptions/listen') {
      if (deteniendose || suscripciones.size >= MAX_SUSCRIPCIONES) {
        return responder(res, 503, errorRpc(msg.id, ERR.INTERNO, `No se pueden abrir más suscripciones (máximo ${MAX_SUSCRIPCIONES} a la vez, o el servidor se está deteniendo)`), { 'Retry-After': '5' });
      }
      if (cortada(res)) return;
      const cierre = abrirSuscripcion(contexto, msg, res, opciones.latidoMs ?? LATIDO_MS);
      suscripciones.add(cierre);
      res.once('close', () => suscripciones.delete(cierre));
      return;
    }
    const lineas = await atenderMensaje(contexto, msg, sinEstado && esPeticion ? res : null);
    if (!esPeticion) return responder(res, 202);
    if (cortada(res)) return;
    if (lineas.length === 0) return responder(res, 500, errorRpc(msg.id, ERR.INTERNO, 'El servidor no produjo respuesta'));
    // En la revisión sin estado, un método que el servidor no tiene es además un 404; con saludo, un 404 significaría otra cosa
    const estado = sinEstado && JSON.parse(lineas[0]).error?.code === ERR.METODO ? 404 : 200;
    res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(lineas[0]);
  }

  const servidor = createServer((req, res) => { manejar(req, res).catch((e) => { avisar(`error interno: ${e instanceof Error ? e.message : e}`); try { responder(res, 500, errorRpc(null, ERR.INTERNO, 'Error interno del servidor')); } catch { /* ya respondido */ } }); });
  servidor.headersTimeout = PLAZO_CABECERAS_MS;
  servidor.requestTimeout = PLAZO_PETICION_MS;
  servidor.maxConnections = MAX_CONEXIONES;
  await new Promise((resolver, rechazar) => { servidor.once('error', rechazar); servidor.listen(opciones.port ?? PUERTO_POR_DEFECTO, interfaz, () => resolver(undefined)); });
  const direccion = servidor.address();
  const puerto = typeof direccion === 'object' && direccion ? direccion.port : Number(opciones.port);
  const enUrl = (/** @type {string} */ h) => (isIPv6(h) ? `[${h}]` : h);
  // Los nombres locales con su puerto valen siempre (comprobaciones desde la propia máquina); los demás, solo los declarados
  permitidos = new Set([`127.0.0.1:${puerto}`, `localhost:${puerto}`, `[::1]:${puerto}`, ...(esInterfazLocal(interfaz) ? [`${enUrl(interfaz)}:${puerto}`] : []), ...acceso.hosts]);
  // La URL que se anuncia es la que sirve desde la propia máquina
  const local = interfaz === '0.0.0.0' ? '127.0.0.1' : interfaz === '::' ? '::1' : interfaz;
  return {
    url: `http://${enUrl(local)}:${puerto}`,
    token,
    puerto,
    interfaz,
    expuesto: acceso.expuesto,
    hosts: acceso.hosts,
    cerrar: async () => {
      deteniendose = true;
      const parado = new Promise((resolver) => servidor.close(() => resolver(undefined)));
      // Las suscripciones reciben su respuesta final, con un plazo: un cliente que no lee no retiene el cierre
      /** @type {NodeJS.Timeout|undefined} */ let plazo;
      await Promise.race([Promise.all([...suscripciones].map((cierre) => cierre())), new Promise((resolver) => { plazo = setTimeout(resolver, PLAZO_CIERRE_MS); })]);
      clearTimeout(plazo);
      servidor.closeAllConnections?.();
      await parado;
    },
  };
}
