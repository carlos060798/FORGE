// @ts-check
/**
 * gestores.js — Qué archivo de bloqueo manda en un proyecto y si el entorno aislado puede respetarlo
 *
 * La imagen preparada (preparar-imagen.js) instala las dependencias. Si el proyecto tiene un archivo de bloqueo y no se instalan
 * sus versiones, lo que se prueba no es lo que el equipo usa: se dice, y nadie puede afirmar «demostrado» con eso.
 *
 * Solo lee archivos del proyecto. No ejecuta nada ni usa la red.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { problemaDePoetry, problemaDeUv } from './instalacion-python.js';
import { declaraAlgoDeNode, problemaDeNode } from './instalacion-node.js';
import { espacioDe, leerPaquete } from './manifiestos.js';

/** @typedef {'npm'|'pnpm'|'yarn'|'bun'|'uv'|'poetry'|'pdm'|'pipenv'} Gestor */
/**
 * @typedef {Object} Bloqueo
 * @property {Gestor} gestor
 * @property {string} archivo        el archivo de bloqueo que manda
 * @property {string|null} motivo    por qué no se pueden instalar sus versiones; null si se instalan
 * @property {string[]} otros        los demás archivos de bloqueo del proyecto, que no se usan
 */

/** Orden de preferencia cuando nada dice cuál manda. @type {Record<string, [Gestor, string[]][]>} */
const DE_NODE = { node: [['npm', ['npm-shrinkwrap.json', 'package-lock.json']], ['pnpm', ['pnpm-lock.yaml']], ['yarn', ['yarn.lock']], ['bun', ['bun.lock', 'bun.lockb']]] };
const ARCHIVOS = /** @type {Record<string, [Gestor, string[]][]>} */ ({
  javascript: DE_NODE.node, typescript: DE_NODE.node,
  python: [['uv', ['uv.lock']], ['poetry', ['poetry.lock']], ['pdm', ['pdm.lock']], ['pipenv', ['Pipfile.lock']]],
});

/**
 * El archivo de bloqueo que manda, o null si no hay ninguno. Con varios, el del gestor que declara `packageManager`; si no lo
 * declara, el primero de la lista (el de npm es el que se ha usado siempre).
 * @param {string} raiz @param {string} lenguaje
 * @returns {Bloqueo|null}
 */
export function bloqueoDe(raiz, lenguaje) {
  /** @type {{ gestor: Gestor, archivo: string }[]} */
  const hay = [];
  for (const [gestor, nombres] of ARCHIVOS[lenguaje] ?? []) {
    const archivo = nombres.find((n) => fs.existsSync(path.join(raiz, n)));
    if (archivo) hay.push({ gestor, archivo });
  }
  // Sin nada que instalar da igual lo que diga el bloqueo
  if (hay.length === 0 || (lenguaje !== 'python' && !declaraAlgoDeNode(raiz))) return null;
  const declarado = lenguaje === 'python' ? undefined : /^(npm|pnpm|yarn|bun)@/.exec(String(leerPaquete(raiz).packageManager ?? ''))?.[1];
  const manda = hay.find((h) => h.gestor === declarado) ?? hay[0];
  return { ...manda, motivo: porQueNo(raiz, manda.gestor, manda.archivo), otros: hay.filter((h) => h !== manda).map((h) => h.archivo) };
}

/** El aviso para una carpeta: si es un paquete de un espacio, mandan los archivos de su raíz. @param {string} cwd @param {string} lenguaje */
export function avisoDeDependencias(cwd, lenguaje) {
  return avisoDeBloqueo(bloqueoDe((lenguaje === 'python' ? null : espacioDe(cwd))?.raiz ?? cwd, lenguaje));
}

/** @param {string} raiz @param {Gestor} gestor @param {string} archivo @returns {string|null} */
function porQueNo(raiz, gestor, archivo) {
  if (gestor === 'npm') return null;
  if (gestor === 'pnpm' || gestor === 'yarn' || gestor === 'bun') return problemaDeNode(raiz, gestor, archivo);
  if (gestor === 'uv') return problemaDeUv(raiz);
  if (gestor === 'poetry') return problemaDePoetry(raiz);
  return `Fragua no sabe instalar todavía con ${gestor}`;
}

/**
 * Lo que hay que decir antes de fiarse del resultado, o null.
 * @param {Bloqueo|null} b
 */
export function avisoDeBloqueo(b) {
  if (b === null) return null;
  if (b.motivo !== null) return `No se respeta ${b.archivo}: ${b.motivo}. Las dependencias se instalan sin sus versiones bloqueadas y pueden ser otras que las tuyas.`;
  if (b.otros.length > 0) return `Hay más de un archivo de bloqueo: se usa ${b.archivo} y no ${b.otros.join(' ni ')}. Deja solo uno, o di cuál manda con "packageManager" en package.json.`;
  return null;
}
