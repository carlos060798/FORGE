// @ts-check
/**
 * verificar/sin-aislar.js — `fragua comprobar --sin-aislar`: el mismo examen sin contenedor, porque una persona lo eligió
 *
 * Nunca se activa solo: ni cuando Docker falla, ni por la configuración del proyecto. Lo autoriza una de estas dos cosas:
 *  - una persona, en su terminal y con un código, cada vez;
 *  - la especificación aprobada y vigente que ya dice `pruebas_en: equipo` (Principio V de la constitución). Así puede un agente.
 * Manda por encima `sandbox.requerido: true`: ese proyecto no se prueba fuera de un contenedor.
 *
 * Todo ocurre sobre copias en el temporal, que se borran también si se corta. No es un aislamiento, y el resultado lo dice.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { actorActual, deQuien } from '../actor.js';
import { proyectoExigeAislamiento } from '../ciclo/config.js';
import { confirmarConCodigo, leerLineaDeTerminal } from '../confirmacion-persona.js';
import { espacioDe } from '../sandbox/manifiestos.js';
import { RunnerLocal, cerrarTodo } from '../sandbox/runner-local.js';
import { eliminarCopia } from '../sandbox/staging.js';

/**
 * @typedef {{ autorizado: 'persona'|'especificacion', quien: string, cuando: string }} Autorizacion  lo que queda en el resultado y en el registro
 * @typedef {Autorizacion & { vigilar?: () => string|null }} SinAislar  `vigilar`: se pregunta antes de cada tanda; un motivo la detiene
 * @typedef {() => { nivel: 'aislado'|'local', vigilar?: () => string|null }} EleccionDeLaSpec  lanza si pide el equipo y no se puede obedecer
 */

export const ADVERTENCIA = [
  'SIN AISLAR: tus pruebas y tu código se van a ejecutar en este equipo, sin contenedor.',
  '  - Corren con tus permisos: pueden leer, cambiar o borrar cualquier archivo tuyo, no solo los de este proyecto.',
  '  - Tienen acceso a la red y a los programas que tengas abiertos.',
  '  - Fragua trabaja sobre una copia temporal, quita del entorno las claves que reconoce por el nombre y limita el tiempo y los procesos. Eso reduce accidentes; no detiene código dañino.',
  '  Hazlo solo con código en el que confíes. Con Docker, la misma orden sin --sin-aislar lo aísla.',
].join('\n');

export const AVISO_DEPENDENCIAS = 'Se usaron las dependencias instaladas en tu proyecto: no se comprobó que sean las de tu archivo de bloqueo.';
/** Sin dependencias declaradas no hay nada que decir. @param {string} cwd @param {string} lenguaje */
export function avisoLocal(cwd, lenguaje) {
  if (lenguaje !== 'javascript' && lenguaje !== 'typescript') return AVISO_DEPENDENCIAS;
  try {
    const m = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'));
    return Object.keys({ ...m?.dependencies, ...m?.devDependencies }).length > 0 ? AVISO_DEPENDENCIAS : undefined;
  } catch { return undefined; }
}
export const AVISO_SIN_TOPE = 'No se pudo limitar cuántos procesos crean las pruebas en este equipo.';

/**
 * ¿Puede ejecutarse sin aislar, y quién lo decide? Enseña la advertencia siempre, antes de ejecutar nada.
 * @param {string} cwd
 * @param {{ eleccion?: EleccionDeLaSpec, persona?: import('./graves.js').Persona }} [o]  `eleccion`: qué dice la especificación aprobada
 * @returns {Promise<{ ok: true, sinAislar: SinAislar } | { ok: false, motivoCodigo: string, motivo: string }>}
 */
export async function autorizarSinAislar(cwd, o = {}) {
  const no = (/** @type {string} */ motivoCodigo, /** @type {string} */ motivo) => ({ ok: /** @type {const} */ (false), motivoCodigo, motivo });
  if (proyectoExigeAislamiento(cwd)) return no('aislamiento_exigido', 'Este proyecto exige aislamiento (sandbox.requerido: true): --sin-aislar no lo cambia. No se ha ejecutado nada. Qué hacer: arranca Docker y repite sin --sin-aislar.');
  const persona = o.persona ?? {};
  const stderr = persona.stderr ?? process.stderr;
  const escribir = (/** @type {string} */ t) => { stderr.write(`${t}\n`); };
  const quien = actorActual(persona.env ?? process.env);
  const cuando = new Date().toISOString();

  let deLaSpec = '';
  try {
    const e = o.eleccion?.();
    if (e?.nivel === 'local') {
      escribir(`${ADVERTENCIA}\n  Lo autoriza tu especificación aprobada (pruebas_en: equipo).`);
      return { ok: true, sinAislar: { autorizado: 'especificacion', quien: quien.id, cuando, ...(e.vigilar ? { vigilar: e.vigilar } : {}) } };
    }
  } catch (e) { deLaSpec = ` La especificación no lo autoriza: ${e instanceof Error ? e.message : e}`; }

  const como = 'No se ha ejecutado nada. Qué hacer: que la persona abra su terminal y ejecute ella la misma orden, o que apruebe una especificación con pruebas_en: equipo.';
  if (quien.tipo !== 'persona') return no('sin_aislar_exige_persona', `Ejecutar sin aislar lo decide una persona y esto lo ejecuta ${deQuien(quien)}.${deLaSpec} ${como}`);
  if ([persona.stdin ?? process.stdin, persona.stdout ?? process.stdout, stderr].some((s) => s?.isTTY !== true)) return no('sin_aislar_exige_persona', `Ejecutar sin aislar exige un terminal interactivo y teclear un código.${deLaSpec} ${como}`);
  escribir(ADVERTENCIA);
  try {
    await confirmarConCodigo({ escribir, leerLinea: persona.leerLinea ?? ((p) => leerLineaDeTerminal(process.stdin, stderr, p)), codigo: persona.codigo });
  } catch (e) {
    if (e instanceof Error && e.name === 'ErrorIdentidad') return no('sin_aislar_exige_persona', 'No se ha ejecutado nada: el código no coincide o no hubo respuesta. Qué hacer: repite la orden y teclea el código que salga.');
    throw e;
  }
  return { ok: true, sinAislar: { autorizado: 'persona', quien: quien.id, cuando } };
}

/**
 * Lo que impide probar en el equipo y no es un fallo de las pruebas; null si se puede intentar.
 * @param {string} cwd @param {string} lenguaje
 */
export function impedimentoLocal(cwd, lenguaje) {
  if (lenguaje === 'go' && !fs.existsSync(path.join(cwd, 'go.mod'))) return 'El proyecto Go no tiene go.mod en la raíz.';
  if (lenguaje !== 'javascript' && lenguaje !== 'typescript') return null;
  /** @type {any} */ let m;
  try { m = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8')); } catch { return null; }
  if (Object.keys({ ...m?.dependencies, ...m?.devDependencies }).length === 0) return null;
  const donde = [cwd, espacioDe(cwd)?.raiz].filter((d) => d !== undefined);
  if (donde.some((d) => fs.existsSync(path.join(d, 'node_modules')) || fs.existsSync(path.join(d, '.pnp.cjs')))) return null;
  return 'Las dependencias del proyecto no están instaladas en este equipo, y sin aislar se usan esas. Qué hacer: instálalas (por ejemplo, npm install) y repite.';
}

/**
 * @param {{ cwd: string, runId: string, dirMotor: string, lenguaje: string, testCmd: string, sandbox: { pids: number, timeout_s: number, salida_max_bytes: number }, sinAislar: SinAislar }} o
 */
export function construirSinAislar(o) {
  return new RunnerLocal({
    runId: o.runId, dirMotor: o.dirMotor, lenguaje: o.lenguaje, testCmd: o.testCmd, espacio: espacioDe(o.cwd), proyecto: o.cwd,
    maxProcesos: o.sandbox.pids, timeoutMs: o.sandbox.timeout_s * 1000, salidaMaxBytes: o.sandbox.salida_max_bytes, vigilar: o.sinAislar.vigilar,
  });
}

/** Borra las sesiones que dejó un corte brusco. Con el candado del proyecto tomado, nadie más las usa. @param {string} raiz */
export function barrerSesiones(raiz) {
  for (const carpeta of [path.join(raiz, '.sdd', 'motor'), path.join(raiz, 'temporal')]) {
    let nombres = /** @type {string[]} */ ([]);
    try { if (!fs.lstatSync(carpeta).isSymbolicLink()) nombres = fs.readdirSync(carpeta); } catch { /* no hay */ }
    for (const n of nombres) eliminarCopia(path.join(carpeta, n));
  }
}

const CODIGO_DE_SENAL = /** @type {Record<string, number>} */ ({ SIGHUP: 129, SIGINT: 130, SIGTERM: 143, SIGBREAK: 149 });

/**
 * Si el programa se interrumpe, cierra las pruebas y borra las copias antes de terminar.
 * @param {string} raiz  la carpeta de la verificación @param {() => void} liberar  suelta el candado
 * @returns {() => void}  para dejar de vigilar
 */
export function limpiarSiSeCorta(raiz, liberar) {
  const limpiar = () => {
    cerrarTodo(); barrerSesiones(raiz); liberar();
    for (const d of [path.join(raiz, '.sdd', 'motor'), path.join(raiz, '.sdd'), path.join(raiz, 'temporal'), raiz]) try { fs.rmdirSync(d); } catch { /* no está o tiene algo */ }
  };
  const senales = Object.keys(CODIGO_DE_SENAL).filter((s) => process.platform === 'win32' || s !== 'SIGBREAK');
  const atender = (/** @type {string} */ senal) => { limpiar(); soltar(); process.exit(CODIGO_DE_SENAL[senal]); };
  const soltar = () => { for (const s of senales) process.removeListener(s, atender); process.removeListener('exit', limpiar); };
  for (const s of senales) process.on(s, atender);
  process.on('exit', limpiar);
  return soltar;
}

/**
 * Un plazo para la comprobación entera: ninguna tanda empieza después ni dura más de lo que queda.
 * @param {any} sandbox  cualquier ejecutor @param {number} hasta  en milisegundos desde 1970
 * @returns {any}  el mismo, con plazo
 */
export function conPlazo(sandbox, hasta) {
  const test = sandbox.test.bind(sandbox);
  const tope = sandbox.o.timeoutMs ?? 120_000;
  sandbox.test = async (/** @type {string} */ cwd) => {
    const queda = hasta - Date.now();
    if (queda <= 1000) return { ok: false, exitCode: null, stdout: '', stderr: PLAZO_AGOTADO, timedOut: false, infraError: true, oomKilled: false, durationMs: 0 };
    sandbox.o = { ...sandbox.o, timeoutMs: Math.min(tope, queda) };
    const r = await test(cwd);
    // Cortada por el plazo, no porque las pruebas tarden: no dice nada del código
    return r.timedOut && queda < tope ? { ...r, timedOut: false, infraError: true, exitCode: null, stderr: PLAZO_AGOTADO } : r;
  };
  sandbox.conComando = (/** @type {string} */ comando) => conPlazo(new sandbox.constructor({ ...sandbox.o, timeoutMs: tope, testCmd: comando, runId: `${sandbox.o.runId}-p`, salidaMaxBytes: 16 * 1024 * 1024, cli: sandbox.cli ?? sandbox.o.cli }), hasta);
  return sandbox;
}
export const PLAZO_AGOTADO = 'Se agotó el tiempo para comprobar.';
