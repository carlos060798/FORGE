// @ts-check
/**
 * cierre.js — Al cerrar un cambio queda archivado lo que se decidió y lo que salió (E3-10)
 *
 * Un archivo por cierre en `.sdd/historial/<especificación>/`: la especificación y la revisión de sus documentos, quién
 * la firmó, la evidencia en que se apoyó (ninguna si el cierre fue forzado), la evidencia de revisiones anteriores, las
 * decisiones anotadas y cómo acabó cada tarea. Es un registro para leer: ninguna puerta decide nada con él. No copia
 * nombres ni correos: este archivo puede acabar en el control de versiones; quién firmó está en la línea del registro
 * de aprobaciones que cita (`registro`).
 */

import { join } from 'node:path';
import { leerRegistro } from '../aprobaciones-identidad.js';
import { crearDirectorio, escribirArchivo } from '../escritura-segura.js';
import { EventLog } from '../event-log.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { constanciaDe, constanciasHistoricas, especificacionVigente, revisionVigente } from './constancias.js';

const DECISION = /forzad|decision|revision|aprob/i;

/** Sin la identidad de nadie ni sellos. @param {any} datos */
const sinIdentidad = (datos) => {
  if (!datos || typeof datos !== 'object') return datos;
  const { quien: _quien, firma: _firma, ...resto } = datos;
  return resto;
};

/**
 * @param {string} cwd @param {Record<string, any>} estado
 * @param {{ forzado: boolean, evidencia: Record<string, any>|null }} o
 * @returns {string|null}  ruta relativa del archivo escrito; null si no hay especificación que archivar
 */
export function archivarCambio(cwd, estado, o) {
  const especificacion = especificacionVigente(cwd, estado);
  if (!especificacion) return null;
  // El identificador puede ser la ruta de un borrador: como nombre de carpeta, sin separadores
  const nombre = String(especificacion.id).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[.-]+/, '') || 'sin-nombre';
  const log = new EventLog(join(cwd, '.sdd'));
  const eventos = eventosDelCiclo(log.readAll(), estado);
  // Las etapas se anotan en su propio registro (`fragua step`): de ahí salen los avances forzados
  const desde = typeof estado.ciclo_desde === 'string' ? estado.ciclo_desde : '';
  const deEtapas = new EventLog(join(cwd, '.sdd', 'observabilidad')).readAll().filter((e) => String(e.ts) >= desde);
  const firma = leerRegistro(cwd).registros.filter((r) => r.tipo === 'spec' && r.id === especificacion.id).at(-1) ?? null;
  const cuando = new Date().toISOString();
  const cambio = {
    version: 1, cuando, forzado: o.forzado, especificacion, revision: revisionVigente(cwd, estado),
    firma: firma ? { registro: firma.hmac, cuando: firma.cuando, sha256: firma.sha256, cubre: firma.ejecucion?.firma ?? null } : null,
    evidencia: o.evidencia, rojo: constanciaDe(cwd, 'rojo').constancia, evidenciaHistorica: constanciasHistoricas(cwd),
    decisiones: [...deEtapas, ...eventos].filter((e) => DECISION.test(String(e.type))).map((e) => ({ tipo: e.type, cuando: e.ts, datos: sinIdentidad(e.payload) })),
    resultados: Object.fromEntries(log.replayTaskStates(eventos)),
  };
  const rel = `.sdd/historial/${nombre}/${cuando.replace(/[:.]/g, '-')}.json`;
  crearDirectorio(cwd, join(cwd, '.sdd', 'historial', nombre));
  escribirArchivo(cwd, join(cwd, rel), `${JSON.stringify(cambio, null, 2)}\n`);
  return rel;
}
