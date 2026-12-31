// @ts-check
/**
 * vigente/cierres.js — Qué cierres cuentan: con evidencia, firmados y con el mismo texto que se firmó
 *
 * Lee `.sdd/historial/` (core/evidencia/cierre.js). El registro de firmas es de cada persona y no viaja con el proyecto: donde está,
 * se comprueba con él que la firma que cita el cierre existe y es de ese texto; donde no (otra persona, integración continua), se
 * dice que no se pudo comprobar. Con registro, un cierre cuya firma no consta en él queda fuera. LÍMITE: sin registro, allí, quien pueda escribir en `.sdd/historial/` puede inventar un cierre. Se ve en la revisión.
 */

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { leerRegistro, sha256De } from '../aprobaciones-registro.js';
import { leerArchivo } from '../escritura-segura.js';
import { existeEstado } from '../estado-usuario.js';

const MAX = { maxBytes: 8 * 1024 * 1024 };

/** @typedef {{ spec: string, motivo: string }} Fuera */
/**
 * @typedef {Object} Leido
 * @property {import('./componer.js').Cierre[]} cierres
 * @property {Fuera[]} fuera  lo que no se incorpora, y por qué
 * @property {Fuera[]} avisos  lo que se incorpora con un matiz
 * @property {{ comprobadas: number, total: number }} firmas
 */

/** @param {string} dir @param {'dir'|'archivo'} que */
function nombres(dir, que) {
  try { return readdirSync(dir, { withFileTypes: true }).filter((e) => (que === 'dir' ? e.isDirectory() : e.isFile() && e.name.endsWith('.json'))).map((e) => e.name).sort(); } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return [];
    throw new Error(`No se puede leer ${dir}: ${e instanceof Error ? e.message : e}`);
  }
}

/** El spec.md de ahora; null si no está. @param {string} cwd @param {string} spec */
export function textoDeSpec(cwd, spec) {
  if (/[\\/\0]|^\.\.?$/.test(spec) || spec === '') return null;
  try { return leerArchivo(cwd, join(cwd, '.sdd', 'especificaciones', spec, 'spec.md'), MAX); } catch { return null; }
}

/** El texto con esa huella, contando que git puede cambiar los finales de línea. @param {string|null} t @param {string} sha */
function conHuella(t, sha) {
  if (t === null) return null;
  const lf = t.replace(/\r\n/g, '\n');
  return [t, lf, lf.replace(/\n/g, '\r\n')].find((x) => sha256De(x) === sha) ?? null;
}

/**
 * @param {string} cwd @param {Record<string, string|undefined>} [env]
 * @returns {Leido}
 * @throws si un cierre o el registro de firmas no se puede leer: sin él no se sabe qué rige
 */
export function leerCierres(cwd, env = process.env) {
  const base = join(cwd, '.sdd', 'historial');
  const registro = leerRegistro(cwd, env);
  const comprobable = registro.existe && existeEstado(cwd, env);
  if (comprobable && registro.errores.length > 0) throw new Error(`El registro de aprobaciones no es íntegro (${registro.errores[0]}): no se sabe qué está firmado.`);
  /** @type {Leido} */ const r = { cierres: [], fuera: [], avisos: [], firmas: { comprobadas: 0, total: 0 } };
  /** @type {Map<string, string>} */ const ultimaHuella = new Map();
  /** @type {Set<string>} */ const vistas = new Set();
  for (const carpeta of nombres(base, 'dir')) {
    for (const archivo of nombres(join(base, carpeta), 'archivo')) {
      const rel = `.sdd/historial/${carpeta}/${archivo}`;
      let c;
      try { c = JSON.parse(leerArchivo(cwd, join(base, carpeta, archivo), MAX) ?? 'null'); } catch { c = null; }
      const spec = c?.especificacion?.id;
      if (typeof spec !== 'string' || typeof c.cuando !== 'string') throw new Error(`No se puede leer el cierre ${rel}: sin él no se sabe qué rige. Recupéralo de tu control de versiones.`);
      vistas.add(spec);
      const no = (/** @type {string} */ motivo) => { r.fuera.push({ spec, motivo: `${motivo} (${rel})` }); };
      if (c.forzado !== false || !c.evidencia) { no('se cerró a la fuerza, sin evidencia'); continue; }
      if (!c.firma) { no('se cerró sin firma'); continue; }
      const sha = String(c.especificacion.sha256);
      if (c.firma.sha256 !== sha) { no('el texto cerrado no es el que se firmó'); continue; }
      const documento = conHuella(typeof c.documento === 'string' ? c.documento : null, sha) ?? conHuella(textoDeSpec(cwd, spec), sha);
      if (documento === null) { no(typeof c.documento === 'string' ? 'el texto guardado en el cierre no coincide con su huella' : 'la cerró una versión anterior de Fragua, que no guardaba el texto, y el documento ha cambiado'); continue; }
      const firma = comprobable ? registro.registros.find((x) => x.hmac === c.firma.registro) : undefined;
      // Con el registro delante, una firma que no consta es una firma que nadie hizo aquí: no rige hasta que se aclare
      if (comprobable && !firma) { no('la firma que cita no consta en el registro de este equipo'); continue; }
      if (firma && (firma.tipo !== 'spec' || firma.id !== spec || firma.sha256 !== sha)) { no('la firma que cita es de otro texto'); continue; }
      r.firmas.total++;
      if (firma) r.firmas.comprobadas++;
      r.cierres.push({ spec, cuando: c.cuando, documento });
      if (c.cuando >= (r.cierres.filter((x) => x.spec === spec).map((x) => x.cuando).sort().at(-1) ?? '')) ultimaHuella.set(spec, sha);
    }
  }
  for (const [spec, sha] of ultimaHuella) {
    const ahora = textoDeSpec(cwd, spec);
    if (ahora !== null && conHuella(ahora, sha) === null) r.avisos.push({ spec, motivo: 'cambió después de cerrarse: rige lo que se cerró, no lo que dice ahora' });
  }
  for (const spec of nombres(join(cwd, '.sdd', 'especificaciones'), 'dir')) if (!vistas.has(spec) && textoDeSpec(cwd, spec) !== null) r.fuera.push({ spec, motivo: 'no está cerrada' });
  return r;
}
