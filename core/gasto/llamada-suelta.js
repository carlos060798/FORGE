// @ts-check
/**
 * llamada-suelta.js — Una llamada a un modelo hecha fuera de una tarea (la prueba de `fragua doctor`), con el mismo tope que todas
 * (spec 2026-12-29-gasto-antes-y-con-tope, P11)
 *
 * Va contra el libro de la sesión en curso; sin sesión, contra uno propio del proyecto (`.sdd/motor/diagnostico`). No llama:
 * dice si se puede, aparta el coste y deja anotar lo gastado.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { leerConfigCiclo } from '../ciclo/config.js';
import { LibroDeGasto } from '../ciclo/diario.js';
import { dirMotorBase, sesionActual } from '../ciclo/index.js';
import { libroSobreGasto } from '../libro-costos.js';
import { esRecuentoValido } from '../precio-llamada.js';
import { costeMaximo, Reservas } from './reservas.js';

/**
 * @param {string} cwd
 * @param {{ proveedor: string, modelo: string, entrada: number, maxSalida: number, etiqueta: string }} o  `entrada`: tokens estimados
 * @returns {{ ok: false, motivo: string } | { ok: true, terminar: (r?: { inputTokens?: number, outputTokens?: number }) => { estimado: boolean } }}
 *   `terminar` hay que llamarlo siempre: con la respuesta, o sin nada si falló (se anota lo máximo: pudo cobrarse)
 */
export function abrirLlamadaSuelta(cwd, { proveedor, modelo, entrada, maxSalida, etiqueta }) {
  // Sin `.sdd/` no hay proyecto: ni libro ni tope que aplicar
  if (!existsSync(join(cwd, '.sdd'))) return { ok: true, terminar: () => ({ estimado: false }) };
  const config = leerConfigCiclo(cwd);
  const dir = join(dirMotorBase(cwd), sesionActual(cwd)?.runId ?? 'diagnostico');
  const gasto = new LibroDeGasto(dir);
  const libro = libroSobreGasto(gasto, { tope_usd: config.presupuesto.tope_usd, precios: config.precios, etiqueta });
  const { gastado_usd, tope_usd } = libro.presupuesto;
  const agotado = `el tope de gasto (${tope_usd.toFixed(2)} USD) está agotado o no deja sitio para ella: van ${gastado_usd.toFixed(2)} USD`;
  if (!libro.puedeLlamar()) return { ok: false, motivo: agotado };
  const reserva = new Reservas(dir).apartar({ usd: costeMaximo({ proveedor, modelo }, entrada, { precios: config.precios, maxSalida }), tope: tope_usd, gastado: () => gasto.total().usd });
  if (reserva.ok === false) return { ok: false, motivo: agotado };
  return {
    ok: true,
    terminar: (r) => {
      try {
        const informado = esRecuentoValido(r?.inputTokens) && esRecuentoValido(r?.outputTokens);
        libro.registrar({ proveedor, modelo, inputTokens: informado ? r?.inputTokens : entrada, outputTokens: informado ? r?.outputTokens : maxSalida });
        return { estimado: !informado };
      } finally {
        reserva.soltar();
      }
    },
  };
}
