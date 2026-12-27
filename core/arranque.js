// @ts-check
/**
 * arranque.js — Lo que detiene `fragua run` y `fragua resume` antes de entrar al ciclo, sin llamar a ningún modelo.
 *
 *   DIS-CRITERIO-SIN-BOCETO (D2-06) · un criterio `[pantalla]` de la especificación activa no cita un boceto que exista
 *   TEC-DECISION-CHOCA (E4-03)      · la tecnología decidida no es la del manifiesto que hay en la carpeta
 *   TEC-DECISION-ILEGIBLE (E4-03)   · hay decision-tecnica.yaml y no se entiende
 *
 * Solo lee. Lo que no se puede leer no se juzga aquí: el ciclo ya se detiene ante un estado o una especificación ilegibles.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { specDeEstado } from './aprobaciones-identidad.js';
import { choqueConManifiesto, leerDecision } from './decision-tecnica.js';
import { comprobarTrazabilidad } from './diseno/trazabilidad.js';
import { leerEstadoDeRuta } from './state-store.js';

/** @typedef {{ codigo: string, texto: string }} Parada */

const leer = (/** @type {string} */ r) => { try { return readFileSync(r, 'utf8'); } catch { return null; } };

/** @param {string} cwd @returns {Parada[]} */
function paradasDeDiseno(cwd) {
  let spec;
  try { spec = leer(specDeEstado(cwd, leerEstadoDeRuta(join(cwd, '.sdd', 'estado.json'))).ruta); } catch { return []; }
  if (spec === null) return [];
  const carpeta = join(cwd, '.sdd', 'diseno', 'pantallas');
  /** @type {string[]} */ let nombres = [];
  try { nombres = readdirSync(carpeta).filter((n) => /\.html?$/i.test(n)); } catch { /* sin bocetos */ }
  // Solo se mira si el boceto existe: su contenido lo juzga `aprobar spec`
  const { hallazgos } = comprobarTrazabilidad({ specs: { 'spec.md': spec }, pantallas: Object.fromEntries(nombres.map((n) => [n, ''])) });
  return hallazgos.filter((h) => h.codigo === 'DIS-CRITERIO-SIN-BOCETO').map((h) => ({ codigo: h.codigo, texto: h.detalle }));
}

/** @param {string} cwd @returns {Parada[]} */
function paradasDeTecnologia(cwd) {
  let decision;
  try { decision = leerDecision(cwd); } catch (e) { return [{ codigo: 'TEC-DECISION-ILEGIBLE', texto: /** @type {Error} */ (e).message }]; }
  if (decision === null) return [];
  const sobra = choqueConManifiesto(cwd, decision);
  if (sobra === null) return [];
  return [{ codigo: 'TEC-DECISION-CHOCA', texto: `${decision.ruta} dice ${decision.lenguaje} y el proyecto tiene ${sobra} y ningún manifiesto de ${decision.lenguaje}. Corrige la decisión o añade el manifiesto, y vuelve a firmar.` }];
}

/** @param {string} cwd @returns {Parada[]} */
export function comprobarArranque(cwd) {
  return [...paradasDeTecnologia(cwd), ...paradasDeDiseno(cwd)];
}

/**
 * Lo que se imprime. `null`: se puede arrancar.
 * @param {string} cwd
 */
export function textoDeArranque(cwd) {
  const paradas = comprobarArranque(cwd);
  if (paradas.length === 0) return null;
  const visibles = paradas.slice(0, 10).map((p) => `  ${p.codigo}: ${p.texto.replace(/[\p{Cc}\p{Cf}]/gu, ' ')}`);
  return `No se construye nada; no se llamó a ningún modelo.\n${visibles.join('\n')}${paradas.length > 10 ? `\n  … y ${paradas.length - 10} más` : ''}`;
}
