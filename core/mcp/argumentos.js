// @ts-check
/**
 * argumentos.js — Argumentos de `fragua mcp` (revisión independiente 2026-10-25, M1; specs 2026-12-02-mcp-http y mcp-desplegable).
 *
 * Acepta `--perfil <x>`, `--cwd <ruta>`, `--transporte stdio|http` y, solo con http, `--port <n>`, `--host <ip>`,
 * `--host-permitido <nombre>` y `--origen-permitido <origen>` (estos dos, repetibles); también con `=`. Cualquier otro argumento es
 * un error: un argumento mal escrito no puede ampliar en silencio lo que se expone (antes `--perfil=verificacion` se ignoraba y
 * arrancaba el perfil completo). Por HTTP solo se expone el perfil `verificacion` (CA-003-01). Los valores de acceso los valida
 * `acceso-http.js`.
 */

const CON_VALOR = new Set(['cwd', 'perfil', 'transporte', 'port', 'host', 'host-permitido', 'origen-permitido']);
const REPETIBLES = new Set(['host-permitido', 'origen-permitido']);
const SOLO_HTTP = Object.freeze(['port', 'host', 'host-permitido', 'origen-permitido']);
export const TRANSPORTES = Object.freeze(['stdio', 'http']);
const USO = 'Uso: fragua mcp [--cwd <carpeta>] [--perfil <nombre>] [--transporte stdio|http] [--port <n>] [--host <ip>] [--host-permitido <nombre>]... [--origen-permitido <origen>]...';

/**
 * @param {string[]} argv  argumentos tras `mcp`
 * @returns {{ ok: true, cwd?: string, perfil?: string, transporte: 'stdio'|'http', port?: number, host?: string, hostsPermitidos?: string[], origenesPermitidos?: string[] } | { ok: false, error: string }}
 */
export function leerArgumentosMcp(argv) {
  /** @type {Record<string, string>} */
  const o = {};
  /** @type {Record<string, string[]>} */
  const listas = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) return { ok: false, error: `Argumento inesperado: "${a}". ${USO}` };
    const eq = a.indexOf('=');
    const nombre = a.slice(2, eq === -1 ? undefined : eq);
    if (!CON_VALOR.has(nombre)) return { ok: false, error: `Opción desconocida: --${nombre}. ${USO}` };
    const valor = eq === -1 ? argv[++i] : a.slice(eq + 1);
    if (valor === undefined || valor === '' || valor.startsWith('--')) return { ok: false, error: `La opción --${nombre} necesita un valor.` };
    if (REPETIBLES.has(nombre)) { (listas[nombre] ??= []).push(valor); continue; }
    if (o[nombre] !== undefined) return { ok: false, error: `La opción --${nombre} se repite.` };
    o[nombre] = valor;
  }
  const transporte = o.transporte ?? 'stdio';
  if (!TRANSPORTES.includes(transporte)) return { ok: false, error: `Transporte desconocido: "${transporte}". Válidos: ${TRANSPORTES.join(', ')}.` };
  const ajena = transporte === 'http' ? undefined : SOLO_HTTP.find((n) => o[n] !== undefined || listas[n] !== undefined);
  if (ajena !== undefined) return { ok: false, error: `--${ajena} solo tiene sentido con --transporte http.` };
  /** @type {number|undefined} */
  let port;
  if (o.port !== undefined) {
    if (!/^\d{1,5}$/.test(o.port) || Number(o.port) > 65535) return { ok: false, error: `Puerto no válido: "${o.port}" (0 a 65535).` };
    port = Number(o.port);
  }
  if (transporte === 'http' && (o.perfil ?? 'verificacion') !== 'verificacion') {
    return { ok: false, error: `Por HTTP solo se expone el perfil "verificacion" (no escribe ni gasta); "${o.perfil}" sigue disponible por stdio.` };
  }
  const perfil = o.perfil ?? (transporte === 'http' ? 'verificacion' : undefined);
  return {
    ok: true,
    ...(o.cwd !== undefined ? { cwd: o.cwd } : {}),
    ...(perfil !== undefined ? { perfil } : {}),
    transporte: /** @type {'stdio'|'http'} */ (transporte),
    ...(port !== undefined ? { port } : {}),
    ...(o.host !== undefined ? { host: o.host } : {}),
    ...(listas['host-permitido'] ? { hostsPermitidos: listas['host-permitido'] } : {}),
    ...(listas['origen-permitido'] ? { origenesPermitidos: listas['origen-permitido'] } : {}),
  };
}
