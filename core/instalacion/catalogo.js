// @ts-check
/**
 * catalogo.js — Tabla de retirada del catálogo y cifras sacadas del disco (E6-02, J-07).
 *
 * Retirar aquí es **esconder**: el alias sigue en el paquete y sigue funcionando (quien lo tiene instalado no pierde nada y
 * `update` lo refresca), pero no entra en la instalación por defecto ni en la ayuda corta. Borrar espera a la versión mayor.
 * Lo que ya se borró está en retirados.js.
 */

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * `sustituto.archivo`: nombre del comando, agente o skill del mismo tipo que lo reemplaza, o null si es una orden de terminal.
 * @type {ReadonlyArray<{ tipo: 'comando'|'agente'|'skill', nombre: string, sustituto: { archivo: string|null, texto: string } }>}
 */
export const ALIAS_RETIRADOS = Object.freeze([
  { tipo: 'comando', nombre: 'compact', sustituto: { archivo: 'sdd.comprimir', texto: '/sdd.comprimir aplicar' } },
  { tipo: 'comando', nombre: 'sdd.optimizar', sustituto: { archivo: 'sdd.comprimir', texto: '/sdd.comprimir' } },
  { tipo: 'comando', nombre: 'sdd.modo', sustituto: { archivo: null, texto: 'fragua config set ruta guiado|tecnico' } },
  { tipo: 'agente', nombre: 'product-designer', sustituto: { archivo: 'disenador-de-producto', texto: 'disenador-de-producto' } },
  { tipo: 'skill', nombre: 'critica-diseno', sustituto: { archivo: 'critica-con-ojo-externo', texto: 'critica-con-ojo-externo' } },
  { tipo: 'skill', nombre: 'elegir-direccion', sustituto: { archivo: 'direccion-de-arte', texto: 'direccion-de-arte' } },
  { tipo: 'skill', nombre: 'deploy-vercel', sustituto: { archivo: 'vercel-deploy', texto: 'vercel-deploy' } },
]);

const PAQUETE = fileURLToPath(new URL('../../', import.meta.url));

/**
 * Cuántos comandos, agentes y skills hay en el paquete, contados en disco, y cuántos son alias retirados.
 * @param {string} [raiz] carpeta del paquete
 */
export function cifrasDelCatalogo(raiz = PAQUETE) {
  const md = (/** @type {string} */ c) => readdirSync(join(raiz, c)).filter((f) => f.endsWith('.md')).length;
  const skills = readdirSync(join(raiz, 'skills'), { withFileTypes: true })
    .filter((e) => (e.isDirectory() ? existsSync(join(raiz, 'skills', e.name, 'SKILL.md')) : e.name.endsWith('.md'))).length;
  const cifra = (/** @type {string} */ tipo, /** @type {number} */ total) => {
    const retirados = ALIAS_RETIRADOS.filter((a) => a.tipo === tipo).length;
    return { total, retirados, vigentes: total - retirados };
  };
  return { comandos: cifra('comando', md('commands')), agentes: cifra('agente', md('agents')), skills: cifra('skill', skills) };
}
