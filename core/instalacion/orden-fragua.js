// @ts-check
/**
 * orden-fragua.js — ¿Se encuentra la orden `fragua`, quién la llama y cómo se ejecuta sin instalar nada global?
 * (spec 2026-12-04-la-orden-fragua-disponible, brecha C-07; ADR-56). Solo lee el disco: no ejecuta nada.
 */

import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { delimiter, isAbsolute, join, resolve } from 'node:path';
import { valorEnRaiz } from './mcp-anfitrion.js';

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
      // `command` es un texto o, donde la herramienta lo pide así, una lista que empieza por la orden
      try { if ([valorEnRaiz(JSON.parse(texto), p.mcp.raiz)?.fragua?.command].flat()[0] === 'fragua') r.add(p.mcp.archivo); } catch { /* ilegible: lo dice otro apartado */ }
    }
  }
  return [...r];
}

/**
 * Qué pasa y qué hacer cuando la orden no se encuentra, en lenguaje llano. null: no se encuentra pero nada instalado la llama.
 * @param {{ proyecto: string, paquete: string, perfiles: readonly Perfil[] }} e
 * @returns {{ que: string, hacer: string, llano: { que: string, hacer: string } } | null} `llano`: lo mismo para quien no programa
 */
export function diagnosticoSinOrden(e) {
  const textos = textosQueLlaman(e.proyecto, e.perfiles);
  const mcp = mcpQueLlaman(e.proyecto, e.perfiles);
  if (!textos && !mcp.length) return null;
  const que = 'La orden «fragua» no se encuentra: ninguna carpeta de tu PATH (donde la terminal busca programas) la tiene. '
    + `${textos} órdenes y skills instaladas la llaman por ese nombre y fallarán${mcp.length ? `; tampoco arrancará el servidor MCP declarado en ${mcp.join(', ')}` : ''}.`;
  const paquete = e.paquete.replaceAll('\\', '/');
  const enElProyecto = existsSync(join(e.proyecto, 'node_modules', 'fragua', 'package.json'));
  const hacer = enElProyecto
    ? 'este proyecto ya tiene Fragua instalada solo para él: usa «npx --no-install fragua» donde veas «fragua» (pídeselo así a tu herramienta). Para el servidor MCP: npx --no-install fragua init --con-mcp'
    : `sin instalar nada global, dentro del proyecto: npm install --save-dev "${paquete}" y usa «npx --no-install fragua» donde veas «fragua»; o escribe node "${paquete}/cli/index.js" en su lugar. `
      + `Si la quieres para todo tu usuario: npm install -g "${paquete}". Eso instala desde la carpeta del paquete; desde el registro es «npm install -g fragua@beta».`;
  const llano = {
    que: 'Tu terminal no encuentra la orden «fragua»: ni tú ni el asistente podréis usarla así.',
    hacer: enElProyecto ? 'escribe «npx --no-install fragua» donde veas «fragua», y díselo a tu asistente.' : `instálala con npm install -g "${paquete}" y abre otra terminal.`,
  };
  return { que, hacer: `${hacer} (El guardián no la necesita.)`, llano };
}

/**
 * ¿Dónde se resuelve una orden? Con ruta, esa ruta (relativa al proyecto); sin ella, la primera carpeta del PATH que la tenga. En
 * Windows se prueban las extensiones de `PATHEXT` (`.cmd`, `.exe`...): sin ellas `npm` no se encontraría. Solo mira el disco.
 * @param {string} orden @param {string} proyecto @param {{ env?: Record<string, string|undefined>, plataforma?: string }} [o]
 * @returns {string|null}
 */
export function resolverOrden(orden, proyecto, { env = process.env, plataforma = process.platform } = {}) {
  const win = plataforma === 'win32';
  const extensiones = win ? [...String(env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean).map((x) => x.toLowerCase()), ''] : [''];
  const candidatos = (/** @type {string} */ base) => extensiones.map((x) => base + x);
  const existe = (/** @type {string} */ p) => { try { return existsSync(p); } catch { return false; } };
  if (/[\\/]/.test(orden) || isAbsolute(orden)) return candidatos(resolve(proyecto, orden)).find(existe) ?? null;
  const ruta = String(env.PATH ?? env.Path ?? '');
  for (const dir of ruta.split(win ? ';' : delimiter)) {
    if (!dir) continue;
    const hallado = candidatos(join(dir, orden)).find(existe);
    if (hallado) return hallado;
  }
  return null;
}

/**
 * El servidor MCP «fragua» declarado en cada herramienta del proyecto y si la orden con que se lanza se resuelve (spec
 * 2026-12-06-mensajes-de-configuracion-claros, CA-001-05). Si lanza `node <archivo.js>`, el archivo también tiene que existir.
 * Solo lee: no ejecuta nada.
 * @param {string} proyecto @param {readonly Perfil[]} perfiles @param {{ env?: Record<string, string|undefined>, plataforma?: string }} [o]
 * @returns {{ archivo: string, orden: string, resuelve: boolean, como: string|null }[]}
 */
export function servidoresMcpDeFragua(proyecto, perfiles, o = {}) {
  /** @type {{ archivo: string, orden: string, args: string[], resuelve: boolean, como: string|null }[]} */
  const salida = [];
  for (const p of perfiles) {
    if (!p.mcp) continue;
    let texto;
    try { texto = readFileSync(join(proyecto, ...p.mcp.archivo.split('/')), 'utf8').replace(/^\uFEFF/, ''); } catch { continue; }
    /** @type {string[]} */ let partes = [];
    if (p.mcp.formato === 'toml') {
      const bloque = /^\[mcp_servers\.fragua\]\s*$((?:\r?\n(?!\[)[^\r\n]*)*)/m.exec(texto)?.[1] ?? '';
      const orden = /^\s*command\s*=\s*"([^"]*)"/m.exec(bloque)?.[1];
      const args = /^\s*args\s*=\s*\[([^\]]*)\]/m.exec(bloque)?.[1];
      if (orden) partes = [orden, ...[...(args ?? '').matchAll(/"([^"]*)"/g)].map((m) => m[1])];
    } else {
      try {
        const s = valorEnRaiz(JSON.parse(texto), p.mcp.raiz)?.fragua;
        partes = [s?.command, ...(Array.isArray(s?.args) ? s.args : [])].flat().filter((/** @type {any} */ x) => typeof x === 'string');
      } catch { /* ilegible: lo dice otro apartado */ }
    }
    if (partes.length === 0 || salida.some((x) => x.archivo === p.mcp?.archivo)) continue;
    const como = resolverOrden(partes[0], proyecto, o);
    const guion = partes.slice(1).find((x) => /\.[cm]?js$/.test(x));
    const guionExiste = guion === undefined || existsSync(resolve(proyecto, guion));
    salida.push({ archivo: p.mcp.archivo, orden: partes[0], args: partes.slice(1), resuelve: como !== null && guionExiste, como: como !== null && guionExiste ? como : null });
  }
  return salida;
}
