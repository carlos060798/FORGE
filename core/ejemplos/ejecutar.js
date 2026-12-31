// @ts-check
/**
 * ejemplos/ejecutar.js — Ejecuta los ejemplos en el aislamiento que se le da y juzga fuera lo que dieron
 *
 * Lo usan `fragua comprobar`/`verificar` (./comprobar.js) y el motor (./motor.js). El código solo se ejecuta con `runner.test`, el mismo
 * ejecutor que las pruebas: sin red, sobre una copia y con sus límites.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { redactar } from '../ciclo/redactar.js';
import { clonar } from '../puertas/ejecutar.js';
import { leerPaquete } from '../sandbox/manifiestos.js';
import { crearCopia } from '../sandbox/staging.js';
import { leerConductor, prepararConductor, TIEMPO_POR_EJEMPLO_MS } from './conductor.js';
import { enTexto, iguales, textoDePrograma } from './formato.js';

/** @typedef {import('./formato.js').Ejemplo} Ejemplo */
/** @typedef {import('./conductor.js').Dado} Dado */
/** @typedef {'cumple'|'no_cumple'|'sin_resultado'} Estado */
/** @typedef {{ estado: Estado, obtenido: string|null, motivo: string|null }} Juicio  `obtenido`: lo que dio, si dio algo */

const SALIDA_MAX = 16 * 1024 * 1024;

/** Un minuto de margen para arrancar, más lo que puedan tardar todos. @param {number} n */
export const segundosPara = (n) => Math.ceil(n * TIEMPO_POR_EJEMPLO_MS / 1000) + 60;

/** @param {string|null} lenguaje  el del proyecto @returns {'node'|'python'|null} */
const interpreteDelProyecto = (lenguaje) => (lenguaje === 'javascript' || lenguaje === 'typescript' ? 'node' : lenguaje === 'python' ? 'python' : null);

/**
 * @param {{ cwd: string, ejemplos: Ejemplo[], runner: any, lenguaje: string|null, temporal?: string, preparar?: (copia: string) => string|null }} o
 *   `preparar`: cambia la copia antes de ejecutar (para dejar el código de antes) y devuelve por qué no pudo, o null
 * @returns {Promise<{ dados: Dado[], infra: string|null }>}  `infra`: falló el aislamiento, no el código
 */
export async function ejecutarEjemplos({ cwd, ejemplos, runner, lenguaje, temporal, preparar }) {
  /** @type {Dado[]} */
  const dados = ejemplos.map(() => ({ tipo: 'nada', motivo: 'este proyecto no se prueba en el lenguaje de ese archivo' }));
  const suyo = interpreteDelProyecto(lenguaje);
  const indices = ejemplos.map((_, i) => i).filter((i) => ejemplos[i].interprete === suyo);
  if (indices.length === 0) return { dados, infra: null };
  const todos = (/** @type {string} */ motivo) => { for (const i of indices) dados[i] = { tipo: 'nada', motivo }; };
  const madre = fs.mkdtempSync(path.join(temporal ?? os.tmpdir(), 'forge-ejemplos-'));
  try {
    const copia = path.join(madre, 'copia');
    crearCopia(cwd, copia, { privada: true });
    const fallo = preparar?.(copia) ?? null;
    if (fallo) { todos(fallo); return { dados, infra: null }; }
    const azar = randomBytes(12).toString('hex');
    const p = leerPaquete(cwd);
    const c = prepararConductor(indices.map((i) => ejemplos[i]), { carpeta: `fragua-ejemplos-${azar.slice(0, 12)}`, marca: `fragua-${azar}`, tsx: Boolean(p.dependencies?.tsx ?? p.devDependencies?.tsx) });
    for (const a of c.archivos) { fs.mkdirSync(path.dirname(path.join(copia, a.ruta)), { recursive: true }); fs.writeFileSync(path.join(copia, a.ruta), a.contenido, { flag: 'wx' }); }
    // Con un plazo para toda la comprobación (`conPlazo`), esta tanda también lo respeta
    const s = typeof runner.conComando === 'function' ? runner.conComando(c.comando)
      : clonar(runner, c.comando, 'ejemplos', Math.max(segundosPara(indices.length) * 1000, Number(runner.o?.timeoutMs) || 0), SALIDA_MAX, '');
    s.o.salidaMaxBytes = SALIDA_MAX;
    const r = await s.test(copia);
    if (Array.isArray(runner.copiasSinBorrar) && Array.isArray(s.copiasSinBorrar)) runner.copiasSinBorrar.push(...s.copiasSinBorrar);
    if (r.infraError) return { dados, infra: redactar(String(r.stderr ?? '').trim().split('\n').pop() || 'el entorno de ejecución falló') };
    if (r.timedOut) todos('la ejecución superó el tiempo máximo');
    else leerConductor(String(r.stdout ?? ''), `fragua-${azar}`, indices.length).forEach((d, k) => { dados[indices[k]] = d; });
    return { dados, infra: null };
  } finally {
    try { fs.rmSync(madre, { recursive: true, force: true }); } catch { /* se barre con el temporal */ }
  }
}

/** ¿Dio lo acordado? Lo que no se pudo ejecutar o leer nunca cumple. @param {Ejemplo} e @param {Dado} d @returns {Juicio} */
export function juzgar(e, d) {
  if (d.tipo === 'nada') return { estado: 'sin_resultado', obtenido: null, motivo: redactar(d.motivo) };
  if (d.tipo === 'error') return { estado: 'no_cumple', obtenido: null, motivo: redactar(`falló con «${d.motivo}»`) };
  if (d.tipo === 'valor') {
    if (e.funcion === null) return { estado: 'sin_resultado', obtenido: null, motivo: 'su resultado no se entiende' };
    return iguales(d.valor, e.salida, e.margen) ? { estado: 'cumple', obtenido: null, motivo: null } : { estado: 'no_cumple', obtenido: redactar(enTexto(d.valor)), motivo: null };
  }
  if (e.funcion !== null) return { estado: 'sin_resultado', obtenido: null, motivo: 'su resultado no se entiende' };
  const salida = textoDePrograma(d.salida);
  if (salida === textoDePrograma(String(e.salida)) && d.codigo === e.fin) return { estado: 'cumple', obtenido: null, motivo: null };
  return { estado: 'no_cumple', obtenido: redactar(`${enTexto(salida)}${d.codigo === e.fin ? '' : `, con el código ${d.codigo}`}`), motivo: null };
}
