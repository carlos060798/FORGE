/**
 * confirmacion-persona.js — Terminal real y código de un solo uso: lo que exige cada acción que solo hace la persona.
 *
 * Aparte de `aprobaciones-identidad.js` (que lo reexporta) para que quien solo necesita confirmar no cargue las aprobaciones ni cree
 * un ciclo de importaciones. Los límites de esta mitigación están escritos allí. No importa ningún módulo del proyecto.
 */

import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createInterface } from 'node:readline';

const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O/1/I
const LARGO_CODIGO = 6;

export class ErrorIdentidad extends Error {
  /** @param {string} codigo @param {string} mensaje */
  constructor(codigo, mensaje) {
    super(mensaje);
    this.name = 'ErrorIdentidad';
    this.codigo = codigo;
  }
}

// ── Terminal y código de un solo uso ─────────────────────────────────────────────────────────

/**
 * Rechaza si no hay un terminal interactivo real. No hay variable de entorno ni opción que lo salte.
 * @param {{ isTTY?: boolean }} stdin @param {{ isTTY?: boolean }} stdout
 */
export function exigirTerminal(stdin, stdout) {
  if (stdin?.isTTY === true && stdout?.isTTY === true) return;
  throw new ErrorIdentidad('sin_tty',
    'Aprobar exige un terminal interactivo real (stdin y stdout deben ser un TTY) y que una persona teclee el código que se muestra. '
    + 'No hay forma de saltarse este requisito: ejecuta «fragua aprobar» tú, en tu propia terminal, no desde un agente, un script ni la CI.');
}

/** Código de un solo uso: 6 caracteres de un alfabeto sin ambigüedades. @param {(n: number) => Buffer} [aleatorio] */
export function generarCodigo(aleatorio = randomBytes) {
  const b = aleatorio(LARGO_CODIGO);
  let c = '';
  for (let i = 0; i < LARGO_CODIGO; i++) c += ALFABETO_CODIGO[b[i] % ALFABETO_CODIGO.length];
  return c;
}

/**
 * Lector real: una línea del terminal. Rechaza si el flujo se cierra sin respuesta.
 * @param {NodeJS.ReadableStream} stdin @param {NodeJS.WritableStream} stdout @param {string} pregunta
 * @returns {Promise<string>}
 */
export function leerLineaDeTerminal(stdin, stdout, pregunta) {
  return new Promise((resolver, rechazar) => {
    const rl = createInterface({ input: stdin, output: stdout, terminal: true });
    let respondida = false;
    rl.on('close', () => { if (!respondida) rechazar(new ErrorIdentidad('sin_respuesta', 'No se recibió ninguna respuesta; no se aprueba nada.')); });
    rl.question(pregunta, (r) => { respondida = true; rl.close(); resolver(r); });
  });
}

/**
 * Muestra un código nuevo y exige que se teclee igual. Un solo intento: si falla, hay que volver a lanzar el
 * comando (y saldrá un código distinto).
 * @param {{ escribir: (t: string) => void, leerLinea: (pregunta: string) => Promise<string>, codigo?: string }} o
 * @returns {Promise<void>}
 */
export async function confirmarConCodigo(o) {
  const codigo = o.codigo ?? generarCodigo();
  o.escribir(`\nPara confirmar que eres una persona y has revisado esto, teclea el código: ${codigo}\n`);
  const dado = String((await o.leerLinea('Código: ')) ?? '').trim().toUpperCase();
  const a = Buffer.from(dado);
  const b = Buffer.from(codigo);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new ErrorIdentidad('codigo_incorrecto', 'El código no coincide: no se aprueba nada. Vuelve a ejecutar el comando (el código cambia en cada intento).');
  }
}
