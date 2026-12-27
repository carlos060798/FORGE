#!/usr/bin/env node
// @ts-check
/**
 * compatibilidad-anfitriones.mjs — la tabla de compatibilidad por herramienta, generada (E2-14).
 *
 * Dos fuentes y ninguna escrita a mano: los casos del guardián que se ejecutan ahora en un proyecto desechable
 * (`init` y los eventos de `fragua guardian probar`; es simulación, la herramienta no interviene) y los registros de
 * sesión real de docs/uso-real/ (una fila «| Anfitrión | <clave> |»). Sin registro, la herramienta es experimental.
 *
 *   node scripts/compatibilidad-anfitriones.mjs               reescribe el bloque de docs/SOPORTE-POR-HERRAMIENTA.md
 *   node scripts/compatibilidad-anfitriones.mjs --verificar   solo compara
 *
 * Salida: 0 al día · 1 distinto o un caso falla · 2 uso incorrecto.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLAVES_HERRAMIENTA, perfilDe } from '../core/enrutador/perfiles.js';
import { ANFITRIONES_PROBABLES, probarAnfitrion } from '../core/instalacion/prueba-guardian.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DOCUMENTO = 'docs/SOPORTE-POR-HERRAMIENTA.md';
const INICIO = '<!-- compatibilidad:inicio -->';
const FIN = '<!-- compatibilidad:fin -->';

/** @typedef {{ bien: number, total: number }} Casos */

/** Instala cada herramienta con guardián probable en una carpeta temporal y le envía los casos. @returns {Promise<Record<string, Casos>>} */
export async function ejecutarCasos() {
  const casos = Object.fromEntries(CLAVES_HERRAMIENTA.map((c) => [c, { bien: 0, total: 0 }]));
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-compat-')));
  const antes = Object.fromEntries(['FRAGUA_HOME', 'FORGE_HOME'].map((k) => [k, process.env[k]]));
  try {
    const casa = join(base, 'usuario');
    mkdirSync(casa);
    Object.assign(process.env, { FRAGUA_HOME: casa, FORGE_HOME: casa });
    for (const a of ANFITRIONES_PROBABLES) {
      const proyecto = join(base, a);
      mkdirSync(proyecto);
      spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'init', '--integracion', a], {
        cwd: proyecto, env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_LLM_PROVIDER: 'stub' }, encoding: 'utf8', timeout: 300_000, windowsHide: true,
      });
      const r = await probarAnfitrion(a, proyecto);
      casos[a] = { bien: r.casos.filter((c) => c.ok).length, total: r.casos.length };
    }
  } finally {
    for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    rmSync(base, { recursive: true, force: true });
  }
  return casos;
}

/** @param {string} raiz @returns {Record<string, string[]>} por clave de herramienta, sus registros de sesión real */
export function sesionesReales(raiz) {
  const carpeta = join(raiz, 'docs', 'uso-real');
  /** @type {Record<string, string[]>} */
  const sesiones = {};
  for (const nombre of existsSync(carpeta) ? readdirSync(carpeta).sort() : []) {
    if (!nombre.endsWith('.md') || nombre === 'PLANTILLA.md') continue;
    for (const m of readFileSync(join(carpeta, nombre), 'utf8').matchAll(/^\| Anfitrión \| `?([a-z-]+)`? \|/gm)) {
      if (CLAVES_HERRAMIENTA.includes(m[1])) (sesiones[m[1]] ??= []).push(`docs/uso-real/${nombre}`);
    }
  }
  return sesiones;
}

/** @param {Record<string, Casos>} casos @param {Record<string, string[]>} sesiones */
export function tabla(casos, sesiones) {
  const filas = CLAVES_HERRAMIENTA.map((c) => {
    const k = casos[c];
    const probado = k.total ? `${k.bien} de ${k.total}` : 'Ninguno ejecutado';
    const real = sesiones[c]?.map((r) => `[${r.split('/').pop()}](${r.slice('docs/'.length)})`).join(', ');
    return `| \`${c}\` | ${perfilDe(c)?.nombre} | ${probado} | ${real ?? 'Ninguna'} | ${real ? 'Con sesión real registrada' : 'Experimental'} |`;
  });
  return ['| Clave | Herramienta | Casos del guardián en simulación | Sesión real registrada | Estado |', '|---|---|---|---|---|', ...filas].join('\n');
}

/** @param {string} texto documento con las marcas */
export function bloqueDe(texto) {
  const i = texto.indexOf(INICIO);
  const j = texto.indexOf(FIN);
  return i < 0 || j < i ? '' : texto.slice(i + INICIO.length, j).trim();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--verificar')) {
    console.error('Uso: node scripts/compatibilidad-anfitriones.mjs [--verificar]');
    process.exitCode = 2;
  } else {
    const casos = await ejecutarCasos();
    const malos = ANFITRIONES_PROBABLES.filter((a) => casos[a].total === 0 || casos[a].bien !== casos[a].total);
    const ruta = join(RAIZ, DOCUMENTO);
    const crudo = readFileSync(ruta, 'utf8');
    const texto = crudo.replace(/\r\n/g, '\n');
    const nueva = tabla(casos, sesionesReales(RAIZ));
    if (malos.length > 0) { console.error(`Casos que fallan: ${malos.join(', ')}`); process.exitCode = 1; }
    else if (bloqueDe(texto) === nueva) console.log(`${DOCUMENTO} al día.`);
    else if (args.length === 1 || !texto.includes(INICIO) || !texto.includes(FIN)) { console.error(`${DOCUMENTO} no está al día.`); process.exitCode = 1; }
    else {
      const salida = `${texto.slice(0, texto.indexOf(INICIO) + INICIO.length)}\n${nueva}\n${texto.slice(texto.indexOf(FIN))}`;
      writeFileSync(ruta, crudo.includes('\r\n') ? salida.replace(/\n/g, '\r\n') : salida);
      console.log(`${DOCUMENTO} actualizado.`);
    }
  }
}
