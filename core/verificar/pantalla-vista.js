// @ts-check
/**
 * pantalla-vista.js — «La vi» (CA-001-06, E5-08), sin navegador y sin modelo.
 *
 * Si la especificación activa tiene pantalla (criterio de bloque-diseno.js), `verificar` dice «pantalla sin revisar»
 * hasta que una persona lo marca en su terminal tecleando un código (ADR-81). La marca se firma con la clave local y se
 * guarda en el estado del usuario, fuera del proyecto: un archivo del proyecto no puede fabricarla. Va ligada a la huella
 * de la especificación y de los archivos de pantalla.
 *
 * La persona puede adjuntar dos capturas hechas por ella, de anchos distintos (CA-001-10): la marca guarda la ruta, la
 * huella y el ancho de cada una.
 *
 * LÍMITES. Fragua no toma las capturas ni comprueba que muestren esa pantalla: nadie comprueba que la persona la abriera.
 * De cada imagen solo mira la estructura (firma, ancho de la cabecera y final del archivo), no la descodifica. La huella
 * cubre las vistas y estilos, los guiones de public/static/www/frontend/client, los que un HTML carga con <script src> y
 * los archivos de las tareas de pantalla; no las imágenes ni los módulos que esos guiones importen desde otras carpetas.
 */

import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { specActivaDeEstado } from '../aprobaciones-registro.js';
import { esPantalla } from '../ciclo/bloque-diseno.js';
import { esRutaDePrueba, SEGMENTOS_VETADOS, validarRuta } from '../ciclo/protocolo-archivos.js';
import { claveLocal, directorioDeEstado, existeEstado, firmar, firmaValida, rutaDeEstado } from '../estado-usuario.js';
import { leerEstadoProyecto } from '../state-store.js';

const ORDEN = 'fragua verificar --pantalla-vista';
const RE_VISTA = /\.(?:html?|css|scss|jsx|tsx|vue|svelte)$/i;
const RE_CLIENTE = /(?:^|\/)(?:public|static|www|frontend|client)\/.*\.(?:[cm]?js|ts)$/i;
const RE_GUION = /<script\b[^>]*?\bsrc\s*=\s*["']([^"'?#]+)/gi;
const CARPETAS_GENERADAS = new Set(['dist', 'build', 'coverage', '.next', '__pycache__', '.venv', 'venv', 'target', 'out', '.cache']);
const MAX_ARCHIVOS = 3000;
const MAX_BYTES = 2 * 1024 * 1024;
// Una captura real de escritorio pasa a menudo de 2 MB
const MAX_CAPTURA = 10 * 1024 * 1024;
const MAX_LISTA = 20;

/** @typedef {Record<string, string|undefined>} Entorno */
/** @typedef {{ spec: string, huella: string|null, archivos: string[], motivo?: string }} Pantalla */
/** @typedef {{ ruta: string, huella: string, ancho: number }} Captura */

const sha = (/** @type {string|Buffer} */ t) => createHash('sha256').update(t).digest('hex');
const limpio = (/** @type {string} */ t) => t.replace(/[\p{Cc}\p{Cf}]/gu, ' ');

/** Las tareas de una lista en cualquiera de sus dos formatos. @param {string} ruta @returns {any[]} */
function tareasDe(ruta) {
  let raw;
  try { raw = JSON.parse(readFileSync(ruta, 'utf8')); } catch { return []; }
  const t = raw?.tareas ?? raw;
  return t && typeof t === 'object' ? Object.values(t).filter((x) => x && typeof x === 'object') : [];
}

/** Las vistas, estilos y guiones de cliente del proyecto. Null: demasiados para mirarlos. @param {string} cwd */
function vistas(cwd) {
  /** @type {string[]} */ const salida = [];
  const pila = [''];
  while (pila.length > 0) {
    const rel = /** @type {string} */ (pila.pop());
    let entradas;
    try { entradas = readdirSync(join(cwd, rel), { withFileTypes: true }); } catch { continue; }
    for (const e of entradas) {
      const hijo = rel === '' ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) {
        const n = e.name.toLowerCase();
        if (!SEGMENTOS_VETADOS.includes(n) && !CARPETAS_GENERADAS.has(n)) pila.push(hijo);
      } else if (e.isFile() && (RE_VISTA.test(hijo) || RE_CLIENTE.test(hijo)) && !esRutaDePrueba(hijo)) {
        if (salida.push(hijo) > MAX_ARCHIVOS) return null;
      }
    }
  }
  return salida;
}

/** El contenido de un archivo del proyecto; null si no está. Lanza si es demasiado grande. @param {string} cwd @param {string} ruta */
function contenido(cwd, ruta) {
  const v = validarRuta(cwd, ruta);
  if (v.ok === false) return null;
  const abs = join(cwd, v.rutaPosix);
  let st;
  try { st = lstatSync(abs); } catch { return null; }
  if (!st.isFile()) return null;
  if (st.size > MAX_BYTES) throw new Error(`${ruta} es demasiado grande para seguir sus cambios`);
  return readFileSync(abs);
}

const FIRMA_PNG = Buffer.from('89504e470d0a1a0a', 'hex');

/** El ancho de un PNG entero (IHDR, datos e IEND); 0 si está incompleto. @param {Buffer} b */
function anchoPng(b) {
  let ancho = 0;
  let datos = false;
  for (let i = FIRMA_PNG.length; i + 12 <= b.length;) {
    const largo = b.readUInt32BE(i);
    const tipo = b.toString('latin1', i + 4, i + 8);
    if (i + 12 + largo > b.length) return 0;
    if (ancho === 0) {
      if (tipo !== 'IHDR' || largo !== 13 || b.readUInt32BE(i + 12) === 0) return 0;
      ancho = b.readUInt32BE(i + 8);
      if (ancho === 0) return 0;
    } else if (tipo === 'IDAT') datos = true;
    else if (tipo === 'IEND') return datos ? ancho : 0;
    i += 12 + largo;
  }
  return 0;
}

/** El ancho de un JPEG con su cabecera de imagen, sus datos y su marca de fin; 0 si está incompleto. @param {Buffer} b */
function anchoJpeg(b) {
  let ancho = 0;
  for (let i = 2; i + 4 <= b.length;) {
    if (b[i] !== 0xff) return 0;
    const marca = b[i + 1];
    if (marca === 0xff) { i += 1; continue; } // relleno
    if (marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) { i += 2; continue; }
    const largo = b.readUInt16BE(i + 2);
    if (largo < 2 || i + 2 + largo > b.length) return 0;
    // SOF0 a SOF15, salvo DHT (C4), JPG (C8) y DAC (CC)
    if (marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc) {
      if (largo < 8 || b.readUInt16BE(i + 5) === 0) return 0;
      ancho = b.readUInt16BE(i + 7);
    }
    // El fin se busca tras los datos: la miniatura de la cabecera trae el suyo
    if (marca === 0xda) return b.indexOf(Buffer.from([0xff, 0xd9]), i + 2 + largo) === -1 ? 0 : ancho;
    i += 2 + largo;
  }
  return 0;
}

/** Ruta, huella y ancho de una captura, los tres de una sola lectura. Lanza con el motivo. @param {string} cwd @param {string} ruta @returns {Captura} */
function leerCaptura(cwd, ruta) {
  const mal = (/** @type {string} */ motivo) => new Error(`«${limpio(ruta)}» ${motivo}`);
  const v = validarRuta(cwd, ruta);
  if (v.ok === false) {
    const motivos = { ruta_absoluta: 'no vale: usa una ruta relativa al proyecto', fuera_del_proyecto: 'está fuera del proyecto', enlace_simbolico: 'es un enlace: pon el archivo en el proyecto', ruta_no_portable: 'no es una ruta válida' };
    throw mal(/** @type {Record<string, string>} */ (motivos)[v.motivo] ?? 'está en una ruta vetada o protegida');
  }
  if (v.rutaPosix !== v.rutaPosixReal) throw mal('pasa por un enlace: pon el archivo en el proyecto');
  let st;
  try { st = lstatSync(v.absoluta); } catch { throw mal('no existe'); }
  if (!st.isFile()) throw mal('no es un archivo');
  const grande = mal(`es demasiado grande (máximo ${MAX_CAPTURA / 1024 / 1024} MB)`);
  if (st.nlink > 1) throw mal('tiene más de un enlace: pon una copia en el proyecto');
  if (st.size > MAX_CAPTURA) throw grande;
  const b = readFileSync(v.absoluta);
  if (b.length > MAX_CAPTURA) throw grande;
  if (b.length === 0) throw mal('está vacío');
  const esPng = b.subarray(0, FIRMA_PNG.length).equals(FIRMA_PNG);
  if (!esPng && !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) throw mal('no es una imagen PNG o JPEG');
  const ancho = esPng ? anchoPng(b) : anchoJpeg(b);
  if (ancho === 0) throw mal('es una imagen incompleta o dañada');
  return { ruta: v.rutaPosix, huella: sha(b), ancho };
}

/** Las dos capturas, de menor a mayor ancho. Lanza con el motivo. @param {string} cwd @param {string[]} rutas */
function leerCapturas(cwd, rutas) {
  if (rutas.length !== 2) throw new Error('hacen falta exactamente dos capturas: --capturas una.png,otra.png');
  const [a, b] = rutas.map((r) => leerCaptura(cwd, r)).sort((x, y) => x.ancho - y.ancho);
  if (a.ancho === b.ancho) throw new Error(`las dos capturas tienen el mismo ancho (${a.ancho} px): hacen falta dos anchos distintos`);
  return [a, b];
}

const anchosDe = (/** @type {Captura[]} */ c) => `${c[0].ancho} y ${c[1].ancho} px`;

/** Qué se dice de las capturas de una marca válida. @param {string} cwd @param {Captura[]|undefined} capturas */
function textoDeCapturas(cwd, capturas) {
  if (capturas === undefined) return ' (sin captura).';
  const distintas = capturas.filter((c) => {
    try { return leerCaptura(cwd, c.ruta).huella !== c.huella; } catch { return true; }
  });
  if (distintas.length === 0) return `, con dos capturas aportadas por la persona (${anchosDe(capturas)}); Fragua no las tomó ni comprueba qué muestran.`;
  return `. Ojo con las capturas: ${distintas.map((c) => `«${limpio(c.ruta)}» falta o cambió desde la marca`).join('; ')}.`;
}

/**
 * La pantalla de la especificación activa. Null: no la tiene (o no hay especificación).
 * @param {string} cwd @returns {Pantalla|null}
 */
function mirar(cwd) {
  const estado = leerEstadoProyecto(cwd);
  const spec = specActivaDeEstado(estado);
  if (typeof spec !== 'string' || spec === '' || /[\\/\0]|^\.\.?$/.test(spec)) return null;
  const dir = join(cwd, '.sdd', 'especificaciones', spec);
  let specMd;
  try { specMd = readFileSync(join(dir, 'spec.md'), 'utf8'); } catch { return null; }
  const comun = typeof estado.ciclo_desde === 'string' ? [] : tareasDe(join(cwd, '.sdd', 'estado-tareas.json'));
  const dePantalla = [...tareasDe(join(dir, '.estado-tareas.json')), ...comun]
    .map((t) => ({ ...t, archivos: (Array.isArray(t.archivos) ? t.archivos : []).filter((/** @type {unknown} */ a) => typeof a === 'string' && !esRutaDePrueba(a)) }))
    .filter(esPantalla);
  // Un criterio marcado `[pantalla]` basta; nombrarlo entre comillas invertidas o en un comentario, no
  const criterioDePantalla = specMd.replace(/<!--[\s\S]*?-->|`[^`\n]*`/g, '').includes('[pantalla]');
  if (dePantalla.length === 0 && !criterioDePantalla && !esPantalla({ descripcion: specMd })) return null;

  const falta = (/** @type {string} */ motivo) => ({ spec, huella: null, archivos: [], motivo });
  const delProyecto = vistas(cwd);
  if (delProyecto === null) return falta('hay demasiados archivos de pantalla para seguir sus cambios');
  try {
    const archivos = new Set([...delProyecto, ...dePantalla.flatMap((t) => t.archivos)]);
    for (const html of delProyecto.filter((r) => /\.html?$/i.test(r))) {
      for (const m of String(contenido(cwd, html) ?? '').matchAll(RE_GUION)) {
        if (/^(?:[a-z]+:|\/\/)/i.test(m[1])) continue;
        const ruta = posix.normalize(m[1].startsWith('/') ? m[1].slice(1) : posix.join(posix.dirname(html), m[1]));
        if (contenido(cwd, ruta) !== null) archivos.add(ruta);
      }
    }
    const lista = [...archivos].sort();
    const hay = lista.map((r) => [r, contenido(cwd, r)]);
    if (!hay.some(([, c]) => c !== null)) return falta('todavía no hay ningún archivo de pantalla que mirar');
    const huella = sha(JSON.stringify([spec, sha(specMd), ...hay.map(([r, c]) => [r, c === null ? null : sha(/** @type {Buffer} */ (c))])]));
    return { spec, huella, archivos: hay.filter(([, c]) => c !== null).map(([r]) => String(r)) };
  } catch (e) {
    return falta(e instanceof Error ? e.message : String(e));
  }
}

const nombreDeMarca = (/** @type {string} */ spec) => `pantalla-vista-${sha(spec).slice(0, 16)}.json`;

/** La marca válida para esta huella, o null. Solo lee. @param {string} cwd @param {Pantalla} p @param {Entorno} env */
function marcaDe(cwd, p, env) {
  try {
    if (p.huella === null || !existeEstado(cwd, env)) return null;
    const dir = rutaDeEstado(cwd, env);
    const { firma, ...marca } = JSON.parse(readFileSync(join(dir, nombreDeMarca(p.spec)), 'utf8'));
    if (marca.spec !== p.spec || marca.huella !== p.huella) return null;
    lstatSync(join(dir, 'clave')); // sin clave no hay firma que comprobar, y leer no la crea
    return firmaValida(claveLocal(dir), marca, firma) ? marca : null;
  } catch { return null; }
}

/**
 * Lo que `verificar` añade sobre la pantalla; null si no hay nada que decir. No cambia el veredicto.
 * @param {string} cwd @param {Entorno} [env] @returns {string|null}
 */
export function pantallaDe(cwd, env = process.env) {
  let p;
  // Un estado ilegible ya lo dice la comprobación de cobertura
  try { p = mirar(cwd); } catch { return null; }
  if (p === null) return null;
  const marca = marcaDe(cwd, p, env);
  if (marca) return `Pantalla vista por una persona el ${limpio(String(marca.cuando))}${textoDeCapturas(cwd, marca.capturas)} La marca deja de valer si cambian la pantalla o la especificación.`;
  const que = p.motivo ? `No se puede marcar todavía: ${limpio(p.motivo)}.` : `Ábrela, mírala y márcalo tú en tu terminal: ${ORDEN}`;
  return `Pantalla sin revisar (sin captura): «${limpio(p.spec)}» tiene pantalla y no hay marca de una persona para lo que hay ahora. ${que}`;
}

/**
 * La marca «la vi» (ADR-81): terminal real, fuera de integración continua y un código tecleado.
 * @param {string} cwd
 * @param {{ escribir: (t: string) => void, confirmar?: (escribir: (t: string) => void) => Promise<boolean>, env?: Entorno, stdin?: { isTTY?: boolean }, stdout?: { isTTY?: boolean }, capturas?: string[] }} o
 *   `confirmar`: el código tecleado; la entrega la línea de órdenes (cli/comandos/confirmar-persona.js). Sin ella no se marca
 * @returns {Promise<{ ok: boolean, texto: string }>}
 */
export async function marcarPantalla(cwd, o) {
  const env = o.env ?? process.env;
  const no = (/** @type {string} */ texto) => ({ ok: false, texto: `✗ No se ha marcado nada: ${texto}` });
  let p;
  try { p = mirar(cwd); } catch (e) { return no(e instanceof Error ? e.message : String(e)); }
  if (p === null) return no('la especificación activa no tiene pantalla (o no hay especificación activa).');
  if (p.huella === null) return no(`${limpio(String(p.motivo))}.`);
  if ((o.stdin ?? process.stdin).isTTY !== true || (o.stdout ?? process.stdout).isTTY !== true || env.CI) {
    return no(`lo marca una persona en un terminal real (no un asistente, una tubería ni integración continua).\n  Qué hacer: abre un terminal en esta carpeta y ejecuta tú: ${ORDEN}`);
  }
  /** @type {Captura[]|undefined} */ let capturas;
  try { capturas = o.capturas && leerCapturas(cwd, o.capturas); } catch (e) { return no(`${e instanceof Error ? e.message : String(e)}.`); }
  const con = capturas ? `con las capturas que aportas, de ${anchosDe(capturas)}: Fragua no las tomó ni comprueba que muestren esta pantalla` : 'sin captura: nadie más lo comprueba';
  o.escribir(`Vas a anotar que VISTE la pantalla de «${limpio(p.spec)}» (${con}). Hazlo solo si la abriste y la miraste.`);
  for (const c of capturas ?? []) o.escribir(`  captura (${c.ancho} px): ${limpio(c.ruta)}`);
  for (const r of p.archivos.slice(0, MAX_LISTA)) o.escribir(`  - ${limpio(r)}`);
  if (p.archivos.length > MAX_LISTA) o.escribir(`  … y ${p.archivos.length - MAX_LISTA} más`);
  if (!o.confirmar) return no('desde aquí no se puede pedir la confirmación.');
  if (!(await o.confirmar(o.escribir))) return no('el código no coincide o no hubo respuesta (cambia en cada intento).');
  // Entre la lectura y el código tecleado pudo cambiar lo que se firma
  try {
    if (mirar(cwd)?.huella !== p.huella) return no('la pantalla o la especificación cambiaron mientras confirmabas. Míralas y repite.');
    if (o.capturas && JSON.stringify(leerCapturas(cwd, o.capturas)) !== JSON.stringify(capturas)) return no('las capturas cambiaron mientras confirmabas. Repite.');
  } catch (e) {
    return no(`no se pudo volver a comprobar lo que ibas a firmar, que cambió mientras confirmabas: ${e instanceof Error ? e.message : String(e)}`);
  }
  try {
    const dir = directorioDeEstado(cwd, env);
    const marca = { version: 1, spec: p.spec, huella: p.huella, cuando: new Date().toISOString(), ...(capturas ? { capturas } : {}) };
    const ruta = join(dir, nombreDeMarca(p.spec));
    const temporal = `${ruta}.${process.pid}.tmp`;
    writeFileSync(temporal, `${JSON.stringify({ ...marca, firma: firmar(claveLocal(dir), marca) })}\n`, { mode: 0o600 });
    renameSync(temporal, ruta);
  } catch (e) {
    return no(e instanceof Error ? e.message : String(e));
  }
  return { ok: true, texto: 'Anotado en este equipo: viste la pantalla. Si cambian la pantalla o la especificación, volverá a «sin revisar».' };
}
