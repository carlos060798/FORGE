/**
 * libro-clasico.js — Libro de costos del motor clásico, con su gasto guardado (spec tope-duro-comun)
 *
 * El motor clásico (`--motor clasico`) no tiene un estado de ciclo donde guardar el gasto; este
 * módulo da al orquestador el MISMO libro común del ciclo (`LibroDeSesion`) con el tope de la misma
 * fuente (FRAGUA_BUDGET_USD del usuario; el proyecto solo puede bajarlo; 2,00 USD por defecto) y lo
 * guarda en `.sdd/gasto-clasico.json` tras cada llamada, para que `fragua resume` parta de lo gastado.
 *
 * El archivo vive dentro del proyecto, que puede ser ajeno: va sellado con la clave del usuario
 * (core/ciclo/sello.js) y el tope NUNCA se lee de él (solo lo gastado y lo ampliado). Un archivo sin
 * sello válido se ignora y se empieza de cero, como el estado del ciclo.
 */

import fs from 'node:fs';
import path from 'node:path';
import { leerConfigCiclo } from './ciclo/config.js';
import { sellar, selloValido } from './ciclo/sello.js';
import { LibroDeSesion } from './libro-costos.js';

const ARCHIVO = 'gasto-clasico.json';
const CAMPOS = ['gastado_usd', 'llamadas', 'tokens_in', 'tokens_out', 'extra_usd'];

/** @param {string} cwd */
export const archivoGastoClasico = (cwd) => path.join(cwd, '.sdd', ARCHIVO);

/**
 * Lo gastado guardado, o null si no hay, está dañado o no lleva un sello válido.
 * @param {string} cwd
 */
function leerGuardado(cwd) {
  try {
    const { sello, ...datos } = JSON.parse(fs.readFileSync(archivoGastoClasico(cwd), 'utf8'));
    if (!selloValido({ gasto: datos }, sello)) return null;
    for (const c of CAMPOS) if (!(typeof datos[c] === 'number' && Number.isFinite(datos[c]) && datos[c] >= 0)) return null;
    return datos;
  } catch {
    return null;
  }
}

/** Escritura atómica (temporal + rename). Un fallo al guardar no detiene la sesión, pero se dice. */
function guardar(cwd, datos, aviso) {
  try {
    const destino = archivoGastoClasico(cwd);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    const temporal = `${destino}.${process.pid}.tmp`;
    fs.writeFileSync(temporal, JSON.stringify({ ...datos, sello: sellar({ gasto: datos }) }, null, 2), 'utf8');
    fs.renameSync(temporal, destino);
  } catch (e) {
    aviso(`[Fragua] No se pudo guardar el gasto del motor clásico (${e instanceof Error ? e.message : e}): un \`fragua resume\` no lo verá.`);
  }
}

/**
 * Abre el libro del motor clásico.
 * @param {string} cwd
 * @param {{ nueva: boolean, presupuestoExtra?: number, config?: ReturnType<typeof leerConfigCiclo>, aviso?: (m: string) => void }} opciones
 *   `nueva`: true en `fragua run` (gasto a cero); false en `fragua resume` (parte de lo guardado).
 *   `presupuestoExtra`: `--presupuesto-extra` al reanudar; se suma al tope con la misma función de ampliar del ciclo.
 * @returns {LibroDeSesion}
 */
export function abrirLibroClasico(cwd, opciones) {
  const config = opciones.config ?? leerConfigCiclo(cwd, { motor: 'clasico' });
  const aviso = opciones.aviso ?? ((m) => console.warn(m));
  const previo = opciones.nueva ? null : leerGuardado(cwd);
  const extraPrevio = previo?.extra_usd ?? 0;
  const topeBase = config.presupuesto.tope_usd;

  const libro = new LibroDeSesion({
    tope_usd: topeBase,
    umbral_degradacion_usd: config.presupuesto.umbral_degradacion_usd,
    precios: config.precios,
    inicial: previo ? { gastado_usd: previo.gastado_usd, llamadas: previo.llamadas, tokens_in: previo.tokens_in, tokens_out: previo.tokens_out } : undefined,
    alCambiar: (p) => guardar(cwd, { gastado_usd: p.gastado_usd, llamadas: p.llamadas, tokens_in: p.tokens_in, tokens_out: p.tokens_out, extra_usd: Math.max(0, p.tope_usd - topeBase) }, aviso),
  });
  const extra = extraPrevio + (Number.isFinite(opciones.presupuestoExtra) ? Math.max(0, /** @type {number} */ (opciones.presupuestoExtra)) : 0);
  if (extra > 0) libro.ampliar(extra);
  else if (opciones.nueva) guardar(cwd, { gastado_usd: 0, llamadas: 0, tokens_in: 0, tokens_out: 0, extra_usd: 0 }, aviso);
  return libro;
}
