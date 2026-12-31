// @ts-check
/**
 * humo.js — Prueba de humo obligatoria en tareas con servidor y pantalla (E3-05). Sin modelo.
 *
 * Las pruebas unitarias pueden estar en verde con la unión pantalla-servidor rota. Cuando una tarea que declara sus
 * `archivos` (o su `Pantalla:`) toca el servidor o la pantalla de un proyecto que tiene los dos, hace falta una orden
 * declarada que lo arranque y use la pantalla contra él:
 *
 *   humo:
 *     orden: node pruebas/humo.mjs
 *
 * Se ejecuta tras las pruebas, en el mismo ejecutor, y decide por su código de salida. Los archivos que nombra no los
 * puede reescribir el implementador.
 *
 * LÍMITE. Fragua no escribe la orden ni juzga lo que comprueba: una que salga con 0 sin mirar nada pasa.
 */

import * as fs from 'fs';
import * as path from 'path';
import { leerSeccion } from './config.js';
import { esPantalla } from './bloque-diseno.js';
import { esRutaDePrueba, validarRuta } from './protocolo-archivos.js';
import { leerTextoDeConfig } from '../config-proyecto.js';
import { dividirComando } from '../sandbox/sandbox-runner.js';
import { listarArchivosIndexables } from '../recuperacion/indice-vectorial.js';

const RE_VISTA = /\.(?:html?|jsx|tsx|vue|svelte)$/i;
const RE_CLIENTE = /(?:^|\/)(?:public|static|www|frontend|client)\/.*\.(?:[cm]?js|ts)$/i;
const RE_CODIGO = /\.(?:[cm]?js|ts|py|go|rb|php|java|cs|rs)$/i;
const RE_SERVIDOR = /(?:^|\/)(?:[^/]*[-_.])?(?:server|servidor|backend|api|routes?|rutas|controllers?|controladores|endpoints|handlers)(?:[-_.][^/]*)?(?:\/|$)/i;
const INTERPRETES = /^(?:sh|bash|zsh|dash|ash|ksh|fish|csh|tcsh|cmd|powershell|pwsh|busybox)(?:\.exe)?$/i;

const esDeVista = (/** @type {string} */ r) => (RE_VISTA.test(r) || RE_CLIENTE.test(r)) && !esRutaDePrueba(r);
const esDeServidor = (/** @type {string} */ r) => RE_CODIGO.test(r) && !esDeVista(r) && !esRutaDePrueba(r) && RE_SERVIDOR.test(r);

/**
 * @param {string} cwd @param {any} tarea @param {string[]} [vetadas]
 */
export function exigeHumo(cwd, tarea, vetadas = []) {
  const suyos = (Array.isArray(tarea?.archivos) ? tarea.archivos : []).filter((/** @type {unknown} */ a) => typeof a === 'string');
  const pantalla = suyos.some(esDeVista) || esPantalla({ ...tarea, archivos: [] });
  const servidor = suyos.some(esDeServidor);
  if (!pantalla && !servidor) return false;
  if (pantalla && servidor) return true;
  let delProyecto;
  try { delProyecto = listarArchivosIndexables(cwd, vetadas).map((a) => a.ruta); } catch { return false; }
  return delProyecto.some(pantalla ? esDeServidor : esDeVista);
}

/**
 * La orden declarada y los archivos del proyecto que nombra.
 * @param {string} cwd @returns {{ orden: string, rutas: string[] } | { error: string }}
 */
export function leerOrdenDeHumo(cwd) {
  let orden = '';
  /** @type {string[]} */ let partes = [];
  try {
    orden = leerSeccion(leerTextoDeConfig(cwd), 'humo').orden ?? '';
    partes = orden ? dividirComando(orden) : [];
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  if (partes.length === 0) return { error: 'no hay ninguna orden declarada' };
  if (INTERPRETES.test(path.basename(partes[0]))) return { error: `«${partes[0]}» es un intérprete de órdenes: la orden ejecuta una herramienta` };
  const rutas = partes.slice(1)
    .filter((p) => !p.startsWith('-') && (p.includes('/') || RE_CODIGO.test(p)))
    .map((p) => { const v = validarRuta(cwd, p.replace(/^\.\//, '')); return v.ok === false ? '' : v.rutaPosix; })
    .filter(Boolean);
  return { orden, rutas };
}

/**
 * Lo que la prueba de humo pide a esta tarea. Sin exigencia, `exigido: false`; exigida y sin orden válida, `falta`
 * (detalle de la pausa, con su código delante).
 * @param {string} cwd @param {any} tarea @param {string[]} [vetadas]
 * @returns {{ exigido: boolean, orden: string, rutas: string[], falta?: string }}
 */
export function estadoDeHumo(cwd, tarea, vetadas = []) {
  if (!exigeHumo(cwd, tarea, vetadas)) return { exigido: false, orden: '', rutas: [] };
  const r = leerOrdenDeHumo(cwd);
  if ('error' in r) {
    return {
      exigido: true, orden: '', rutas: [],
      falta: `HUMO-SIN-ORDEN: la tarea toca la unión entre servidor y pantalla y no hay prueba de humo utilizable (${r.error}). Declara en .sdd/sdd.config.yaml una orden que arranque el servidor y use la pantalla contra él, y continúa:\nhumo:\n  orden: node pruebas/humo.mjs`,
    };
  }
  return { exigido: true, ...r };
}

/** Lo que sabe de antemano quien escribe. @param {{ exigido: boolean, orden: string, rutas: string[] }} h @param {string} cwd */
export function seccionDeHumo(h, cwd) {
  if (!h.exigido || !h.orden) return '';
  const faltan = h.rutas.filter((r) => !fs.existsSync(path.join(cwd, r)));
  return `\n\n## Prueba de humo (obligatoria en esta tarea)\nDespués de las pruebas se ejecuta «${h.orden.replace(/\p{Cc}+/gu, ' ').slice(0, 300)}»: arranca el servidor y usa la pantalla contra él. `
    + 'Servidor y pantalla tienen que usar las mismas rutas, métodos y nombres de campo; no aceptes en las pruebas respuestas alternativas.'
    + (faltan.length > 0 ? ` Todavía no existe: ${faltan.join(', ')} (lo escribe quien escribe las pruebas).` : '');
}
