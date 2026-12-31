// @ts-check
/**
 * ejemplos/anadir.js — Guarda un ejemplo nuevo en su archivo. No lo firma: eso es otro paso (./firma.js)
 */

import { basename, join } from 'node:path';
import { crearDirectorio, escribirArchivo, leerArchivo } from '../escritura-segura.js';
import { CARPETA, leerTexto } from './formato.js';

/**
 * Lo que alguien teclea como dato: un número, true, una lista… tal cual; lo demás, un texto.
 * @param {string} t @returns {import('./formato.js').Valor}
 */
export function valorDe(t) {
  const limpio = t.trim();
  if (/^-?\d+,\d+$/.test(limpio)) throw new Error(`«${limpio}» no se entiende como número: usa el punto (${limpio.replace(',', '.')}). Si es un texto, ponlo entre comillas dobles`);
  try { return JSON.parse(limpio); } catch { /* no es JSON */ }
  if (/^[[{"]/.test(limpio)) throw new Error(`«${limpio.slice(0, 60)}» parece una lista, un objeto o un texto entre comillas y le falta algo`);
  return t;
}

/**
 * @typedef {{ que: string, archivo: string, funcion: string, margen?: number, entrada: any[], salida: any } | { que: string, programa: string, entrada: string[], teclado?: string, salida: string, codigo?: number }} Nuevo
 */

/**
 * Añade el ejemplo al archivo que ya habla de lo mismo, o crea uno. Lanza con el motivo si no vale.
 * @param {string} cwd @param {Nuevo} n @returns {string} el archivo
 */
export function anadirEjemplo(cwd, n) {
  const { que, entrada, salida } = n;
  const cabecera = 'programa' in n ? { formato: 1, que, programa: n.programa } : { formato: 1, que, archivo: n.archivo, funcion: n.funcion, ...(n.margen ? { margen: n.margen } : {}) };
  const ejemplo = 'programa' in n ? { entrada, ...(n.teclado ? { teclado: n.teclado } : {}), salida, ...(n.codigo ? { codigo: n.codigo } : {}) } : { entrada, salida };
  const raiz = String('programa' in n ? basename(n.programa).replace(/\.\w+$/, '') : n.funcion).normalize('NFD').replace(/[^\w-]/g, '').replace(/^[_-]+/, '').toLowerCase().slice(0, 60) || 'ejemplo';
  const poner = (/** @type {any} */ j) => { const t = `${JSON.stringify(j, null, 2)}\n`; leerTexto(cwd, t, ''); return t; };
  let texto = poner({ ...cabecera, ejemplos: [ejemplo] });
  crearDirectorio(cwd, join(cwd, CARPETA));
  for (let i = 1; i <= 50; i++) {
    const en = `${CARPETA}/${raiz}${i === 1 ? '' : `-${i}`}.json`;
    const ya = leerArchivo(cwd, join(cwd, en), { maxBytes: 64 * 1024 });
    if (ya !== null) {
      let j;
      try { leerTexto(cwd, ya, en); j = JSON.parse(ya); } catch { continue; }
      const { ejemplos, ...otra } = j;
      if (JSON.stringify(otra) !== JSON.stringify(cabecera) || ejemplos.length >= 20) continue;
      if (ejemplos.some((/** @type {any} */ e) => JSON.stringify(e) === JSON.stringify(ejemplo))) throw new Error(`ese ejemplo ya está en ${en}`);
      texto = poner({ ...cabecera, ejemplos: [...ejemplos, ejemplo] });
    }
    escribirArchivo(cwd, join(cwd, en), texto);
    return en;
  }
  throw new Error('hay demasiados archivos de ejemplos para lo mismo');
}
