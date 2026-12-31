// @ts-check
/**
 * sesion.js — Dónde guarda el ciclo sus sesiones y cuál está en curso. Aparte de index.js para que quien solo mira no cargue el motor.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { selloValido } from './sello.js';

export const ARCHIVO_SESION = 'sesion.json';
export const ID_VALIDO = /^\w[\w.-]*$/;

/** @param {string} cwd */
export function dirMotorBase(cwd) {
  return path.join(cwd, '.sdd', 'motor');
}

/**
 * Sesión en curso: la crea `fragua run` y la reutiliza `fragua resume`.
 * @param {string} cwd
 * @returns {{ runId: string, modo: string, creada: string } | null}
 */
export function sesionActual(cwd) {
  try {
    const sesion = JSON.parse(fs.readFileSync(path.join(dirMotorBase(cwd), ARCHIVO_SESION), 'utf8'));
    // El runId acaba en rutas de disco: un sesion.json ajeno no puede apuntar fuera de .sdd/motor
    if (!(typeof sesion?.runId === 'string' && ID_VALIDO.test(sesion.runId))) return null;
    // Y debe llevar el sello del usuario: un sesion.json traído por el repositorio no cuenta (sello.js)
    const { sello, ...datos } = sesion;
    return selloValido({ sesion: datos }, sello) ? datos : null;
  } catch {
    return null;
  }
}

/** Dónde respalda una sesión los archivos previos de una tarea. */
export const dirRespaldo = (/** @type {string} */ dirMotor, /** @type {string} */ taskId) => path.join(dirMotor, 'respaldo', taskId.replace(/[^\w.-]/g, '_'));
