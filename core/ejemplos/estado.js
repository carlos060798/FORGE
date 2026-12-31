// @ts-check
/**
 * ejemplos/estado.js — Cómo están los ejemplos acordados ahora, sin ejecutar nada: para `fragua ejemplos` y `fragua pedido`
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { codigoOProyecto, raizDeSdd } from '../copia/raiz.js';
import { claveLocal, existeEstado, firmaValida, rutaDeEstado } from '../estado-usuario.js';
import { huellaDeContenido } from '../evidencia/contenido.js';
import { ARCHIVO_RESULTADO } from './comprobar.js';
import { enUnaLinea, firmadosQueFaltan, leerFirmas } from './firma.js';
import { leerEjemplos } from './formato.js';

/** @typedef {Record<string, string|undefined>} Entorno */

/** La última comprobación de este usuario, si su firma vale. @param {string} cwd @param {Entorno} env @returns {any} */
function ultima(cwd, env) {
  try {
    if (!existeEstado(cwd, env)) return null;
    const dir = rutaDeEstado(cwd, env);
    if (!existsSync(join(dir, 'clave'))) return null;
    const { firma, ...datos } = JSON.parse(readFileSync(join(dir, ARCHIVO_RESULTADO), 'utf8'));
    return firmaValida(claveLocal(dir), datos, firma) ? datos : null;
  } catch { return null; }
}

/**
 * @param {string} carpeta  el proyecto o su copia de trabajo @param {Entorno} [env]
 * @returns {{ total: number, firmados: number, ejemplos: { archivo: string, texto: string, firmado: boolean }[], cambiados: string[], errores: { en: string, motivo: string }[], comprobacion: { cuando: string, procedencia: string, detalle: string, vigente: boolean }|null }}
 *   `comprobacion.vigente`: ni el código ni los ejemplos cambiaron desde entonces
 */
export function estadoDeEjemplos(carpeta, env = process.env) {
  const cwd = raizDeSdd(carpeta);   // lo acordado y sus firmas son del proyecto; el código puede estar en su copia de trabajo (ADR-100)
  const { ejemplos, errores } = leerEjemplos(cwd);
  const { firmas } = leerFirmas(cwd, env);
  const firmado = new Set(Object.keys(firmas.at(-1)?.ejemplos ?? {}));
  const u = ultima(cwd, env);
  let vigente = false;
  if (u) {
    const h = huellaDeContenido(cwd === carpeta ? codigoOProyecto(cwd) : carpeta);
    vigente = h.ok && h.contenido === u.contenido && JSON.stringify(ejemplos.map((e) => e.id).sort()) === JSON.stringify(u.ejemplos);
  }
  return {
    total: ejemplos.length, firmados: ejemplos.filter((e) => firmado.has(e.id)).length,
    ejemplos: ejemplos.map((e) => ({ archivo: e.en, texto: enUnaLinea(e), firmado: firmado.has(e.id) })),
    cambiados: firmadosQueFaltan(firmas, ejemplos), errores,
    comprobacion: u ? { cuando: String(u.cuando), procedencia: String(u.procedencia), detalle: String(u.detalle), vigente } : null,
  };
}

/** Una línea o dos para el final de otra lista; vacío si no hay ejemplos. @param {ReturnType<typeof estadoDeEjemplos>} s @returns {string[]} */
export function resumenDeEjemplos(s) {
  if (s.errores.length > 0) return [`Ejemplos acordados: hay ${s.errores.length} archivo(s) que no se entienden.`, '  Qué hacer: fragua ejemplos'];
  if (s.cambiados.length > 0) return ['Ejemplos acordados: alguno se cambió o se borró después de firmarlo.', '  Qué hacer: fragua ejemplos'];
  if (s.total === 0) return [];
  const cuantos = `Ejemplos acordados: ${s.total}, ${s.firmados === s.total ? 'todos firmados por una persona' : `${s.firmados} firmado(s) por una persona`}.`;
  if (s.comprobacion?.vigente) return [`${cuantos} ${s.comprobacion.detalle}`];
  return [`${cuantos} ${s.comprobacion ? 'Algo cambió desde la última comprobación.' : 'No consta que se hayan comprobado.'}`, '  Qué hacer: fragua comprobar'];
}
