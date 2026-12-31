// @ts-check
/**
 * `fragua copia` — ver, traer o descartar lo que Fragua construyó en una copia aparte (spec 2026-12-29-construir-en-una-copia).
 *
 * Traer lo ejecuta una persona: es su aprobación. Con las pruebas en verde sobre lo mismo que se trae no se pide nada más; sin esa
 * prueba, y siempre para descartar, hay que teclear un código. Salida: 0 hecho · 1 no se hizo.
 */
import * as path from 'node:path';
import { actorActual, hayTerminal } from '../../core/actor.js';
import { adquirir, ErrorBloqueado } from '../../core/ciclo/candado.js';
import { ErrorEnlace } from '../../core/escritura-segura.js';
import { EventLog } from '../../core/event-log.js';
import { eventosDelCiclo } from '../../core/spec-del-ciclo.js';
import { leerEstadoProyecto } from '../../core/state-store.js';
import { ErrorVersiones } from '../../core/versiones/almacen.js';
import { cambiosDeLaCopia, compararConLaCarpeta } from '../../core/copia/cambios.js';
import { bloquearCopia, borrarHuerfana, copiasHuerfanas, guardarEnLaRama, puntaDeLaRama, retirarCopia } from '../../core/copia/crear.js';
import { ErrorCopia, copiaActiva, copiaUtilizable, codigoDe, dirDe, fichaDeLaCarpeta, textoDentroDeLaCopia } from '../../core/copia/raiz.js';
import { comprobada, sinCerrar, traer } from '../../core/copia/traer.js';

export const USO = `Uso: fragua copia [--detalle] [--cwd <proyecto>]
       fragua copia traer [--cwd <proyecto>]
       fragua copia descartar [--cwd <proyecto>]
       fragua copia limpiar

Con «fragua run --copia», Fragua construye en una copia aparte de tu proyecto, en una rama propia de Git, y tú puedes seguir
editando tu carpeta. Esta orden enseña qué cambió allí y decide qué hacer con ello.

  traer       pone en tu carpeta lo construido. Si tú y Fragua habéis cambiado el mismo archivo, lo dice y no toca nada.
              Antes guarda lo que tienes (fragua volver lo recupera). No hace ningún commit: eso lo decides tú
  descartar   borra la copia y su rama, y te pide un código. Antes enseña lo que se pierde y cómo recuperarlo
  limpiar     borra las copias que ya no usa ningún proyecto. Solo las que creó Fragua
  --detalle   enseña todos los archivos y dónde está la copia

Las tareas, el gasto, tus firmas y la evidencia siguen en tu proyecto: fragua status y fragua resume se usan allí.
Traer, descartar y limpiar los ejecutas tú, no un asistente. Nada de esto sube nada a internet.

Salida: 0 hecho · 1 no se hizo.`;

/** @typedef {{ cwd?: string, env?: Record<string, string|undefined>, esTerminal?: () => boolean, confirmar?: (escribir: (t: string) => void) => Promise<boolean>, escribir?: (t: string) => void }} Contexto */
/** @typedef {import('../../core/copia/raiz.js').Copia} Copia */

const visible = (/** @type {string} */ t) => t.replace(/[\p{Cc}\p{Cf}]/gu, '?');
const NOMBRES = { nuevo: 'nuevo   ', cambiado: 'cambiado', borrado: 'borrado ' };

/** @param {string[]} lineas @param {boolean} todo */
const acotar = (lineas, todo) => (todo || lineas.length <= 15 ? lineas : [...lineas.slice(0, 15), `    … y ${lineas.length - 15} más (fragua copia --detalle los enseña todos)`]);

/** Quien ejecuta tiene que ser una persona. @param {Contexto} ctx @param {string} que @param {string} orden @param {boolean} conTerminal */
function exigirPersona(ctx, que, orden, conTerminal) {
  const persona = actorActual(ctx.env ?? process.env).tipo === 'persona';
  if (persona && (!conTerminal || ((ctx.esTerminal ?? hayTerminal)() && ctx.confirmar))) return;
  throw new ErrorCopia(`${que} lo decide una persona, en su propia terminal (no un asistente, un guion ni la integración continua). No se ha cambiado nada.\n  Qué hacer: abre una terminal en tu proyecto y ejecuta tú: ${orden}`);
}

/** @param {Contexto} ctx @param {(t: string) => void} escribir */
async function confirmar(ctx, escribir) {
  if (!(await ctx.confirmar?.(escribir))) throw new ErrorCopia('El código no coincide o no hubo respuesta. No se ha cambiado nada.');
}

/** Nadie construye ni toca la copia mientras dura. @template T @param {string} raiz @param {() => Promise<T>|T} fn */
async function conCandados(raiz, fn) {
  const soltarCopia = bloquearCopia(raiz);
  try { return await fn(); } finally { soltarCopia(); }
}

/** @param {ReturnType<typeof retirarCopia>} r @param {Copia} c @param {(t: string) => void} escribir */
function decirRetirada(r, c, escribir) {
  if (!r.ok) escribir(`⚠  No se pudo borrar del todo la copia: algún programa tiene abierto algo dentro de ${c.dir}.\n  Qué hacer: ciérralo y ejecuta fragua copia limpiar. Tu carpeta ya está bien.`);
  else if (r.ramaQueda) escribir(`  La rama ${c.ficha.rama} sigue en tu repositorio porque está en uso en otro sitio.`);
}

/** @param {Copia} c @param {boolean} detalle @param {(t: string) => void} escribir */
function enseñar(c, detalle, escribir) {
  const p = compararConLaCarpeta(c);
  const choques = new Map(p.choques.map((x) => [x.ruta, x.porque]));
  escribir(`Copia de trabajo de este proyecto\n  Rama: ${c.ficha.rama} (desde tu commit ${c.ficha.base.slice(0, 7)})${detalle ? `\n  Carpeta: ${c.codigo}` : ''}`);
  if (p.cambios.length === 0) { escribir('  Todavía no ha cambiado nada en ella.'); return p; }
  escribir([`\n  Cambió (${p.cambios.length}):`, ...acotar(p.cambios.map((k) => `    ${NOMBRES[k.tipo]}  ${visible(k.ruta)}${choques.has(k.ruta) ? `   ← choca: ${choques.get(k.ruta)}` : p.yaEstan.includes(k.ruta) ? '   (ya está igual en tu carpeta)' : ''}`), detalle)].join('\n'));
  if (p.sueltos.length > 0) escribir([`\n  Está en la copia y no se trae solo (${p.sueltos.length}):`, ...acotar(p.sueltos.map((s) => `    ${visible(s.ruta)} (${s.motivo})`), detalle)].join('\n'));
  return p;
}

const textoDeAbiertas = (/** @type {string[]} */ ids) => `${ids.join(', ')} ${ids.length === 1 ? 'está' : 'están'} a medias o ${ids.length === 1 ? 'espera' : 'esperan'} tu decisión`;

/** @param {string} raiz @param {boolean} detalle @param {(t: string) => void} escribir */
function ver(raiz, detalle, escribir) {
  const c = copiaActiva(raiz);
  const { suyas, ajenas } = copiasHuerfanas();
  if (c === null) escribir('Este proyecto no tiene ninguna copia de trabajo.\n  Para construir en una y seguir editando tu carpeta: fragua run --copia');
  else if (c.fase === 'retirando' || !c.entera) copiaUtilizable(raiz);
  else {
    const p = enseñar(c, detalle, escribir);
    const { viva, abiertas } = sinCerrar(raiz);
    escribir('');
    if (viva) escribir('Fragua está construyendo en ella ahora mismo. Espera a que termine.');
    else if (abiertas.length > 0) escribir(`Antes de traerla: ${textoDeAbiertas(abiertas)}. Sigue con fragua resume.`);
    else if (p.cambios.length > 0) {
      escribir(comprobada(c) ? 'Las pruebas pasaron sobre lo que hay ahora en la copia.' : 'No consta que las pruebas pasen con lo que hay ahora en la copia.');
      escribir(p.choques.length > 0 ? textoDeSalida(c) : 'Para ponerlo en tu carpeta: fragua copia traer\nPara tirarlo:              fragua copia descartar');
    } else escribir('Para cerrarla: fragua copia descartar');
  }
  if (suyas.length + ajenas.length > 0) escribir(`\n⚠  Hay ${suyas.length + ajenas.length} copia(s) que ya no usa ningún proyecto y ocupan sitio. Míralas con: fragua copia limpiar`);
}

/** Cómo salir de un choque, sin que Fragua elija por la persona. @param {Copia} c */
const textoDeSalida = (c) => `Fragua no elige por ti. Qué hacer:\n  - Si sabes usar Git: guarda tus cambios en un commit y une la rama con git merge ${c.ficha.rama}. Después, fragua copia traer la cierra.\n  - Si no: guarda aparte tu versión de esos archivos, déjalos como estaban en tu último commit y repite fragua copia traer.\n  - Si no quieres lo construido: fragua copia descartar.`;

/** @param {string} raiz @param {Contexto} ctx @param {(t: string) => void} escribir */
async function cmdTraer(raiz, ctx, escribir) {
  exigirPersona(ctx, 'Traer lo construido', 'fragua copia traer', false);
  const c = copiaUtilizable(raiz);
  if (c === null) { escribir('Este proyecto no tiene ninguna copia de trabajo: no hay nada que traer.'); return 1; }
  const { viva, abiertas } = sinCerrar(raiz);
  if (viva) throw new ErrorCopia('Fragua está construyendo en la copia ahora mismo. No se ha cambiado nada: espera a que termine.');
  if (abiertas.length > 0) throw new ErrorCopia(`${textoDeAbiertas(abiertas)}: traerlo ahora dejaría tu carpeta a medias. No se ha cambiado nada.\n  Qué hacer: fragua resume. Para deshacer esa tarea: fragua resume --decision abortar.`);
  const p = compararConLaCarpeta(c);
  if (p.choques.length > 0) {
    escribir([`✗ Tú y Fragua habéis cambiado los mismos archivos (${p.choques.length}). No se ha tocado nada:`, ...p.choques.map((x) => `    ${visible(x.ruta)}: ${x.porque}`), textoDeSalida(c)].join('\n'));
    return 1;
  }
  if (p.sueltos.length > 0) {
    throw new ErrorCopia(`En la copia hay archivos que no se traen solos, y al cerrarla se perderían:\n${p.sueltos.map((s) => `    ${visible(s.ruta)} (${s.motivo})`).join('\n')}\n  No se ha cambiado nada. Qué hacer: llévatelos o bórralos de ${c.codigo} y repite.`);
  }
  if (p.aplicar.length > 0 && !comprobada(c)) {
    escribir('⚠  No consta que las pruebas pasen con lo que hay ahora en la copia: puede que alguna tarea no terminara o que alguien la editara después.');
    exigirPersona(ctx, 'Traer algo sin comprobar', 'fragua copia traer', true);
    await confirmar(ctx, escribir);
  }
  return conCandados(raiz, async () => {
    const rama = guardarEnLaRama(c, 'Lo construido en la copia');
    const r = traer(c);
    if (r.ok === false) { escribir(`✗ ${r.motivo}`); return 1; }
    anotar(raiz, 'Copia de trabajo traída', { copia: c.ficha.id, rama: c.ficha.rama, archivos: r.traidos });
    escribir(r.traidos === 0 ? '✓ Tu carpeta ya tenía todo lo de la copia.' : `✓ Hecho: ${r.traidos} archivo(s) de la copia están en tu carpeta, sin guardar en Git.\n  Lo que tenías antes está en la versión ${r.previa}. Para deshacerlo: fragua volver ${r.previa}`);
    decirRetirada(retirarCopia(c), c, escribir);
    if (rama.ok) escribir(`  La copia se ha cerrado. Su último commit era ${rama.commit.slice(0, 12)}.`);
    escribir('  Qué hacer: comprueba que todo va bien junto a tus propios cambios con fragua verificar --registrar.');
    return 0;
  });
}

/** @param {string} raiz @param {Contexto} ctx @param {(t: string) => void} escribir */
async function cmdDescartar(raiz, ctx, escribir) {
  const c = copiaActiva(raiz);
  if (c === null) { escribir('Este proyecto no tiene ninguna copia de trabajo: no hay nada que descartar.'); return 1; }
  if (c.fase === 'retirando') { decirRetirada(retirarCopia(c), c, escribir); return 0; }
  const { viva } = sinCerrar(raiz);
  if (viva) throw new ErrorCopia('Fragua está construyendo en la copia ahora mismo. No se ha cambiado nada: espera a que termine o párala.');
  let sinTraer = 0;
  if (c.entera) {
    const p = enseñar(c, false, escribir);
    sinTraer = p.aplicar.length + p.choques.length + p.sueltos.length;
    escribir(sinTraer > 0 ? `\n⚠  Vas a borrar la copia y su rama. ${sinTraer} archivo(s) NO están en tu carpeta y se perderán de aquí.` : '\nTodo lo que hay en la copia está ya en tu carpeta.');
  } else escribir(`⚠  La carpeta de la copia ya no está entera (${c.dir}). Se cerrará y se borrará su rama ${c.ficha.rama}.`);
  escribir('  Tu carpeta no se toca. Las tareas construidas en la copia quedarán pendientes de hacer.');
  exigirPersona(ctx, 'Descartar la copia', 'fragua copia descartar', true);
  await confirmar(ctx, escribir);
  return conCandados(raiz, async () => {
    const soltar = adquirir(path.join(raiz, '.sdd', 'motor', 'proyecto.lock'), 'La construcción de este proyecto');
    try {
      let commit = puntaDeLaRama(c.ficha);
      if (c.entera) {
        const r = guardarEnLaRama(c, 'Lo que había al descartar la copia');
        if (r.ok) commit = r.commit;
        else if (sinTraer > 0) throw new ErrorCopia(`No se pudo guardar un último commit para poder recuperarlo (${r.motivo}). No se ha borrado nada.\n  Qué hacer: copia lo que quieras de ${c.codigo} y borra a mano lo demás.`);
      }
      const tareas = darPorNoHechas(raiz, c.ficha.creada);
      anotar(raiz, 'Copia de trabajo descartada', { copia: c.ficha.id, rama: c.ficha.rama, commit, tareas });
      const r = retirarCopia(c);
      escribir('✓ Copia descartada. Tu carpeta está como estaba.');
      if (commit && commit !== c.ficha.base) escribir(`  Si te arrepientes, durante unas semanas: git branch recuperado ${commit.slice(0, 12)}`);
      if (tareas.length > 0) escribir(`  Quedan por hacer: ${tareas.join(', ')}. Para construirlas otra vez: fragua run`);
      decirRetirada(r, c, escribir);
      return 0;
    } finally { soltar(); }
  });
}

/** Las tareas que se tocaron desde que existe la copia dejan de contar como hechas: su código ya no está. @param {string} raiz @param {string} desde */
function darPorNoHechas(raiz, desde) {
  const log = new EventLog(path.join(raiz, '.sdd'));
  const eventos = eventosDelCiclo(log.readAll(), leerEstadoProyecto(raiz));
  const tocadas = new Set(eventos.filter((e) => String(e.ts) >= desde && ['task_started', 'task_completed', 'task_failed'].includes(e.type)).map((e) => String(e.taskId ?? e.payload?.['taskId'] ?? '')).filter(Boolean));
  for (const id of tocadas) log.append('task_skipped', { taskId: id, motivo: 'abortada', error: 'Se descartó la copia en la que se construyó' }, { taskId: id });
  return [...tocadas];
}

/** @param {string} raiz @param {string} message @param {Record<string, unknown>} datos */
function anotar(raiz, message, datos) {
  const log = new EventLog(path.join(raiz, '.sdd'));
  if (log.exists()) log.append('custom', { message, ...datos }, /** @type {any} */ ({ quien: actorActual() }));
}

/** @param {string} raiz @param {Contexto} ctx @param {(t: string) => void} escribir */
async function cmdLimpiar(raiz, ctx, escribir) {
  let propia = null;
  try { propia = copiaActiva(raiz); } catch { /* lo dice «fragua copia» */ }
  if (propia?.fase === 'retirando') {
    const r = retirarCopia(propia);
    decirRetirada(r, propia, escribir);
    if (r.ok) escribir('✓ Se terminó de borrar la copia de este proyecto.');
  }
  const { suyas, ajenas } = copiasHuerfanas();
  if (ajenas.length > 0) escribir(`Estas carpetas no tienen una ficha de Fragua que se pueda comprobar y no se tocan. Si no son tuyas, bórralas a mano:\n${ajenas.map((r) => `    ${r}`).join('\n')}`);
  if (suyas.length === 0) { escribir('No hay copias sin usar que borrar.'); return 0; }
  escribir(`Copias que creó Fragua y ya no usa ningún proyecto (${suyas.length}):`);
  for (const { ficha, porque } of suyas) escribir(`    ${dirDe(ficha.id)}\n      del ${ficha.creada.slice(0, 10)}, de ${visible(ficha.proyecto)}: ${porque}${resumenDe(ficha)}`);
  escribir('  Se borrarán con lo que tengan dentro. Mira antes si hay algo que quieras.');
  exigirPersona(ctx, 'Borrar copias', 'fragua copia limpiar', true);
  await confirmar(ctx, escribir);
  let mal = 0;
  for (const { ficha } of suyas) if (!borrarHuerfana(ficha).ok) { mal++; escribir(`⚠  No se pudo borrar del todo ${dirDe(ficha.id)}: ciérralo si lo tienes abierto y repite.`); }
  escribir(`✓ Borradas ${suyas.length - mal} de ${suyas.length}.`);
  return mal > 0 ? 1 : 0;
}

/** Cuánto hay en una huérfana que no está en ningún otro sitio. @param {import('../../core/copia/raiz.js').Ficha} ficha */
function resumenDe(ficha) {
  try { return `; ${cambiosDeLaCopia({ ficha, fase: 'activa', dir: dirDe(ficha.id), codigo: codigoDe(ficha), entera: true }).cambios.length} archivo(s) cambiados en ella`; } catch { return ''; }
}

/** @param {string[]} argv @param {Contexto} [ctx] @returns {Promise<number>} */
export async function cmdCopia(argv, ctx = {}) {
  const escribir = ctx.escribir ?? ((/** @type {string} */ t) => console.log(t));
  /** @type {string[]} */ const sueltos = [];
  let carpeta = '.';
  let detalle = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--detalle') detalle = true;
    else if (argv[i] === '--cwd' && argv[i + 1] !== undefined) carpeta = argv[++i];
    else if (argv[i].startsWith('--cwd=')) carpeta = argv[i].slice(6);
    else sueltos.push(argv[i]);
  }
  const [sub = 'ver', ...mas] = sueltos;
  if (mas.length > 0 || !['ver', 'traer', 'descartar', 'limpiar'].includes(sub)) { escribir(`✗ No se entiende «${visible(sueltos.join(' '))}». No se ha hecho nada.\n${USO}`); return 1; }
  try {
    const raiz = path.resolve(ctx.cwd ?? process.cwd(), carpeta);
    const dentro = fichaDeLaCarpeta(raiz);
    if (dentro) throw new ErrorCopia(textoDentroDeLaCopia(dentro));
    if (sub === 'traer') return await cmdTraer(raiz, ctx, escribir);
    if (sub === 'descartar') return await cmdDescartar(raiz, ctx, escribir);
    if (sub === 'limpiar') return await cmdLimpiar(raiz, ctx, escribir);
    ver(raiz, detalle, escribir);
    return 0;
  } catch (e) {
    if (e instanceof ErrorCopia || e instanceof ErrorVersiones || e instanceof ErrorBloqueado || e instanceof ErrorEnlace) { escribir(`✗ ${e.message}`); return 1; }
    const codigo = /** @type {any} */ (e)?.code;
    if (typeof codigo === 'string' && /^E[A-Z]+$/.test(codigo)) { escribir(`✗ El sistema no dejó leer o escribir ${/** @type {any} */ (e).path ?? 'un archivo'} (${codigo}). Ciérralo si lo tienes abierto y repite.`); return 1; }
    throw e;
  }
}
