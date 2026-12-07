// @ts-check
/**
 * metricas.js — Métricas de una medición repetida (spec 2026-12-06-agnosticismo-y-contexto-medible, CA-006-01).
 *
 *   pass@1   media, por tarea, de la fracción de intentos que pasan (estimador sin sesgo con n intentos).
 *   pass^k   media, por tarea, de la probabilidad de que k intentos sacados de los n pasen TODOS: C(c,k)/C(n,k)
 *            (fiabilidad repetida, como en τ-bench). Una tarea con menos de k intentos calificados no cuenta.
 *   tokens por intento resuelto, coste (del libro de gasto) y acierto de caché (tokens leídos de caché entre todos los
 *   de entrada), solo si el proveedor informa la caché; si no, `null` y no un 0 % inventado.
 *
 * Bytes de historial y compactaciones NO existen en el arnés de una llamada por intento (sin conversación): salen `null` salvo
 * que se dé un registro de eventos del ciclo (`leerEventos`). El modo `--ciclo` (evals/arnes/ciclo.js) ejecuta el ciclo de verdad y
 * los lee de sus eventos: ahí valen 0 si el ciclo no compactó, y `null` solo si ningún turno midió el historial.
 */

import { readFileSync } from "node:fs";

/** @param {number} n @param {number} k */
function combinaciones(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/**
 * Probabilidad de que k intentos sacados sin reemplazo de n (c correctos) sean todos correctos.
 * @param {number} c @param {number} n @param {number} k @returns {number|null}
 */
export function passHatK(c, n, k) {
  if (!(n >= k) || k < 1) return null;
  return combinaciones(c, k) / combinaciones(n, k);
}

/** @param {any} x */
const entero = (x) => (Number.isInteger(x) && x >= 0 ? x : 0);

/**
 * @param {Record<string, any>} informe  el de evals/arnes/ejecutar.js
 * @param {{ tarea: string, inputTokens?: number, outputTokens?: number, cacheReadTokens?: number, cacheCreationTokens?: number }[]} llamadas
 * @param {number} k
 * @param {{ compactaciones: number, bytesMaxHistorial: number|null } | null} [eventos]
 * @param {{ ciclo?: boolean, omitidas?: { id: string, motivo: string }[] }} [opciones]  `ciclo`: las cifras vienen de ejecutar el ciclo
 */
export function calcularMetricas(informe, llamadas, k, eventos = null, opciones = {}) {
  const notas = [];
  let sumaPass1 = 0, conPass1 = 0, sumaPassK = 0, conPassK = 0, resueltas = 0, intentosQuePasan = 0;
  for (const t of informe.tareas ?? []) {
    const contados = (t.intentos ?? []).filter((/** @type {any} */ i) => i.estado === "pasa" || i.estado === "falla");
    const n = contados.length;
    const c = contados.filter((/** @type {any} */ i) => i.estado === "pasa").length;
    intentosQuePasan += c;
    if (n === 0) continue;
    sumaPass1 += c / n;
    conPass1++;
    const p = passHatK(c, n, k);
    if (p !== null) { sumaPassK += p; conPassK++; }
    if (n >= k && c === n) resueltas++;
  }
  let entrada = 0, salida = 0, cacheLeida = 0, cacheEscrita = 0, hayCache = false;
  for (const l of llamadas) {
    entrada += entero(l.inputTokens);
    salida += entero(l.outputTokens);
    if (l.cacheReadTokens !== undefined || l.cacheCreationTokens !== undefined) hayCache = true;
    cacheLeida += entero(l.cacheReadTokens);
    cacheEscrita += entero(l.cacheCreationTokens);
  }
  const totalEntrada = entrada + cacheLeida + cacheEscrita;
  if (!hayCache) notas.push("El proveedor no informó tokens de caché: el acierto de caché queda sin datos.");
  if (!eventos) notas.push("Bytes de historial y compactaciones no se miden: el arnés de evals hace una llamada por intento, sin conversación.");
  if (eventos && opciones.ciclo === true && eventos.bytesMaxHistorial === null) notas.push("Ningún turno midió el historial: ningún intento llegó al implementador por turnos.");
  if (opciones.ciclo === true && (opciones.omitidas?.length ?? 0) > 0) notas.push(`Tareas omitidas en el modo ciclo (no cuentan en ninguna cifra): ${opciones.omitidas?.map((x) => x.id).join(", ")}.`);
  if (conPassK < conPass1) notas.push(`Hay tareas con menos de ${k} intentos calificados: no cuentan para pass^${k}.`);
  return {
    k,
    pass1: conPass1 > 0 ? sumaPass1 / conPass1 : null,
    passK: conPassK > 0 ? sumaPassK / conPassK : null,
    tareasContadas: conPass1,
    tareasResueltas: resueltas,
    intentosQuePasan,
    tokens: { entrada, salida, cacheLeida, cacheEscrita },
    tokensPorIntentoResuelto: intentosQuePasan > 0 ? (totalEntrada + salida) / intentosQuePasan : null,
    costeUsd: Number(informe.gasto?.usd ?? 0),
    aciertoCache: hayCache && totalEntrada > 0 ? cacheLeida / totalEntrada : null,
    bytesMaxHistorial: eventos ? eventos.bytesMaxHistorial : null,
    compactaciones: eventos ? eventos.compactaciones : null,
    notas,
  };
}

/**
 * Lee el registro de eventos del ciclo (core/event-log.js): cuenta los `ciclo:compactacion` y toma el mayor historial medido:
 * el de cada turno (`ciclo:historial`, uno por turno del implementador por turnos) y el de las compactaciones, también las omitidas.
 * Un registro de una versión sin `ciclo:historial` solo conoce el historial de los turnos en que se quiso compactar.
 * Las líneas que no son JSON se cuentan, no se ocultan.
 * @param {string} archivo
 */
export function leerEventos(archivo) {
  let compactaciones = 0, compactacionesOmitidas = 0, lineasIlegibles = 0;
  /** @type {number|null} */
  let bytesMaxHistorial = null;
  for (const linea of readFileSync(archivo, "utf8").split(/\r?\n/)) {
    if (!linea.trim()) continue;
    let e;
    try { e = JSON.parse(linea); } catch { lineasIlegibles++; continue; }
    if (!e || typeof e !== "object") { lineasIlegibles++; continue; }
    if (e.type !== "ciclo:compactacion" && e.type !== "ciclo:compactacion_omitida" && e.type !== "ciclo:historial") continue;
    if (e.type === "ciclo:compactacion") compactaciones++;
    if (e.type === "ciclo:compactacion_omitida") compactacionesOmitidas++;
    const b = e.payload?.bytes_antes ?? e.payload?.bytes;
    if (Number.isFinite(b) && (bytesMaxHistorial === null || b > bytesMaxHistorial)) bytesMaxHistorial = b;
  }
  return { compactaciones, compactacionesOmitidas, bytesMaxHistorial, lineasIlegibles };
}
