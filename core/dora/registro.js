// @ts-check
/**
 * dora/registro.js — Despliegues anotados (spec 2026-12-05-metricas-dora-con-datos-propios, ADR-75)
 *
 * `.sdd/despliegues.jsonl`, una línea por hecho: un despliegue, que falló o que se recuperó. Solo se añade. Son datos que
 * declara quien los anota (una persona o la integración continua): Fragua no comprueba que ocurrieran.
 */

import { appendFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { leerArchivo, verificarRuta } from '../escritura-segura.js';

export const ARCHIVO_DESPLIEGUES = '.sdd/despliegues.jsonl';
export const NOMBRE_VALIDO = /^[A-Za-z0-9][\w.-]{0,63}$/;
const MAX_BYTES = 8 * 1024 * 1024;
const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const RE_COMMIT = /^[0-9a-f]{40,64}$/;

/** Instante de una fecha con hora y zona; NaN si no la lleva: sin ellas habría que suponerlas. @param {unknown} v */
export function instanteDe(v) {
  const m = typeof v === 'string' ? RE_FECHA.exec(v) : null;
  if (!m) return NaN;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  if (d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return NaN;
  return Date.parse(/** @type {string} */ (v));
}

/**
 * @typedef {Object} Despliegue
 * @property {string} id
 * @property {string} entorno
 * @property {number} t        instante del despliegue (ms)
 * @property {boolean} fallido
 * @property {number} [recuperadoT]
 * @property {string} [commit]
 * @property {boolean} [incidente]  respondía a un incidente; sin él, no se declaró
 */

/**
 * Aplica las anotaciones en orden. Lo que no tenga sentido no cuenta y se explica.
 * @param {unknown[]} entradas
 * @returns {{ despliegues: Despliegue[], rechazadas: { indice: number, motivo: string }[] }}
 */
export function consolidar(entradas) {
  /** @type {Map<string, Despliegue>} */
  const porId = new Map();
  /** @type {{ indice: number, motivo: string }[]} */
  const rechazadas = [];
  entradas.forEach((cruda, indice) => {
    const e = /** @type {any} */ (cruda);
    const no = (/** @type {string} */ motivo) => { rechazadas.push({ indice, motivo }); };
    const t = instanteDe(e?.fecha);
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !NOMBRE_VALIDO.test(e.id)) return no('sin identificador válido');
    if (!Number.isFinite(t)) return no('sin una fecha válida (con hora y zona)');
    if (e.tipo === 'despliegue') {
      if (porId.has(e.id)) return no(`ya hay un despliegue con el identificador "${e.id}"`);
      if (typeof e.entorno !== 'string' || !NOMBRE_VALIDO.test(e.entorno)) return no('entorno no válido');
      if (e.resultado !== 'ok' && e.resultado !== 'fallo') return no('el resultado debe ser ok o fallo');
      if (e.commit !== undefined && !(typeof e.commit === 'string' && RE_COMMIT.test(e.commit))) return no('commit no válido');
      if (e.incidente !== undefined && typeof e.incidente !== 'boolean') return no('incidente debe ser verdadero o falso');
      porId.set(e.id, { id: e.id, entorno: e.entorno, t, fallido: e.resultado === 'fallo', ...(e.commit ? { commit: e.commit } : {}), ...(e.incidente !== undefined ? { incidente: e.incidente } : {}) });
      return;
    }
    if (e.tipo !== 'fallo' && e.tipo !== 'recuperado') return no('tipo de anotación desconocido');
    const d = porId.get(e.id);
    if (!d) return no(`no hay ningún despliegue "${e.id}"`);
    if (t < d.t) return no('la fecha es anterior a la del despliegue');
    if (e.tipo === 'fallo') {
      if (d.fallido) return no(`"${e.id}" ya consta como fallido`);
      d.fallido = true;
      return;
    }
    if (!d.fallido) return no(`"${e.id}" no consta como fallido: no hay de qué recuperarse`);
    if (d.recuperadoT !== undefined) return no(`"${e.id}" ya consta como recuperado`);
    d.recuperadoT = t;
  });
  return { despliegues: [...porId.values()], rechazadas };
}

/**
 * @param {string} cwd
 * @returns {{ entradas: unknown[], ilegibles: number }}  `ilegibles`: líneas que ni siquiera son JSON
 */
export function leerRegistro(cwd) {
  const texto = leerArchivo(cwd, join(cwd, ARCHIVO_DESPLIEGUES), { maxBytes: MAX_BYTES });
  /** @type {unknown[]} */
  const entradas = [];
  let ilegibles = 0;
  for (const linea of (texto ?? '').split('\n')) {
    if (linea.trim() === '') continue;
    try { entradas.push(JSON.parse(linea)); } catch { ilegibles += 1; }
  }
  return { entradas, ilegibles };
}

/**
 * Añade una anotación si tiene sentido con las que ya hay.
 * @param {string} cwd @param {Record<string, unknown>} entrada
 */
export function anotar(cwd, entrada) {
  const carpeta = join(cwd, '.sdd');
  if (!existsSync(carpeta) || !statSync(carpeta).isDirectory()) throw new Error('aquí no hay un proyecto Fragua (falta la carpeta .sdd). Ejecuta la orden en la raíz del proyecto.');
  const { entradas } = leerRegistro(cwd);
  const rechazo = consolidar([...entradas, entrada]).rechazadas.find((r) => r.indice === entradas.length);
  if (rechazo) throw new Error(rechazo.motivo);
  const ruta = verificarRuta(cwd, join(cwd, ARCHIVO_DESPLIEGUES));
  const previo = leerArchivo(cwd, ruta, { maxBytes: MAX_BYTES });
  appendFileSync(ruta, `${previo && !previo.endsWith('\n') ? '\n' : ''}${JSON.stringify(entrada)}\n`, 'utf8');
}
