// @ts-check
/**
 * ver-contexto.js — Lo que recibirá del proyecto cada agente, sin llamar a ningún modelo ni cambiar nada (M13).
 *
 * Reutiliza `contextoDelProyecto`, el mismo que arma el mensaje en el ciclo. LÍMITE: no incluye las instrucciones del
 * agente, el mapa ni el contenido recuperado de archivos, la memoria ni lo que escriban los pasos anteriores, y no
 * aplica un tope de contexto propio de un rol.
 */

import * as fs from 'fs';
import * as path from 'path';
import { createStateStore } from '../state-store.js';
import { cargarTareas, specActiva } from '../tareas.js';
import { leerConfigCiclo, leerRutasProtegidas } from './config.js';
import { estadoInicial } from './estado.js';
import { contextoDelProyecto } from './contexto-proyecto.js';
import { coberturaDelProyecto, textoCobertura } from './cobertura.js';
import { leerDatosDeTarea } from '../datos-tarea.js';
import { GuardadorArchivos } from './checkpoint-archivos.js';
import { dirMotorBase } from './index.js';
import { sesionVigente } from './interrumpida.js';

/** Es texto del proyecto camino de la terminal. */
const limpio = (/** @type {string} */ t) => t.replace(/[\p{Cf}]|(?![\n\t])\p{Cc}/gu, ' ');

/** Las tareas de `--tasks`, con los datos leídos como los de la lista. @param {string} valor */
function deArgumento(valor) {
  const lista = JSON.parse(fs.existsSync(valor) ? fs.readFileSync(valor, 'utf8') : valor);
  if (!Array.isArray(lista) || lista.length === 0) throw new Error('--tasks debe ser una lista JSON con al menos una tarea.');
  return lista.map((t) => ({ ...t, ...leerDatosDeTarea(t).datos }));
}

/**
 * @param {string} cwd @param {{ tarea?: string, tasks?: string }} [o]
 * @returns {{ ok: boolean, texto: string }}
 */
export function textoDelContextoPrevisto(cwd, o = {}) {
  const estado = createStateStore(cwd).read();
  const tareas = /** @type {any[]} */ (o.tasks ? deArgumento(o.tasks) : cargarTareas(cwd, estado).tareas);
  const elegidas = o.tarea ? tareas.filter((t) => t.id === o.tarea) : tareas;
  if (elegidas.length === 0) return { ok: false, texto: o.tarea ? `No hay ninguna tarea pendiente llamada ${limpio(o.tarea)}.` : 'No hay tareas pendientes que mostrar.' };
  const config = leerConfigCiclo(cwd);
  const spec = specActiva(estado);
  const deps = { config, vetadas: leerRutasProtegidas(cwd), specPath: spec ? path.join(cwd, '.sdd', 'especificaciones', String(spec), 'spec.md') : undefined };
  const sesion = sesionVigente(cwd, estado);
  const partes = ['Lo que el proyecto añade al mensaje del planificador, de quien escribe las pruebas y de quien implementa. No se llamó a ningún modelo.',
    'No incluye las instrucciones de cada agente, el código del proyecto, la memoria ni lo que escriban los pasos anteriores.'];
  for (const t of elegidas) {
    const notas = sesion ? new GuardadorArchivos(path.join(dirMotorBase(cwd), sesion.runId)).ultimo(`${sesion.runId}:${t.id}`).punto?.estado.notas : undefined;
    const inicial = { ...estadoInicial(t, { runId: 'vista', cwd }), ...(notas ? { notas } : {}) };
    const c = contextoDelProyecto(inicial, deps, null);
    partes.push(`\n── ${t.id} · ${c.bytes} bytes de ${c.tope} ──\n\n## Enunciado\n${inicial.tarea.descripcion}`
      + (c.fallo ? `\n\nSe pausaría sin llamar a ningún modelo. ${c.fallo}` : c.texto)
      + (c.aviso ? `\n\nAviso: ${c.aviso}` : ''));
  }
  const cobertura = o.tasks ? null : coberturaDelProyecto(cwd, estado);
  if (cobertura) {
    partes.push(...cobertura.avisos.map((a) => `Aviso: ${a}`));
    if (cobertura.problemas.length > 0) partes.push(textoCobertura(cobertura));
  }
  return { ok: true, texto: limpio(partes.join('\n')) };
}
