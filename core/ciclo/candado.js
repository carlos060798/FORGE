/**
 * candado.js — Candado entre procesos con archivo, atómico y con recuperación
 *
 * Se crea con un enlace duro desde un archivo ya completo: o existe entero con
 * el pid de su dueño, o no existe (no hay una ventana con el archivo vacío).
 * Un candado cuyo dueño ya no existe lo retira quien tenga antes la reclamacion (otro candado de corta vida).
 */

import * as fs from 'fs';
import * as path from 'path';
import { duenoVivo, identidadPropia, procesoVivo } from './proceso.js';

export { procesoVivo };

/** Un candado más viejo que esto se considera huérfano aunque su pid exista y no se sepa cuándo empezó ese proceso. */
const EDAD_MAXIMA_MS = 6 * 60 * 60 * 1000;
/** Cada cuánto renueva su marca de tiempo quien lo tiene: una ejecución de más de 6 h no lo pierde. */
const RENOVAR_CADA_MS = 10 * 60 * 1000;

export class ErrorBloqueado extends Error {
  /** @param {string} que @param {number} pid */
  constructor(que, pid) {
    super(`${que} ya está en curso en otro proceso (pid ${pid}).`);
    this.name = 'ErrorBloqueado';
    this.pid = pid;
  }
}

/** Lo que se escribe en un candado: quién lo tiene, desde cuándo consta y cómo reconocer a ese proceso (proceso.js). */
const contenido = () => JSON.stringify({ pid: process.pid, ts: Date.now(), ...identidadPropia() });

/** Un candado `breve` dura milisegundos: hasta esta edad basta con que su dueño exista, sin preguntar al sistema cuándo empezó. */
const BREVE_MS = 30_000;

/** ¿Lo tiene un proceso en marcha? Una marca de tiempo futura no es de fiar (un candado ajeno la podría usar para no caducar nunca). */
const enUso = (/** @type {{ pid: number, ts: number, inicio?: number, marca?: string }} */ d) =>
  d.ts <= Date.now() + 60_000 && Date.now() - d.ts < EDAD_MAXIMA_MS && duenoVivo(d);

/**
 * Quién tiene un candado, sin tocarlo.
 * @param {string} archivo @returns {{ pid: number, ts: number } | null}  null: libre, o de un proceso que ya no existe
 */
export function duenoDelCandado(archivo) {
  let e = leerEstado(archivo);
  // Windows puede negar la lectura un instante, mientras su dueño lo renueva
  for (let i = 0; i < 5 && e.tipo === 'transitorio'; i++) { esperar(5); e = leerEstado(archivo); }
  return e.tipo === 'ok' && enUso(e) ? { pid: e.pid, ts: e.ts } : null;
}

/**
 * Lo que hay en el archivo del candado. En Windows, leer un archivo que otro proceso acaba de
 * crear o de retirar da ENOENT, EPERM o EBUSY: eso es «no sé» (ausente o transitorio), no «dañado».
 * @returns {{ tipo: 'ok', pid: number, ts: number, inicio?: number, marca?: string } | { tipo: 'ausente' } | { tipo: 'transitorio' } | { tipo: 'danado' }}
 */
function leerEstado(archivo) {
  let texto;
  try {
    texto = fs.readFileSync(archivo, 'utf8');
  } catch (e) {
    const codigo = /** @type {any} */ (e).code;
    return codigo === 'ENOENT' ? { tipo: 'ausente' } : codigo === 'EPERM' || codigo === 'EBUSY' || codigo === 'EACCES' ? { tipo: 'transitorio' } : { tipo: 'danado' };
  }
  try {
    const { pid, ts, inicio, marca } = JSON.parse(texto);
    return Number.isInteger(pid) && pid > 0
      ? { tipo: 'ok', pid, ts: Number(ts) || 0, ...(Number.isFinite(inicio) ? { inicio } : {}), ...(typeof marca === 'string' ? { marca } : {}) }
      : { tipo: 'danado' };
  } catch {
    return { tipo: 'danado' };
  }
}

/** @returns {{ pid: number, ts: number } | null} null si no se puede leer o está dañado */
function leer(archivo) {
  const e = leerEstado(archivo);
  return e.tipo === 'ok' ? { pid: e.pid, ts: e.ts } : null;
}

/**
 * Pone la hora actual en un candado propio, de una vez (archivo temporal y cambio de nombre). El de otro no se toca.
 * @param {string} archivo
 */
function renovar(archivo) {
  if (leer(archivo)?.pid !== process.pid) return;
  const nuevo = `${archivo}.${process.pid}.renovar`;
  try {
    fs.writeFileSync(nuevo, contenido(), 'utf8');
    fs.renameSync(nuevo, archivo);
  } catch {
    // Windows puede negar el cambio mientras otro lo lee: se reintenta en la vuelta siguiente
    try { fs.unlinkSync(nuevo); } catch { /* no llegó a crearse */ }
  }
}

/** Espera sin ocupar la CPU, de forma sincrona (adquirir es sincrono). */
function esperar(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Una reclamacion mas vieja que esto se da por abandonada (su proceso murio dentro). */
const EDAD_RECLAMACION_MS = 10_000;

/**
 * Candado de corta vida que protege la retirada de un candado huerfano.
 * @param {string} archivo
 * @returns {(() => void) | null} null si otro proceso la tiene
 */
function reclamar(archivo) {
  const rec = archivo + '.reclamar';
  const propio = `${rec}.${process.pid}.${Math.random().toString(36).slice(2)}`;
  fs.writeFileSync(propio, contenido(), 'utf8');
  try {
    try {
      fs.linkSync(propio, rec);
      return () => { const a = leer(rec); if (a?.pid === process.pid) { try { fs.unlinkSync(rec); } catch { /* ya no esta */ } } };
    } catch (e) {
      if (/** @type {any} */ (e).code !== 'EEXIST') throw e;
    }
    const otro = leer(rec);
    if (!otro || !procesoVivo(otro.pid) || Date.now() - otro.ts > EDAD_RECLAMACION_MS) {
      try { fs.unlinkSync(rec); } catch { /* otro lo retiro */ }
    }
    return null;
  } finally {
    try { fs.unlinkSync(propio); } catch { /* ya no esta */ }
  }
}

/**
 * @param {string} archivo  ruta del candado
 * @param {string} [que]    descripción para el mensaje de error
 * @param {{ renovarCadaMs?: number, breve?: boolean }} [o]  `breve`: se toma y se suelta enseguida y quien lo pide reintenta. Preguntar
 *   al sistema por su dueño en cada intento (en Windows y macOS lanza un programa) agotaría esa espera
 * @returns {() => void}    función que lo libera
 */
export function adquirir(archivo, que = 'El recurso', { renovarCadaMs = RENOVAR_CADA_MS, breve = false } = {}) {
  const ocupado = (/** @type {{ pid: number, ts: number, inicio?: number, marca?: string }} */ d) =>
    (breve && Math.abs(Date.now() - d.ts) < BREVE_MS ? procesoVivo(d.pid) : enUso(d));
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const unico = `${archivo}.${process.pid}.${Math.random().toString(36).slice(2)}`;

  const soltar = () => {
    // Solo si sigue siendo nuestro: otro proceso pudo retirarlo por huérfano
    // Una lectura fallida de forma transitoria no puede dejar nuestro candado puesto: se reintenta
    for (let i = 0; i < 20; i++) {
      const actual = leerEstado(archivo);
      if (actual.tipo === 'transitorio') { esperar(5); continue; }
      if (actual.tipo === 'ok' && actual.pid === process.pid) { try { fs.unlinkSync(archivo); } catch { /* ya no está */ } }
      return;
    }
  };

  for (let intento = 0; intento < 60; intento++) {
    try {
      // Solo existe durante el intento: mirar quién es el dueño puede tardar, y el dueño puede estar borrando la carpeta
      fs.writeFileSync(unico, contenido(), 'utf8');
      fs.linkSync(unico, archivo);
      // El temporizador no mantiene vivo el proceso; si este muere, deja de renovar y el pid ya no existe
      const reloj = setInterval(() => renovar(archivo), renovarCadaMs);
      reloj.unref();
      return () => { clearInterval(reloj); soltar(); };
    } catch (e) {
      if (/** @type {any} */ (e).code !== 'EEXIST') throw e;
    } finally {
      try { fs.unlinkSync(unico); } catch { /* no llegó a crearse */ }
    }

    const estado = leerEstado(archivo);
    // Ausente (lo acaban de retirar) o ilegible a ratos (Windows): no es un candado dañado ni huérfano.
    // Tratarlo así permitía retirar el candado vivo de otro proceso
    if (estado.tipo === 'ausente' || estado.tipo === 'transitorio') { esperar(2 + Math.floor(Math.random() * 8)); continue; }
    const dueno = estado.tipo === 'ok' ? estado : null;
    if (dueno && ocupado(dueno)) throw new ErrorBloqueado(que, dueno.pid);

    // Huerfano o dañado: solo quien tiene la reclamacion puede retirarlo. Sin ella, dos procesos
    // que lo retiran a la vez pueden llevarse por delante el candado que un tercero acaba de tomar
    const liberarReclamacion = reclamar(archivo);
    if (!liberarReclamacion) { esperar(15 + Math.floor(Math.random() * 25)); continue; }
    try {
      const estadoAhora = leerEstado(archivo);
      const ahora = estadoAhora.tipo === 'ok' ? estadoAhora : null;
      // Dañado dos veces seguidas: se retira. Ausente o transitorio: no se toca
      const sigueHuerfano = !ahora ? estadoAhora.tipo === 'danado' && !dueno
        : ahora.pid === dueno?.pid && !ocupado(ahora);
      // La reclamación caduca a los 10 s: si este proceso estuvo parado más que eso (equipo muy cargado), otro pudo quitársela,
      // retirar el huérfano y tomar el candado. Solo se retira si la reclamación sigue siendo de este proceso justo antes.
      if (sigueHuerfano && leer(archivo + '.reclamar')?.pid === process.pid) { try { fs.unlinkSync(archivo); } catch { /* ya no está */ } }
    } finally {
      liberarReclamacion();
    }
  }
  throw new Error(`No se pudo adquirir el candado de ${que}.`);
}
