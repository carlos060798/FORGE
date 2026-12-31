// @ts-check
/**
 * cli/comandos/comprobar-sitio.js — `fragua comprobar-sitio` (spec 2026-11-29-camino-ligero-sitio-estatico).
 *
 * Lee un sitio estático y dice qué comprobó el código y qué falta que mire una persona. NO ejecuta nada del sitio, no
 * abre red, no llama a ningún modelo (gasto cero) y no publica ni borra: esas opciones no existen.
 *
 * Códigos de salida: 0 pasa · 1 falla (errores, comprobación incompleta o, con --exigir-revision, revisión pendiente)
 * · 2 uso incorrecto o no se pudo ejecutar (opción desconocida, carpeta inexistente o fuera del proyecto, una casilla que no existe).
 * `--marcar` y `--responder` sin terminal real, desde un agente, en integración continua o sin el código tecleado sale con 1 y no guarda nada (CA-001-12, ADR-81).
 *
 * `--declarar` (spec 2026-11-30-camino-ligero-accesible, ADR-45 en propuesta) deja constancia de lo que la persona dijo en el chat
 * del asistente, sin terminal: es una declaración sin comprobar y sin firma, nunca una confirmación.
 */

import * as path from 'node:path';
import { comprobarSitio, ErrorSitio } from '../../core/sitio/comprobar.js';
import { construirInforme, registrarInforme, textoDelInforme } from '../../core/sitio/informe.js';
import { crearPruebasManuales, declararCasilla, leerPruebasManuales, marcarCasilla, RUTA_MANUALES } from '../../core/sitio/manuales.js';
import { motivoParaNoResponder, responderCasillas } from '../../core/sitio/asistente-casillas.js';
import { copiaDeSeguridad } from '../../core/sitio/copia.js';

export const USO = `Uso: fragua comprobar-sitio [carpeta] [--cwd <proyecto>] [--json] [--registrar] [--exigir-revision]
       fragua comprobar-sitio --pruebas-manuales [--cwd <proyecto>]
       fragua comprobar-sitio --responder [--quien "<nombre>"] [carpeta] [--cwd <proyecto>]
       fragua comprobar-sitio --marcar <casilla> (--si | --no) --quien "<nombre>" [carpeta] [--cwd <proyecto>]
       fragua comprobar-sitio --declarar <casilla> (--si | --no) --quien "<nombre>" --literal "<lo que dijo>" [carpeta] [--cwd <proyecto>]
       fragua comprobar-sitio --copia [carpeta] [--cwd <proyecto>]

Lee un sitio estático (una página index.html y sus archivos) y dice qué comprobó el código y qué falta que mire una persona.
No ejecuta nada del sitio, no usa red, no llama a ningún modelo y no publica ni borra nada.

  (sin opciones)       Comprobación básica: estructura de las páginas, enlaces rotos, peso de las imágenes y secretos.
  --registrar          Guarda el informe en .sdd/sitio/informes/ (nivel manual-local; sin aprobación verificable).
  --exigir-revision    Sale con 1 si queda alguna casilla de revisión humana sin confirmar o caducada, o solo declarada en el chat.
  --aceptar-declaradas Con --exigir-revision, admite que todas las casillas estén declaradas en el chat (sin comprobar, sin firma).
  --pruebas-manuales   Crea ${RUTA_MANUALES} con las casillas por defecto (no sobrescribe).
  --responder          Repasa contigo, una a una, las casillas que faltan y pide un solo código al final. «No» y «no lo sé» valen y no
                       cuentan como hechas. La responde una persona en su terminal, nunca un agente; se guarda todo o nada.
  --marcar <casilla>   Responde una casilla (--si o --no, y --quien). La responde una persona: en un terminal real, fuera de
                       integración continua y tecleando el código que se muestra; si no, no guarda nada y sale con 1. La respuesta queda atada al contenido actual y caduca si el sitio cambia.
  --declarar <casilla> Para quien no tiene terminal: el asistente anota lo que la persona le dijo en el chat (--si o --no, --quien y
                       --literal con sus palabras). Queda como «declarada por la persona en el chat, sin comprobar, sin firma»: no cuenta
                       como revisión comprobada ni como aprobación. El código no puede saber quién escribió la respuesta: el asistente solo
                       debe usarla después de preguntar a la persona, casilla por casilla.
  --copia              Copia de seguridad del sitio en .sdd/sitio/copias/ (sin credenciales ni archivos con secretos).
  --json               Informe en JSON.

Salida: 0 pasa · 1 falla · 2 no se pudo ejecutar o uso incorrecto.`;

const CON_VALOR = new Set(['cwd', 'marcar', 'quien', 'declarar', 'literal']);
const BOOLEANAS = new Set(['json', 'registrar', 'exigir-revision', 'aceptar-declaradas', 'pruebas-manuales', 'responder', 'si', 'no', 'copia', 'help']);

/**
 * @param {string[]} argv
 * @returns {{ error: string } | { carpeta: string, cwd?: string, json: boolean, registrar: boolean, exigirRevision: boolean, aceptarDeclaradas: boolean,
 *   modo: 'comprobar'|'pruebas-manuales'|'responder'|'marcar'|'declarar'|'copia'|'ayuda', casilla?: string, respuesta?: 'si'|'no', quien?: string, literal?: string }}
 */
export function leerOpciones(argv) {
  /** @type {Record<string, string>} */ const v = {};
  /** @type {Set<string>} */ const on = new Set();
  /** @type {string[]} */ const sueltos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') { on.add('help'); continue; }
    if (!a.startsWith('--')) { sueltos.push(a); continue; }
    const eq = a.indexOf('=');
    const nombre = a.slice(2, eq === -1 ? undefined : eq);
    if (BOOLEANAS.has(nombre)) { on.add(nombre); continue; }
    if (!CON_VALOR.has(nombre)) return { error: `Opción desconocida: --${nombre}.` };
    const valor = eq === -1 ? argv[++i] : a.slice(eq + 1);
    if (valor === undefined || valor === '' || (eq === -1 && valor.startsWith('--'))) return { error: `La opción --${nombre} necesita un valor.` };
    v[nombre] = valor;
  }
  if (sueltos.length > 1) return { error: `Solo se admite una carpeta; recibí ${sueltos.length} argumentos sueltos.` };
  const base = { carpeta: sueltos[0] ?? '.', ...(v.cwd !== undefined ? { cwd: v.cwd } : {}), json: on.has('json'), registrar: on.has('registrar'), exigirRevision: on.has('exigir-revision'), aceptarDeclaradas: on.has('aceptar-declaradas') };
  if (on.has('help')) return { ...base, modo: 'ayuda' };
  const modos = ['pruebas-manuales', 'responder', 'copia'].filter((m) => on.has(m)).concat(v.marcar !== undefined ? ['marcar'] : []).concat(v.declarar !== undefined ? ['declarar'] : []);
  if (modos.length > 1) return { error: `No se combinan ${modos.map((m) => `--${m}`).join(' y ')}.` };
  if (v.marcar === undefined && v.declarar === undefined && (on.has('si') || on.has('no') || (v.quien !== undefined && !on.has('responder')))) return { error: '--si, --no y --quien solo se usan con --marcar o --declarar (--quien, también con --responder).' };
  if (v.declarar === undefined && v.literal !== undefined) return { error: '--literal solo se usa con --declarar.' };
  if (on.has('aceptar-declaradas') && !on.has('exigir-revision')) return { error: '--aceptar-declaradas solo se usa junto con --exigir-revision.' };
  if (modos.length === 1 && modos[0] !== 'comprobar' && (base.registrar || base.exigirRevision)) return { error: '--registrar y --exigir-revision solo se usan al comprobar.' };
  if (v.declarar !== undefined) {
    if (on.has('si') === on.has('no')) return { error: '--declarar necesita exactamente una de --si o --no.' };
    if (v.quien === undefined || v.quien.trim() === '') return { error: '--declarar necesita --quien "<nombre>".' };
    if (v.literal === undefined || v.literal.trim() === '') return { error: '--declarar necesita --literal "<lo que dijo la persona>": la respuesta con sus propias palabras.' };
    return { ...base, modo: 'declarar', casilla: v.declarar, respuesta: on.has('si') ? 'si' : 'no', quien: v.quien, literal: v.literal };
  }
  if (v.marcar !== undefined) {
    if (on.has('si') === on.has('no')) return { error: '--marcar necesita exactamente una de --si o --no.' };
    if (v.quien === undefined || v.quien.trim() === '') return { error: '--marcar necesita --quien "<nombre>".' };
    return { ...base, modo: 'marcar', casilla: v.marcar, respuesta: on.has('si') ? 'si' : 'no', quien: v.quien };
  }
  if (on.has('responder')) return { ...base, modo: 'responder', ...(v.quien !== undefined ? { quien: v.quien } : {}) };
  if (on.has('pruebas-manuales')) return { ...base, modo: 'pruebas-manuales' };
  if (on.has('copia')) return { ...base, modo: 'copia' };
  return { ...base, modo: 'comprobar' };
}

/**
 * @param {string[]} argv
 * @param {{ cwd?: string, esTerminal?: () => boolean, env?: Record<string, string|undefined>, confirmar?: (escribir: (texto: string) => void) => Promise<boolean>,
 *   leerLinea?: (pregunta: string) => Promise<string>, ahora?: () => Date, escribir?: (texto: string) => void }} [ctx]  `confirmar` (el código
 *   tecleado) y `leerLinea` las entrega cli/index.js: sin ellas no se marca
 * @returns {Promise<number>} código de salida
 */
export async function cmdComprobarSitio(argv, ctx = {}) {
  const escribir = ctx.escribir ?? ((/** @type {string} */ t) => console.log(t));
  const esTerminal = ctx.esTerminal ?? (() => Boolean(process.stdin.isTTY && process.stdout.isTTY));
  const o = leerOpciones(argv);
  if ('error' in o) { escribir(`${o.error}\n${USO}`); return 2; }
  if (o.modo === 'ayuda') { escribir(USO); return 0; }
  const raiz = path.resolve(ctx.cwd ?? process.cwd(), o.cwd ?? '.');
  try {
    if (o.modo === 'pruebas-manuales') {
      const r = crearPruebasManuales(raiz);
      escribir(r.creado ? `Creé ${r.ruta} con las casillas por defecto. Respóndelas tú, todas seguidas, en tu terminal: fragua comprobar-sitio --responder` : `${r.ruta} ya existe: no lo sobrescribí.`);
      return 0;
    }
    if (o.modo === 'copia') {
      const r = copiaDeSeguridad(raiz, { sitio: o.carpeta, ...(ctx.ahora ? { ahora: ctx.ahora } : {}) });
      if (!r.ok) { escribir(r.error); return 2; }
      escribir(`Copia de seguridad en ${r.carpeta} (${r.archivos} archivo(s)).${r.omitidos.length > 0 ? `\nNo se copió (${r.omitidos.length}): ${r.omitidos.map((x) => `${x.archivo} (${x.motivo})`).join('; ')}` : ''}`);
      return 0;
    }
    if (o.modo === 'responder') {
      const no = (/** @type {string} */ motivo) => { escribir(`${motivo} No se guardó nada.`); return 1; };
      const impide = motivoParaNoResponder(esTerminal(), ctx.env ?? process.env);
      if (impide) return no(impide);
      if (!ctx.confirmar || !ctx.leerLinea) return no('Desde aquí no se puede preguntar ni pedir la confirmación.');
      const mirar = () => comprobarSitio(raiz, { sitio: o.carpeta }).huella;
      const huella = mirar();
      const manuales = leerPruebasManuales(raiz, huella);
      if (manuales.aviso) return no(manuales.aviso);
      return await responderCasillas(raiz, { casillas: manuales.casillas, huella, volverAMirar: mirar, quien: o.quien, leerLinea: ctx.leerLinea, confirmar: ctx.confirmar, escribir, ...(ctx.ahora ? { ahora: ctx.ahora } : {}) });
    }
    if (o.modo === 'marcar') {
      // Un agente no responde por la persona: terminal real, fuera de integración continua y código tecleado
      const no = (/** @type {string} */ motivo) => { escribir(`${motivo} No se guardó nada.`); return 1; };
      const impide = motivoParaNoResponder(esTerminal(), ctx.env ?? process.env);
      if (impide) return no(impide);
      const c = comprobarSitio(raiz, { sitio: o.carpeta });
      if (!ctx.confirmar) return no('Desde aquí no se puede pedir la confirmación.');
      escribir(`Vas a responder ${o.respuesta === 'si' ? 'SÍ' : 'NO'} a la casilla «${o.casilla}» a nombre de ${o.quien}. Hazlo solo si lo miraste.`);
      if (!(await ctx.confirmar(escribir))) return no('El código no coincide o no hubo respuesta (cambia en cada intento).');
      // Entre la lectura y el código tecleado pudo cambiar lo que se responde
      if (comprobarSitio(raiz, { sitio: o.carpeta }).huella !== c.huella) return no('El sitio cambió mientras confirmabas: míralo y repite.');
      const m = marcarCasilla(raiz, { id: String(o.casilla), respuesta: String(o.respuesta), quien: String(o.quien), huella: c.huella, ...(ctx.ahora ? { ahora: ctx.ahora } : {}) });
      if (!m.ok) { escribir(m.error); return 2; }
      escribir(`Casilla «${o.casilla}»: ${o.respuesta === 'si' ? 'confirmada por la persona (sin firma)' : 'respondida NO'} por ${o.quien}. Vale para el contenido actual: si el sitio cambia, caduca.`);
      return 0;
    }
    if (o.modo === 'declarar') {
      // Sin terminal a propósito: es para quien trabaja en el chat. Queda como declaración, nunca como confirmación
      const c = comprobarSitio(raiz, { sitio: o.carpeta });
      const m = declararCasilla(raiz, { id: String(o.casilla), respuesta: String(o.respuesta), quien: String(o.quien), literal: String(o.literal), huella: c.huella, ...(ctx.ahora ? { ahora: ctx.ahora } : {}) });
      if (!m.ok) { escribir(m.error); return 2; }
      escribir(`Casilla «${o.casilla}»: ${o.respuesta === 'si' ? 'declarada por la persona en el chat (sin comprobar, sin firma)' : 'respondida NO en el chat'} por ${o.quien}. No es una revisión comprobada ni una aprobación, y el código no puede saber quién escribió la respuesta. Vale para el contenido actual: si el sitio cambia, caduca.`);
      return 0;
    }
    const comprobado = comprobarSitio(raiz, { sitio: o.carpeta });
    const informe = construirInforme({ comprobado, manuales: leerPruebasManuales(raiz, comprobado.huella), ...(ctx.ahora ? { ahora: ctx.ahora } : {}) });
    /** @type {{ ok: true, archivo: string, sha256: string } | { ok: false, error: string } | null} */
    const registro = o.registrar ? registrarInforme(raiz, informe) : null;
    if (o.json) escribir(JSON.stringify(registro ? { ...informe, registro } : informe, null, 2));
    else {
      escribir(textoDelInforme(informe));
      if (registro) escribir(registro.ok ? `\nInforme guardado en ${registro.archivo} (huella ${registro.sha256.slice(0, 12)}…, no es una firma).` : `\n${registro.error}`);
    }
    if (informe.codigoSalida !== 0) return informe.codigoSalida;
    if (!o.exigirRevision) return 0;
    // Una declaración en el chat nunca es «listo»: solo se admite si se pide a propósito y no queda nada más pendiente
    if (informe.estadoGlobal === 'listo') return 0;
    return o.aceptarDeclaradas && informe.estadoGlobal === 'declarado_en_chat' ? 0 : 1;
  } catch (e) {
    escribir(e instanceof ErrorSitio ? e.message : `No se pudo ejecutar: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
}
