// @ts-check
/**
 * Envío OTLP/HTTP con JSON, solo con `node:` (ADR-76). Reintenta únicamente lo que la especificación declara reintentable
 * (408, 429, 502, 503, 504 y fallos de conexión) dentro del tiempo máximo total. No sigue redirecciones.
 * https://opentelemetry.io/docs/specs/otlp/ (consultado el 2026-12-05).
 */
import http from 'node:http';
import https from 'node:https';
import { randomInt } from 'node:crypto';

const REINTENTABLES = new Set([408, 429, 502, 503, 504]);
const MAX_INTENTOS = 5;
const MAX_RESPUESTA = 65_536;

/** Un intento. Nunca rechaza. @param {URL} url @param {Record<string, string>} cabeceras @param {Buffer} cuerpo @param {number} plazoMs @returns {Promise<{ estado: number, cuerpo: string, esperaS?: number } | { fallo: string, agotado: boolean }>} */
function intentar(url, cabeceras, cuerpo, plazoMs) {
  return new Promise((resolver) => {
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let reloj;
    let agotado = false;
    const acabar = (/** @type {any} */ r) => { clearTimeout(reloj); resolver(r); };
    const fallo = (/** @type {any} */ e) => acabar({ fallo: agotado ? 'se agotó el tiempo' : `no se pudo conectar (${e?.code ?? 'error de red'})`, agotado });
    try {
      const peticion = (url.protocol === 'https:' ? https : http).request(url, { method: 'POST', headers: cabeceras, agent: false }, (res) => {
        let texto = '';
        res.setEncoding('utf8');
        res.on('data', (d) => { if (texto.length < MAX_RESPUESTA) texto += d; });
        res.on('error', fallo);
        res.on('end', () => {
          const espera = Number(res.headers['retry-after']);
          acabar({ estado: res.statusCode ?? 0, cuerpo: texto, ...(Number.isFinite(espera) && espera >= 0 ? { esperaS: espera } : {}) });
        });
      });
      reloj = setTimeout(() => { agotado = true; peticion.destroy(new Error('plazo')); }, plazoMs);
      peticion.on('error', fallo);
      peticion.end(cuerpo);
    } catch (e) {
      fallo(e);
    }
  });
}

/** @param {string} cuerpo @returns {number} tramos que el colector dice haber rechazado */
function rechazadosDe(cuerpo) {
  try {
    const n = Number(JSON.parse(cuerpo)?.partialSuccess?.rejectedSpans ?? 0);
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/**
 * @param {object} documento
 * @param {{ url: URL, cabeceras: Record<string, string>, tiempoMs: number, version: string }} destino
 * @returns {Promise<{ ok: true, rechazados: number } | { ok: false, motivo: string }>}
 */
export async function enviarOtlp(documento, { url, cabeceras, tiempoMs, version }) {
  const cuerpo = Buffer.from(JSON.stringify(documento), 'utf8');
  const propias = { ...cabeceras, 'content-type': 'application/json', 'content-length': String(cuerpo.length), 'user-agent': `Fragua-OTLP-Exporter-JavaScript/${version}` };
  const limite = Date.now() + tiempoMs;
  let motivo = 'se agotó el tiempo';
  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    const plazo = limite - Date.now();
    if (plazo <= 0) break;
    const r = await intentar(url, propias, cuerpo, plazo);
    let esperaS;
    if ('fallo' in r) {
      motivo = r.fallo;
      if (r.agotado) break;
    } else {
      if (r.estado >= 200 && r.estado < 300) return { ok: true, rechazados: rechazadosDe(r.cuerpo) };
      // El cuerpo de un error no se repite: puede devolver lo que se le mandó, cabeceras incluidas
      motivo = `el colector respondió ${r.estado}`;
      if (!REINTENTABLES.has(r.estado)) break;
      esperaS = r.esperaS;
    }
    const espera = esperaS !== undefined ? esperaS * 1000 : 100 * 2 ** (intento - 1) + randomInt(100);
    if (Date.now() + espera >= limite) break;
    await new Promise((seguir) => setTimeout(seguir, espera));
  }
  return { ok: false, motivo };
}
