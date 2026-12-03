// @ts-check
/**
 * orden-fragua.js — ¿Se encuentra la orden `fragua`, quién la llama y cómo se ejecuta sin instalar nada global?
 * (spec 2026-12-04-la-orden-fragua-disponible, brecha C-07; ADR-56 en propuesta). Solo lee el disco: no ejecuta nada.
 */

import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

/**
 * ¿Hay una orden `fragua` en alguna carpeta del PATH? En Windows valen `fragua.cmd`, `fragua.exe`, `fragua.ps1` (los que crea
 * npm o trae el complemento) y `fragua`; en el resto, `fragua` a secas.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function fraguaEnPath(env = process.env) {
  const ruta = env.PATH ?? env.Path ?? '';
  const nombres = process.platform === 'win32' ? ['fragua.cmd', 'fragua.exe', 'fragua.ps1', 'fragua'] : ['fragua'];
  for (const dir of ruta.split(process.platform === 'win32' ? ';' : ':')) {
    if (!dir) continue;
    for (const n of nombres) if (existsSync(join(dir, n))) return true;
  }
  return false;
}

/** @param {string} p */
const real = (p) => { const r = realpathSync(p); return process.platform === 'win32' ? r.toLowerCase() : r; };

/**
 * Ruta relativa con la que se puede lanzar Fragua desde el proyecto, SOLO si lo que se está ejecutando es el paquete
 * instalado en su `node_modules`. Un `node_modules/fragua` que sea otra cosa no se devuelve: declarar como servidor un
 * programa del proyecto que la persona no está ejecutando sería ejecutar código ajeno.
 * @param {string} proyecto @param {string} paquete  carpeta del paquete en ejecución
 * @returns {string|null}
 */
export function lanzadorDelProyecto(proyecto, paquete) {
  try {
    return real(join(proyecto, 'node_modules', 'fragua')) === real(paquete) ? 'node_modules/fragua/cli/index.js' : null;
  } catch { return null; }
}

/** @typedef {import('../enrutador/perfiles.js').Perfil} Perfil */

/** Una orden de la CLI escrita por su nombre en un texto instalado. */
const LLAMADA = /(?<![\w./-])fragua (?:run|resume|aprobar|verificar|comprobar-sitio|config|status|step|state|validate|adr|ruta-paquete|mcp|doctor|ui|logs|init|update|export|import|guardian|memoria|indice|esquema|integraciones|api|probar-modelo|mantenimiento|reset)\b/;

/** @param {string} dir @returns {string[]} */
function archivos(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivos(join(dir, e.name)) : e.isFile() ? [join(dir, e.name)] : []));
  } catch { return []; }
}

/**
 * Cuántas órdenes y skills instaladas en el proyecto llaman a `fragua` por su nombre.
 * @param {string} proyecto @param {readonly Perfil[]} perfiles
 */
export function textosQueLlaman(proyecto, perfiles) {
  const vistos = new Set();
  for (const p of perfiles) {
    const de = (/** @type {string|null} */ r) => (r ? archivos(join(proyecto, ...r.split('/'))) : []);
    for (const f of [...de(p.comandos.carpeta).filter((x) => /\.(md|toml)$/.test(x)), ...de(p.skills.proyecto).filter((x) => x.endsWith('SKILL.md'))]) {
      if (vistos.has(f)) continue;
      try { if (LLAMADA.test(readFileSync(f, 'utf8'))) vistos.add(f); } catch { /* ilegible: no se cuenta */ }
    }
  }
  return vistos.size;
}

/**
 * Archivos del proyecto que declaran el servidor MCP «fragua» llamando a la orden por su nombre.
 * @param {string} proyecto @param {readonly Perfil[]} perfiles
 * @returns {string[]}
 */
export function mcpQueLlaman(proyecto, perfiles) {
  const r = new Set();
  for (const p of perfiles) {
    if (!p.mcp) continue;
    let texto;
    try { texto = readFileSync(join(proyecto, ...p.mcp.archivo.split('/')), 'utf8').replace(/^﻿/, ''); } catch { continue; }
    if (p.mcp.formato === 'toml') {
      if (/^\[mcp_servers\.fragua\]\s*$(?:\r?\n(?!\[)[^\r\n]*)*?\r?\ncommand\s*=\s*"fragua"/m.test(texto)) r.add(p.mcp.archivo);
    } else {
      try { if (JSON.parse(texto)?.[p.mcp.raiz]?.fragua?.command === 'fragua') r.add(p.mcp.archivo); } catch { /* ilegible: lo dice otro apartado */ }
    }
  }
  return [...r];
}

/**
 * Qué pasa y qué hacer cuando la orden no se encuentra, en lenguaje llano. null: no se encuentra pero nada instalado la llama.
 * @param {{ proyecto: string, paquete: string, perfiles: readonly Perfil[] }} e
 * @returns {{ que: string, hacer: string } | null}
 */
export function diagnosticoSinOrden(e) {
  const textos = textosQueLlaman(e.proyecto, e.perfiles);
  const mcp = mcpQueLlaman(e.proyecto, e.perfiles);
  if (!textos && !mcp.length) return null;
  const que = 'La orden «fragua» no se encuentra: ninguna carpeta de tu PATH (donde la terminal busca programas) la tiene. '
    + `${textos} órdenes y skills instaladas la llaman por ese nombre y fallarán${mcp.length ? `; tampoco arrancará el servidor MCP declarado en ${mcp.join(', ')}` : ''}.`;
  const paquete = e.paquete.replaceAll('\\', '/');
  const hacer = existsSync(join(e.proyecto, 'node_modules', 'fragua', 'package.json'))
    ? 'este proyecto ya tiene Fragua instalada solo para él: usa «npx --no-install fragua» donde veas «fragua» (pídeselo así a tu herramienta). Para el servidor MCP: npx --no-install fragua init --con-mcp'
    : `sin instalar nada global, dentro del proyecto: npm install --save-dev "${paquete}" y usa «npx --no-install fragua» donde veas «fragua»; o escribe node "${paquete}/cli/index.js" en su lugar. `
      + `Si la quieres para todo tu usuario: npm install -g "${paquete}". El paquete aún no está publicado en npm: por eso se instala desde esa carpeta.`;
  return { que, hacer: `${hacer} (El guardián no la necesita.)` };
}
