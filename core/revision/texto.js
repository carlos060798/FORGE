// @ts-check
/**
 * revision/texto.js — Cómo se le cuenta a una persona el resultado de la revisión (ADR-74)
 *
 * Es una lectura consultiva (garantía G0): nunca se llama aprobación ni se dice que el cambio sea seguro.
 */

/** Códigos de causa de una revisión o de uno de sus pasos. */
export const MOTIVOS_DE_REVISION = Object.freeze({
  tope_revision: 'no cabe en el tope de gasto de la revisión (revision.tope_usd)',
  tope_sesion: 'se alcanzó el tope de gasto de la sesión',
  proveedor: 'el proveedor de modelos falló',
  salida_invalida: 'la respuesta no cumplió el formato pedido',
  cobertura_parcial: 'parte del cambio no se envió al revisor',
  sin_cambios: 'sin cambios que revisar',
});

/** @param {string|undefined} m */
const causa = (m) => /** @type {Record<string, string>} */ (MOTIVOS_DE_REVISION)[String(m)] ?? String(m ?? 'sin dato');

/** @param {{ paso: string, estado: string, motivo?: string, total: number }} p */
function resumenDePaso(p) {
  const hallazgos = p.total === 0 ? 'sin hallazgos' : `${p.total} hallazgo${p.total === 1 ? '' : 's'}`;
  if (p.estado !== 'completa') return `${p.paso}: incompleta, ${causa(p.motivo)}${p.total > 0 ? ` (${hallazgos})` : ''}`;
  return `${p.paso}: ${p.motivo === 'sin_cambios' ? causa(p.motivo) : hallazgos}`;
}

/** Detalle de la pausa de `modo: exigir`. @param {any} r  estado.revisionAutomatica */
export function detalleDeRevisionIncompleta(r) {
  const malos = (r?.pasos ?? []).filter((/** @type {any} */ p) => p.estado !== 'completa');
  const que = malos.length > 0 ? malos.map(resumenDePaso).join('; ') : causa(r?.motivo);
  const motivos = new Set([r?.motivo, ...malos.map((/** @type {any} */ p) => p.motivo)]);
  const antes = motivos.has('tope_revision') ? ' Sube revision.tope_usd antes de continuar.'
    : motivos.has('tope_sesion') ? ' Al continuar, amplía el gasto con --presupuesto-extra.'
      : motivos.has('cobertura_parcial') ? ' Continuar dará lo mismo salvo que subas revision.max_bytes o cambies los archivos.' : '';
  return `${que}.${antes} «continuar» repite solo la revisión; «aceptar» da la tarea por buena sin ella.`;
}

/** Resumen de una línea para `fragua status`. Vacío si la tarea no tiene revisión. @param {any} r */
export function textoDeRevision(r) {
  if (!r) return '';
  const total = (r.pasos ?? []).reduce((/** @type {number} */ n, /** @type {any} */ p) => n + (p.total ?? 0), 0);
  return ` · revisión automática: ${r.estado}${r.estado === 'completa' ? ` (${total} hallazgo${total === 1 ? '' : 's'}, consultiva)` : ` (${causa(r.motivo)})`}`;
}

/** Bloque que `run` y `resume` imprimen por cada tarea revisada. @param {string} taskId @param {any} r @returns {string[]} */
export function lineasDeRevision(taskId, r) {
  if (!r) return [];
  const lineas = [`Revisión automática (consultiva, de un modelo; no sustituye la de una persona) · ${taskId}: ${r.estado} · $${Number(r.gastado_usd ?? 0).toFixed(4)}`];
  for (const p of r.pasos ?? []) {
    lineas.push(`  ${resumenDePaso(p)}`);
    for (const h of p.hallazgos ?? []) lineas.push(`    [${h.severidad}] ${h.archivo}:${h.linea} ${h.regla}: ${h.mensaje}`);
    if (p.total > (p.hallazgos ?? []).length) lineas.push(`    (${p.total - p.hallazgos.length} más fuera del tope revision.max_hallazgos)`);
    const d = p.descartados;
    if (d && d.formato + d.fuera_del_cambio > 0) lineas.push(`    descartados: ${d.formato} con formato no válido, ${d.fuera_del_cambio} sobre líneas que no se enviaron`);
  }
  if ((r.omitidos ?? []).length > 0) lineas.push(`  No enviados al revisor: ${r.omitidos.map((/** @type {any} */ o) => `${o.ruta} (${o.motivo})`).join(', ')}`);
  return lineas;
}
