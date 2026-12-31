/**
 * diario.js — Diario de las llamadas a modelos de un nodo en curso
 *
 * El punto de guardado se escribe al terminar un nodo. Si el proceso se corta
 * dentro de un nodo, después de que el modelo ya respondió, la respuesta pagada
 * se perdería y habría que pagarla otra vez. Este diario la guarda en cuanto
 * llega; al reanudar, el mismo nodo la recupera en lugar de volver a llamar.
 * Se vacía al guardar el punto del nodo: solo cubre lo que está en vuelo.
 *
 * Dos clases de clave conviven en el mismo archivo: la huella de la petición (`claveDe`), para
 * las llamadas de un solo mensaje, y `turno:<iteración>:<n>` para el implementador por turnos,
 * que guarda además el resultado de cada herramienta (ver core/ciclo/turnos.js).
 */

import { esSuscripcion } from '../precio-llamada.js';
import { esDeHoy } from '../gasto/dia.js';
import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import { claveLocal, directorioDeEstado, existeEstado, firmaValida, firmar } from '../estado-usuario.js';
import { actorActual } from '../actor.js';

const nombre = (threadId) => threadId.replace(/[^\w.-]/g, '_') + '.jsonl';

/**
 * Misma petición, misma clave. No incluye el modelo: la degradación de modelo la decide el gasto
 * acumulado, que cambia justo con la respuesta que se quiere recuperar (si la respuesta cruzo el
 * umbral, al reanudar el alias seria otro y se pagaria dos veces).
 */
export function claveDe({ agente, userPrompt, extraContext, clavePrompt }) {
  // `clavePrompt`: la parte del prompt que no cambia por lo que el propio nodo escribe en el disco.
  // Sin ella, un corte tras escribir y antes de guardar el punto daba otro prompt al reanudar y la
  // llamada se pagaba dos veces (R3 de la revisión independiente).
  return createHash('sha256')
    .update(JSON.stringify([agente, clavePrompt ?? userPrompt, extraContext ?? '']))
    .digest('hex');
}

export class Diario {
  /** @param {string} dirMotor */
  constructor(dirMotor) {
    this.dir = path.join(dirMotor, 'diario');
  }

  _archivo(threadId) { return path.join(this.dir, nombre(threadId)); }

  /** @returns {any|null} la respuesta guardada, o null */
  obtener(threadId, clave) {
    let texto;
    try { texto = fs.readFileSync(this._archivo(threadId), 'utf8'); } catch { return null; }
    for (const linea of texto.split('\n')) {
      if (!linea) continue;
      try {
        const e = JSON.parse(linea);
        if (e.clave === clave) return e.respuesta;
      } catch { /* línea cortada por un fallo: se ignora */ }
    }
    return null;
  }

  /** Claves anotadas en el hilo, en orden. Dice qué había en vuelo cuando se cortó el nodo. */
  claves(threadId) {
    let texto;
    try { texto = fs.readFileSync(this._archivo(threadId), 'utf8'); } catch { return []; }
    const claves = [];
    for (const linea of texto.split('\n')) {
      if (!linea) continue;
      try { claves.push(String(JSON.parse(linea).clave)); } catch { /* línea cortada */ }
    }
    return claves;
  }

  anotar(threadId, clave, respuesta) {
    fs.mkdirSync(this.dir, { recursive: true });
    fs.appendFileSync(this._archivo(threadId), JSON.stringify({ clave, respuesta }) + '\n', 'utf8');
  }

  /**
   * Intenciones de llamada (H-10): se anotan ANTES de llamar, en un archivo aparte para no mezclarse con
   * las respuestas. Cada una guarda lo necesario para estimar su gasto; `cerrada` marca las que ya
   * tuvieron respuesta (ok o error) o ya se contaron al reanudar.
   * @param {string} threadId @param {string} clave @param {number} numero @param {object} dato
   */
  anotarIntencion(threadId, clave, numero, dato) {
    fs.mkdirSync(this.dir, { recursive: true });
    fs.appendFileSync(this._archivoIntenciones(threadId), JSON.stringify({ clave, numero, ...dato }) + '\n', 'utf8');
  }

  /** @param {string} threadId @param {string} clave @returns {{ numero: number, cerrada: boolean, dato: any }[]} */
  intenciones(threadId, clave) {
    let texto;
    try { texto = fs.readFileSync(this._archivoIntenciones(threadId), 'utf8'); } catch { return []; }
    /** @type {Map<number, { numero: number, cerrada: boolean, dato: any }>} */
    const porNumero = new Map();
    for (const linea of texto.split('\n')) {
      if (!linea) continue;
      try {
        const e = JSON.parse(linea);
        if (e.clave !== clave) continue;
        const actual = porNumero.get(e.numero) ?? { numero: e.numero, cerrada: false, dato: null };
        if (e.cerrada === true) actual.cerrada = true; else actual.dato = e;
        porNumero.set(e.numero, actual);
      } catch { /* línea cortada por un fallo: se ignora */ }
    }
    return [...porNumero.values()];
  }

  _archivoIntenciones(threadId) { return path.join(this.dir, nombre(threadId).replace(/\.jsonl$/, '.intenciones.jsonl')); }

  limpiar(threadId) {
    try { fs.unlinkSync(this._archivo(threadId)); } catch { /* no había nada */ }
    try { fs.unlinkSync(this._archivoIntenciones(threadId)); } catch { /* no había nada */ }
  }
}

/**
 * Gasto de la sesión, sumado llamada a llamada. Es la fuente de verdad del
 * presupuesto: no depende de que ninguna tarea llegue a guardar su estado.
 */
export class LibroDeGasto {
  /** @param {string} dirMotor  `<proyecto>/.sdd/motor/<runId>` */
  constructor(dirMotor) {
    this.archivo = path.join(dirMotor, 'gasto.jsonl');
    this.extra   = path.join(dirMotor, 'tope.json');
    // El tope ampliado va firmado con la clave local del USUARIO (fuera del proyecto): el árbol del
    // proyecto puede ser de un repositorio ajeno y no debe poder traer un tope ya subido.
    this.proyecto = path.resolve(dirMotor, '..', '..', '..');
    this.runId = path.basename(dirMotor);
  }

  /** Valor firmado: ata el tope a esta sesión. @param {number} tope */
  _valorFirmado(tope) { return `tope|${this.runId}|${tope}`; }

  /**
   * `cacheCreationTokens` y `cacheReadTokens` solo se escriben si el proveedor los informó
   * (caché de prompts): `inputTokens` NO los incluye, son tres cantidades aparte.
   * @param {{ taskId: string, usd: number, inputTokens: number, outputTokens: number, cacheCreationTokens?: number, cacheReadTokens?: number, estimado?: boolean, quien?: import('../actor.js').Actor, proveedor?: string, modelo?: string, agente?: string }} llamada  (`estimado`: llamada cancelada por tiempo, consumo no informado; `quien`: por defecto el actor del entorno)
   */
  anotar({ taskId, usd, inputTokens, outputTokens, cacheCreationTokens, cacheReadTokens, estimado, proveedor, modelo, agente, quien = actorActual() }) {
    fs.mkdirSync(path.dirname(this.archivo), { recursive: true });
    const cache = typeof cacheCreationTokens === 'number' || typeof cacheReadTokens === 'number'
      ? { cacheCreationTokens: cacheCreationTokens ?? 0, cacheReadTokens: cacheReadTokens ?? 0 }
      : {};
    fs.appendFileSync(this.archivo, JSON.stringify({ ts: new Date().toISOString(), taskId, quien,
      // Por suscripción se anota quién respondió, y el importe no se mide: va `null`, nunca 0
      ...(agente ? { agente } : {}), ...(proveedor ? { proveedor } : {}), ...(modelo ? { modelo } : {}),
      ...(esSuscripcion(proveedor) ? { suscripcion: true } : {}),
      usd: esSuscripcion(proveedor) ? null : usd, inputTokens, outputTokens, ...cache, ...(estimado ? { estimado: true } : {}) }) + '\n', 'utf8');
  }

  /**
   * Los totales de caché solo aparecen si alguna llamada de la sesión los anotó.
   * @returns {{ usd: number, llamadas: number, tokens_in: number, tokens_out: number, tokens_cache_escritura?: number, tokens_cache_lectura?: number }}
   */
  total() {
    /** @type {{ usd: number, llamadas: number, tokens_in: number, tokens_out: number, tokens_cache_escritura?: number, tokens_cache_lectura?: number }} */
    const t = { usd: 0, llamadas: 0, tokens_in: 0, tokens_out: 0 };
    let texto = '';
    try { texto = fs.readFileSync(this.archivo, 'utf8'); } catch { return t; }
    for (const linea of texto.split('\n')) {
      if (!linea) continue;
      try {
        const e = JSON.parse(linea);
        // Una línea nunca resta: el gasto del libro no puede bajar (Principio VIII)
        t.usd += Math.max(0, Number(e.usd) || 0);
        t.llamadas++;
        if (e.suscripcion === true) {
          const s = /** @type {any} */ (t);
          s.llamadas_suscripcion = (s.llamadas_suscripcion ?? 0) + 1;
          const tokens = [e.inputTokens, e.outputTokens, e.cacheCreationTokens, e.cacheReadTokens].reduce((a, n) => a + Math.max(0, Number(n) || 0), 0);
          s.tokens_suscripcion = (s.tokens_suscripcion ?? 0) + tokens;
          // El tope de la suscripción es por día
          const hoy = esDeHoy(e.ts);
          s.llamadas_suscripcion_hoy = (s.llamadas_suscripcion_hoy ?? 0) + (hoy ? 1 : 0);
          s.tokens_suscripcion_hoy = (s.tokens_suscripcion_hoy ?? 0) + (hoy ? tokens : 0);
        }
        t.tokens_in += Math.max(0, Number(e.inputTokens) || 0);
        t.tokens_out += Math.max(0, Number(e.outputTokens) || 0);
        if ('cacheCreationTokens' in e || 'cacheReadTokens' in e) {
          t.tokens_cache_escritura = (t.tokens_cache_escritura ?? 0) + Math.max(0, Number(e.cacheCreationTokens) || 0);
          t.tokens_cache_lectura   = (t.tokens_cache_lectura ?? 0) + Math.max(0, Number(e.cacheReadTokens) || 0);
        }
      } catch { /* línea cortada */ }
    }
    return t;
  }

  /**
   * Gasto de cada tarea de la sesión (para `fragua status`).
   * @returns {Record<string, { usd: number, llamadas: number }>}
   */
  porTarea() {
    /** @type {Record<string, { usd: number, llamadas: number }>} */
    const t = {};
    let texto = '';
    try { texto = fs.readFileSync(this.archivo, 'utf8'); } catch { return t; }
    for (const linea of texto.split('\n')) {
      if (!linea) continue;
      try {
        const e = JSON.parse(linea);
        const tarea = t[String(e.taskId)] ??= { usd: 0, llamadas: 0 };
        tarea.usd += Number(e.usd) || 0;
        tarea.llamadas++;
      } catch { /* línea cortada */ }
    }
    return t;
  }

  /**
   * Tope ampliado por una persona; vale para toda la sesión. Solo se acepta con una firma válida de la
   * clave local del usuario: un `tope.json` traído por el proyecto (sin firma o con otra) se ignora.
   */
  tope() {
    try {
      const d = JSON.parse(fs.readFileSync(this.extra, 'utf8'));
      const valor = Number(d.tope_usd);
      if (!Number.isFinite(valor) || valor <= 0) return null;
      // Sin estado del usuario no hay clave con la que validar: no se crea nada al leer
      if (!existeEstado(this.proyecto)) return null;
      const clave = claveLocal(directorioDeEstado(this.proyecto));
      return firmaValida(clave, this._valorFirmado(valor), d.firma) ? valor : null;
    } catch { return null; }
  }

  guardarTope(tope_usd) {
    fs.mkdirSync(path.dirname(this.extra), { recursive: true });
    const clave = claveLocal(directorioDeEstado(this.proyecto));
    const tmp = this.extra + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ tope_usd, firma: firmar(clave, this._valorFirmado(tope_usd)) }), 'utf8');
    fs.renameSync(tmp, this.extra);
  }
}
