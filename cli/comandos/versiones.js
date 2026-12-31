// @ts-check
/**
 * `fragua versiones` y `fragua volver` — volver a algo que funcionaba, sin saber Git (spec 2026-12-29-volver-y-publicar).
 *
 * Listar y guardar lo puede hacer cualquiera: no cambia ningún archivo del proyecto. Volver lo confirma una persona: terminal real,
 * fuera de integración continua, sin un agente declarado y con el código tecleado. Salida: 0 hecho · 1 no se hizo.
 */
import * as path from 'node:path';
import { realpathSync } from 'node:fs';
import { actorActual, hayTerminal } from '../../core/actor.js';
import { ErrorBloqueado } from '../../core/ciclo/candado.js';
import { ErrorEnlace } from '../../core/escritura-segura.js';
import { EventLog } from '../../core/event-log.js';
import { ErrorSinArchivos, ErrorVersiones, guardarVersion, huellaDe, inventariar, listarVersiones } from '../../core/versiones/almacen.js';
import { ErrorCopia, raizDeCodigo, raizDeSdd } from '../../core/copia/raiz.js';
import { destinoDeCopia, destinoDeVersion, listarCopias, planificar, resolverVueltaAMedias, textoDeChoques, volver } from '../../core/versiones/volver.js';

export const USO_VERSIONES = `Uso: fragua versiones [--cwd <proyecto>]
       fragua versiones guardar ["qué tiene esta versión"] [--cwd <proyecto>]

Lista los puntos guardados de este proyecto, con su fecha. Fragua guarda uno antes de construir y otro al terminar cada tarea;
con «guardar» añades uno cuando quieras. Funciona con y sin Git, y no toca tu repositorio.

No se guarda: claves y contraseñas, archivos .env, bases de datos, dependencias, carpetas generadas, lo que Git ignora, los
archivos de más de 25 MB ni lo que es de Fragua o de tu asistente. Lo que no se guarda tampoco se toca al volver.
Se conservan 30 versiones y 500 MB como mucho: al pasar de ahí se quitan las más antiguas.

Para recuperar una: fragua volver <número>
Salida: 0 hecho · 1 no se pudo.`;

export const USO_VOLVER = `Uso: fragua volver <número> [--detalle] [--cwd <proyecto>]
       fragua volver <copia de la página> [--carpeta <carpeta>] [--cwd <proyecto>]

Deja los archivos del proyecto como estaban en esa versión (fragua versiones enseña cuáles hay). Antes te enseña qué cambiará,
guarda lo que tienes ahora y te pide un código, que tecleas tú en tu terminal: un asistente no puede hacerlo por ti.
Si te arrepientes, se vuelve igual a la versión que guardó. Si algo falla o se corta, todo queda como estaba.

No cambia: tus claves y .env, tus bases de datos, tu repositorio de Git (rama, commits y cambios preparados) ni nada de .sdd
(aprobaciones, registro y configuración).

  --detalle   enseña todos los archivos, no solo los primeros
  --carpeta   carpeta de la página, si es una copia antigua que no lo dice

Salida: 0 hecho · 1 no se cambió nada.`;

/**
 * @typedef {{ cwd?: string, env?: Record<string, string|undefined>, esTerminal?: () => boolean, confirmar?: (escribir: (t: string) => void) => Promise<boolean>,
 *   ahora?: Date, escribir?: (t: string) => void }} Contexto  `confirmar` la entrega cli/index.js: sin ella no se vuelve
 */

const consola = (/** @type {string} */ t) => console.log(t);
/** Los nombres de archivo los pone el proyecto: que no puedan borrar ni falsear la pantalla. */
const visible = (/** @type {string} */ t) => t.replace(/[\p{Cc}\p{Cf}]/gu, '?');
const dos = (/** @type {number} */ n) => String(n).padStart(2, '0');
const fecha = (/** @type {string} */ ts) => { const d = new Date(ts); return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`; };

/** Con una copia de trabajo abierta, las versiones son las de la copia: ahí es donde se construye. @param {string} proyecto @param {(t: string) => void} escribir */
function dondeSeConstruye(proyecto, escribir) {
  const codigo = raizDeCodigo(proyecto);
  if (codigo !== proyecto) escribir('Hay una copia de trabajo abierta: esto trata de la copia, no de tu carpeta (fragua copia).');
  return codigo;
}

/** @param {string[]} argv @param {string[]} conValor @param {string[]} sinValor */
function leerArgumentos(argv, conValor, sinValor) {
  /** @type {Record<string, string>} */ const v = {};
  /** @type {string[]} */ const sueltos = [];
  for (let i = 0; i < argv.length; i++) {
    const [nombre, ...pegado] = argv[i].split('=');
    if (!argv[i].startsWith('--')) sueltos.push(argv[i]);
    else if (sinValor.includes(argv[i])) v[argv[i]] = 'si';
    else if (conValor.includes(nombre)) {
      const valor = pegado.length > 0 ? pegado.join('=') : argv[++i];
      if (!valor || (pegado.length === 0 && valor.startsWith('--'))) return { error: `La opción ${nombre} necesita un valor.` };
      v[nombre] = valor;
    } else return { error: `Opción desconocida: ${nombre}.` };
  }
  return { v, sueltos };
}

/** Lo que se quedó fuera y conviene decir: claves y archivos enormes. @param {import('../../core/versiones/alcance.js').Omitido[]} omitidos */
const textoSinGuardar = (omitidos) => omitidos.filter((x) => x.clase === 'secreto' || x.clase === 'grande').map((x) => `${visible(x.ruta)} (${x.motivo})`).join('; ');

/** @param {ErrorSinArchivos} e */
function textoSinArchivos(e) {
  const fuera = textoSinGuardar(e.omitidos);
  return `⚠  No se guardó ninguna versión: no hay ningún archivo que guardar.${fuera ? ` Se quedó fuera: ${fuera}.` : ''}\n   Qué hacer: ${fuera ? 'quita del archivo lo que se dice y repite.' : 'comprueba que estás en la carpeta de tu proyecto.'}`;
}

/** Lo que falla sin ser un error de Fragua se dice; lo demás se lanza. @param {unknown} e */
function motivoDe(e) {
  if (e instanceof ErrorVersiones || e instanceof ErrorEnlace || e instanceof ErrorBloqueado || e instanceof ErrorCopia) return e.message;
  const codigo = /** @type {any} */ (e)?.code;
  if (typeof codigo === 'string' && /^E[A-Z]+$/.test(codigo)) return codigo === 'ENOSPC' ? 'No queda espacio en el disco.' : `El sistema no dejó leer o escribir ${/** @type {any} */ (e).path ?? 'un archivo'} (${codigo}).`;
  throw e;
}

/**
 * Deshace una vuelta que se cortó. Lo llaman estas órdenes y cli/index.js antes de cualquier otra.
 * @param {string} raiz @param {(t: string) => void} escribir
 * @returns {boolean} false si el proyecto sigue a medias
 */
export function avisarDeVueltaCortada(raiz, escribir) {
  const r = resolverVueltaAMedias(raiz);
  if (r.estado === 'ilegible') escribir('⚠  Había una nota de una vuelta a medias que no es de este equipo o está dañada: no se ha usado. Revisa tus archivos.');
  if (r.estado === 'en_marcha') { escribir('⚠  Hay otra orden de Fragua cambiando este proyecto. Espera a que termine.'); return false; }
  if (!('previa' in r)) return true;
  if (r.estado === 'deshecha') escribir(`⚠  La vuelta a ${r.hacia} se cortó a la mitad. Tus archivos están otra vez como antes de empezarla (versión ${r.previa}).`);
  else escribir(`⚠  La vuelta a ${r.hacia} se cortó y falta dejar como estaban: ${r.fallidos.map(visible).join(', ')}.\n   Qué hacer: cierra esos archivos y ejecuta fragua versiones. Tu trabajo está en la versión ${r.previa}.`);
  if (r.ajenos.length > 0) escribir(`   No se tocó lo que cambiaste después: ${r.ajenos.map(visible).join(', ')}. Lo de antes está en la versión ${r.previa}.`);
  return r.estado === 'deshecha';
}

/** @param {string[]} argv @param {Contexto} [ctx] @returns {Promise<number>} */
export async function cmdVersiones(argv, ctx = {}) {
  const escribir = ctx.escribir ?? consola;
  const a = leerArgumentos(argv, ['--cwd'], []);
  if ('error' in a) { escribir(`✗ ${a.error}\n${USO_VERSIONES}`); return 1; }
  const [sub, texto, ...mas] = a.sueltos;
  if ((sub !== undefined && sub !== 'guardar') || mas.length > 0) { escribir(`✗ No se entiende «${visible(a.sueltos.join(' '))}». Si la descripción tiene espacios, ponla entre comillas.\n${USO_VERSIONES}`); return 1; }
  try {
    const raiz = dondeSeConstruye(realpathSync(path.resolve(ctx.cwd ?? process.cwd(), a.v['--cwd'] ?? '.')), escribir);
    if (!avisarDeVueltaCortada(raiz, escribir)) return 1;
    if (sub === 'guardar') {
      const { version, nueva } = guardarVersion(raiz, { tipo: 'a_mano', descripcion: texto ?? 'Guardada a mano', ahora: ctx.ahora });
      const sinGuardar = textoSinGuardar(version.omitidos);
      escribir(nueva ? `${sinGuardar ? '⚠ ' : '✓'} Versión ${version.n} guardada: ${version.descripcion} (${version.archivos.length} archivo(s)).\n  Para volver a ella: fragua volver ${version.n}` : `✓ Nada cambió desde la versión ${version.n}, que ya está guardada.`);
      if (sinGuardar) escribir(`  Sin guardar: ${sinGuardar}. Si vuelves a esta versión, eso no se recupera.`);
      return 0;
    }
    const { versiones, ilegibles } = listarVersiones(raiz);
    const copias = listarCopias(raiz);
    if (versiones.length === 0 && copias.length === 0) {
      escribir('Todavía no hay ninguna versión guardada.\n  Fragua guarda una antes de construir y otra al terminar cada tarea.\n  Para guardar cómo está ahora: fragua versiones guardar "qué tiene"');
    }
    if (versiones.length > 0) {
      /** @type {string|null} */ let ahora = null;
      try { ahora = huellaDe(inventariar(raiz)); } catch { /* sin la marca: la lista sirve igual */ }
      escribir('Versiones guardadas, de la más reciente a la más antigua:\n');
      for (const v of versiones) escribir(`  ${String(v.n).padStart(3)}   ${fecha(v.ts)}   ${v.descripcion}${huellaDe(v) === ahora ? '   ← así está ahora' : ''}`);
      escribir('\nPara volver a una: fragua volver <número>. Te enseña qué cambia, guarda lo que tienes ahora y te pide confirmación.');
    }
    if (copias.length > 0) {
      escribir(`${versiones.length > 0 ? '\n' : ''}Copias de tu página:\n`);
      for (const c of copias) escribir(`  ${c.id}   ${fecha(c.ts)}${c.sitio === null ? '' : `   carpeta ${visible(c.sitio)}`}`);
      escribir(`\nPara volver a una: fragua volver ${copias[0].id}`);
    }
    if (ilegibles > 0) escribir(`\n⚠  ${ilegibles} versión(es) no se pueden usar: están dañadas o se guardaron en otro equipo.`);
    return 0;
  } catch (e) { escribir(e instanceof ErrorSinArchivos ? textoSinArchivos(e) : `✗ ${motivoDe(e)}`); return 1; }
}

/** @param {string} titulo @param {string[]} rutas @param {boolean} todo */
function lista(titulo, rutas, todo) {
  if (rutas.length === 0) return [];
  const ver = todo ? rutas : rutas.slice(0, 10);
  return [`  ${titulo} (${rutas.length}):`, ...ver.map((r) => `    ${visible(r)}`), ...(rutas.length > ver.length ? [`    … y ${rutas.length - ver.length} más (--detalle los enseña todos)`] : [])];
}

/** Lo que la vuelta no cambia y conviene saber. @param {string} raiz @param {string} ts @returns {string[]} */
function avisosDeTareas(raiz, ts) {
  const log = new EventLog(path.join(raizDeSdd(raiz), '.sdd'));
  const eventos = log.readAll();
  const estados = log.replayTaskStates(eventos);
  const hechas = [...estados].filter(([, e]) => e.estado === 'completada' && String(e.completedAt) > ts).map(([id]) => id);
  const espera = [...estados].filter(([, e]) => e.estado === 'en_revision').map(([id]) => id);
  return [
    ...(hechas.length > 0 ? [`  Ojo: Fragua seguirá dando por hechas ${hechas.join(', ')}, terminadas después de esa versión. Para repetirlas, ejecuta fragua aprobar spec y di que ya no valen.`] : []),
    ...(espera.length > 0 ? [`  Ojo: ${espera.join(', ')} espera tu decisión (fragua resume). Es mejor decidirla antes de volver.`] : []),
  ];
}

/** @param {string[]} argv @param {Contexto} [ctx] @returns {Promise<number>} */
export async function cmdVolver(argv, ctx = {}) {
  const escribir = ctx.escribir ?? consola;
  const env = ctx.env ?? process.env;
  const a = leerArgumentos(argv, ['--cwd', '--carpeta'], ['--detalle']);
  if ('error' in a) { escribir(`✗ ${a.error}\n${USO_VOLVER}`); return 1; }
  if (a.sueltos.length !== 1) { escribir(`✗ Falta decir a qué versión. Míralas con: fragua versiones\n${USO_VOLVER}`); return 1; }
  const cual = a.sueltos[0];
  try {
    const raiz = dondeSeConstruye(realpathSync(path.resolve(ctx.cwd ?? process.cwd(), a.v['--cwd'] ?? '.')), escribir);
    if (!avisarDeVueltaCortada(raiz, escribir)) return 1;
    const d = /^\d{1,6}$/.test(cual) ? destinoDeVersion(raiz, Number(cual)) : destinoDeCopia(raiz, cual, a.v['--carpeta']);
    if (!d) { escribir(`✗ No hay ninguna versión «${visible(cual)}» que se pueda usar. Míralas con: fragua versiones`); return 1; }
    const plan = planificar(raiz, d);
    if (plan.choques.length > 0) { escribir(`✗ ${textoDeChoques(plan.choques)}`); return 1; }
    const sinTocar = plan.sinTocar.map((x) => `${x.ruta} (${x.motivo})`);
    if (plan.pasos.length === 0) {
      escribir([`Tus archivos ya están como en ${d.nombre}. No hay nada que cambiar.`, ...lista('Se queda como está', sinTocar, true)].join('\n'));
      return 0;
    }
    const rutas = (/** @type {(p: import('../../core/versiones/volver.js').Paso) => boolean} */ f) => plan.pasos.filter(f).map((p) => p.ruta);
    const todo = '--detalle' in a.v;
    escribir([
      `Volver a ${d.nombre}: ${d.descripcion} (${fecha(d.ts)})`, '',
      ...lista('Vuelven a como estaban', rutas((p) => p.antes !== null && p.despues !== null), todo),
      ...lista('Aparecen otra vez', rutas((p) => p.antes === null), todo),
      ...lista('Se quitan, porque no existían entonces', rutas((p) => p.despues === null), todo),
      ...lista('Se quedan como están', sinTocar, todo), '',
      '  Antes se guarda todo lo que tienes ahora, para que puedas deshacerlo.',
      '  No cambian tus claves, tus bases de datos, tu repositorio de Git ni tus aprobaciones.',
      ...avisosDeTareas(raiz, d.ts),
    ].join('\n'));

    const actor = actorActual(env);
    if (!(ctx.esTerminal ?? hayTerminal)() || actor.tipo !== 'persona' || !ctx.confirmar) {
      escribir(`\n✗ No se cambió nada: volver lo confirma una persona, en su propia terminal (no un asistente, un guion ni la integración continua).\n  Qué hacer: abre una terminal en esta carpeta y ejecuta tú: fragua volver ${cual}`);
      return 1;
    }
    if (!(await ctx.confirmar(escribir))) { escribir('✗ El código no coincide o no hubo respuesta. No se cambió nada.'); return 1; }
    const r = volver(raiz, d, plan.huella, { ahora: ctx.ahora });
    if (r.ok === false) { escribir(`✗ ${r.motivo}`); return 1; }
    escribir(`✓ Listo: tus archivos están como en ${d.nombre}.\n  Lo que tenías está en la versión ${r.previa}. Para deshacerlo: fragua volver ${r.previa}`);
    return 0;
  } catch (e) { escribir(`✗ ${motivoDe(e)}`); return 1; }
}
