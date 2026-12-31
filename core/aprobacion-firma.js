// @ts-check
/**
 * aprobacion-firma.js — Lo que cubre la firma única además de la especificación, las tareas y la configuración (E3-07)
 *
 * Plan, constitución, decisión de tecnología (E4-03), archivos de diseño (D2-06, D2-B8), proveedor de modelos, tope de gasto
 * y aislamiento. Va dentro
 * de la huella de la aprobación (`ejecucion.firma`), es decir, bajo el mismo sello que el resto. Una aprobación sin ese
 * campo es anterior a la firma única: se sigue leyendo y se comporta como antes.
 *
 * LÍMITE. No entran la dirección del servidor del proveedor fijada por variables de entorno, ni el presupuesto extra que
 * se concede al reanudar una tarea pausada (`--presupuesto-extra`), ni los recursos que el diseño cargue de fuera de las
 * rutas listadas aquí.
 */

import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { leerTextoDeConfig } from './config-proyecto.js';
import { huellaDeArchivo, huellaDeTecnologia, huellasDeDiseno } from './aprobacion-documentos.js';
import { exigeAislamiento, leerConfigCiclo, leerSeccion } from './ciclo/config.js';
import { leerConfigLlm, proveedorPorCredenciales, sanearConfigDelProyecto } from './llm-providers/index.js';
import { topesConcedidos } from './llm-providers/permiso-suscripcion.js';
import { MAX_LLAMADAS_SUSCRIPCION, MAX_TOKENS_SUSCRIPCION, TOPE_LLAMADAS_SUSCRIPCION, TOPE_TOKENS_SUSCRIPCION } from './libro-costos.js';
import { leerVariable } from './entorno.js';
import { leerModoDeYaml } from './modos/lector.js';
import { resolverModo } from './modos/resolver.js';
import { specActiva } from './tareas.js';

export { huellaDeDocumentos } from './aprobacion-documentos.js';

export const VERSION_FIRMA = 1;

/**
 * @typedef {Object} Firma
 * @property {number} version
 * @property {string|null} plan              huella de plan.md de la especificación activa
 * @property {string|null} constitucion
 * @property {string} [tecnologia]          huella de decision-tecnica.yaml; sin archivo, el campo no está
 * @property {Record<string, string>} diseno  ruta → huella
 * @property {string|null} proveedor
 * @property {{ usd: number|null, llamadas?: number, tokens?: number }} tope
 * @property {{ requerido: boolean, runtime: string, modo: string }|null} aislamiento
 */

const ALIAS = /** @type {Record<string, string>} */ ({ claude: 'anthropic', gpt: 'openai', codex: 'openai', azure: 'openai', 'github-models': 'openai', cursor: 'openai', local: 'ollama', deepseek: 'ollama', llama: 'ollama', google: 'gemini', test: 'stub' });

/** El proveedor que atendería la construcción, con los alias reducidos a su nombre. @param {string} cwd @param {NodeJS.ProcessEnv} env */
function proveedorVigente(cwd, env) {
  try {
    const dado = leerVariable('LLM_PROVIDER', env) || sanearConfigDelProyecto(leerConfigLlm(cwd), env, () => {}).provider || proveedorPorCredenciales(env);
    if (!dado || String(dado).trim() === '') return null;
    const nombre = String(dado).trim().toLowerCase();
    return ALIAS[nombre] ?? nombre.replace(/\/\/[^/@]*@/, '//');
  } catch {
    return null;
  }
}

/** @param {string} cwd @param {string|null} proveedor @param {NodeJS.ProcessEnv} env @returns {Firma['tope']} */
function topeVigente(cwd, proveedor, env) {
  /** @type {Firma['tope']} */ let tope = { usd: null };
  try { tope = { usd: leerConfigCiclo(cwd).presupuesto.tope_usd }; } catch { /* configuración que no se entiende: queda sin tope legible */ }
  if (proveedor?.startsWith('suscripcion-')) {
    const concedidos = topesConcedidos(cwd, env);
    const vale = (/** @type {'llamadas'|'tokens'} */ que, /** @type {string} */ variable, /** @type {number} */ porDefecto, /** @type {number} */ maximo) => {
      const base = Math.min(concedidos?.[que] ?? porDefecto, maximo);
      const texto = leerVariable(variable, env);
      return texto !== undefined && /^\d+$/.test(texto) ? Math.min(Number(texto), base) : base;
    };
    tope.llamadas = vale('llamadas', 'BUDGET_CALLS', TOPE_LLAMADAS_SUSCRIPCION, MAX_LLAMADAS_SUSCRIPCION);
    tope.tokens = vale('tokens', 'BUDGET_TOKENS', TOPE_TOKENS_SUSCRIPCION, MAX_TOKENS_SUSCRIPCION);
  }
  return tope;
}

/** @param {string} cwd @returns {Firma['aislamiento']} */
function aislamientoVigente(cwd) {
  try {
    const yaml = leerTextoDeConfig(cwd);
    const sandbox = leerSeccion(yaml, 'sandbox');
    const modo = leerModoDeYaml(yaml);
    return {
      requerido: exigeAislamiento(sandbox), runtime: String(sandbox.runtime ?? ''),
      modo: String(resolverModo({ riesgo: modo.riesgo, datos: modo.datos, proyecto: {} }).exigencias.aislamiento),
    };
  } catch {
    return null;
  }
}

/**
 * @param {string} cwd @param {Record<string, any>} estado @param {NodeJS.ProcessEnv} [env]
 * @returns {Firma}
 */
export function leerFirma(cwd, estado, env = process.env) {
  const spec = specActiva(estado);
  const proveedor = proveedorVigente(cwd, env);
  const tecnologia = huellaDeTecnologia(cwd, estado);
  return {
    ...(tecnologia ? { tecnologia } : {}),
    version: VERSION_FIRMA,
    plan: spec ? huellaDeArchivo(join(cwd, '.sdd', 'especificaciones', String(spec), 'plan.md')) : null,
    constitucion: huellaDeArchivo(join(cwd, '.sdd', 'memoria', 'constitucion.md')),
    diseno: huellasDeDiseno(cwd),
    proveedor,
    tope: topeVigente(cwd, proveedor, env),
    aislamiento: aislamientoVigente(cwd),
  };
}

/** @param {unknown} a @param {unknown} b @param {'o'|'a'} genero @returns {string|null} */
function cambio(a, b, genero) {
  if ((a ?? null) === (b ?? null)) return null;
  return (a ?? null) === null ? `nuev${genero}` : (b ?? null) === null ? `quitad${genero}` : `cambiad${genero}`;
}

const sinControles = (/** @type {unknown} */ t) => String(t ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 120);

/** @param {Firma['tope']|undefined} t */
export function textoDeTope(t) {
  if (!t || typeof t.usd !== 'number') return 'ilegible';
  return `${t.usd.toFixed(2)} USD${t.llamadas === undefined ? '' : `, ${t.llamadas} llamadas y ${t.tokens} tokens al día de tu plan`}`;
}

/**
 * Qué difiere entre lo firmado y lo que hay. `soloDocumentos`: plan, constitución y diseño (para cerrar).
 * @param {Firma} firmada @param {Firma} actual @param {{ soloDocumentos?: boolean }} [o]
 * @returns {string[]}
 */
export function diferenciasDeFirma(firmada, actual, o = {}) {
  if (firmada?.version !== VERSION_FIRMA) return ['el formato de lo firmado no es el de esta versión'];
  /** @type {string[]} */ const r = [];
  const plan = cambio(firmada.plan, actual.plan, 'o');
  if (plan) r.push(`el plan (${plan})`);
  const constitucion = cambio(firmada.constitucion, actual.constitucion, 'a');
  if (constitucion) r.push(`la constitución (${constitucion})`);
  const tecnologia = cambio(firmada.tecnologia, actual.tecnologia, 'a');
  if (tecnologia) r.push(`la decisión de tecnología (${tecnologia})`);
  for (const rel of [...new Set([...Object.keys(firmada.diseno ?? {}), ...Object.keys(actual.diseno)])].sort()) {
    const d = cambio(firmada.diseno?.[rel], actual.diseno[rel], 'o');
    if (d) r.push(`el archivo de diseño ${sinControles(rel)} (${d})`);
  }
  if (o.soloDocumentos) return r;
  if (firmada.proveedor !== actual.proveedor) r.push(`el proveedor de modelos (firmaste «${sinControles(firmada.proveedor ?? 'ninguno')}», ahora «${sinControles(actual.proveedor ?? 'ninguno')}»)`);
  if (textoDeTope(firmada.tope) !== textoDeTope(actual.tope)) r.push(`el tope de gasto (firmaste ${textoDeTope(firmada.tope)}, ahora ${textoDeTope(actual.tope)})`);
  if (JSON.stringify(firmada.aislamiento ?? null) !== JSON.stringify(actual.aislamiento)) r.push('el aislamiento exigido (cambiado)');
  return r;
}

/** Las líneas que la persona lee antes de teclear el código. @param {Firma} f @returns {string[]} */
export function resumenDeFirma(f) {
  const diseno = Object.keys(f.diseno);
  const aislado = f.aislamiento;
  return [
    f.plan ? '  Plan: plan.md de la especificación activa' : '  Plan: todavía no hay; cuando exista tendrás que volver a firmar',
    f.constitucion ? '  Constitución: .sdd/memoria/constitucion.md' : '  Constitución: no hay',
    ...(f.tecnologia ? ['  Decisión de tecnología: decision-tecnica.yaml de la especificación activa'] : []),
    diseno.length > 0 ? `  Diseño: ${diseno.length} archivo(s): ${diseno.slice(0, 12).map(sinControles).join(', ')}${diseno.length > 12 ? '…' : ''}` : '  Diseño: ningún archivo',
    f.proveedor ? `  Proveedor de modelos: ${sinControles(f.proveedor)}` : '  Proveedor de modelos: ninguno fijado; fija llm.provider antes de firmar o al construir tendrás que volver a firmar',
    `  Tope de gasto: ${textoDeTope(f.tope)}`,
    aislado ? `  Aislamiento: ${aislado.requerido ? 'obligatorio (sandbox.requerido)' : 'el que diga pruebas_en'}; mecanismo ${sinControles(aislado.runtime || 'por defecto')}; modo ${sinControles(aislado.modo)}` : '  Aislamiento: ilegible',
  ];
}
