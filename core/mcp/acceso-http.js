// @ts-check
/**
 * acceso-http.js — Quién puede llegar al servidor MCP por red (spec 2026-12-02-mcp-desplegable, requisito 003; ADR-50, propuesta).
 *
 * Decide, ANTES de escuchar, la interfaz, los nombres de equipo (`Host`) y orígenes (`Origin`) aceptados y el secreto. Falla
 * cerrado: lo que no se entiende no arranca. «Expuesto» = se escucha fuera de la propia máquina o se declaró algún `Host` propio
 * (el caso de un proxy en la misma máquina); entonces el secreto lo pone la persona y tiene al menos 32 caracteres.
 * Todo sale de las opciones de arranque y del entorno del usuario; ningún archivo del proyecto se lee aquí.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { isIP, isIPv4 } from 'node:net';
import { leerVariable } from '../entorno.js';

export const INTERFAZ_LOCAL = '127.0.0.1';
export const TOKEN_MIN = 16;
export const TOKEN_MIN_EXPUESTO = 32;

const NOMBRE = String.raw`(?:\[[0-9a-f:.]+\]|[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?)(?::(\d{1,5}))?`;
const PATRON_HOST = new RegExp(`^${NOMBRE}$`);
const PATRON_ORIGEN = new RegExp(`^[a-z][a-z0-9+.-]*://${NOMBRE}$`);

/** @param {string} h  ¿la interfaz solo es alcanzable desde la propia máquina? Lo dudoso cuenta como que no. */
export function esInterfazLocal(h) {
  return h === 'localhost' || h === '::1' || (isIPv4(h) && h.startsWith('127.'));
}

/**
 * Lista dada al arrancar o, si no, la de la variable (separada por comas). Cada elemento tiene que casar con el patrón.
 * @param {string[]|undefined} dada @param {string} sufijo @param {Record<string, string|undefined>} env
 * @param {RegExp} patron @param {(v: string) => string} error
 */
function leerLista(dada, sufijo, env, patron, error) {
  let crudas = dada;
  if (crudas === undefined) {
    const v = String(leerVariable(sufijo, env) ?? '').trim();
    crudas = v === '' ? [] : v.split(',');
  }
  return crudas.map((c) => {
    const v = String(c).trim().toLowerCase();
    const m = patron.exec(v);
    if (!m || (m[1] !== undefined && Number(m[1]) > 65535)) throw new Error(error(String(c)));
    return v;
  });
}

/**
 * @param {{ host?: string, hostsPermitidos?: string[], origenesPermitidos?: string[], token?: string, env: Record<string, string|undefined> }} o
 * @returns {{ interfaz: string, hosts: string[], origenes: string[], expuesto: boolean, token: string }}
 */
export function resolverAcceso(o) {
  const interfaz = o.host ?? INTERFAZ_LOCAL;
  if (interfaz !== 'localhost' && isIP(interfaz) === 0) {
    throw new Error(`--host no válido: "${interfaz}". Tiene que ser una dirección IP de esta máquina (por ejemplo 0.0.0.0) o localhost; los nombres públicos van en --host-permitido.`);
  }
  const hosts = leerLista(o.hostsPermitidos, 'MCP_HOSTS', o.env, PATRON_HOST,
    (v) => `Host permitido no válido: "${v}". Se escribe exacto, como llega en la cabecera Host: nombre o dirección, con :puerto si lo lleva; sin comodines, esquema ni ruta (--host-permitido, FRAGUA_MCP_HOSTS).`);
  const origenes = leerLista(o.origenesPermitidos, 'MCP_ORIGENES', o.env, PATRON_ORIGEN,
    (v) => `Origen (Origin) permitido no válido: "${v}". Se escribe exacto, como esquema://nombre[:puerto], sin barra final, comodines ni "null" (--origen-permitido, FRAGUA_MCP_ORIGENES).`);
  if (!esInterfazLocal(interfaz) && hosts.length === 0) {
    throw new Error(`Para escuchar en ${interfaz} hay que declarar qué nombres de equipo se aceptan: --host-permitido <nombre[:puerto]> (repetible) o FRAGUA_MCP_HOSTS (separados por comas).`);
  }
  const expuesto = !esInterfazLocal(interfaz) || hosts.length > 0;
  const propio = o.token ?? leerVariable('MCP_TOKEN', o.env);
  const minimo = expuesto ? TOKEN_MIN_EXPUESTO : TOKEN_MIN;
  if (propio === undefined) {
    if (expuesto) throw new Error(`Con el servidor expuesto (--host fuera de esta máquina o algún Host permitido) hay que poner el secreto en FRAGUA_MCP_TOKEN, de al menos ${minimo} caracteres (por ejemplo, 64 hexadecimales aleatorios).`);
    return { interfaz, hosts, origenes, expuesto, token: randomBytes(32).toString('hex') };
  }
  if (/\s/.test(propio)) throw new Error('El secreto (FRAGUA_MCP_TOKEN) no puede llevar ningún espacio');
  if (propio.length < minimo) throw new Error(`El secreto (FRAGUA_MCP_TOKEN) debe tener al menos ${minimo} caracteres${expuesto ? ' cuando el servidor está expuesto' : ''}`);
  return { interfaz, hosts, origenes, expuesto, token: propio };
}

/** Comparación en tiempo constante, también si las longitudes difieren (se comparan los resúmenes). @param {string} a @param {string} b */
export function mismoSecreto(a, b) {
  const resumen = (/** @type {string} */ t) => createHash('sha256').update(t, 'utf8').digest();
  return timingSafeEqual(resumen(a), resumen(b));
}
