/**
 * herramientas-estado.js — La herramienta MCP `estado` (E2-07): dónde está el cambio y el siguiente paso.
 *
 * Devuelve el mismo objeto que `fragua status --json` y el panel (core/estado-local.js). Solo lee: no hay, ni debe
 * haber, una herramienta que apruebe ni que avance de etapa; eso lo hace la persona en su terminal.
 */

import * as path from 'path';
import * as fs from 'fs';
import { estadoCambio } from '../estado-local.js';
import { esquemaDeSalida } from './esquemas.js';

/**
 * @param {{ cwd: string, env?: Record<string, string|undefined> }} opciones
 * @returns {import('./protocolo.js').Herramienta}
 */
export function crearHerramientaEstado(opciones) {
  let cwd = path.resolve(opciones.cwd);
  try { cwd = fs.realpathSync(cwd); } catch { /* sin proyecto: lo dirá el objeto */ }
  return {
    name: 'estado',
    description:
      'Solo lectura: en qué paso de cinco está el cambio, si la especificación tiene una aprobación firmada vigente, la última comprobación '
      + 'registrada y un único siguiente paso, con quién lo da. No aprueba, no avanza de etapa y no ejecuta nada. '
      + 'Si el siguiente paso es de la persona (siguiente.actor = "persona"), díselo y no lo hagas tú.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    outputSchema: esquemaDeSalida('estado-cambio'),
    async ejecutar() {
      const objeto = await estadoCambio(cwd, { env: opciones.env });
      return { texto: JSON.stringify(objeto), estructurado: objeto };
    },
  };
}
