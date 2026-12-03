#!/usr/bin/env node
// @ts-check
/**
 * generar-anfitriones.mjs — Genera lo que Claude Code lee, desde la fuente neutral:
 *  - `anfitriones/claude/agents/*.md` desde `agents/*.md` (spec 2026-12-01-independencia-del-anfitrion, R003; decisión D3);
 *  - `anfitriones/claude/commands/*.md` desde `commands/*.md`, con los marcadores neutrales resueltos a la sintaxis del plugin
 *    de Claude Code (spec 2026-12-03-enrutador-de-anfitriones, CA-003-08: Claude Code es un adaptador más).
 * Mismo patrón que generar-skills.mjs.
 *
 *   node scripts/generar-anfitriones.mjs              escribe los artefactos (corre antes de empaquetar)
 *   node scripts/generar-anfitriones.mjs --verificar  no escribe; sale 1 si lo que hay en disco diverge byte a byte o si alguna
 *                                                     variante por perfil no supera la validación (CA-005-01, CA-005-02)
 *
 * Fuente única: agents/ y commands/. Lo generado no se edita a mano. Los demás anfitriones se generan al instalar.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARPETA_CLAUDE, generarClaude } from '../core/instalacion/generar-anfitrion.js';
import { PERFILES } from '../core/enrutador/perfiles.js';
import { varianteDeComando } from '../core/enrutador/variantes.js';
import { validarVariantes } from './fuentes-enrutador.mjs';
import { leerOpcionesDeGenerador } from './opciones-generador.mjs';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** Carpeta, relativa a la raíz del paquete, de los comandos generados para Claude Code (la lee `.claude-plugin/plugin.json`). */
export const CARPETA_COMANDOS_CLAUDE = 'anfitriones/claude/commands';
const CARPETAS_GENERADAS = [CARPETA_CLAUDE, CARPETA_COMANDOS_CLAUDE];

/**
 * Todo lo que se genera: ruta relativa → contenido.
 * @param {string} [raiz]
 * @returns {{ archivos: Map<string, string>, avisos: Record<string, string[]> }}
 */
export function calcular(raiz = RAIZ) {
  const dir = join(raiz, 'agents');
  const fuentes = readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    .map((f) => ({ archivo: f.slice(0, -3), texto: readFileSync(join(dir, f), 'utf8') }));
  const { archivos, avisos } = generarClaude(fuentes);
  const dirComandos = join(raiz, 'commands');
  const comandos = readdirSync(dirComandos).filter((f) => f.endsWith('.md')).sort().map((f) => f.slice(0, -3));
  for (const nombre of comandos) {
    const v = varianteDeComando(nombre, readFileSync(join(dirComandos, `${nombre}.md`), 'utf8'), PERFILES.claude, { comandos, modo: 'plugin' });
    if (!v) throw new Error('el perfil de Claude Code debe tener comandos propios (comandos.formato md)');
    archivos.set(`${CARPETA_COMANDOS_CLAUDE}/${v.ruta.slice(v.ruta.lastIndexOf('/') + 1)}`, v.contenido);
    if (v.avisos.length) avisos[`commands/${nombre}`] = v.avisos;
  }
  return { archivos, avisos };
}

/**
 * Diferencias entre lo generado en memoria y lo que hay en disco.
 * @param {string} [raiz]
 * @returns {string[]}
 */
export function divergencias(raiz = RAIZ) {
  const { archivos } = calcular(raiz);
  const dif = [];
  for (const [ruta, contenido] of archivos) {
    const abs = join(raiz, ruta);
    if (!existsSync(abs)) dif.push(`falta ${ruta}`);
    else if (readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') !== contenido.replace(/\r\n/g, '\n')) dif.push(`${ruta} difiere de la fuente`);
  }
  for (const carpeta of CARPETAS_GENERADAS) {
    const destino = join(raiz, carpeta);
    if (!existsSync(destino)) continue;
    for (const f of readdirSync(destino)) if (!archivos.has(`${carpeta}/${f}`)) dif.push(`${carpeta}/${f} no corresponde a ninguna fuente`);
  }
  return dif;
}

function main() {
  const { verificar } = leerOpcionesDeGenerador('generar-anfitriones.mjs');
  const { archivos, avisos } = calcular();
  for (const [a, lista] of Object.entries(avisos)) for (const l of lista) console.error(`AVISO ${a}: ${l}`);
  const n = (/** @type {string} */ c) => [...archivos.keys()].filter((r) => r.startsWith(`${c}/`)).length;
  if (verificar) {
    const dif = divergencias();
    for (const d of dif) console.error(`DIVERGE ${d}`);
    if (dif.length) { console.error('Ejecuta: node scripts/generar-anfitriones.mjs'); process.exit(1); }
    const matriz = validarVariantes(RAIZ);
    for (const e of matriz.errores) console.error(`VARIANTE ${e}`);
    if (matriz.errores.length) { console.error(`${matriz.errores.length} error(es) en las variantes por perfil`); process.exit(1); }
    console.log(`${n(CARPETA_CLAUDE)} agentes y ${n(CARPETA_COMANDOS_CLAUDE)} comandos de Claude Code al día en anfitriones/claude/; ${matriz.total} variantes por perfil válidas (${matriz.avisos} avisos)`);
    return;
  }
  for (const carpeta of CARPETAS_GENERADAS) {
    rmSync(join(RAIZ, carpeta), { recursive: true, force: true });
    mkdirSync(join(RAIZ, carpeta), { recursive: true });
  }
  for (const [ruta, contenido] of archivos) writeFileSync(join(RAIZ, ruta), contenido);
  console.log(`${n(CARPETA_CLAUDE)} agentes y ${n(CARPETA_COMANDOS_CLAUDE)} comandos de Claude Code generados en anfitriones/claude/`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
