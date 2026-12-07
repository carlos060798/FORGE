/**
 * staging.js — Copia desechable del proyecto para el entorno aislado (ADR-02)
 *
 * El contenedor monta esta copia, nunca el proyecto real. La copia no lleva
 * secretos, ni el historial de git, ni el estado de FORGE, ni dependencias
 * instaladas (esas vienen de la imagen preparada).
 *
 * Comparte con el protocolo de escritura y el recuperador la misma lista de
 * rutas vetadas (`esVetada`): lo que un modelo no puede leer, tampoco se copia.
 */

import * as fs from 'fs';
import * as path from 'path';
import { coincide } from '../glob.js';
import { esVetada } from '../ciclo/protocolo-archivos.js';

/** Además de lo vetado: carpetas que no aportan nada a las pruebas. */
export const EXCLUIDOS_BASE = ['__pycache__', '.venv', 'venv', '.vscode', '.idea', 'dump.sql', 'config/database.yml', 'token.json'];

/**
 * El contenedor corre con un usuario sin privilegios que no es el dueño de la
 * copia. En Linux necesita permiso de escritura sobre ella; en Windows no aplica.
 * @param {string} ruta
 * @param {boolean} esDirectorio
 */
function abrirPermisos(ruta, esDirectorio, privada = false) {
  if (process.platform === 'win32') return;
  try {
    // Privada: solo el usuario que la crea (copias que lee el anfitrión, no el contenedor)
    if (privada) fs.chmodSync(ruta, esDirectorio ? 0o700 : (fs.statSync(ruta).mode & 0o100) | 0o600);
    else fs.chmodSync(ruta, esDirectorio ? 0o777 : (fs.statSync(ruta).mode & 0o111) | 0o666);
  } catch { /* sistema de archivos sin permisos POSIX */ }
}

/**
 * @param {string} cwd       proyecto real
 * @param {string} destino   carpeta de la copia; se vacía si ya existe
 * @param {{ excluir?: string[], privada?: boolean }} [opciones]  `privada`: permisos 0700/0600 en lugar de abiertos al contenedor
 * @returns {{ copiados: number, excluidos: string[] }}
 */
export function crearCopia(cwd, destino, opciones = {}) {
  const raiz     = path.resolve(cwd);
  const patrones = [...EXCLUIDOS_BASE, ...(opciones.excluir ?? [])];
  const destinoAbs = path.resolve(destino);
  const privada = opciones.privada === true;

  fs.rmSync(destinoAbs, { recursive: true, force: true });
  fs.mkdirSync(destinoAbs, { recursive: true });
  abrirPermisos(destinoAbs, true, privada);

  let copiados = 0;
  /** @type {string[]} */
  const excluidos = [];

  /** @param {string} rel  ruta relativa con "/" ('' para la raíz) */
  const recorrer = (rel) => {
    for (const entrada of fs.readdirSync(path.join(raiz, rel), { withFileTypes: true })) {
      const hijo = rel ? `${rel}/${entrada.name}` : entrada.name;
      const abs  = path.join(raiz, hijo);

      // La copia puede vivir dentro del proyecto (.sdd/motor/...): nunca copiarse a sí misma
      if (abs === destinoAbs) continue;
      if (esVetada(hijo) || patrones.some((p) => coincide(hijo, p))) { excluidos.push(hijo); continue; }
      // Un enlace simbólico podría apuntar fuera del proyecto
      if (entrada.isSymbolicLink()) { excluidos.push(hijo); continue; }

      if (entrada.isDirectory()) {
        fs.mkdirSync(path.join(destinoAbs, hijo), { recursive: true });
        abrirPermisos(path.join(destinoAbs, hijo), true, privada);
        recorrer(hijo);
      } else if (entrada.isFile()) {
        fs.copyFileSync(abs, path.join(destinoAbs, hijo));
        abrirPermisos(path.join(destinoAbs, hijo), false, privada);
        copiados++;
      }
    }
  };
  recorrer('');

  return { copiados, excluidos };
}

/** Quita los enlaces y las uniones de una carpeta sin entrar en ellos. @param {string} carpeta */
function quitarEnlaces(carpeta) {
  let entradas;
  try { entradas = fs.readdirSync(carpeta, { withFileTypes: true }); } catch { return; }
  for (const entrada of entradas) {
    const ruta = path.join(carpeta, entrada.name);
    if (entrada.isSymbolicLink()) { try { fs.unlinkSync(ruta); } catch { /* lo intenta el borrado */ } }
    else if (entrada.isDirectory()) quitarEnlaces(ruta);
  }
}

/**
 * Elimina la copia. El código de pruebas pudo crear dentro de ella enlaces o
 * nombres que el anfitrión no consigue borrar: no debe romper la sesión.
 * Los enlaces se quitan antes: algunos llevan a las dependencias del proyecto y el borrado no debe depender de que el
 * sistema decida no seguirlos.
 * @param {string} destino
 * @returns {boolean} false si no se pudo borrar del todo
 */
export function eliminarCopia(destino) {
  try {
    quitarEnlaces(destino);
    fs.rmSync(destino, { recursive: true, force: true, maxRetries: 2 });
    return !fs.existsSync(destino);
  } catch {
    return false;
  }
}
