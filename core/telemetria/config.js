// @ts-check
/**
 * Activación y destino de la exportación OTLP (spec 2026-12-05-exportacion-opentelemetry, ADR-76).
 * Solo se lee el entorno de la persona: ningún archivo del proyecto activa la exportación ni elige el destino.
 * Variables del exportador: https://opentelemetry.io/docs/specs/otel/protocol/exporter/ (consultado el 2026-12-05).
 */
import { leerVariable } from '../entorno.js';

export const DESTINO_POR_DEFECTO = 'http://localhost:4318/v1/traces';
export const TIEMPO_POR_DEFECTO_MS = 10_000;
export const TIEMPO_MAXIMO_MS = 60_000;

/** Las pone el envío: pedirlas por variable es un error, no se pisan en silencio. */
const CABECERAS_PROPIAS = new Set(['content-type', 'content-length', 'content-encoding', 'transfer-encoding', 'connection', 'host', 'user-agent']);
const NOMBRE_DE_CABECERA = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const VALOR_DE_CABECERA = /^[\t\x20-\x7e\x80-\xff]*$/;

/** @param {string} anfitrion  como lo deja `URL.hostname` */
const esEsteEquipo = (anfitrion) => anfitrion === 'localhost' || anfitrion === '[::1]' || /^127(\.\d{1,3}){3}$/.test(anfitrion);

/**
 * @typedef {{ url: URL, cabeceras: Record<string, string>, tiempoMs: number, servicio: string }} ConfigTelemetria
 * @param {Record<string, string|undefined>} [env]
 * @returns {ConfigTelemetria | { problema: string } | null}  null: no se pidió. `problema`: se pidió y no se puede cumplir.
 */
export function leerConfigTelemetria(env = process.env) {
  let pedida;
  try { pedida = leerVariable('OTEL', env); } catch (e) { return { problema: e instanceof Error ? e.message : String(e) }; }
  const pedido = String(pedida ?? '').trim();
  const valor = (/** @type {string} */ n) => String(env[n] ?? '').trim();
  if (/^(1|si|sí|true)$/i.test(pedido)) {
    if (valor('OTEL_SDK_DISABLED').toLowerCase() === 'true') return null;
  } else if (pedido === '' || /^(0|no|false|off)$/i.test(pedido) || valor('OTEL_SDK_DISABLED').toLowerCase() === 'true') {
    return null;
  } else {
    // Un valor que no se entiende no activa nada, pero la persona que lo escribió creerá que sí
    return { problema: 'FRAGUA_OTEL tiene un valor que no se reconoce y la exportación queda apagada: usa 1, si o true para activarla, o quítala' };
  }

  const protocolo = valor('OTEL_EXPORTER_OTLP_TRACES_PROTOCOL') || valor('OTEL_EXPORTER_OTLP_PROTOCOL');
  if (protocolo !== '' && protocolo !== 'http/json') {
    return { problema: 'Fragua solo exporta OTLP como http/json y la variable de protocolo pide otro: ponla en http/json o quítala' };
  }

  const propio = valor('OTEL_EXPORTER_OTLP_TRACES_ENDPOINT');
  const base = valor('OTEL_EXPORTER_OTLP_ENDPOINT');
  let url;
  try { url = new URL(propio || (base ? `${base.replace(/\/+$/, '')}/v1/traces` : DESTINO_POR_DEFECTO)); } catch { url = null; }
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) {
    return { problema: 'el destino OTLP no es válido: tiene que ser una dirección http o https sin credenciales dentro' };
  }

  /** @type {Record<string, string>} */
  const cabeceras = {};
  for (const par of (valor('OTEL_EXPORTER_OTLP_TRACES_HEADERS') || valor('OTEL_EXPORTER_OTLP_HEADERS')).split(',')) {
    if (par.trim() === '') continue;
    const i = par.indexOf('=');
    const nombre = par.slice(0, Math.max(i, 0)).trim().toLowerCase();
    let contenido = null;
    try { contenido = decodeURIComponent(par.slice(i + 1).trim()); } catch { /* codificación rota */ }
    // El motivo no repite lo leído: suele llevar la credencial del colector
    if (i < 1 || contenido === null || !NOMBRE_DE_CABECERA.test(nombre) || CABECERAS_PROPIAS.has(nombre) || !VALOR_DE_CABECERA.test(contenido)) {
      return { problema: 'hay una cabecera OTLP no válida: van como nombre=valor separadas por comas, y las del propio envío no se pueden cambiar' };
    }
    cabeceras[nombre] = contenido;
  }
  if (url.protocol === 'http:' && Object.keys(cabeceras).length > 0 && !esEsteEquipo(url.hostname)) {
    return { problema: 'las cabeceras OTLP viajarían sin cifrar a otro equipo: usa un destino https' };
  }

  const tiempo = valor('OTEL_EXPORTER_OTLP_TRACES_TIMEOUT') || valor('OTEL_EXPORTER_OTLP_TIMEOUT');
  if (tiempo !== '' && !(/^\d+$/.test(tiempo) && Number(tiempo) > 0)) {
    return { problema: 'el tiempo máximo OTLP tiene que ser un número entero de milisegundos mayor que cero' };
  }

  return {
    url, cabeceras,
    tiempoMs: tiempo === '' ? TIEMPO_POR_DEFECTO_MS : Math.min(Number(tiempo), TIEMPO_MAXIMO_MS),
    servicio: valor('OTEL_SERVICE_NAME') || 'fragua',
  };
}
