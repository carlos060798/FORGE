// @ts-check
/**
 * verificar/autor.js — Quién escribió las pruebas (E2-04): verificado, declarado o no se sabe
 *
 * «Verificado» solo cuando TODOS los archivos de prueba del proyecto coinciden, byte a byte, con los que anotó el agente
 * de pruebas del ciclo en un punto de guardado con sello válido de este usuario. Un registro sin sello válido o lo que diga
 * la persona es solo una declaración. Con cualquier duda, «no se sabe»: nunca se deduce del programa que se usó.
 * Solo lee: no ejecuta nada del proyecto.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { coincide } from '../glob.js';
import { esRutaDePrueba, esVetada, huella } from '../ciclo/protocolo-archivos.js';
import { redactar } from '../ciclo/redactar.js';
import { EXCLUIDOS_BASE } from '../sandbox/staging.js';
import { raizDeSdd } from '../copia/raiz.js';

/** @typedef {{ estado: 'verificado'|'declarado'|'no_se_sabe', quien: string|null, detalle: string }} AutorPruebas */

const MAX_ENTRADAS = 20_000;
const MAX_PRUEBAS = 2_000;
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_PUNTOS = 2_000;
const CICLO = 'el agente de pruebas del ciclo de Fragua';

/** @returns {AutorPruebas} */
export const sinAutor = (/** @type {string} */ detalle) => ({ estado: 'no_se_sabe', quien: null, detalle });

/** Lo que se muestra de una declaración: redactado, sin controles y acotado. */
const limpia = (/** @type {string} */ t) => redactar(String(t)).replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, 200);

/** Rutas (posix) de los archivos de prueba del proyecto; null si hay demasiado para mirarlo entero. */
function pruebasDelProyecto(/** @type {string} */ raiz) {
  /** @type {string[]} */
  const pruebas = [];
  let vistas = 0;
  const recorrer = (/** @type {string} */ rel) => {
    for (const e of fs.readdirSync(path.join(raiz, rel), { withFileTypes: true })) {
      const hijo = rel ? `${rel}/${e.name}` : e.name;
      if (esVetada(hijo) || EXCLUIDOS_BASE.some((p) => coincide(hijo, p))) continue;
      if (++vistas > MAX_ENTRADAS || pruebas.length > MAX_PRUEBAS) throw new Error('demasiados archivos');
      if (e.isDirectory()) recorrer(hijo);
      else if (e.isFile() && esRutaDePrueba(hijo)) pruebas.push(hijo);
    }
  };
  try { recorrer(''); } catch { return null; }
  return pruebas;
}

/** Subcarpetas reales (sin enlaces) de una carpeta; vacío si no existe. */
function carpetas(/** @type {string} */ dir) {
  try {
    if (!fs.lstatSync(dir).isDirectory()) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(dir, e.name));
  } catch { return []; }
}

/**
 * Lo que los puntos de guardado del ciclo dicen haber escrito como pruebas, separado por si su sello vale aquí.
 * @param {string} raiz
 */
async function anotadoPorElCiclo(raiz) {
  const sellado = new Set();
  const sinSello = new Set();
  const sdd = path.join(raizDeSdd(raiz), '.sdd');
  const motor = path.join(sdd, 'motor');
  if (carpetas(sdd).includes(motor) === false) return { sellado, sinSello };
  // Carga diferida: solo hay sello que comprobar si hay algún punto de guardado
  let Guardador = null;
  let vistos = 0;
  for (const run of carpetas(motor)) {
    for (const hilo of carpetas(path.join(run, 'checkpoints'))) {
      if (++vistos > MAX_PUNTOS) return { sellado, sinSello };
      try {
        const ultimo = fs.readdirSync(hilo).filter((f) => /^\d{6}\.json$/.test(f)).sort().pop();
        if (!ultimo) continue;
        const ruta = path.join(hilo, ultimo);
        const st = fs.lstatSync(ruta);
        if (!st.isFile() || st.size > MAX_BYTES) continue;
        const crudo = JSON.parse(fs.readFileSync(ruta, 'utf8'))?.estado;
        const archivos = crudo?.pruebas?.archivos;
        if (!Array.isArray(archivos) || archivos.length === 0 || typeof crudo.threadId !== 'string') continue;
        Guardador ??= (await import('../ciclo/checkpoint-archivos.js')).GuardadorArchivos;
        const punto = new Guardador(run).ultimo(crudo.threadId).punto;
        const destino = punto ? sellado : sinSello;
        for (const a of (punto ? punto.estado.pruebas.archivos : archivos)) destino.add(`${a?.ruta}\0${a?.sha256}`);
      } catch { /* un punto ilegible no acredita nada */ }
    }
  }
  return { sellado, sinSello };
}

/**
 * @param {string} cwd
 * @param {{ declarado?: string }} [opciones]  `declarado`: lo que dice la persona (`--autor-pruebas`)
 * @returns {Promise<AutorPruebas>}
 */
export async function autorDePruebas(cwd, opciones = {}) {
  const raiz = path.resolve(cwd);
  const dicho = opciones.declarado === undefined ? '' : limpia(opciones.declarado);
  const pruebas = pruebasDelProyecto(raiz);
  const { sellado, sinSello } = await anotadoPorElCiclo(raiz);
  let acreditadas = 0;
  let anotadas = 0;
  for (const ruta of pruebas ?? []) {
    let clave;
    try { clave = `${ruta}\0${huella(fs.readFileSync(path.join(raiz, ruta)))}`; } catch { continue; }
    if (sellado.has(clave)) { acreditadas++; anotadas++; } else if (sinSello.has(clave)) anotadas++;
  }
  const total = pruebas?.length ?? 0;
  if (total > 0 && acreditadas === total) {
    return { estado: 'verificado', quien: CICLO, detalle: `los ${total} archivo(s) de prueba coinciden con un registro sellado del ciclo${dicho ? `; además se declaró «${dicho}»` : ''}` };
  }
  if (dicho) return { estado: 'declarado', quien: dicho, detalle: 'lo declara quien ejecutó la orden; no se ha comprobado' };
  if (total > 0 && anotadas === total) return { estado: 'declarado', quien: CICLO, detalle: 'lo dice un registro del ciclo sin sello válido en este equipo; no se ha comprobado' };
  if (pruebas === null) return sinAutor('hay demasiados archivos para mirarlos todos');
  if (total === 0) return sinAutor('no se reconoce ningún archivo de pruebas');
  return sinAutor(acreditadas > 0 ? `el ciclo acredita ${acreditadas} de ${total} archivos de prueba; del resto no se sabe` : 'ningún registro lo acredita');
}
