// @ts-check
/**
 * linea-base.js — Línea base por versión del marco, proveedor y modelo (spec 2026-12-04-evals-propias, HU-005)
 *
 * Solo una MEDICIÓN completa con un proveedor real sirve de línea base: ni la autocomprobación del arnés ni una
 * ejecución cortada. La comparación va tarea a tarea y solo entre definiciones iguales (misma huella).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ } from "./conjunto.js";

export const CARPETA_LINEAS_BASE = join(RAIZ, "evals", "lineas-base");
/** Caída de la proporción de aciertos de una tarea que se tolera: algo más de un intento de tres. */
export const MARGEN_POR_DEFECTO = 0.34;

/** @param {Record<string, any>} informe */
export function crearLineaBase(informe) {
  if (informe?.tipo !== "medicion" || informe.proveedor === "stub") throw new Error("De una autocomprobación o del proveedor de pruebas no se guarda una línea base: no mide ningún modelo.");
  if (informe.completa !== true) throw new Error("Una ejecución incompleta no sirve de línea base.");
  /** @type {Record<string, any>} */
  const tareas = {};
  for (const t of informe.tareas) tareas[t.id] = { huella: t.huella, instrucciones: t.instrucciones, huellaInstrucciones: t.huellaInstrucciones, aciertos: t.aciertos, intentos: t.contados, tasa: t.tasa };
  return {
    formato: 1, tipo: "linea-base", version: String(informe.version), proveedor: String(informe.proveedor), modelo: String(informe.modelo),
    fecha: informe.fecha, intentosPorTarea: informe.intentosPorTarea, maxTokens: informe.maxTokens, total: informe.total, gasto: informe.gasto, tareas,
  };
}

/** @param {{ version: string, proveedor: string, modelo: string }} base */
export function nombreDeBase(base) {
  const limpio = (/** @type {string} */ s) => String(s).toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "") || "x";
  return `v${limpio(base.version)}__${limpio(base.proveedor)}__${limpio(base.modelo)}.json`;
}

/**
 * @param {ReturnType<typeof crearLineaBase>} base @param {string} [carpeta] @param {{ reemplazar?: boolean }} [o]
 * @returns {string} ruta escrita
 */
export function guardarLineaBase(base, carpeta = CARPETA_LINEAS_BASE, o = {}) {
  const ruta = join(carpeta, nombreDeBase(base));
  if (existsSync(ruta) && o.reemplazar !== true) throw new Error(`La línea base ${ruta} ya existe: usa --reemplazar si quieres sustituirla.`);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(ruta, JSON.stringify(base, null, 2) + "\n", { encoding: "utf8", flag: o.reemplazar === true ? "w" : "wx" });
  return ruta;
}

/** Lee una línea base; un archivo que no lo sea es un error. @param {string} ruta */
export function leerLineaBase(ruta) {
  let j;
  try { j = JSON.parse(readFileSync(ruta, "utf8")); } catch (e) { throw new Error(`No se puede leer la línea base ${ruta}: ${e instanceof Error ? e.message : e}`); }
  if (j?.tipo !== "linea-base" || typeof j.tareas !== "object" || j.tareas === null) throw new Error(`${ruta} no es una línea base de evals.`);
  return j;
}

/**
 * @param {Record<string, any>} informe medición @param {any} base @param {{ margen?: number }} [o]
 */
export function compararConBase(informe, base, o = {}) {
  const margen = o.margen ?? MARGEN_POR_DEFECTO;
  /** @type {{ id: string, antes: number, ahora: number, instruccionesCambiadas: boolean }[]} */
  const empeoran = [];
  /** @type {typeof empeoran} */
  const mejoran = [];
  /** @type {typeof empeoran} */
  const iguales = [];
  /** @type {string[]} */
  const noComparables = [];
  for (const t of informe.tareas) {
    const antes = base.tareas[t.id];
    if (!antes || antes.huella !== t.huella || typeof antes.tasa !== "number" || typeof t.tasa !== "number") { noComparables.push(t.id); continue; }
    const fila = { id: t.id, antes: antes.tasa, ahora: t.tasa, instruccionesCambiadas: antes.huellaInstrucciones !== t.huellaInstrucciones };
    const delta = t.tasa - antes.tasa;
    if (delta < -margen) empeoran.push(fila);
    else if (delta > margen) mejoran.push(fila);
    else iguales.push(fila);
  }
  const ausentes = Object.keys(base.tareas).filter((id) => !informe.tareas.some((/** @type {any} */ t) => t.id === id));
  return {
    base: { version: base.version, proveedor: base.proveedor, modelo: base.modelo, fecha: base.fecha },
    mismoModelo: base.proveedor === informe.proveedor && base.modelo === informe.modelo,
    margen, empeoran, mejoran, iguales, noComparables, ausentes,
    hayRegresion: empeoran.length > 0,
  };
}
