/**
 * docker-cli.js — Envoltorio de la CLI de Docker para el entorno aislado (ADR-02)
 *
 * Lanza `docker` con spawn, por su ruta completa (core/programas.js) y argumentos en array, sin shell. El ejecutor es
 * inyectable: los tests guionizan sus respuestas sin necesitar Docker.
 */

import { spawn } from 'node:child_process';
import { entornoDeFiar, rutaDePrograma } from '../programas.js';
import { ETIQUETAS } from './politica.js';
import { leerVariableRestrictiva } from '../entorno.js';

/**
 * @typedef {Object} ResultadoProceso
 * @property {number|null} code    null si el proceso no llegó a arrancar o se le mató
 * @property {string} stdout
 * @property {string} stderr
 * @property {boolean} timedOut
 * @property {string} [error]      fallo al lanzar el proceso (p. ej. docker no instalado)
 */

/**
 * @typedef {(args: string[], opciones?: { timeoutMs?: number, maxBytes?: number }) => Promise<ResultadoProceso>} Ejecutor
 */

/** Conserva los últimos `max` bytes: el final de la salida es donde están los errores. */
function acumulador(max) {
  /** @type {Buffer[]} */
  let trozos = [];
  let total = 0;
  return {
    /** @param {Buffer} d */
    add(d) {
      trozos.push(d);
      total += d.length;
      while (total - trozos[0].length >= max) total -= /** @type {Buffer} */ (trozos.shift()).length;
    },
    texto() {
      const todo = Buffer.concat(trozos);
      return (todo.length > max ? todo.subarray(todo.length - max) : todo).toString('utf8');
    },
  };
}

/**
 * @param {string} [bin] @param {string} [proyecto]  carpeta de la que no se toma ningún programa
 * @returns {Ejecutor}
 */
export function crearEjecutor(bin = 'docker', proyecto) {
  return (args, opciones = {}) => new Promise((resolve) => {
    const max = opciones.maxBytes ?? 1_048_576;
    const out = acumulador(max);
    const err = acumulador(max);
    let timedOut = false;
    let timer;

    let programa;
    try { programa = rutaDePrograma(bin, { proyecto }); } catch (e) { return resolve({ code: null, stdout: '', stderr: '', timedOut, error: e instanceof Error ? e.message : String(e) }); }
    const p = spawn(programa, args, { env: entornoDeFiar(proyecto), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    p.stdout.on('data', (d) => out.add(d));
    p.stderr.on('data', (d) => err.add(d));
    if (opciones.timeoutMs) timer = setTimeout(() => { timedOut = true; p.kill(); }, opciones.timeoutMs);

    p.on('error', (e) => {
      clearTimeout(timer);
      resolve({ code: null, stdout: out.texto(), stderr: err.texto(), timedOut, error: e.message });
    });
    p.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout: out.texto(), stderr: err.texto(), timedOut });
    });
  });
}

/**
 * @typedef {Object} Conversacion  un `docker run -i` al que se le habla por líneas (el vigilante de contenedor-medicion.js)
 * @property {(texto: string|null, timeoutMs: number) => Promise<string|null>} preguntar  escribe una línea (null: solo escucha) y
 *   devuelve la siguiente que llegue; null si no contesta a tiempo o el proceso terminó
 * @property {(timeoutMs: number) => Promise<boolean>} terminar  cierra la entrada y espera a que el proceso acabe
 */

/**
 * @param {string} [bin] @param {string} [proyecto]  carpeta de la que no se toma ningún programa
 * @returns {(args: string[]) => Conversacion}
 */
export function crearAbridor(bin = 'docker', proyecto) {
  return (args) => {
    let acabado = false;
    let pendiente = '';
    /** @type {string[]} */ const lineas = [];
    /** @type {((linea: string|null) => void)|null} */ let espera = null;
    /** @type {(() => void)[]} */ const alAcabar = [];
    const p = spawn(rutaDePrograma(bin, { proyecto }), args, { env: entornoDeFiar(proyecto), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    const fin = () => { acabado = true; espera?.(null); for (const f of alAcabar.splice(0)) f(); };
    p.on('error', fin);
    p.on('close', fin);
    p.stdin.on('error', () => { /* el proceso ya no lee: lo dice `close` */ });
    p.stdout.on('data', (/** @type {Buffer} */ d) => {
      // Solo escribe el vigilante, líneas cortas; el tope es por si acaso
      const partes = (pendiente + d.toString('utf8')).slice(-65_536).split('\n');
      pendiente = partes.pop() ?? '';
      lineas.push(...partes);
      if (espera && lineas.length > 0) espera(/** @type {string} */ (lineas.shift()));
    });
    return {
      preguntar: (texto, timeoutMs) => new Promise((resolve) => {
        if (texto !== null && !acabado) p.stdin.write(texto + '\n');
        const lista = lineas.shift();
        if (lista !== undefined) return resolve(lista);
        if (acabado) return resolve(null);
        const reloj = setTimeout(() => espera?.(null), timeoutMs);
        espera = (linea) => { clearTimeout(reloj); espera = null; resolve(linea); };
      }),
      terminar: (timeoutMs) => new Promise((resolve) => {
        if (acabado) return resolve(true);
        const reloj = setTimeout(() => { p.kill(); resolve(false); }, timeoutMs);
        alAcabar.push(() => { clearTimeout(reloj); resolve(true); });
        p.stdin.end();
      }),
    };
  };
}

/** Variable de entorno (del usuario, no del proyecto) con los segundos que se espera cada consulta a Docker. */
export const VARIABLE_TIMEOUT = 'FRAGUA_DOCKER_TIMEOUT_S';
/** Espera por defecto de una consulta (version, info, inspect, ps, kill, rm): Docker sano contesta en menos de 1 s. */
export const TIMEOUT_CONSULTA_MS = 15_000;
const TIMEOUT_CONSULTA_MIN_MS = 1_000;
const TIMEOUT_CONSULTA_MAX_MS = 600_000;

/**
 * Tiempo de espera de una consulta a Docker. Un valor que no sea un número positivo de segundos
 * se ignora (vale el de por defecto), y nunca queda en cero ni sin límite.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {number} milisegundos
 */
export function timeoutConsultaMs(env = process.env) {
  const texto = String(leerVariableRestrictiva('DOCKER_TIMEOUT_S', env, '') ?? '').trim();
  const s = texto === '' ? NaN : Number(texto);
  if (!Number.isFinite(s) || s <= 0) return TIMEOUT_CONSULTA_MS;
  return Math.min(Math.max(Math.round(s * 1000), TIMEOUT_CONSULTA_MIN_MS), TIMEOUT_CONSULTA_MAX_MS);
}

export class DockerCli {
  /**
   * @param {{ ejecutar?: Ejecutor, abrir?: (args: string[]) => Conversacion, timeoutConsultaMs?: number, proyecto?: string }} [opciones]
   *   `timeoutConsultaMs`: espera de cada consulta; por defecto, `FRAGUA_DOCKER_TIMEOUT_S` o 15 s
   */
  constructor(opciones = {}) {
    this.ejecutar = opciones.ejecutar ?? crearEjecutor('docker', opciones.proyecto);
    /** Habla con un contenedor abierto. Sin él (un ejecutor inyectado) cada ejecución usa su propio contenedor. */
    this.abrir = opciones.abrir ?? (opciones.ejecutar ? null : crearAbridor('docker', opciones.proyecto));
    this.timeoutConsultaMs = opciones.timeoutConsultaMs ?? timeoutConsultaMs();
  }

  /**
   * Una consulta que no cambia nada (version, info, inspect, ps). Si Docker no contesta a tiempo se
   * repite UNA vez: con el equipo cargado la primera respuesta puede tardar, y un solo intento
   * convertía esa lentitud en «no hay Docker». Cualquier otro fallo no se reintenta. Acotado: como
   * mucho dos esperas, y quien llama sigue recibiendo `timedOut` si ninguna contestó.
   * @param {string[]} args
   * @returns {Promise<ResultadoProceso>}
   */
  async _consultar(args) {
    const r = await this.ejecutar(args, { timeoutMs: this.timeoutConsultaMs });
    return r.timedOut ? this.ejecutar(args, { timeoutMs: this.timeoutConsultaMs }) : r;
  }

  /** Texto común de «Docker tardó»: cuánto se esperó y cómo ampliar la espera. */
  _detalleTiempo() {
    return `no contestó a tiempo (se esperó ${Math.round(this.timeoutConsultaMs / 1000)} s, dos veces). Si Docker está arrancando o el equipo va cargado, vuelve a intentarlo o amplía la espera con ${VARIABLE_TIMEOUT}=<segundos>`;
  }

  /** @returns {Promise<{ ok: true, version: string } | { ok: false, error: string }>} */
  async disponible() {
    const r = await this._consultar(['version', '--format', '{{.Server.Version}}']);
    if (r.code === 0 && r.stdout.trim()) return { ok: true, version: r.stdout.trim() };
    const detalle = r.error ?? (r.timedOut ? this._detalleTiempo() : r.stderr.trim().split('\n').pop() ?? '');
    return { ok: false, error: `Docker no está disponible: ${detalle}` };
  }

  /**
   * ¿Conoce Docker este mecanismo de aislamiento (runtime)? Se pregunta al daemon por los
   * que tiene registrados. Si no se puede saber, la respuesta es NO: nunca se da por bueno.
   * `motivo` distingue por qué es que no: `desconocido` (Docker contestó y no lo tiene), `tiempo`
   * (Docker no contestó a tiempo: no se sabe) o `sin_respuesta` (daemon caído o respuesta ilegible).
   * @param {string} runtime
   * @returns {Promise<{ ok: true, conocidos: string[] } | { ok: false, error: string, conocidos: string[], motivo: 'desconocido'|'tiempo'|'sin_respuesta' }>}
   */
  async runtimeDisponible(runtime) {
    const r = await this._consultar(['info', '--format', '{{json .Runtimes}}']);
    /** @type {string[]} */
    let conocidos = [];
    let leido = false;
    if (r.code === 0) {
      try {
        const mapa = JSON.parse(r.stdout.trim());
        if (mapa && typeof mapa === 'object' && !Array.isArray(mapa)) { conocidos = Object.keys(mapa).sort(); leido = true; }
      } catch { /* salida que no es JSON: no se pudo saber */ }
    }
    if (!leido) {
      // Docker lento no es «Docker no lo conoce»: el desenlace es el mismo (no se ejecuta nada), el mensaje no
      if (r.timedOut && !r.error) {
        return { ok: false, conocidos, motivo: 'tiempo', error: `Docker ${this._detalleTiempo()}. No se pudo comprobar si tiene el mecanismo de aislamiento "${runtime}" (sandbox.runtime), y sin saberlo no se ejecuta nada` };
      }
      const detalle = r.error ?? (r.stderr.trim().split('\n').pop() || 'respuesta ilegible');
      return { ok: false, conocidos, motivo: 'sin_respuesta', error: `No se pudo comprobar si Docker tiene el mecanismo de aislamiento "${runtime}" (sandbox.runtime): ${detalle}` };
    }
    if (conocidos.includes(runtime)) return { ok: true, conocidos };
    return {
      ok: false, conocidos, motivo: 'desconocido',
      error: `El mecanismo de aislamiento "${runtime}" (sandbox.runtime) no está disponible en Docker. Los que conoce: ${conocidos.join(', ') || 'ninguno'}`,
    };
  }

  /**
   * Ejecuta un contenedor. Si supera el tiempo, lo mata por nombre y lo elimina.
   *
   * @param {string[]} argv     argumentos de `docker run` (ver politica.js)
   * @param {{ nombre: string, timeoutMs: number, salidaMaxBytes?: number }} opciones
   * @returns {Promise<{ exitCode: number|null, stdout: string, stderr: string, timedOut: boolean, infraError: boolean, oomKilled: boolean, durationMs: number }>}
   */
  async run(argv, opciones) {
    const t0 = Date.now();
    const r  = await this.ejecutar(argv, { timeoutMs: opciones.timeoutMs, maxBytes: opciones.salidaMaxBytes });

    if (r.timedOut) {
      // El proceso cliente ya murió, pero el contenedor puede seguir vivo
      await this.ejecutar(['kill', opciones.nombre], { timeoutMs: this.timeoutConsultaMs });
      await this.ejecutar(['rm', '-f', opciones.nombre], { timeoutMs: this.timeoutConsultaMs });
    }

    return {
      exitCode:   r.timedOut ? null : r.code,
      stdout:     r.stdout,
      stderr:     r.stderr,
      timedOut:   r.timedOut,
      // No se pudo lanzar docker, o docker no pudo crear el contenedor (125)
      infraError: Boolean(r.error) || (!r.timedOut && (r.code === null || r.code === 125)),
      // 137 = SIGKILL. Sin tiempo agotado, lo más probable es el límite de memoria.
      oomKilled:  !r.timedOut && r.code === 137,
      durationMs: Date.now() - t0,
    };
  }

  /**
   * Construye una imagen a partir de un contexto que solo contiene manifiestos (ADR-03).
   * @param {string} etiqueta
   * @param {string} contexto  carpeta con el Dockerfile
   * @returns {Promise<{ ok: boolean, error: string }>}
   */
  async build(etiqueta, contexto) {
    const r = await this.ejecutar(['build', '-q', '-t', etiqueta, '--label', 'fragua.sandbox.imagen=1', contexto], { timeoutMs: 600_000 });
    if (r.timedOut) return { ok: false, error: 'la preparación no terminó en 10 minutos (red lenta o equipo muy ocupado); vuelve a intentarlo: los pasos ya terminados se aprovechan' };
    return { ok: r.code === 0, error: r.error ?? r.stderr.trim().split(/\r?\n/).slice(-3).join(' | ') };
  }

  /**
   * Descarga una imagen con red. Solo para la imagen base cuando no está en el equipo: la ejecución
   * del código generado usa siempre `--pull never` y `--network none`.
   * @param {string} imagen
   */
  async descargar(imagen) {
    const r = await this.ejecutar(['pull', '-q', imagen], { timeoutMs: 600_000 });
    return { ok: r.code === 0, error: r.error ?? r.stderr.trim().split(/\r?\n/).slice(-3).join(' | ') };
  }

  /** @param {string} imagen @returns {Promise<boolean>} */
  async existeImagen(imagen) {
    const r = await this._consultar(['image', 'inspect', '--format', '{{.Id}}', imagen]);
    return r.code === 0;
  }

  /**
   * Elimina los contenedores de aislamiento que hayan quedado de ejecuciones anteriores.
   * Con `etiqueta` se limita a los de un proyecto: sin ella mataría también los
   * de otras sesiones de FORGE que estén corriendo en el mismo equipo.
   * @param {string|readonly string[]} [etiquetas] una o varias (cada una se consulta aparte: los filtros de Docker se suman);
   *   por defecto las dos del sandbox (nueva y antigua). Nunca se borra lo que no lleve ninguna.
   * @returns {Promise<number>} cuántos eliminó
   */
  async barrerHuerfanos(etiquetas = ETIQUETAS) {
    const lista = typeof etiquetas === "string" ? [etiquetas] : [...etiquetas];
    const ids = new Set();
    for (const etiqueta of lista) {
      const ps = await this._consultar(['ps', '-aq', '--filter', `label=${etiqueta}`]);
      if (ps.code === 0) for (const id of ps.stdout.split(/\s+/).filter(Boolean)) ids.add(id);
    }
    if (ids.size === 0) return 0;
    await this.ejecutar(['rm', '-f', ...ids], { timeoutMs: Math.max(30_000, this.timeoutConsultaMs) });
    return ids.size;
  }
}
