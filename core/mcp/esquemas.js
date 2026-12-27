/**
 * esquemas.js — Los esquemas del contrato que las herramientas MCP anuncian como `outputSchema` (E2-07).
 *
 * Se leen de docs/contrato/ DEL PAQUETE (va en `files` de package.json), nunca del proyecto: un repositorio ajeno no
 * puede cambiar lo que el cliente cree que va a recibir.
 */

import * as fs from 'fs';

/** @param {'resultado-verificar'|'estado-cambio'} nombre @returns {Record<string, any>} */
export const esquemaDeSalida = (nombre) => JSON.parse(fs.readFileSync(new URL(`../../docs/contrato/${nombre}.schema.json`, import.meta.url), 'utf8'));
