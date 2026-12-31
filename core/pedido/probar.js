// @ts-check
/**
 * probar.js — Hace en un navegador los pasos preparados para cada criterio y guarda qué salió, firmado
 *
 * Quien llama ya tiene la aplicación en marcha y el permiso de la persona para arrancarla (`cli/comandos/pedido.js`). Un solo navegador
 * a la vez en todo el equipo, y se cierra pase lo que pase.
 */

import { join } from 'node:path';
import { adquirir } from '../ciclo/candado.js';
import { raizDeEstado } from '../estado-usuario.js';
import { abrirSinVentana, ErrorNavegador } from './navegador.js';
import { recorrer } from './recorrer.js';
import { cambiosEntre, fotoDelProyecto, guardar, guardarCapturas, huellasDe, quitarCapturas, sha } from './resultado.js';

export const LIMITE_TOTAL_MS = 10 * 60_000;

/** @typedef {{ criterio: string, bloque: string, pasos: import('./pasos.js').Paso[] }} Preparado */

const base = (/** @type {Preparado} */ x) => ({ criterio: x.criterio, textoSha: sha(x.bloque), pasosSha: sha(JSON.stringify(x.pasos)) });

/**
 * Sin navegador no se prueba nada, y queda dicho: esos criterios salen «míralo tú».
 * @param {{ cwd: string, proyecto?: string, spec: string, preparados: Preparado[], motivo: string, env?: Record<string, string|undefined> }} o
 */
export function anotarSinNavegador(o) {
  const foto = fotoDelProyecto(o.cwd);
  if (foto === null) return;
  quitarCapturas(o.proyecto ?? o.cwd, o.spec, o.env);
  guardar(o.proyecto ?? o.cwd, {
    version: 1, spec: o.spec, cuando: new Date().toISOString(), navegador: '', contenidoAntes: null, ...huellasDe(foto, []), datos: [],
    criterios: o.preparados.map((x) => ({ ...base(x), estado: 'miralo_tu', motivo: o.motivo, hecho: [], capturas: [], bloqueado: [] })),
  }, o.env);
}

/**
 * @param {{ cwd: string, proyecto?: string, spec: string, preparados: Preparado[], url: string, programa: boolean, navegador: { nombre: string, ruta: string },
 *   contenidoAntes: string|null, antes: Map<string, string>, avisar?: (linea: string) => void, parar?: Promise<unknown>, env?: Record<string, string|undefined> }} o
 *   `antes`: la foto del proyecto antes de arrancar la aplicación; `parar`: se resuelve si hay que dejarlo
 * @returns {Promise<{ ok: true, limpio: boolean } | { ok: false, motivo: string }>}
 */
export async function probarEnNavegador(o) {
  let soltar;
  try { soltar = adquirir(join(raizDeEstado(o.env), 'navegador.lock'), 'El navegador de pruebas de Fragua'); } catch (e) { return { ok: false, motivo: e instanceof Error ? e.message : String(e) }; }
  /** @type {import('./resultado.js').Probado[]} */ const salidas = [];
  let limpio = true;
  let parado = false;
  try {
    let n;
    try { n = await abrirSinVentana({ ruta: o.navegador.ruta, cwd: o.cwd, url: o.url, programa: o.programa }); } catch (e) {
      if (!(e instanceof ErrorNavegador)) throw e;
      anotarSinNavegador({ ...o, motivo: `No se pudo usar ${o.navegador.nombre}: ${e.message}.` });
      return { ok: true, limpio };
    }
    try {
      quitarCapturas(o.proyecto ?? o.cwd, o.spec, o.env);
      const vence = Date.now() + LIMITE_TOTAL_MS;
      o.parar?.then(() => { parado = true; });
      const abierto = n;
      for (const x of o.preparados) {
        if (parado) break;
        o.avisar?.(x.criterio);
        const r = Date.now() > vence ? { estado: /** @type {const} */ ('miralo_tu'), motivo: 'No dio tiempo a probarlo.', hecho: [], capturas: [], bloqueado: [] }
          : await Promise.race([recorrer(abierto, { url: o.url, programa: o.programa, pasos: x.pasos }), ...(o.parar ? [o.parar.then(() => null)] : [])]);
        if (r === null) break;
        salidas.push({ ...base(x), estado: r.estado, motivo: r.motivo, hecho: r.hecho, bloqueado: r.bloqueado, capturas: guardarCapturas(o.proyecto ?? o.cwd, o.spec, x.criterio, r.capturas, o.env) });
      }
    } finally {
      const c = await n.cerrar();
      limpio = c.procesosCerrados && c.perfilBorrado;
    }
  } finally { soltar(); }
  if (parado) return { ok: false, motivo: 'Se dejó a medias: no se ha anotado nada.' };

  const despues = fotoDelProyecto(o.cwd);
  if (despues === null) return { ok: false, motivo: 'El proyecto es demasiado grande para saber si cambia después: no se ha anotado nada.' };
  const cambios = cambiosEntre(o.antes, despues);
  if (cambios.codigo.length > 0) return { ok: false, motivo: `El código cambió mientras se probaba (${cambios.codigo.slice(0, 3).join(', ')}): no se ha anotado nada. Repítelo cuando nadie lo esté cambiando.` };
  guardar(o.proyecto ?? o.cwd, { version: 1, spec: o.spec, cuando: new Date().toISOString(), navegador: o.navegador.nombre, contenidoAntes: o.contenidoAntes, ...huellasDe(despues, cambios.datos), datos: cambios.datos, criterios: salidas }, o.env);
  return { ok: true, limpio };
}
