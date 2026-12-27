#!/usr/bin/env node
// @ts-check
/**
 * medir-primer-verde.mjs — cuánto pasó hasta el primer verde de un proyecto, según sus registros locales (J-14).
 *
 *   node scripts/medir-primer-verde.mjs [--cwd <proyecto>] [--desde <fecha y hora ISO>]
 *
 * Solo lee `.sdd/events.jsonl` y `.sdd/motor/<sesión>/gasto.jsonl`: no ejecuta nada, no llama a ningún modelo y no envía
 * nada. «Verde» es la primera ejecución de pruebas del ciclo verificado que terminó con código 0 (`ciclo:ejecucion`).
 *
 * Salida: 0 medido · 1 sin medir (no hay ningún verde registrado) · 2 uso incorrecto.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { release, type } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USO = `Uso: node scripts/medir-primer-verde.mjs [--cwd <proyecto>] [--desde <fecha y hora ISO, p. ej. 2026-01-10T09:00:00Z>]

Sin --desde se mide desde el primer registro que dejó Fragua en el proyecto.`;

/** Líneas JSON de un archivo; si no existe o una línea está a medias, se ignora. @param {string} ruta @returns {any[]} */
function lineas(ruta) {
  let texto = '';
  try { texto = readFileSync(ruta, 'utf8'); } catch { return []; }
  return texto.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
}

/** @param {string} cwd */
function consumo(cwd) {
  const motor = join(cwd, '.sdd', 'motor');
  let sesiones = [];
  try { sesiones = readdirSync(motor, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return []; }
  return sesiones.flatMap((s) => lineas(join(motor, s, 'gasto.jsonl')));
}

/** @param {number} ms */
function duracion(ms) {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return [h > 0 ? `${h} h` : '', h > 0 || m > 0 ? `${m} min` : '', `${total % 60} s`].filter(Boolean).join(' ');
}

/** @param {string[]} argv @returns {{ codigo: number, texto: string }} */
export function medirPrimerVerde(argv) {
  let cwd = process.cwd();
  /** @type {string|undefined} */
  let desde;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { codigo: 0, texto: USO };
    const v = argv[i + 1];
    if ((a === '--cwd' || a === '--desde') && v && !v.startsWith('--')) {
      if (a === '--cwd') cwd = v; else desde = v;
      i++;
    } else return { codigo: 2, texto: `Opción desconocida o sin valor: ${a}\n\n${USO}` };
  }
  if (desde !== undefined && (!/^\d{4}-\d{2}-\d{2}T/.test(desde) || Number.isNaN(Date.parse(desde)))) {
    return { codigo: 2, texto: `--desde no es una fecha y hora ISO: ${desde}\n\n${USO}` };
  }
  cwd = resolve(cwd);

  const eventos = lineas(join(cwd, '.sdd', 'events.jsonl')).filter((e) => !Number.isNaN(Date.parse(e?.ts)));
  const verde = eventos.find((e) => e.type === 'ciclo:ejecucion' && e.payload?.categoria === 'pass' && e.payload?.exitCode === 0);
  if (!verde) {
    return { codigo: 1, texto: 'Tiempo hasta el primer verde: sin medir (este proyecto no tiene registrada ninguna ejecución de pruebas del ciclo con código 0).' };
  }
  const inicio = desde ?? eventos[0].ts;
  const ms = Date.parse(verde.ts) - Date.parse(inicio);
  if (ms < 0) return { codigo: 2, texto: `--desde (${inicio}) es posterior al primer verde (${verde.ts}).` };

  const gasto = consumo(cwd);
  const sinConsumo = gasto.length > 0 && gasto.every((g) => !g.inputTokens && !g.outputTokens);
  const texto = [
    `Tiempo hasta el primer verde: ${duracion(ms)}`,
    `Desde: ${inicio} (${desde ? 'el momento que indicaste' : 'primer registro de Fragua en el proyecto'})`,
    `Primer verde: ${verde.ts}`,
    `Sistema: ${type()} ${release()} · Node ${process.version} (el de este equipo, al medir)`,
    desde ? 'Incluye lo que haya pasado desde el momento que indicaste.' : 'No incluye lo anterior al primer registro: instalar, leer las guías, escribir y aprobar la especificación.',
    ...(sinConsumo ? ['Aviso: no hay consumo de modelo anotado; puede ser el proveedor de pruebas. No la presentes como tiempo con un modelo.'] : []),
    'Es un solo proyecto, no una media. El registro no está firmado línea a línea: quien tenga el proyecto puede editarlo.',
  ].join('\n');
  return { codigo: 0, texto };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = medirPrimerVerde(process.argv.slice(2));
  console.log(r.texto);
  process.exitCode = r.codigo;
}
