// @ts-check
/**
 * modos/puerta.js — Comprobación del modo ANTES de ejecutar nada (spec 2026-11-27-modos-de-riesgo-y-persona).
 *
 * `fragua run` y `fragua resume` (core/engine-cli.js) la llaman antes de crear estado o llamar a un modelo:
 *   1. `modo:` ilegible, valor fuera de lista o persona en el repo  → CONFIGURACION (5)
 *   2. disparador (declarado o detectado) que exige mvp con riesgo < mvp → RIESGO_NO_DECLARADO (6)
 *   3. riesgo menor que el último registrado sin aprobación firmada  → BAJADA_SIN_APROBAR (7)
 * Subir es libre (CA-005-05). La decisión es por estado y códigos, nunca por texto.
 *
 * Con `registrar` (solo la ejecución real) se guarda el modo como último registrado en el estado del usuario.
 */

import { CODIGOS_SALIDA_MODO, MARCAS, NOMBRES_RIESGO, rangoRiesgo } from './tabla.js';
import { ErrorModo } from './lector.js';
import { leerModoDelProyecto } from './proyecto.js';
import { resolverModo } from './resolver.js';
import { detectarDisparadores } from './detectores.js';
import { leerEstadoDeModo, guardarEstadoDeModo, leerPersona } from './estado.js';
import { buscarAprobacionDeBajada } from './bajada-registrada.js';

/**
 * @typedef {{ ok: true, salida: 0, riesgo: string, riesgoEfectivo: string, persona: string, marcas: string[], avisos: string[],
 *   rebajado: import('./estado.js').Rebajado|null, disparadores: { dato: string, fuente: string, detalle: string }[], noSoportado: boolean }
 *   | { ok: false, salida: number, codigo: string, mensaje: string, marcas: string[], avisos: string[] }} ComprobacionDeModo
 */

/**
 * @param {string} cwd
 * @param {{ env?: Record<string, string|undefined>, registrar?: boolean }} [o]
 * @returns {ComprobacionDeModo}
 */
export function comprobarModo(cwd, o = {}) {
  const env = o.env ?? process.env;
  let modo;
  try { modo = leerModoDelProyecto(cwd); } catch (e) {
    if (e instanceof ErrorModo) return { ok: false, salida: e.salida, codigo: e.codigo, mensaje: e.message, marcas: [], avisos: [] };
    throw e;
  }
  const disparadores = detectarDisparadores(cwd);
  const r = resolverModo({ riesgo: modo.riesgo, datos: modo.datos }, disparadores);
  /** @type {string[]} */ const marcas = [];
  if (r.riesgo === 'prototipo') marcas.push(MARCAS.prototipo);
  if (r.noSoportado) marcas.push(MARCAS.noSoportado);

  if (r.riesgoNoDeclarado.length > 0) {
    const lista = r.riesgoNoDeclarado.map((d) => `${d.dato} (${d.fuente}${d.detalle ? `: ${d.detalle}` : ''})`).join(', ');
    return {
      ok: false, salida: CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO, codigo: 'riesgo_no_declarado', marcas, avisos: [],
      mensaje: `Riesgo no declarado: el proyecto está en modo «${r.riesgo}» (${NOMBRES_RIESGO[r.riesgo].es}) y hay señales de ${lista}. `
        + 'Con datos de personas, pagos, autenticación o exposición pública hace falta al menos el modo mvp. '
        + 'Pon «modo:» y debajo «  riesgo: mvp» en .sdd/sdd.config.yaml (modo.riesgo: mvp; en esta versión mvp tiene puertas parciales), o quita la dependencia. No se ha ejecutado nada ni se ha llamado a ningún modelo.',
    };
  }

  const previo = leerEstadoDeModo(cwd, env);
  /** @type {import('./estado.js').Rebajado|null} */ let rebajado = previo?.rebajado ?? null;
  if (previo !== null && rangoRiesgo(r.riesgo) < rangoRiesgo(previo.riesgo)) {
    const aprobacion = buscarAprobacionDeBajada(cwd, previo, r.riesgo, env);
    if (aprobacion === null) {
      return {
        ok: false, salida: CODIGOS_SALIDA_MODO.BAJADA_SIN_APROBAR, codigo: 'bajada_sin_aprobar', marcas, avisos: [],
        mensaje: `Bajada de modo sin aprobar: el último modo registrado de este proyecto es «${previo.riesgo}»${previo.invalido ? ' (el registro del modo está dañado o editado a mano: se toma el más alto)' : ''} y .sdd/sdd.config.yaml pide «${r.riesgo}». `
          + `Bajar exige tu firma en una terminal: fragua aprobar modo ${r.riesgo} --motivo "escribe aquí el motivo". Subir de modo no necesita aprobación. No se ha ejecutado nada.`,
      };
    }
    rebajado = { de: previo.riesgo, a: r.riesgo, motivo: String(aprobacion.motivo ?? ''), cuando: aprobacion.cuando };
    if (o.registrar) guardarEstadoDeModo(cwd, { riesgo: r.riesgo, rebajado }, { env });
  } else if (previo === null || previo.invalido || previo.riesgo !== r.riesgo) {
    // Subir (o el primer registro) borra la marca de la bajada anterior
    if (previo !== null && !previo.invalido && rangoRiesgo(r.riesgo) > rangoRiesgo(previo.riesgo)) rebajado = null;
    if (previo?.invalido) rebajado = null;
    // Sin `modo:` declarado ni registro previo no se escribe nada en tu perfil (el suelo de personal y prototipo es el mismo)
    if (o.registrar && (modo.declarado || previo !== null)) guardarEstadoDeModo(cwd, { riesgo: r.riesgo, rebajado }, { env });
  }
  if (rebajado) marcas.push(MARCAS.rebajado(rebajado));
  return {
    ok: true, salida: 0, riesgo: r.riesgo, riesgoEfectivo: r.riesgoEfectivo, persona: leerPersona(env), marcas,
    avisos: [...r.avisos, ...(rebajado ? [MARCAS.rebajado(rebajado)] : [])], rebajado, disparadores, noSoportado: r.noSoportado,
  };
}

/**
 * Para la línea de órdenes: si el modo no permite seguir, escribe el motivo y sale con su código propio.
 * @param {string} cwd @param {(salida: number, mensaje: string) => void} [alParar]  quien llama lo dice a su manera y sale él
 */
export function exigirModo(cwd, alParar) {
  const r = comprobarModo(cwd, { registrar: true });
  if (r.ok === false) {
    alParar?.(r.salida, r.mensaje);
    console.error(`✗ ${r.mensaje}`);
    process.exit(r.salida);
  }
  for (const m of r.marcas) console.error(`⚠ ${m}`);
  return r;
}
