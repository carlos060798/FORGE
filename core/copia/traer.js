// @ts-check
/**
 * copia/traer.js — Traer a la carpeta de la persona lo que se construyó en la copia (spec 2026-12-29-construir-en-una-copia).
 *
 * Reglas: con un solo choque no se toca nada; lo que la persona tenía se guarda antes como una versión (`fragua volver`); se
 * escribe todo o nada, también si se corta; y no se hace ningún commit. La escritura es la de `volver`, que ya cumple eso.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { huellaDeContenido } from '../evidencia/contenido.js';
import { constanciaDe } from '../evidencia/constancias.js';
import { situacionDeLaConstruccion } from '../ciclo/interrumpida.js';
import { EventLog } from '../event-log.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { leerEstadoProyecto } from '../state-store.js';
import { inventariar } from '../versiones/almacen.js';
import { planificar, textoDeChoques, volver } from '../versiones/volver.js';
import { compararConLaCarpeta, contenidoDe } from './cambios.js';

/** @typedef {import('./raiz.js').Copia} Copia */

/** ¿Pasaron las pruebas sobre exactamente lo que hay ahora en la copia? Lo dice una constancia sellada, no la rama. @param {Copia} c */
export function comprobada(c) {
  const verde = constanciaDe(c.ficha.proyecto, 'verde').constancia;
  if (!verde) return false;
  const h = huellaDeContenido(c.codigo);
  return h.ok && h.contenido === verde.contenido;
}

/** Las tareas que quedaron sin cerrar: traer ahora sería traer algo a medias. @param {string} proyecto */
export function sinCerrar(proyecto) {
  const estado = leerEstadoProyecto(proyecto);
  const s = situacionDeLaConstruccion(proyecto, estado);
  const log = new EventLog(path.join(proyecto, '.sdd'));
  const pausadas = [...log.replayTaskStates(eventosDelCiclo(log.readAll(), estado))].filter(([, v]) => v.estado === 'en_revision').map(([id]) => id);
  return { viva: s.viva, abiertas: [...new Set([...s.cortadas, ...s.restos, ...pausadas])] };
}

/** Los finales de línea de la persona se conservan. @param {Buffer} nuevo @param {Buffer|null} suyo */
function conSusFinales(nuevo, suyo) {
  if (suyo === null || nuevo.includes(0) || nuevo.includes('\r\n') || !suyo.includes('\r\n') || /(^|[^\r])\n/.test(suyo.toString('latin1'))) return nuevo;
  return Buffer.from(nuevo.toString('latin1').replace(/\n/g, '\r\n'), 'latin1');
}

/**
 * @param {Copia} c @param {{ alCambiar?: (hechos: number) => void }} [o]  `alCambiar`: solo para pruebas de corte
 * @returns {{ ok: true, traidos: number, previa: number|null } | { ok: false, motivo: string }}
 */
export function traer(c, o = {}) {
  const raiz = c.ficha.proyecto;
  const p = compararConLaCarpeta(c);
  if (p.choques.length > 0) return { ok: false, motivo: 'Hay archivos que chocan. No se ha tocado nada.' };
  if (p.aplicar.length === 0) return { ok: true, traidos: 0, previa: null };

  /** @type {Map<string, Buffer>} */ const contenidos = new Map();
  const archivos = p.aplicar.filter((k) => k.tipo !== 'borrado').map((k) => {
    const abs = path.join(c.codigo, ...k.ruta.split('/'));
    const suyo = contenidoDe(raiz, k.ruta);
    const b = conSusFinales(fs.readFileSync(abs), Buffer.isBuffer(suyo) ? suyo : null);
    contenidos.set(k.ruta, b);
    return { ruta: k.ruta, sha: createHash('sha256').update(b).digest('hex'), tam: b.length, modo: fs.statSync(abs).mode & 0o777 };
  });
  const seBorran = new Set(p.aplicar.filter((k) => k.tipo === 'borrado').map((k) => k.ruta));
  /** @type {import('../versiones/volver.js').Destino} */
  const destino = {
    nombre: 'lo construido en la copia', n: null, ts: new Date().toISOString(), descripcion: '', archivos, omitidos: [],
    leer: (a) => contenidos.get(a.ruta) ?? null, conserva: (ruta) => !seBorran.has(ruta),
  };
  const plan = planificar(raiz, destino, inventariar(raiz));
  if (plan.choques.length > 0) return { ok: false, motivo: textoDeChoques(plan.choques) };
  const enPlan = new Set(plan.pasos.map((x) => x.ruta));
  const imposibles = p.aplicar.filter((k) => !enPlan.has(k.ruta)).map((k) => k.ruta);
  if (imposibles.length > 0) {
    return { ok: false, motivo: `No se puede guardar antes lo que tienes ahora en ${imposibles.slice(0, 5).map((r) => `«${r}»`).join(', ')}, porque parece tener una clave o Git lo ignora: no se podría deshacer.\n  No se ha tocado nada. Qué hacer: copia tú ese archivo desde ${c.codigo} y repite.` };
  }
  const r = volver(raiz, destino, plan.huella, { alCambiar: o.alCambiar, previa: 'Antes de traer lo construido en la copia' });
  return r.ok === false ? { ok: false, motivo: r.motivo } : { ok: true, traidos: r.cambiados, previa: r.previa };
}
