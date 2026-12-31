/**
 * memoria-consulta.js — Lectura y poda de la memoria del proyecto (.sdd/memoria/indice.jsonl).
 * Todo es puro y solo lee, salvo `podarIndice`, que reescribe el índice y solo la llaman el hook de memoria de Fragua
 * (`agent-memory.js`) y el ciclo al escribir sus propias entradas: no hay orden ni herramienta que se la dé a un agente
 * (la memoria de máquina está protegida contra su escritura, spec 2026-12-06, CA-005-03 y CA-005-04).
 *
 * Lo usan `query-memory.js` (consulta a mano) y el ciclo, que añade al primer mensaje del
 * implementador por turnos lo que la memoria dice de los archivos de la tarea (spec 2026-12-06, CA-005).
 * Cada entrada: { ts, fecha, agente, archivo, resumen, bytes, origen?: 'hook'|'ciclo', vigente_hasta? }.
 * Sin `origen` es del hook. Lo que se devuelve es texto escrito por agentes: quien lo pone en un
 * prompt lo envuelve como dato no confiable.
 */

import { closeSync, constants, existsSync, lstatSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { anadirConfinado, comprobarRutaConfinada } from './escritura-confinada.js';

/** Antigüedad máxima de lo que se inyecta: la misma ventana de consolidación que las decisiones */
export const DIAS_VIGENCIA = 90;
const DIA_MS = 86_400_000;
/** Techo del índice tras cada poda: entradas y bytes (lo que se pase primero). Spec 2026-12-06, CA-005-04 */
export const INDICE_MAX_ENTRADAS = 2000;
export const INDICE_MAX_BYTES = 1_048_576;
/** Cuánto puede adelantarse la fecha de una entrada (relojes desajustados) antes de descartarla */
const MARGEN_RELOJ_MS = 5 * 60_000;

/** @param {string} cwd @returns {any[]} */
export function cargarIndice(cwd) {
  const archivo = join(cwd, '.sdd', 'memoria', 'indice.jsonl');
  if (!existsSync(archivo)) return [];
  let texto;
  try { texto = readFileSync(archivo, 'utf8'); } catch { return []; }
  const entradas = [];
  for (const linea of texto.split('\n')) {
    if (!linea.trim()) continue;
    try {
      const e = JSON.parse(linea);
      // Una entrada de una versión anterior puede no traer `archivo`: se conserva para `fragua memoria consultar`; solo la búsqueda por rutas la ignora
      if (e && typeof e === 'object' && !Array.isArray(e)) entradas.push(e);
    } catch { /* una línea rota no tumba la consulta */ }
  }
  return entradas;
}

const normal = (/** @type {string} */ r) => String(r).replaceAll('\\', '/').replace(/^(\.\/)+/, '');
/**
 * La ruta tal como la nombra el proyecto: relativa y con `/`. Las herramientas suelen mandar la absoluta. Lo de fuera queda igual.
 * @param {string} cwd @param {string} ruta
 */
export function rutaDelProyecto(cwd, ruta) {
  const r = normal(ruta);
  const raiz = normal(cwd).replace(/\/+$/, '') + '/';
  const clave = (/** @type {string} */ t) => (process.platform === 'win32' ? t.toLowerCase() : t);
  return clave(r).startsWith(clave(raiz)) ? r.slice(raiz.length) : r;
}
const momento = (e) => (typeof e.ts === 'number' ? e.ts : Date.parse(e.ts ?? e.fecha ?? '') || 0);

/**
 * Entradas que tocan alguna de las rutas, vigentes, de la más reciente a la más antigua.
 * @param {string} cwd
 * @param {{ rutas: string[], agente?: string, limite?: number, ahora?: number }} opciones
 */
export function entradasQueTocan(cwd, { rutas, agente, limite = 8, ahora = Date.now() }) {
  const buscadas = new Set((rutas ?? []).map((r) => rutaDelProyecto(cwd, r)));
  if (buscadas.size === 0) return [];
  return cargarIndice(cwd)
    .filter((e) => typeof e.archivo === 'string')
    .map((e) => ({ ...e, archivo: rutaDelProyecto(cwd, e.archivo) }))
    .filter((e) => buscadas.has(e.archivo))
    .filter((e) => !agente || e.agente === agente)
    .filter((e) => !(typeof e.vigente_hasta === 'string' && Date.parse(e.vigente_hasta) < ahora))
    .filter((e) => ahora - momento(e) <= DIAS_VIGENCIA * DIA_MS)
    // Una fecha futura no caducaría nunca y quedaría la primera: fuera, salvo un desfase pequeño de reloj
    .filter((e) => momento(e) - ahora <= MARGEN_RELOJ_MS)
    .sort((a, b) => momento(b) - momento(a))
    .slice(0, Math.max(0, limite));
}

/**
 * Las entradas como líneas, sin pasar de `maxBytes` (se cortan entradas enteras).
 * @param {any[]} entradas @param {number} maxBytes
 */
export function formatearMemoria(entradas, maxBytes) {
  let texto = '';
  for (const e of entradas) {
    const linea = `- ${String(e.fecha ?? '').slice(0, 40)} · ${normal(e.archivo).slice(0, 300)} · ${String(e.agente ?? '').slice(0, 60)} · origen: ${e.origen === 'ciclo' ? 'ciclo' : 'hook'}: ${String(e.resumen ?? '').replace(/\s+/g, ' ').slice(0, 500)}\n`;
    if (Buffer.byteLength(texto + linea, 'utf8') > maxBytes) break;
    texto += linea;
  }
  return texto;
}

/**
 * La poda, sobre las entradas ya leídas (pura). Reglas, por orden:
 *  1. Fuera las de fecha futura (más allá del margen de reloj): la consulta tampoco las usa y no caducarían nunca.
 *  2. Fuera las vencidas (`vigente_hasta` pasada) y las de más de `DIAS_VIGENCIA` días: la caducidad que la consulta ya aplica al
 *     leer, escrita aquí en el archivo. La excepción es la entrada MÁS RECIENTE de cada archivo, que se conserva aunque haya caducado.
 *  3. Si aún pasan de `maxEntradas` o `maxBytes`, caen las más antiguas, primero las que no son la más reciente de su archivo.
 *     El tope manda: si solo quedan «las más recientes por archivo» y aún no caben, cae la más antigua de ellas.
 * Se conserva el orden del archivo.
 * @param {any[]} entradas
 * @param {{ ahora?: number, maxEntradas?: number, maxBytes?: number, dias?: number }} [opciones]
 * @returns {{ entradas: any[], caducadas: number, futuras: number, porTope: number }}
 */
export function podarEntradas(entradas, { ahora = Date.now(), maxEntradas = INDICE_MAX_ENTRADAS, maxBytes = INDICE_MAX_BYTES, dias = DIAS_VIGENCIA } = {}) {
  const items = entradas.map((e, orden) => ({ e, orden, t: momento(e), bytes: Buffer.byteLength(JSON.stringify(e), 'utf8') + 1, ultima: false, fuera: /** @type {string|null} */ (null) }));
  for (const it of items) if (it.t - ahora > MARGEN_RELOJ_MS) it.fuera = 'futura';
  // La más reciente de cada archivo (empate: la que va después en el archivo)
  /** @type {Map<string, typeof items[number]>} */
  const ultimaPorArchivo = new Map();
  for (const it of items) {
    if (it.fuera) continue;
    const k = normal(it.e.archivo);
    const previa = ultimaPorArchivo.get(k);
    if (!previa || it.t >= previa.t) ultimaPorArchivo.set(k, it);
  }
  for (const it of ultimaPorArchivo.values()) it.ultima = true;
  for (const it of items) {
    if (it.fuera || it.ultima) continue;
    const vencida = typeof it.e.vigente_hasta === 'string' && Date.parse(it.e.vigente_hasta) < ahora;
    if (vencida || ahora - it.t > dias * DIA_MS) it.fuera = 'caducada';
  }
  const vivas = () => items.filter((it) => !it.fuera);
  let total = 0; let n = 0;
  for (const it of vivas()) { total += it.bytes; n++; }
  // Candidatas a caer por el tope: primero las que no son la última de su archivo, de más antigua a más reciente; después las últimas
  const antiguedad = (a, b) => a.t - b.t || a.orden - b.orden;
  const candidatas = [...vivas().filter((it) => !it.ultima).sort(antiguedad), ...vivas().filter((it) => it.ultima).sort(antiguedad)];
  for (const it of candidatas) {
    if (n <= maxEntradas && total <= maxBytes) break;
    it.fuera = 'tope';
    n--; total -= it.bytes;
  }
  return {
    entradas: vivas().map((it) => it.e),
    caducadas: items.filter((it) => it.fuera === 'caducada').length,
    futuras: items.filter((it) => it.fuera === 'futura').length,
    porTope: items.filter((it) => it.fuera === 'tope').length,
  };
}

/**
 * ¿Se puede leer-reescribir o añadir a `.sdd/memoria/indice.jsonl` sin salir del proyecto? Mira CADA tramo con `lstat` (`.sdd`,
 * `.sdd/memoria` y el archivo): una unión o un enlace en cualquiera de ellos, algo que no sea carpeta o archivo normal, o un archivo con
 * más de un enlace (un enlace duro hacia un archivo de fuera no se distingue por su nombre) se rechaza. Verificación de cierre
 * 2026-12-05, V2-4: antes solo se miraba el último tramo y una unión en `.sdd` dejaba reescribir `<destino>/memoria/indice.jsonl`.
 * Es una comprobación previa, no un candado: quien pueda cambiar esas rutas entre la comprobación y la escritura no queda cubierto
 * (la apertura añade `O_NOFOLLOW` y vuelve a mirar el número de enlaces con el archivo ya abierto).
 * @param {string} cwd
 * @returns {{ ok: boolean, archivo: string, existe: boolean, motivo: string }}  motivo vacío si ok
 */
export function comprobarRutaDelIndice(cwd) {
  const archivo = join(cwd, '.sdd', 'memoria', 'indice.jsonl');
  const r = comprobarRutaConfinada(cwd, archivo);
  return { ok: r.ok, archivo, existe: r.existe, motivo: r.motivo };
}

/**
 * Añade una línea a `.sdd/memoria/indice.jsonl` comprobando antes la ruta (`escritura-confinada.js`): sin enlaces ni uniones en el camino,
 * sin seguir enlaces al abrir y con el número de enlaces del archivo ya abierto. Crea las carpetas que falten solo si ningún tramo
 * existente es un enlace. Nunca lanza.
 * @param {string} cwd @param {string} linea  sin el salto de línea final
 * @returns {{ ok: boolean, motivo?: string }}
 */
export function anadirAlIndice(cwd, linea) {
  return anadirConfinado(cwd, join(cwd, '.sdd', 'memoria', 'indice.jsonl'), linea + '\n');
}

/**
 * Poda `.sdd/memoria/indice.jsonl` con `podarEntradas`. La llaman el hook de memoria y el ciclo justo después de añadir sus
 * entradas, así el índice nunca queda por encima del tope tras una escritura. No crea nada, no sigue enlaces (si `.sdd`, `.sdd/memoria`
 * o el archivo son enlaces o uniones, no son normales o el archivo tiene más de un enlace, no toca nada: `comprobarRutaDelIndice`), escribe a un temporal de la misma carpeta y lo renombra, y si el archivo
 * cambió mientras se podaba (otra escritura a la vez) lo deja para la próxima. Las líneas ilegibles se descartan. Nunca lanza.
 * @param {string} cwd
 * @param {{ ahora?: number, maxEntradas?: number, maxBytes?: number, dias?: number }} [opciones]
 * @returns {{ podada: boolean, motivo?: string, antes?: { entradas: number, bytes: number }, despues?: { entradas: number, bytes: number }, caducadas?: number, futuras?: number, porTope?: number, ilegibles?: number }}
 */
export function podarIndice(cwd, opciones = {}) {
  const dir = join(cwd, '.sdd', 'memoria');
  const archivo = join(dir, 'indice.jsonl');
  const temporal = join(dir, `indice.jsonl.${process.pid}.tmp`);
  try {
    const ruta = comprobarRutaDelIndice(cwd);
    if (!ruta.ok) return { podada: false, motivo: ruta.motivo };
    if (!ruta.existe) return { podada: false, motivo: 'sin_indice' };
    const st = lstatSync(archivo);
    const texto = readFileSync(archivo, 'utf8');
    /** @type {Map<any, string>} */
    const lineaDe = new Map();
    const entradas = [];
    let ilegibles = 0;
    for (const linea of texto.split('\n')) {
      if (!linea.trim()) continue;
      try {
        const e = JSON.parse(linea);
        if (e && typeof e === 'object' && typeof e.archivo === 'string') { entradas.push(e); lineaDe.set(e, linea); } else ilegibles++;
      } catch { ilegibles++; }
    }
    const r = podarEntradas(entradas, opciones);
    const antes = { entradas: entradas.length, bytes: st.size };
    if (r.entradas.length === entradas.length && ilegibles === 0) return { podada: false, motivo: 'nada_que_podar', antes, despues: antes };
    const nuevo = r.entradas.map((e) => lineaDe.get(e)).join('\n') + (r.entradas.length ? '\n' : '');
    // Otra escritura a la vez: no se pisa
    const ahoraSt = statSync(archivo);
    if (ahoraSt.size !== st.size || ahoraSt.mtimeMs !== st.mtimeMs) return { podada: false, motivo: 'cambio_durante_la_poda' };
    const fd = openSync(temporal, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY, 0o644);
    try { writeSync(fd, nuevo, null, 'utf8'); } finally { closeSync(fd); }
    renameSync(temporal, archivo);
    return { podada: true, antes, despues: { entradas: r.entradas.length, bytes: Buffer.byteLength(nuevo, 'utf8') }, caducadas: r.caducadas, futuras: r.futuras, porTope: r.porTope, ilegibles };
  } catch {
    try { unlinkSync(temporal); } catch { /* no había temporal */ }
    return { podada: false, motivo: 'error' };
  }
}
