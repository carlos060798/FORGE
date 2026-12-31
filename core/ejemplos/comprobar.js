// @ts-check
/**
 * ejemplos/comprobar.js — Los ejemplos acordados dentro de `fragua comprobar` y `fragua verificar` (spec 2026-12-29-ejemplos-acordados)
 *
 * Con el código y sus pruebas del mismo autor, un error repetido en los dos sale «demostrado». Aquí se comprueba, además, lo que otra
 * persona dijo que tenía que salir, y se dice de quién viene la prueba:
 *
 *   ejemplo_previo         todos se cumplen, y al menos uno lo firmó una persona antes del cambio y sin el cambio no se cumplía
 *   ejemplo_en_la_base     lo mismo, pero aquí no se puede comprobar la firma: solo que ya estaba en la referencia, según git
 *   autor                  no hay nada de otra persona que lo respalde, y se dice por qué
 *
 * Un ejemplo solo puede empeorar el resultado: uno que no se cumple, que no se pudo comprobar, o que se cambió o se borró después de
 * firmarlo impide el éxito. Todo se ejecuta en el mismo aislamiento que las pruebas y se compara aquí, fuera.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { actorActual } from '../actor.js';
import { raizDeSdd } from '../copia/raiz.js';
import { adquirir, ErrorBloqueado } from '../ciclo/candado.js';
import { leerConfigCiclo } from '../ciclo/config.js';
import { redactar } from '../ciclo/redactar.js';
import { huellaDeContenido } from '../evidencia/contenido.js';
import { comprobarEntorno, construirSandbox } from '../sandbox/crear-sandbox.js';
import { lenguajeCubierto } from '../sandbox/preparar-imagen.js';
import { detectStack } from '../stack-detector.js';
import { impedimentoDelPlan, planDeRojo, reponer } from '../verificar/demostracion.js';
import { codigoDeSalida } from '../verificar/resultado.js';
import { ejecutarEjemplos, juzgar, segundosPara } from './ejecutar.js';
import { enLaReferencia, firmadosQueFaltan, guardarFirmado, leerFirmas, ORDEN, previosDe } from './firma.js';
import { leerEjemplos, llamada, loEsperado } from './formato.js';

export const ARCHIVO_RESULTADO = 'ejemplos-resultado.json';
const MAX_SEGUNDOS = 1800;

/** @typedef {'ejemplo_previo'|'ejemplo_en_la_base'|'autor'} Procedencia */
/** @typedef {'previo'|'en_la_base'|'posterior'|'sin_firma'|'sin_base'} Condicion */
/** @typedef {{ archivo: string, ejemplo: string, que: string, condicion: Condicion, antes: 'cumplia'|'no_cumplia'|'no_se_sabe', estado: import('./ejecutar.js').Estado|'no_ejecutado', esperado?: string, obtenido?: string, motivo?: string }} Fila */
/** @typedef {{ procedencia: Procedencia, detalle: string, firma: 'comprobada'|'sin_firma'|'no_comprobable', total: number, cumplen: number, resultados: Fila[], problemas: string[] }} Bloque */

const lista = (/** @type {string[]} */ l, max = 3) => l.slice(0, max).join('; ') + (l.length > max ? ` y ${l.length - max} más` : '');

/**
 * Un aislamiento propio, en la misma carpeta y con el mismo candado que la verificación: el barrido de contenedores olvidados lo alcanza.
 * @template T
 * @param {{ cwd: string, lenguaje: string, n: number, cli?: any, carpeta: string, sinAislar?: import('../verificar/sin-aislar.js').SinAislar, hasta?: number }} o
 *   `sinAislar`: la persona ya autorizó probar en el equipo; `hasta`: plazo de toda la comprobación
 * @param {(runner: any, temporal?: string) => Promise<T>} hacer
 * @returns {Promise<{ hecho: T } | { infra: string }>}
 */
async function conAislamiento({ cwd, lenguaje, n, cli, carpeta, sinAislar, hasta }, hacer) {
  const config = leerConfigCiclo(cwd);
  const testCmd = 'node ejemplos';
  const local = sinAislar ? await import('../verificar/sin-aislar.js') : null;
  const impide = local?.impedimentoLocal(cwd, lenguaje) ?? null;
  if (impide !== null) return { infra: impide };
  const entorno = local ? { ok: /** @type {const} */ (true), cli: undefined } : await comprobarEntorno({ cwd, lenguaje, testCmd, runtime: config.sandbox.runtime, cli });
  if (entorno.ok === false) return { infra: entorno.error };
  const runId = `verificar-ej-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
  const dirMotor = path.join(carpeta, '.sdd', 'motor', runId);
  let liberar;
  try {
    fs.mkdirSync(carpeta, { recursive: true, mode: 0o700 });
    const st = fs.lstatSync(carpeta);
    if (!st.isDirectory() || st.isSymbolicLink() || (typeof process.getuid === 'function' && st.uid !== process.getuid())) return { infra: 'la carpeta temporal de verificación no es segura (es un enlace o pertenece a otro usuario)' };
    liberar = adquirir(path.join(carpeta, 'verificar.lock'), 'La verificación de este proyecto');
  } catch (e) {
    if (e instanceof ErrorBloqueado) return { infra: 'otra verificación de este proyecto empezó entre medias' };
    return { infra: `no se pudo preparar la carpeta temporal: ${e instanceof Error ? e.message : e}` };
  }
  const sandbox = { ...config.sandbox, timeout_s: Math.min(MAX_SEGUNDOS, Math.max(config.sandbox.timeout_s, segundosPara(n))) };
  const runner = local && sinAislar ? local.construirSinAislar({ cwd, runId, dirMotor, lenguaje, testCmd, sandbox, sinAislar })
    : construirSandbox({ cwd, runId, dirMotor, cli: /** @type {any} */ (entorno.cli), lenguaje, testCmd, sandbox });
  if (hasta !== undefined) (await import('../verificar/sin-aislar.js')).conPlazo(runner, hasta);
  const dejarDeVigilar = local?.limpiarSiSeCorta(carpeta, liberar);
  // Sin aislar, las copias van dentro de la carpeta de la comprobación: se borran también si se corta
  const temporal = local ? path.join(carpeta, 'temporal') : undefined;
  try {
    if (temporal) fs.mkdirSync(temporal, { recursive: true, mode: 0o700 });
    return { hecho: await hacer(runner, temporal) };
  } finally {
    dejarDeVigilar?.();
    if (temporal) { try { fs.rmSync(temporal, { recursive: true, force: true }); } catch { /* se barre en la próxima */ } }
    liberar();
    if (runner.copiasSinBorrar.length === 0) {
      try { fs.rmSync(dirMotor, { recursive: true, force: true }); } catch { /* se barre en la próxima */ }
      for (const d of [path.dirname(dirMotor), path.dirname(path.dirname(dirMotor)), carpeta]) { try { fs.rmdirSync(d); } catch { break; } }
    }
  }
}

/** Convierte un «pasa» en otra cosa. @param {any} r @param {'falla'|'infraestructura'} veredicto @param {string} motivoCodigo @param {string} motivo */
function impedir(r, veredicto, motivoCodigo, motivo) {
  if (r.veredicto !== 'pasa') { r.avisos.push(redactar(motivo)); return; }
  r.veredicto = veredicto;
  r.codigoSalida = codigoDeSalida(veredicto);
  r.motivoCodigo = motivoCodigo;
  r.motivo = redactar(motivo);
  if (r.rojoVerde?.comprobado === true) { r.rojoVerde.comprobado = false; r.rojoVerde.motivo = 'las pruebas fallan sin el cambio, pero los ejemplos acordados no lo respaldan.'; }
}

/** @param {Fila} f */
const fallo = (f) => `${f.ejemplo} tiene que dar ${f.esperado} y ${f.obtenido !== undefined ? `dio ${f.obtenido}` : f.motivo} (${f.que})`;

/**
 * Comprueba los ejemplos y deja en el resultado de dónde viene la prueba. Se llama con el resultado ya juzgado por sus pruebas.
 * @param {any} r  el resultado; se cambia
 * @param {{ cwd: string, carpeta: string, rojoDesde?: string, cli?: any, temporal?: string, env?: Record<string, string|undefined>, sinAislar?: import('../verificar/sin-aislar.js').SinAislar, hasta?: number }} o  `carpeta`: la de las verificaciones de este proyecto
 */
export async function comprobarEjemplos(r, { cwd, carpeta, rojoDesde, cli, temporal, env = process.env, sinAislar, hasta }) {
  const proyecto = raizDeSdd(cwd);   // en una copia de trabajo, lo acordado y sus firmas están en la carpeta de la persona (ADR-100)
  const { ejemplos, errores } = leerEjemplos(proyecto);
  const { firmas, motivo: firmaRota } = leerFirmas(proyecto, env);
  const cambiados = firmadosQueFaltan(firmas, ejemplos);
  const p = rojoDesde === undefined ? null : await planDeRojo(cwd, rojoDesde);
  const plan = p?.ok === true ? /** @type {any} */ (p) : null;
  const enBase = plan ? await enLaReferencia(cwd, plan.commit) : null;
  const actor = actorActual(env);
  const enCi = actor.tipo === 'ci' || actor.ci === true;
  // Una persona que firmó con ellos y volvió a firmar sin ellos ya vio que se quitaban
  const retirado = (/** @type {string} */ id) => firmas.some((f) => Object.hasOwn(f.ejemplos, id));
  const quitados = (enBase?.faltan ?? []).filter((x) => !retirado(x.id));

  /** @type {string[]} */ const problemas = [...errores.map((e) => `${e.en}: ${e.motivo}.`), ...cambiados.map((t) => `Se cambió o se borró después de firmarlo: ${t}`), ...(firmaRota ? [`Aviso: ${firmaRota}.`] : [])].map(redactar);
  const corrieron = r.codigoPruebas === 0 && (r.veredicto === 'pasa' || r.veredicto === 'falla');
  if (quitados.length > 0 && corrieron) {
    const detalle = redactar(`Este cambio edita o borra ejemplos que ya estaban acordados: ${lista(quitados.map((x) => x.texto))}.`);
    r.avisosGraves = [...(r.avisosGraves ?? []), { codigo: 'ejemplos_cambiados', detalle, archivos: [...new Set(quitados.map((x) => x.en))] }];
    r.avisos.push(detalle);
  }

  const previo = plan ? await previosDe(cwd, firmas, plan) : null;
  const firmado = new Set(Object.keys(firmas.at(-1)?.ejemplos ?? {}));
  /** @type {string[]} */ let empezado = [];
  const condicion = (/** @type {import('./formato.js').Ejemplo} */ e) => {
    const x = firmado.has(e.id) ? previo?.(e) : undefined;
    if (x?.previo) return 'previo';
    if (enBase?.ids.has(e.id)) return 'en_la_base';
    if (x) { empezado = x.empezado; return 'posterior'; }
    return firmado.has(e.id) ? 'sin_base' : 'sin_firma';
  };
  /** @type {Fila[]} */
  const filas = ejemplos.map((e) => ({ archivo: e.en, ejemplo: redactar(llamada(e)), que: redactar(e.que), condicion: condicion(e), antes: 'no_se_sabe', estado: 'no_ejecutado' }));

  /** @type {string|null} */ let infra = null;
  // Con varios paquetes, el resultado lleva el lenguaje de uno: aquí se ejecuta desde la raíz
  const deLaRaiz = detectStack(cwd).lenguaje;
  const lenguaje = lenguajeCubierto(deLaRaiz) ? deLaRaiz : r.lenguaje;
  if (corrieron && ejemplos.length > 0) {
    const s = await conAislamiento({ cwd, lenguaje, n: ejemplos.length, cli, carpeta, sinAislar, hasta }, async (runner, suya) => {
      const ahora = await ejecutarEjemplos({ cwd, ejemplos, runner, lenguaje, temporal: suya ?? temporal });
      if (ahora.infra) return ahora.infra;
      filas.forEach((f, i) => {
        const j = juzgar(ejemplos[i], ahora.dados[i]);
        f.estado = j.estado;
        // Lo acordado solo sale cuando no se cumple: quien comprueba necesita saber quién se equivoca
        if (j.estado !== 'cumple') f.esperado = redactar(loEsperado(ejemplos[i]));
        if (j.obtenido !== null) f.obtenido = j.obtenido;
        if (j.motivo !== null) f.motivo = j.motivo;
      });
      // ¿Notan el cambio? Solo hace falta saberlo de los que podrían contar como previos
      const candidatos = filas.map((_, i) => i).filter((i) => filas[i].estado === 'cumple' && ['previo', 'en_la_base'].includes(filas[i].condicion));
      if (plan && candidatos.length > 0 && filas.every((f) => f.estado === 'cumple') && impedimentoDelPlan(plan) === null) {
        const antes = await ejecutarEjemplos({ cwd, ejemplos: candidatos.map((i) => ejemplos[i]), runner, lenguaje, temporal: suya ?? temporal, preparar: (copia) => reponer(copia, plan) });
        if (!antes.infra) candidatos.forEach((i, k) => {
          const d = antes.dados[k];
          filas[i].antes = d.tipo === 'nada' ? (d.falta ? 'no_cumplia' : 'no_se_sabe') : juzgar(ejemplos[i], d).estado === 'cumple' ? 'cumplia' : 'no_cumplia';
        });
      }
      return null;
    });
    infra = 'infra' in s ? s.infra : s.hecho;
  }

  const mal = filas.filter((f) => f.estado === 'no_cumple');
  const nada = filas.filter((f) => f.estado === 'sin_resultado');
  const limpio = corrieron && infra === null && errores.length === 0 && cambiados.length === 0 && filas.length > 0 && filas.every((f) => f.estado === 'cumple');
  const demuestra = (/** @type {Condicion} */ c) => limpio && filas.some((f) => f.condicion === c && f.antes === 'no_cumplia');
  /** @type {Procedencia} */ const procedencia = demuestra('previo') ? 'ejemplo_previo' : demuestra('en_la_base') ? 'ejemplo_en_la_base' : 'autor';

  const autor = 'Probado por el autor:';
  const cuando = enCi ? 'en integración continua no se puede comprobar la firma, que está en el equipo de quien los acordó' : `están sin firmar por una persona en este equipo (${ORDEN})`;
  const porque = () => {
    if (filas.length === 0 && problemas.length === 0) return `${autor} nadie acordó antes un ejemplo de lo que tiene que salir.`;
    if (mal.length > 0) return `${mal.length === 1 ? 'No se cumple un ejemplo' : `No se cumplen ${mal.length} ejemplos`} de ${filas.length}: ${lista(mal.map(fallo))}.`;
    if (!corrieron) return 'Los ejemplos no se ejecutaron: las pruebas no pasan.';
    if (infra !== null) return `Los ejemplos no se pudieron ejecutar: ${infra}.`;
    if (cambiados.length > 0) return `Cambiaron ejemplos que una persona ya había firmado: ${lista(cambiados)}. Si es correcto, que los vuelva a firmar: ${ORDEN}.`;
    if (errores.length > 0) return `Hay ejemplos que no se entienden: ${lista(errores.map((e) => `${e.en}, ${e.motivo}`))}.`;
    if (nada.length > 0) return `${nada.length === 1 ? 'Un ejemplo no se pudo comprobar' : `${nada.length} ejemplos no se pudieron comprobar`}: ${lista(nada.map((f) => `${f.ejemplo}, ${f.motivo}`))}.`;
    if (procedencia === 'ejemplo_previo') return 'Probado con un ejemplo previo: una persona lo firmó en este equipo antes del cambio, y sin el cambio no se cumplía.';
    if (procedencia === 'ejemplo_en_la_base') return `Probado con un ejemplo previo, sin firma comprobable: ya estaba en el repositorio antes del cambio y sin el cambio no se cumplía, pero ${enCi ? 'aquí' : 'en este equipo'} no se puede saber si lo acordó una persona.`;
    if (filas.some((f) => ['previo', 'en_la_base'].includes(f.condicion))) return `${autor} los ejemplos acordados se cumplen, pero ${filas.some((f) => f.antes === 'cumplia') ? 'ya se cumplían sin el cambio' : 'no se pudo saber si ya se cumplían sin el cambio'}.`;
    if (filas.some((f) => f.condicion === 'posterior')) return `${autor} los ejemplos se cumplen, pero se firmaron con el cambio ya empezado (${lista(empezado)}).`;
    if (plan === null && filas.some((f) => f.condicion === 'sin_base')) return `${autor} los ejemplos se cumplen, pero no se comparó con el código de antes.`;
    return `${autor} los ejemplos se cumplen, pero ${cuando}.`;
  };
  const detalle = redactar(porque());

  /** @type {Bloque} */
  const bloque = {
    procedencia, detalle, firma: firmas.length > 0 ? 'comprobada' : enCi ? 'no_comprobable' : 'sin_firma',
    total: filas.length, cumplen: filas.filter((f) => f.estado === 'cumple').length, resultados: filas, problemas,
  };
  r.ejemplos = bloque;
  if (corrieron) {
    if (infra !== null) impedir(r, 'infraestructura', 'ejemplo_sin_resultado', detalle);
    else if (mal.length > 0) impedir(r, 'falla', 'ejemplo_incumplido', detalle);
    else if (cambiados.length > 0) impedir(r, 'falla', 'ejemplos_cambiados', detalle);
    else if (errores.length > 0 || nada.length > 0) impedir(r, 'falla', 'ejemplo_sin_resultado', detalle);
  }

  // Para `fragua pedido`: solo si aquí firmó alguien; un repositorio ajeno no deja rastro en los datos del usuario
  if (firmas.length > 0 && corrieron && !enCi) {
    try {
      const h = huellaDeContenido(cwd);
      if (h.ok) guardarFirmado(proyecto, ARCHIVO_RESULTADO, { version: 1, cuando: new Date().toISOString(), contenido: h.contenido, ejemplos: ejemplos.map((e) => e.id).sort(), procedencia, detalle, limpio }, env);
    } catch { /* la lista dirá que no consta */ }
  }
}
