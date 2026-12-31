// @ts-check
/**
 * versiones/volver.js — Volver a una versión guardada sin perder nada (spec 2026-12-29-volver-y-publicar, RF-003 y RF-004).
 *
 * Orden: guardar lo que hay ahora, comprobar que están todos los contenidos (los nuevos y los de vuelta atrás), anotar en
 * `en-curso.json` lo que se va a hacer, cambiar archivo a archivo y borrar la nota. Si algo falla se deshace en el momento; si el
 * proceso se corta, la siguiente orden de Fragua encuentra la nota y deshace. Un archivo que no es ni el de antes ni el de
 * después lo cambió otra persona o programa: no se pisa.
 *
 * Usa el candado y el sello del ciclo y la escritura segura del proyecto. No usa `Respaldo` (core/ciclo/respaldo.js) porque ese
 * solo conoce los archivos que escribió una tarea, no comprueba contenidos y no sabe continuar tras un corte.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { crearArchivo, escribirArchivo, leerArchivo, verificarRuta } from '../escritura-segura.js';
import { adquirir } from '../ciclo/candado.js';
import { raizDeSdd } from '../copia/raiz.js';
import { EventLog } from '../event-log.js';
import { DIRECTORIO_COPIAS, DIRECTORIO_NOTAS } from '../sitio/copia.js';
import { buscadorDeOmitidos, clave, recorrer } from './alcance.js';
import { ErrorVersiones, bloquearVersiones, enVersiones, escribirSellado, guardarConCandado, hayVueltaAMedias, huellaDe, inventariar, leerObjeto, leerSellado, leerVersion } from './almacen.js';

const NOTA = 'en-curso.json';
const CON_PERMISOS = process.platform !== 'win32';

/**
 * @typedef {import('./almacen.js').Archivo} Archivo
 * @typedef {{ nombre: string, n: number|null, ts: string, descripcion: string, archivos: Archivo[], omitidos: import('./alcance.js').Omitido[], leer: (a: Archivo) => Buffer|null, conserva: (ruta: string) => boolean }} Destino
 *   `conserva`: rutas de las que ese destino no sabe nada y no se deben quitar
 * @typedef {{ ruta: string, antes: string|null, modoAntes: number, despues: string|null, modo: number }} Paso
 * @typedef {{ pasos: Paso[], sinTocar: { ruta: string, motivo: string }[], choques: string[], huella: string }} Plan
 */

/** @param {string} abs @returns {Buffer|null} null si no hay un archivo normal */
function leer(abs) {
  try { return fs.lstatSync(abs).isFile() ? fs.readFileSync(abs) : null; } catch (e) {
    if (['ENOENT', 'ENOTDIR'].includes(/** @type {any} */ (e).code)) return null;
    throw e;
  }
}
const sha = (/** @type {Buffer|null} */ b) => (b === null ? null : createHash('sha256').update(b).digest('hex'));

/** @param {string} raiz @param {number} n @returns {Destino|null} */
export function destinoDeVersion(raiz, n) {
  const v = leerVersion(raiz, n);
  if (!v) return null;
  const omitido = buscadorDeOmitidos(v.omitidos);
  return { nombre: `la versión ${n}`, n, ts: v.ts, descripcion: v.descripcion, archivos: v.archivos, omitidos: v.omitidos, leer: (a) => leerObjeto(raiz, a.sha), conserva: (ruta) => omitido(ruta) !== undefined };
}

/** Las copias de `comprobar-sitio --copia`. @param {string} raiz @returns {{ id: string, ts: string, sitio: string|null, omitidos: string[] }[]} */
export function listarCopias(raiz) {
  const dir = path.join(raiz, ...DIRECTORIO_COPIAS.split('/'));
  let ids;
  try { verificarRuta(raiz, dir); ids = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && /^\d{8}-\d{6}-[0-9a-f]{8}$/.test(e.name)).map((e) => e.name); } catch { return []; }
  return ids.sort().reverse().map((id) => {
    const [, a, m, d, h, mi, s] = /** @type {RegExpExecArray} */ (/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)/.exec(id));
    /** @type {any} */ let nota = null;
    try { nota = JSON.parse(leerArchivo(raiz, path.join(raiz, ...DIRECTORIO_NOTAS.split('/'), `${id}.json`)) ?? 'null'); } catch { /* copia anterior a esta nota */ }
    const vale = typeof nota?.sitio === 'string' && Array.isArray(nota.omitidos);
    return { id, ts: `${a}-${m}-${d}T${h}:${mi}:${s}.000Z`, sitio: vale ? nota.sitio : null, omitidos: vale ? nota.omitidos.map(String) : [] };
  });
}

/**
 * Una copia del sitio como destino. Fuera de la carpeta del sitio no se quita nada; en una copia antigua, que no dice qué dejó
 * fuera, tampoco dentro.
 * @param {string} raiz @param {string} id @param {string} [carpeta]  obligatoria si la copia no dice de qué carpeta era
 * @returns {Destino|null}
 */
export function destinoDeCopia(raiz, id, carpeta) {
  const c = listarCopias(raiz).find((x) => x.id === id);
  if (!c) return null;
  const sitio = c.sitio ?? carpeta;
  if (sitio === undefined) throw new ErrorVersiones(`Esa copia no dice de qué carpeta era. Repite con --carpeta <carpeta de la página> (o --carpeta . si era la carpeta del proyecto).`);
  const pre = path.posix.normalize(sitio.replaceAll('\\', '/')).replace(/\/$/, '');
  if (pre.startsWith('..') || path.isAbsolute(sitio)) throw new ErrorVersiones('La carpeta de la página tiene que estar dentro del proyecto.');
  const base = path.join(raiz, ...DIRECTORIO_COPIAS.split('/'), id);
  const enSitio = (/** @type {string} */ r) => (pre === '.' ? r : `${pre}/${r}`);
  const r = recorrer(base);
  // El tope es para no quedarse a medias: una copia incompleta borraría lo que no se llegó a leer
  if (r.excede !== null) throw new ErrorVersiones(`La copia ${r.excede}: no se puede recuperar entera.`);
  /** @type {Archivo[]} */ const archivos = [];
  for (const a of r.archivos) archivos.push({ ruta: enSitio(a.ruta), sha: String(sha(leer(path.join(base, a.ruta)))), tam: a.tam, modo: a.modo });
  const fuera = buscadorDeOmitidos([...c.omitidos, ...r.omitidos.map((x) => x.ruta)].map((x) => ({ ruta: enSitio(x), clase: /** @type {const} */ ('secreto'), motivo: '' })));
  const dentro = (/** @type {string} */ ruta) => pre === '.' || clave(ruta).startsWith(`${clave(pre)}/`);
  return {
    nombre: `la copia ${id}`, n: null, ts: c.ts, descripcion: `Copia de la página (${sitio})`, archivos, omitidos: [],
    leer: (a) => { const b = leer(path.join(base, ...(pre === '.' ? a.ruta : a.ruta.slice(pre.length + 1)).split('/'))); return sha(b) === a.sha ? b : null; },
    conserva: (ruta) => c.sitio === null || !dentro(ruta) || fuera(ruta) !== undefined,
  };
}

/**
 * Qué cambiaría, sin escribir nada.
 * @param {string} raiz @param {Destino} d @param {import('./almacen.js').Inventario} [actual]
 * @returns {Plan}
 */
export function planificar(raiz, d, actual = inventariar(raiz)) {
  const ahora = new Map(actual.archivos.map((a) => [a.ruta, a]));
  const quiere = new Set(d.archivos.map((a) => a.ruta));
  const omitido = buscadorDeOmitidos(actual.omitidos);
  /** @type {Paso[]} */ const pasos = [];
  /** @type {{ ruta: string, motivo: string }[]} */ const sinTocar = [];
  for (const a of actual.archivos) {
    if (quiere.has(a.ruta)) continue;
    if (!d.conserva(a.ruta)) pasos.push({ ruta: a.ruta, antes: a.sha, modoAntes: a.modo, despues: null, modo: 0 });
    else if (d.n !== null) sinTocar.push({ ruta: a.ruta, motivo: 'no se guardó en esa versión' });
  }
  const seQuitan = new Set(pasos.map((p) => clave(p.ruta)));
  /** @type {string[]} */ const choques = [];
  for (const a of d.archivos) {
    const hay = ahora.get(a.ruta);
    if (hay && hay.sha === a.sha && (!CON_PERMISOS || (hay.modo & 0o111) === (a.modo & 0o111))) continue;
    const x = hay ? undefined : omitido(a.ruta);
    if (x) { sinTocar.push({ ruta: a.ruta, motivo: `ahora ${x.motivo}` }); continue; }
    if (!hay && estorba(raiz, a.ruta, seQuitan)) choques.push(a.ruta);
    pasos.push({ ruta: a.ruta, antes: hay?.sha ?? null, modoAntes: hay?.modo ?? 0, despues: a.sha, modo: a.modo });
  }
  return { pasos, sinTocar, choques, huella: huellaDe(actual) };
}

/** ¿Hay en ese sitio algo que no se va a quitar (una carpeta donde va un archivo, o al revés)? @param {string} raiz @param {string} ruta @param {Set<string>} seQuitan */
function estorba(raiz, ruta, seQuitan) {
  const partes = ruta.split('/');
  for (let i = 1; i <= partes.length; i++) {
    const rel = partes.slice(0, i).join('/');
    let st;
    try { st = fs.lstatSync(path.join(raiz, rel)); } catch { return false; }
    if (i < partes.length ? st.isDirectory() : false) continue;
    if (st.isDirectory()) return !soloLoQueSeQuita(raiz, rel, seQuitan);
    return !seQuitan.has(clave(rel));
  }
  return false;
}
/** @param {string} raiz @param {string} dir @param {Set<string>} seQuitan @returns {boolean} */
function soloLoQueSeQuita(raiz, dir, seQuitan) {
  return fs.readdirSync(path.join(raiz, dir), { withFileTypes: true }).every((e) => (e.isDirectory() ? soloLoQueSeQuita(raiz, `${dir}/${e.name}`, seQuitan) : seQuitan.has(clave(`${dir}/${e.name}`))));
}

/** Quita las carpetas que quedaron vacías, subiendo desde `ruta`. @param {string} raiz @param {string} ruta */
function quitarVacias(raiz, ruta) {
  for (let d = path.posix.dirname(ruta); d !== '.'; d = path.posix.dirname(d)) { try { fs.rmdirSync(path.join(raiz, d)); } catch { return; } }
}

/** Windows niega un cambio mientras un antivirus o un editor miran el archivo: se insiste un poco. @template T @param {() => T} fn @returns {T} */
function insistir(fn) {
  for (let i = 0; ; i++) {
    try { return fn(); } catch (e) {
      if (i >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes(/** @type {any} */ (e).code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40 * (i + 1));
    }
  }
}

/** Deja `ruta` como estaba en uno de los dos lados del paso. @param {string} raiz @param {string} ruta @param {Buffer|null} contenido @param {number} modo */
function poner(raiz, ruta, contenido, modo) {
  const abs = verificarRuta(raiz, path.join(raiz, ...ruta.split('/')));
  if (contenido === null) {
    insistir(() => fs.unlinkSync(abs));
    quitarVacias(raiz, ruta);
    return;
  }
  // Sin archivo previo se crea en exclusiva: si apareció uno mientras tanto, no se pisa
  if (!fs.existsSync(abs)) { if (!crearArchivo(raiz, abs, contenido, modo)) throw new Error('apareció un archivo con ese nombre'); } else insistir(() => escribirArchivo(raiz, abs, contenido, modo));
  if (CON_PERMISOS) fs.chmodSync(abs, modo);
}

/** Primero se quita y después se pone: así un archivo puede ocupar el sitio de una carpeta. @param {Paso[]} pasos @param {'antes'|'despues'} lado */
const enOrden = (pasos, lado) => [...pasos.filter((p) => p[lado] === null), ...pasos.filter((p) => p[lado] !== null)];

/**
 * Deshace lo hecho de una vuelta. No toca lo que no reconoce como suyo.
 * @param {string} raiz @param {Paso[]} pasos
 * @returns {{ ajenos: string[], fallidos: string[] }}
 */
function deshacer(raiz, pasos) {
  /** @type {string[]} */ const ajenos = [];
  /** @type {string[]} */ const fallidos = [];
  for (const p of enOrden(pasos, 'antes')) {
    try {
      const hay = sha(leer(path.join(raiz, ...p.ruta.split('/'))));
      if (hay === p.antes && !(CON_PERMISOS && hay !== null)) continue;
      if (hay !== null && hay !== p.despues && hay !== p.antes) { ajenos.push(p.ruta); continue; }
      if (p.antes === null) { poner(raiz, p.ruta, null, 0); continue; }
      const b = leerObjeto(raiz, p.antes);
      if (b === null) throw new Error('falta la copia');
      poner(raiz, p.ruta, b, p.modoAntes);
    } catch { fallidos.push(p.ruta); }
  }
  return { ajenos, fallidos };
}

/** Los dos candados: ni una tarea en marcha ni otra versión guardándose. El de la construcción está siempre en el proyecto. @param {string} raiz @returns {() => void} */
function bloquearTodo(raiz) {
  const proyecto = raizDeSdd(raiz);
  verificarRuta(proyecto, path.join(proyecto, '.sdd', 'motor'));
  const soltarCiclo = adquirir(path.join(proyecto, '.sdd', 'motor', 'proyecto.lock'), 'La construcción de este proyecto');
  try { const soltar = bloquearVersiones(raiz); return () => { soltar(); soltarCiclo(); }; } catch (e) { soltarCiclo(); throw e; }
}

/** @param {string} raiz @param {string} message @param {Record<string, unknown>} datos */
function anotar(raiz, message, datos) {
  const log = new EventLog(path.join(raizDeSdd(raiz), '.sdd'));
  // Un proyecto sin registro no estrena uno por esto; y el aviso no puede deshacer lo ya hecho
  try { if (fs.existsSync(log.path)) log.append('custom', { message, ...datos }); } catch { /* se dice por pantalla */ }
}

/**
 * Vuelve a `d`. La persona ya confirmó el plan cuya huella se recibe.
 * @param {string} raiz @param {Destino} d @param {string} huellaConfirmada
 * @param {{ ahora?: Date, alCambiar?: (hechos: number) => void, previa?: string }} [o]  `alCambiar`: solo para pruebas de corte; `previa`: cómo se
 *   llama la versión que guarda lo de ahora
 * @returns {{ ok: true, previa: number, cambiados: number, sinTocar: Plan['sinTocar'] } | { ok: false, motivo: string, estado: 'igual'|'a_medias', previa?: number }}
 */
export function volver(raiz, d, huellaConfirmada, o = {}) {
  const soltar = bloquearTodo(raiz);
  try {
    if (hayVueltaAMedias(raiz)) return { ok: false, estado: 'a_medias', motivo: 'Hay otra vuelta sin terminar. Ejecuta fragua versiones para resolverla.' };
    const { version: previa } = guardarConCandado(raiz, { tipo: 'antes_de_volver', descripcion: o.previa ?? `Antes de volver a ${d.nombre}`, ahora: o.ahora, conservar: d.n === null ? [] : [d.n] });
    const plan = planificar(raiz, d, previa);
    if (plan.huella !== huellaConfirmada) return { ok: false, estado: 'igual', motivo: 'Tus archivos cambiaron mientras confirmabas. No se cambió nada: mira otra vez los cambios y repite.' };
    if (plan.choques.length > 0) return { ok: false, estado: 'igual', motivo: textoDeChoques(plan.choques) };
    /** @type {Map<string, Archivo>} */ const nuevos = new Map(d.archivos.map((a) => [a.ruta, a]));
    const dado = (/** @type {Paso} */ p) => (p.despues === null ? null : d.leer(/** @type {Archivo} */ (nuevos.get(p.ruta))));
    for (const p of plan.pasos) {
      if (p.despues !== null && dado(p) === null) return { ok: false, estado: 'igual', motivo: `Falta o está dañada la copia guardada de «${p.ruta}». No se cambió nada.` };
      if (p.antes !== null && leerObjeto(raiz, p.antes) === null) return { ok: false, estado: 'igual', motivo: `No se pudo guardar antes «${p.ruta}». No se cambió nada.` };
    }
    escribirSellado(raiz, NOTA, { v: 1, previa: previa.n, hacia: d.nombre, pasos: plan.pasos });
    /** @type {Paso|null} */ let en = null;
    let hechos = 0;
    try {
      for (const p of enOrden(plan.pasos, 'despues')) {
        en = p;
        const abs = path.join(raiz, ...p.ruta.split('/'));
        if (sha(leer(abs)) !== p.antes) throw new Error('cambió mientras se volvía');
        poner(raiz, p.ruta, dado(p), p.modo);
        o.alCambiar?.(++hechos);
      }
    } catch (e) {
      const r = cerrarNota(raiz, plan.pasos);
      const donde = `No se pudo cambiar «${en?.ruta}» (${/** @type {any} */ (e)?.code ?? /** @type {Error} */ (e).message}).`;
      return r.fallidos.length === 0
        ? { ok: false, estado: 'igual', previa: previa.n, motivo: `${donde} Todo quedó como estaba. Cierra ese archivo si lo tienes abierto y repite.` }
        : { ok: false, estado: 'a_medias', previa: previa.n, motivo: `${donde} Falta dejar como estaban: ${r.fallidos.join(', ')}. Cierra esos archivos y ejecuta fragua versiones: termina de deshacerlo. Tu trabajo está en la versión ${previa.n}.` };
    }
    fs.unlinkSync(enVersiones(raiz, NOTA));
    anotar(raiz, `Vuelta a ${d.nombre}`, { version: d.n, previa: previa.n, cambiados: plan.pasos.length });
    return { ok: true, previa: previa.n, cambiados: plan.pasos.length, sinTocar: plan.sinTocar };
  } finally { soltar(); }
}

/** @param {string[]} choques */
export const textoDeChoques = (choques) => `No se puede poner ${choques.slice(0, 5).map((r) => `«${r}»`).join(', ')}: en ese sitio hay ahora otra cosa que no se guarda en las versiones. No se cambió nada. Mueve lo que hay ahí y repite.`;

/** Deshace y, si no quedó nada pendiente, quita la nota. @param {string} raiz @param {Paso[]} pasos */
function cerrarNota(raiz, pasos) {
  const r = deshacer(raiz, pasos);
  if (r.fallidos.length === 0) fs.unlinkSync(enVersiones(raiz, NOTA));
  return r;
}

/**
 * Termina una vuelta cortada: deja el proyecto como estaba antes de empezarla. Si quien la hace sigue vivo, no toca nada.
 * @param {string} raiz
 * @returns {{ estado: 'nada'|'en_marcha'|'ilegible' } | { estado: 'deshecha'|'pendiente', previa: number, hacia: string, ajenos: string[], fallidos: string[] }}
 */
export function resolverVueltaAMedias(raiz) {
  if (!hayVueltaAMedias(raiz)) return { estado: 'nada' };
  let soltar;
  try { soltar = bloquearTodo(raiz); } catch { return { estado: 'en_marcha' }; }
  try {
    if (!hayVueltaAMedias(raiz)) return { estado: 'nada' };
    const nota = leerSellado(raiz, NOTA);
    if (nota?.v !== 1) {
      // No la escribió esta persona en este equipo (o está dañada): no se obedece, y se aparta para no bloquear
      fs.renameSync(enVersiones(raiz, NOTA), enVersiones(raiz, `en-curso-ilegible-${Date.now()}.json`));
      return { estado: 'ilegible' };
    }
    const r = cerrarNota(raiz, nota.pasos);
    anotar(raiz, r.fallidos.length === 0 ? 'Vuelta cortada: se dejó todo como estaba' : 'Vuelta cortada: queda por deshacer', { previa: nota.previa, ajenos: r.ajenos, fallidos: r.fallidos });
    return { estado: r.fallidos.length === 0 ? 'deshecha' : 'pendiente', previa: nota.previa, hacia: nota.hacia, ...r };
  } finally { soltar(); }
}
