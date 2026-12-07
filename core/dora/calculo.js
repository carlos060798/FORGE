// @ts-check
/**
 * dora/calculo.js — Las cinco métricas DORA con los datos que hay, y solo con esos (ADR-75)
 *
 * Definiciones: https://dora.dev/guides/dora-metrics/ (consultada el 2026-12-05; la página decía actualizada el 2026-01-05).
 * Una métrica sin dato es `{ medida: false, motivo }`: nunca un cero ni una estimación. Puro: la lectura del registro y de
 * git la hace quien llama.
 */

import { consolidar } from './registro.js';

export const FUENTE_DORA = 'https://dora.dev/guides/dora-metrics/';
const DIA = 86_400_000;
const MARGEN_RELOJ = 5 * 60_000;

/** @param {number[]} v */
function mediana(v) {
  const o = [...v].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 === 1 ? o[m] : (o[m - 1] + o[m]) / 2;
}

const sinDato = (/** @type {string} */ motivo) => ({ medida: /** @type {false} */ (false), motivo });

/**
 * @param {import('./registro.js').Despliegue[]} todos  del entorno, en orden de fecha
 * @param {import('./registro.js').Despliegue[]} ventana
 * @param {(desde: string, hasta: string) => { ok: true, tiempos: number[] } | { ok: false, motivo: string }} cambios
 */
function tiempoDeEntrega(todos, ventana, cambios) {
  /** @type {number[]} */
  const esperas = [];
  let medidos = 0;
  let faltan = 0;
  let incoherentes = 0;
  let porque = '';
  for (const d of ventana) {
    const anterior = todos[todos.indexOf(d) - 1];
    if (!d.commit || !anterior?.commit) { faltan += 1; continue; }
    const r = cambios(anterior.commit, d.commit);
    if (r.ok === false) { faltan += 1; porque = r.motivo; continue; }
    const propias = r.tiempos.map((t) => d.t - t);
    incoherentes += propias.filter((x) => x < 0).length;
    const validas = propias.filter((x) => x >= 0);
    if (validas.length === 0) { faltan += 1; continue; }
    medidos += 1;
    esperas.push(...validas);
  }
  if (esperas.length === 0) return sinDato(`ningún despliegue del periodo permite calcularlo: hace falta su commit y el del despliegue anterior${porque ? ` (${porque})` : ''}`);
  return { medida: /** @type {true} */ (true), mediana_ms: mediana(esperas), cambios: esperas.length, medidos, sin_dato: faltan, fechas_incoherentes: incoherentes };
}

/**
 * @param {{ entradas: unknown[], ilegibles?: number, ahora: number, dias: number, entorno: string,
 *   cambios: (desde: string, hasta: string) => { ok: true, tiempos: number[] } | { ok: false, motivo: string } }} o
 */
export function calcularDora({ entradas, ilegibles = 0, ahora, dias, entorno, cambios }) {
  const { despliegues, rechazadas } = consolidar(entradas);
  const todos = despliegues.filter((d) => d.entorno === entorno).sort((a, b) => a.t - b.t);
  const ventana = todos.filter((d) => d.t > ahora - dias * DIA && d.t <= ahora + MARGEN_RELOJ);
  const n = ventana.length;
  /** @type {Record<'frecuencia_despliegue'|'tiempo_entrega'|'cambios_fallidos'|'recuperacion'|'retrabajo', any>} */
  let metricas;
  if (n === 0) {
    const motivo = `no hay despliegues de «${entorno}» registrados en los últimos ${dias} días`;
    metricas = { frecuencia_despliegue: sinDato(motivo), tiempo_entrega: sinDato(motivo), cambios_fallidos: sinDato(motivo), recuperacion: sinDato(motivo), retrabajo: sinDato(motivo) };
  } else {
    const fallidos = ventana.filter((d) => d.fallido);
    const recuperados = fallidos.filter((d) => d.recuperadoT !== undefined);
    const sinDeclarar = ventana.filter((d) => d.incidente === undefined).length;
    const porIncidente = ventana.filter((d) => d.incidente === true).length;
    metricas = {
      frecuencia_despliegue: { medida: true, despliegues: n, por_semana: n / (dias / 7) },
      tiempo_entrega: tiempoDeEntrega(todos, ventana, cambios),
      cambios_fallidos: { medida: true, proporcion: fallidos.length / n, fallidos: fallidos.length, despliegues: n },
      recuperacion: recuperados.length > 0
        ? { medida: true, mediana_ms: mediana(recuperados.map((d) => /** @type {number} */ (d.recuperadoT) - d.t)), recuperados: recuperados.length, fallidos: fallidos.length }
        : sinDato(fallidos.length === 0 ? 'no hay despliegues fallidos registrados en el periodo' : 'ningún despliegue fallido tiene recuperación anotada'),
      retrabajo: sinDeclarar > 0
        ? sinDato(`${sinDeclarar} de ${n} despliegues no dicen si respondían a un incidente`)
        : { medida: true, proporcion: porIncidente / n, por_incidente: porIncidente, despliegues: n },
    };
  }
  return { entorno, dias, hasta: new Date(ahora).toISOString(), despliegues: n, lineas_ilegibles: ilegibles + rechazadas.length, datos: /** @type {const} */ ('declarados'), fuente: FUENTE_DORA, metricas };
}

/** @param {number} ms */
function duracion(ms) {
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} min`;
  return ms < 2 * DIA ? `${(ms / 3_600_000).toFixed(1)} h` : `${(ms / DIA).toFixed(1)} días`;
}
const pct = (/** @type {number} */ p) => `${Math.round(p * 100)} %`;
const de = (/** @type {number} */ n, /** @type {string} */ nombre) => `${n} ${nombre}${n === 1 ? '' : 's'}`;

/** @type {[keyof ReturnType<typeof calcularDora>['metricas'], string, (m: any) => string][]} */
const FILAS = [
  ['frecuencia_despliegue', 'Frecuencia de despliegue', (m) => `${de(m.despliegues, 'despliegue')} (${m.por_semana.toFixed(2)} por semana)`],
  ['tiempo_entrega', 'Tiempo de entrega de un cambio', (m) => `mediana ${duracion(m.mediana_ms)} · ${de(m.cambios, 'cambio')} de ${de(m.medidos, 'despliegue')}${m.sin_dato > 0 ? ` (${m.sin_dato} sin dato)` : ''}${m.fechas_incoherentes > 0 ? ` · ${m.fechas_incoherentes} con fecha posterior al despliegue, fuera` : ''}`],
  ['cambios_fallidos', 'Proporción de cambios fallidos', (m) => `${pct(m.proporcion)} (${m.fallidos} de ${m.despliegues})`],
  ['recuperacion', 'Tiempo de recuperación', (m) => `mediana ${duracion(m.mediana_ms)} · ${m.recuperados} de ${m.fallidos} fallidos con recuperación anotada`],
  ['retrabajo', 'Retrabajo de despliegue', (m) => `${pct(m.proporcion)} (${m.por_incidente} de ${m.despliegues} respondían a un incidente)`],
];

/** @param {ReturnType<typeof calcularDora>} r @returns {string[]} */
export function lineasDora(r) {
  const lineas = [`Métricas DORA · entorno ${r.entorno} · últimos ${r.dias} días (hasta ${r.hasta.slice(0, 10)})`];
  for (const [clave, titulo, texto] of FILAS) {
    const m = r.metricas[clave];
    lineas.push(`  ${titulo.padEnd(33)} ${m.medida ? texto(m) : `no medido: ${m.motivo}`}`);
  }
  if (r.lineas_ilegibles > 0) lineas.push(r.lineas_ilegibles === 1 ? '1 línea del registro no se entiende y no cuenta.' : `${r.lineas_ilegibles} líneas del registro no se entienden y no cuentan.`);
  lineas.push('Datos declarados al registrar: Fragua no despliega ni comprueba que los despliegues o los fallos ocurrieran.');
  lineas.push(`Definiciones: ${r.fuente} (consultada el 2026-12-05).`);
  return lineas;
}
