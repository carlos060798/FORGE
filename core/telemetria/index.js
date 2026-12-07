// @ts-check
/**
 * Telemetría de una orden (`fragua run` o `fragua resume`): recoge las llamadas a modelos mientras corre y, al terminar,
 * junta los sucesos del registro y envía una traza. Nada de aquí lanza ni cambia el resultado de la ejecución.
 */
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { leerEventosDe } from '../mantenimiento.js';
import { leerConfigTelemetria } from './config.js';
import { enviarOtlp } from './enviar.js';
import { construirTrazas } from './trazas.js';

const MAX_LLAMADAS = 2000;

function versionDeFragua() {
  try { return String(JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8')).version); } catch { return '0.0.0'; }
}

/**
 * @param {{ comando: 'run'|'resume', cwd: string, env?: Record<string, string|undefined> }} opciones
 * @returns {null | { observar: (o: any) => void, cerrar: (d: { resultado: 'ok'|'fallo'|'revision'|'error', sesion?: string }) => Promise<{ aviso: boolean, texto: string }> }}
 *   null: la persona no la pidió.
 */
export function crearTelemetria({ comando, cwd, env = process.env }) {
  const config = leerConfigTelemetria(env);
  if (config === null) return null;
  const inicio = Date.now();
  /** @type {import('./trazas.js').Llamada[]} */
  const llamadas = [];
  return {
    // Se copian solo las cifras y los identificadores: ni el prompt ni la respuesta se retienen
    observar: ({ taskId, peticion, destino, r, inicio: desde, fin, usd }) => {
      if (llamadas.length >= MAX_LLAMADAS) return;
      llamadas.push({
        taskId, agente: peticion?.agente, inicio: desde, fin, usd, proveedor: destino?.proveedor, modeloPedido: destino?.modelo ?? peticion?.modeloAlias,
        r: {
          ok: r?.ok === true, modelo: r?.modelo, proveedor: r?.proveedor, inputTokens: r?.inputTokens, outputTokens: r?.outputTokens,
          cacheReadTokens: r?.cacheReadTokens, cacheCreationTokens: r?.cacheCreationTokens, abortada: r?.abortada === true,
        },
      });
    },
    cerrar: async ({ resultado, sesion }) => {
      if ('problema' in config) return { aviso: true, texto: `Telemetría no enviada: ${config.problema}.` };
      try {
        const eventos = /** @type {any[]} */ (leerEventosDe(cwd)).filter((e) => Date.parse(e?.ts) >= inicio);
        const version = versionDeFragua();
        const doc = construirTrazas({ comando, sesion, servicio: config.servicio, version, inicio, fin: Date.now(), resultado, eventos, llamadas });
        const total = doc.resourceSpans[0].scopeSpans[0].spans.length;
        const r = await enviarOtlp(doc, { url: config.url, cabeceras: config.cabeceras, tiempoMs: config.tiempoMs, version });
        if (r.ok === false) return { aviso: true, texto: `Telemetría no enviada: ${r.motivo}.` };
        if (r.rechazados > 0) return { aviso: true, texto: `Telemetría: el colector rechazó ${r.rechazados} de ${total} tramos.` };
        // Solo el origen: la ruta y las cabeceras pueden llevar credenciales
        return { aviso: false, texto: `Telemetría: ${total} tramos enviados a ${config.url.origin}.` };
      } catch (e) {
        return { aviso: true, texto: `Telemetría no enviada: ${/** @type {any} */ (e)?.code ?? 'error interno'}.` };
      }
    },
  };
}
