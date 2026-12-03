// @ts-check
/**
 * transporte-http.js — Servidor MCP por Streamable HTTP (specs 2026-12-02-mcp-http y 2026-12-02-mcp-desplegable; ADR-12, ADR-13, ADR-50).
 *
 * Una petición `POST /mcp` por mensaje JSON-RPC y SIEMPRE sin sesión: cada POST se atiende con un `ServidorMcp` propio sobre dos
 * flujos en memoria (es el mismo servidor que habla por stdio, sin segunda implementación). Dos épocas del protocolo:
 *
 *   - Sin estado (2026-07-28): exige `Mcp-Method` / `Mcp-Name` y la versión en `params._meta`.
 *     https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
 *   - Con saludo (hasta 2025-11-25): `initialize`, notificaciones (202), `tools/list`, `tools/call` y `ping`, con respuesta JSON. No se
 *     emite `Mcp-Session-Id` (la especificación lo deja a elección del servidor), no hay flujo SSE (`GET` y `DELETE`: 405) y una
 *     `MCP-Protocol-Version` no admitida se rechaza con 400.
 *     https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
 *
 * Alcance, dicho sin adornos: escucha en 127.0.0.1 salvo `--host` explícito; exige un secreto (`Authorization: Bearer`); rechaza
 * `Origin` y un `Host` que no esté declarado (`acceso-http.js`); solo expone el perfil `verificacion` (no escribe, no gasta, con
 * cupos). No hay TLS ni OAuth 2.1: fuera de la máquina va detrás de un proxy TLS y, para terceros, haría falta un servidor de
 * recursos OAuth (RFC 9728) que no está implementado. Sin dependencias nuevas.
 */
import { createServer } from 'node:http';
import { isIPv6 } from 'node:net';
import { PassThrough } from 'node:stream';
import * as path from 'node:path';
import { ServidorMcp, META, VERSIONES, VERSIONES_SIN_ESTADO, ERR } from './protocolo.js';
import { herramientasDelPerfil, instruccionesDe, versionDelPaquete } from './servidor.js';
import { resolverPerfil } from './perfiles.js';
import { esInterfazLocal, mismoSecreto, resolverAcceso } from './acceso-http.js';

export { TOKEN_MIN, TOKEN_MIN_EXPUESTO } from './acceso-http.js';

/** Tamaño máximo del cuerpo de una petición, en bytes (una llamada a `verificar` con 5 rutas cabe de sobra). */
export const MAX_CUERPO = 1024 * 1024;
export const RUTA = '/mcp';
export const PUERTO_POR_DEFECTO = 3003;
const PERFILES_POR_RED = Object.freeze(['verificacion']);
/** Métodos que solo existen en la revisión sin estado. */
const METODOS_SIN_ESTADO = Object.freeze(['server/discover', 'subscriptions/listen']);
/** Plazos para RECIBIR una petición (no limitan lo que tarde la herramienta) y tope de conexiones: contra clientes lentos o acaparadores. */
const PLAZO_CABECERAS_MS = 15_000;
const PLAZO_PETICION_MS = 30_000;
const MAX_CONEXIONES = 256;

/** @param {import('node:http').ServerResponse} res @param {number} estado @param {unknown} [cuerpo] @param {Record<string,string>} [cabeceras] */
function responder(res, estado, cuerpo, cabeceras = {}) {
  // Si se responde sin haber leído el cuerpo (rechazo temprano), se cierra la conexión: así el cliente no reutiliza un socket a medio leer
  const base = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(res.req?.complete === false ? { Connection: 'close' } : {}), ...cabeceras };
  if (cuerpo === undefined) { res.writeHead(estado, base); res.end(); return; }
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', ...base });
  res.end(JSON.stringify(cuerpo));
}

/** Un error JSON-RPC como cuerpo de una respuesta HTTP de error. */
const errorRpc = (/** @type {unknown} */ id, /** @type {number} */ code, /** @type {string} */ message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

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

/**
 * Atiende UN mensaje con un ServidorMcp nuevo sobre flujos en memoria. Devuelve las líneas que el servidor escribió.
 * @param {{ herramientas: import('./protocolo.js').Herramienta[], instrucciones: string, version: string, avisar: (m: string) => void }} o
 * @param {string} linea
 * @returns {Promise<string[]>}
 */
async function atenderMensaje(o, linea) {
  const entrada = new PassThrough();
  const salida = new PassThrough();
  let crudo = '';
  salida.on('data', (d) => (crudo += d));
  const servidor = new ServidorMcp({ nombre: 'fragua', version: o.version, instrucciones: o.instrucciones, herramientas: o.herramientas, entrada, salida, avisar: o.avisar });
  const fin = servidor.iniciar();
  entrada.write(linea + '\n');
  entrada.end();
  await fin;
  return crudo.split('\n').filter(Boolean);
}

/**
 * ¿La petición es de la revisión sin estado? Lo es si declara su versión en `_meta`, si es un método que solo existe en ella, si
 * trae su cabecera `Mcp-Method` o si su `MCP-Protocol-Version` es la de esa revisión. `initialize` es siempre de las de saludo.
 * @param {any} msg @param {import('node:http').IncomingHttpHeaders} cabeceras
 */
function esDeRevisionSinEstado(msg, cabeceras) {
  if (msg.method === 'initialize') return false;
  return METODOS_SIN_ESTADO.includes(msg.method)
    || msg.params?._meta?.[META.VERSION] !== undefined
    || cabeceras['mcp-method'] !== undefined
    || VERSIONES_SIN_ESTADO.includes(String(cabeceras['mcp-protocol-version'] ?? ''));
}

/**
 * Comprobaciones de la revisión sin estado. Devuelve el error JSON-RPC con el que responder 400, o null.
 * @param {any} msg @param {import('node:http').IncomingHttpHeaders} cabeceras
 * @returns {{ code: number, message: string } | null}
 */
function problemaSinEstado(msg, cabeceras) {
  // Cabeceras de enrutado de la revisión 2026-07-28: deben coincidir con el cuerpo
  const mcpMethod = String(cabeceras['mcp-method'] ?? '');
  if (mcpMethod !== msg.method) return { code: ERR.PETICION, message: `La cabecera Mcp-Method ("${mcpMethod}") debe coincidir con method ("${msg.method}")` };
  if (msg.method === 'tools/call') {
    const nombre = String(msg.params?.name ?? '');
    if (String(cabeceras['mcp-name'] ?? '') !== nombre || nombre === '') return { code: ERR.PETICION, message: 'La cabecera Mcp-Name debe coincidir con params.name en tools/call' };
  }
  if (!('id' in msg)) return null;
  const version = msg.params?._meta?.[META.VERSION];
  if (typeof version === 'string' && VERSIONES_SIN_ESTADO.includes(version)) return null;
  return {
    code: ERR.VERSION,
    message: `Una petición de la revisión sin estado debe declarar ${VERSIONES_SIN_ESTADO.join(', ')} en params._meta["${META.VERSION}"]. Las revisiones con saludo (${VERSIONES.join(', ')}) abren con initialize y no llevan Mcp-Method`,
  };
}

/**
 * `MCP-Protocol-Version` en las revisiones con saludo: si viene, tiene que ser una admitida. En `initialize` no se mira: la versión
 * se negocia en el cuerpo (la cabecera es para las peticiones posteriores).
 * @param {any} msg @param {import('node:http').IncomingHttpHeaders} cabeceras
 * @returns {{ code: number, message: string } | null}
 */
function problemaConSaludo(msg, cabeceras) {
  const version = cabeceras['mcp-protocol-version'];
  if (msg.method === 'initialize' || version === undefined || VERSIONES.includes(String(version))) return null;
  return {
    code: ERR.VERSION,
    message: `MCP-Protocol-Version no admitida: "${String(version).slice(0, 40)}". Con saludo: ${VERSIONES.join(', ')}; sin estado: ${VERSIONES_SIN_ESTADO.join(', ')}`,
  };
}

/**
 * @param {{
 *   cwd: string, perfil?: string, herramientas?: import('./protocolo.js').Herramienta[], env?: Record<string, string|undefined>,
 *   port?: number, host?: string, hostsPermitidos?: string[], origenesPermitidos?: string[], token?: string, avisar?: (m: string) => void,
 * }} opciones  `herramientas` solo lo inyectan las pruebas; por defecto, las del perfil (`verificacion`).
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
    // Una respuesta del cliente (solo en las revisiones con saludo): este servidor no pregunta nada, así que se acepta y se ignora
    if (msg.method === undefined && msg.jsonrpc === '2.0' && 'id' in msg && ('result' in msg || 'error' in msg) && req.headers['mcp-method'] === undefined) {
      const problema = problemaConSaludo(msg, req.headers);
      return problema ? responder(res, 400, errorRpc(msg.id, problema.code, problema.message)) : responder(res, 202);
    }
    if (typeof msg.method !== 'string') return responder(res, 400, errorRpc(msg.id, ERR.PETICION, 'Petición JSON-RPC no válida'));
    // 4. Época de la petición y sus comprobaciones
    const problema = esDeRevisionSinEstado(msg, req.headers) ? problemaSinEstado(msg, req.headers) : problemaConSaludo(msg, req.headers);
    if (problema) return responder(res, 400, errorRpc(msg.id, problema.code, problema.message));
    const lineas = await atenderMensaje(contexto, JSON.stringify(msg));
    if (!('id' in msg)) return responder(res, 202);
    if (lineas.length === 0) return responder(res, 500, errorRpc(msg.id, ERR.INTERNO, 'El servidor no produjo respuesta'));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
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
    cerrar: () => new Promise((resolver) => { servidor.closeAllConnections?.(); servidor.close(() => resolver(undefined)); }),
  };
}
