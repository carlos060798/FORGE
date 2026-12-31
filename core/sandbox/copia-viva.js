// @ts-check
/**
 * copia-viva.js — La copia de trabajo que un contenedor mantiene montada durante una medición
 *
 * Entre una ejecución y la siguiente la copia tiene que volver a ser el proyecto, exactamente. Rehacerla entera cuesta segundos en
 * Windows (medido el 2026-12-30: unos 5 s con 600 archivos), así que solo se rehace lo que haga falta: lo que cambió en el origen, lo
 * que cambiaron las pruebas y lo que añadieron, que se borra.
 *
 * Un archivo «no cambió» si siguen iguales su tamaño, su identidad, sus permisos, su fecha y su fecha de cambio interno (`ctime`).
 * Esta última la pone el sistema en cada escritura y un programa no puede fijarla: poner la fecha de antes no esconde un cambio.
 *
 * `tocadas` recuerda toda ruta que haya cambiado mientras el contenedor la veía. Con Docker Desktop, el contenedor podría seguir viendo
 * el contenido anterior: esas rutas, y solo esas, se comprueban desde dentro (`manifiesto`) antes de cada ejecución.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { abrirPermisos, eliminarCopia, recorrerCopiable } from './staging.js';

/** Por encima, comprobarlas cuesta más que abrir otro contenedor (y no caben en una orden de Windows). */
export const TOCADAS_MAX = 200;
export const LISTA_MAX_BYTES = 12_000;

/** @param {string} abs @returns {string|null} null si no es un archivo normal */
function firma(abs) {
  try {
    const s = fs.lstatSync(abs, { bigint: true });
    return s.isFile() ? `${s.size}:${s.ino}:${s.mode}:${s.mtimeNs}:${s.ctimeNs}` : null;
  } catch { return null; }
}

export class CopiaViva {
  /** @param {string} destino  carpeta ya creada y vacía, la que se monta */
  constructor(destino) {
    this.destino = destino;
    /** Por cada archivo de la copia: cómo quedó al escribirlo y de dónde salió. @type {Map<string, { firma: string|null, origen: string }>} */
    this.archivos = new Map();
    /** @type {Set<string>} rutas relativas con «/»; «.» es la raíz */
    this.tocadas = new Set();
    this.veces = 0;
  }

  /**
   * Deja la copia igual que `cwd`. Lanza si no lo consigue.
   * @param {string} cwd @param {{ excluir?: string[] }} [opciones]
   */
  igualar(cwd, opciones = {}) {
    // Lo de la primera vez solo servía para saber si el contenedor puede leer la copia: nada había cambiado aún
    if (this.veces++ === 1) this.tocadas.clear();
    /** @type {Set<string>} */ const carpetas = new Set();
    /** @type {string[]} */ const archivos = [];
    recorrerCopiable(cwd, this.destino, opciones.excluir, (rel, esCarpeta) => { if (esCarpeta) carpetas.add(rel); else archivos.push(rel); });
    const deben = new Set(archivos);

    // Primero sobra lo que sobra: puede ocupar el sitio de lo que vuelve
    const quitarSobrante = (/** @type {string} */ rel) => {
      for (const e of fs.readdirSync(path.join(this.destino, rel), { withFileTypes: true })) {
        const hijo = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory() && carpetas.has(hijo)) { quitarSobrante(hijo); continue; }
        if (e.isFile() && deben.has(hijo)) continue;
        if (!eliminarCopia(path.join(this.destino, hijo))) throw new Error(`no se pudo quitar de la copia: ${hijo}`);
        this.#tocar(hijo);
      }
    };
    quitarSobrante('');

    abrirPermisos(this.destino, true);
    for (const rel of carpetas) {   // en orden: la de fuera antes que la de dentro
      const abs = path.join(this.destino, rel);
      if (!fs.existsSync(abs)) { fs.mkdirSync(abs); this.#tocar(rel); }
      abrirPermisos(abs, true);
    }
    for (const rel of archivos) {
      const abs = path.join(this.destino, rel);
      const deOrigen = path.join(cwd, rel);
      const origen = `${deOrigen}|${firma(deOrigen)}`;
      const antes = this.archivos.get(rel);
      if (antes && antes.firma !== null && antes.firma === firma(abs)) {
        if (antes.origen === origen) continue;
        // Otro origen o el mismo reescrito: solo se copia si el contenido es otro
        if (fs.statSync(abs).size === fs.statSync(deOrigen).size && fs.readFileSync(abs).equals(fs.readFileSync(deOrigen))) { antes.origen = origen; continue; }
      }
      // Archivo nuevo, no el mismo reescrito: una escritura atrasada del contenedor iría al que se borró
      const estaba = fs.existsSync(abs);
      fs.rmSync(abs, { force: true });
      fs.copyFileSync(deOrigen, abs);
      abrirPermisos(abs, false);
      this.archivos.set(rel, { firma: firma(abs), origen });
      this.#tocar(rel, estaba);
    }
    for (const rel of this.archivos.keys()) if (!deben.has(rel)) this.archivos.delete(rel);

    if (this.veces === 1) {
      // El contenedor aún no ha visto nada. Se comprueba solo que puede leer la raíz (con una ruta muy honda, Docker Desktop no puede)
      this.tocadas = new Set(['.', ...archivos.filter((r) => !r.includes('/')).slice(0, TOCADAS_MAX / 2)]);
    }
  }

  /** @param {string} rel @param {boolean} [mismoNombre]  su carpeta tiene los mismos nombres que antes */
  #tocar(rel, mismoNombre = false) {
    this.tocadas.add(rel);
    if (mismoNombre) return;
    const corte = rel.lastIndexOf('/');
    this.tocadas.add(corte < 0 ? '.' : rel.slice(0, corte));
  }

  /**
   * Las rutas que hay que comprobar desde dentro, una por línea, y la huella que tiene que salir. Es el mismo cálculo que hace el
   * ENVOLTORIO de contenedor-medicion.js: contenido de cada archivo, nombres de cada carpeta y qué rutas ya no existen.
   * @returns {{ lista: string, huella: string }}
   */
  manifiesto() {
    // Nada cambió: se mira al menos la raíz
    const rutas = this.tocadas.size > 0 ? [...this.tocadas].sort() : ['.'];
    const lista = rutas.join('\n');
    if (rutas.length > TOCADAS_MAX || Buffer.byteLength(lista) > LISTA_MAX_BYTES) throw new Error(`las pruebas cambian demasiados archivos de la copia (${rutas.length})`);
    const total = createHash('sha256');
    const nombreRaro = (/** @type {string} */ n) => /[\r\n]/.test(n);
    if (rutas.some((r) => nombreRaro(r))) throw new Error('un nombre de archivo lleva un salto de línea');
    for (const rel of rutas) {
      const abs = path.join(this.destino, rel);
      const st = fs.lstatSync(abs, { throwIfNoEntry: false });
      if (!st) total.update(`N ${rel}\n`);
      else if (st.isDirectory()) {
        const nombres = fs.readdirSync(abs);
        if (nombres.some(nombreRaro)) throw new Error('un nombre de archivo lleva un salto de línea');
        const orden = nombres.map((n) => Buffer.from(n)).sort(Buffer.compare);
        total.update(`D ${rel}\n${orden.map((b) => `${b}\n`).join('')}`);
      } else total.update(`${createHash('sha256').update(fs.readFileSync(abs)).digest('hex')}  -\n`);
    }
    return { lista, huella: total.digest('hex') };
  }
}
