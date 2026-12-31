// @ts-check
/**
 * aprobacion-ejecucion.js — Lo que se ejecutaría al construir, hecho huella para que la aprobación lo cubra
 * (spec 2026-12-05-proteccion-que-no-se-baja, ADR-66)
 *
 * La aprobación de la especificación fija, además del texto de `spec.md`:
 *   - la configuración efectiva: las secciones de `.sdd/sdd.config.yaml` que el motor lee, sin comentarios;
 *   - las órdenes de prueba: la que se detecta para el proyecto y los guiones de `package.json`;
 *   - la definición de las tareas del proyecto (no su avance) y, si se pide, las de un archivo aparte.
 *
 * Desde E3-07 la huella lleva además `firma` (core/aprobacion-firma.js): plan, constitución, diseño, proveedor, tope y
 * aislamiento. Con ella, construir compara también con Docker. Sin ella (aprobación anterior) todo sigue como antes: solo
 * las pruebas en el equipo se comparan.
 *
 * LÍMITE. No entran las dependencias instaladas, la configuración propia del ejecutor de pruebas, el contenido de los
 * programas a los que llaman esas órdenes ni las variables de entorno con las que se lanza Fragua.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { diferenciasDeFirma, leerFirma, resumenDeFirma } from './aprobacion-firma.js';
import { SECCIONES_DEL_MOTOR, decodificarTexto, leerTextoDeConfig, prepararYaml } from './config-proyecto.js';
import { detectStack, ordenParaFirma } from './stack-detector.js';
import { leerDecision } from './decision-tecnica.js';
import { guionesPrevistos } from './ciclo/preparar.js';
import { leerRuta } from './ruta-del-proyecto.js';
import { leerEstadoProyecto } from './state-store.js';
import { avisoDeTecnologia } from './modos/ofrecible.js';
import { recorridoDelProyecto } from './modos/recorrido.js';
import { normalizarTareas, specActiva } from './tareas.js';
import { raizDeCodigo } from './copia/raiz.js';

export const VERSION_HUELLA = 1;

/** Campos de una tarea que cambian mientras se trabaja y no dicen qué se ejecuta */
const DE_AVANCE = new Set(['estado', 'estado_anterior', 'iniciada', 'completada', 'intentos', 'notas', 'resultado', 'ultima_actualizacion']);

/** @typedef {Record<string, string[]>} HuellaDeTareas  identificador → huellas de sus definiciones */
/**
 * @typedef {Object} Huella
 * @property {number} version
 * @property {Record<string, string>} config   sección del motor → huella
 * @property {string} orden                    huella de la orden de pruebas detectada
 * @property {Record<string, string>} guiones  guion de package.json → huella
 * @property {HuellaDeTareas} tareas           las del proyecto
 * @property {{ ruta: string, tareas: HuellaDeTareas }} [archivo]  las de un archivo aparte que se aprobó
 * @property {{ confirmadas: HuellaDeTareas, descartadas: string[] }} [tareas_hechas]  qué terminadas confirmó la persona (core/tareas-hechas.js)
 * @property {import('./aprobacion-firma.js').Firma} [firma]  lo que añade la firma única (E3-07); sin él, aprobación anterior
 */

export class ErrorEjecucion extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorEjecucion';
  }
}

const huellaDe = (/** @type {string} */ t) => createHash('sha256').update(t).digest('hex');

/** JSON con las claves en orden: la misma definición da la misma huella. @param {unknown} v @returns {string} */
function canonico(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canonico(x ?? null)).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = /** @type {Record<string, unknown>} */ (v);
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonico(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

/** @param {string} ruta @returns {string|null}  null si no existe */
function leerSiHay(ruta) {
  try { return decodificarTexto(readFileSync(ruta)); } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return null;
    throw new ErrorEjecucion(`No se puede leer ${ruta} (${/** @type {NodeJS.ErrnoException} */ (e).code ?? 'error'}): sin leerlo no se sabe qué se ejecutaría.`);
  }
}

/** @param {string} ruta */
function leerJsonSiHay(ruta) {
  const t = leerSiHay(ruta);
  if (t === null) return null;
  try { return JSON.parse(t); } catch { throw new ErrorEjecucion(`${ruta} no es un JSON válido: sin leerlo no se sabe qué se ejecutaría.`); }
}

/** El estado del proyecto por el lector único; ilegible detiene con su motivo. @param {string} cwd */
function estadoOParar(cwd) {
  try { return leerEstadoProyecto(cwd); } catch (e) { throw new ErrorEjecucion(/** @type {Error} */ (e).message); }
}

/** Las líneas de cada sección que el motor lee, sin comentarios ni líneas vacías. @param {string} cwd @returns {Record<string, string[]>} */
function seccionesDelMotor(cwd) {
  /** @type {Record<string, string[]>} */ const secciones = {};
  /** @type {string|null} */ let actual = null;
  for (const linea of prepararYaml(leerTextoDeConfig(cwd)).split('\n')) {
    if (/^\S/.test(linea) && !linea.startsWith('#')) {
      const nombre = /^(["']?)([\w.-]+)\1\s*:/.exec(linea)?.[2] ?? '';
      actual = SECCIONES_DEL_MOTOR.includes(nombre) ? nombre : null;
      if (actual !== null) secciones[actual] = [];
      continue;
    }
    if (actual === null) continue;
    const sin = (/["']/.test(linea) ? linea : linea.replace(/(^|\s)#.*$/, '')).trimEnd();
    if (sin.trim() !== '' && !sin.trim().startsWith('#')) secciones[actual].push(sin);
  }
  return secciones;
}

/** @param {string} cwd @returns {Record<string, string>} */
function guionesDelProyecto(cwd) {
  const t = leerSiHay(join(cwd, 'package.json'));
  if (t === null) return {};
  let guiones;
  try { guiones = JSON.parse(t)?.scripts; } catch { throw new ErrorEjecucion('package.json no es un JSON válido: sin leerlo no se sabe qué órdenes de prueba se ejecutarían.'); }
  if (guiones === null || typeof guiones !== 'object' || Array.isArray(guiones)) return {};
  return Object.fromEntries(Object.keys(guiones).sort().map((k) => [k, typeof guiones[k] === 'string' ? guiones[k] : canonico(guiones[k])]));
}

/** La línea de estado que escribe la metodología en tareas.md. Solo con uno de sus valores: otro texto ahí cuenta. */
const LINEA_DE_ESTADO = /^\*\*Estado:\*\*[ \t]*(?:(?:⬜|🔧|✅|❌|⏭️?)[ \t]*)?(?:pendiente|en[_ ]progreso|completada|bloqueada|omitida)[ \t]*$/gmu;

/** La definición de una tarea sin su avance; en el texto, una casilla marcada es la misma tarea. @param {any} t */
function definicion(t) {
  const limpia = Object.fromEntries(Object.entries(t ?? {}).filter(([k]) => !DE_AVANCE.has(k)));
  if (typeof limpia.prompt === 'string') {
    limpia.prompt = limpia.prompt.replace(/\r\n?/g, '\n').replace(LINEA_DE_ESTADO, '**Estado:**').replace(/^(\s*[-*]\s+)\[[ xX]\]/gm, '$1[ ]').trim();
  }
  return limpia;
}

/** Todas las tareas definidas, también las ya cerradas. @param {any} raw @param {string} [md] @returns {any[]} */
function todasLasTareas(raw, md = '') {
  if (raw === null) return [];
  const t = raw?.tareas;
  if (Array.isArray(t)) return t;
  if (!t || typeof t !== 'object') return [];
  return normalizarTareas({ tareas: Object.fromEntries(Object.entries(t).map(([id, x]) => [id, { .../** @type {object} */ (x), estado: undefined }])) }, md);
}

/** @param {string} cwd @param {Record<string, any>} estado @returns {any[]} */
function tareasDelProyecto(cwd, estado) {
  const tareas = todasLasTareas(leerJsonSiHay(join(cwd, '.sdd', 'estado-tareas.json')));
  const spec = specActiva(estado);
  if (spec) {
    const dir = join(cwd, '.sdd', 'especificaciones', String(spec));
    tareas.push(...todasLasTareas(leerJsonSiHay(join(dir, '.estado-tareas.json')), leerSiHay(join(dir, 'tareas.md')) ?? ''));
  }
  return tareas;
}

/** @param {any[]} tareas @returns {HuellaDeTareas} */
function huellaDeTareas(tareas) {
  /** @type {Map<string, Set<string>>} */ const porId = new Map();
  for (const t of tareas) {
    const id = String(t?.id ?? '');
    if (!porId.has(id)) porId.set(id, new Set());
    porId.get(id)?.add(huellaDe(canonico(definicion(t))));
  }
  return Object.fromEntries([...porId.keys()].sort().map((id) => [id, [.../** @type {Set<string>} */ (porId.get(id))].sort()]));
}

/** @param {string} cwd @param {string} dado */
function tareasDeArchivo(cwd, dado) {
  const ruta = isAbsolute(dado) ? dado : resolve(cwd, dado);
  const datos = leerJsonSiHay(ruta);
  if (datos === null) throw new ErrorEjecucion(`No existe el archivo de tareas ${dado}.`);
  if (!Array.isArray(datos) || datos.length === 0) throw new ErrorEjecucion(`${dado} no es una lista de tareas.`);
  return datos;
}

/** Texto que se enseña en el terminal: sin caracteres de control ni invisibles, y acotado. @param {unknown} t @param {number} [max] */
const visible = (t, max = 160) => {
  const s = String(t ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ');
  return s.length > max ? `${s.slice(0, max)}…` : s;
};

/** @param {string[]} lineas @param {number} max */
const acotadas = (lineas, max) => (lineas.length > max ? [...lineas.slice(0, max), `    … y ${lineas.length - max} más`] : lineas);

/** @param {any[]} tareas */
const lineasDeTareas = (tareas) => acotadas(tareas.map((t) => `    ${visible(t?.id, 40)}  ${visible(String(t?.prompt ?? '').split('\n')[0], 120)}`), 50);

/**
 * Lo que se ejecutaría ahora: su huella y el resumen que la persona lee antes de aprobar. Los dos salen de la misma lectura.
 * @param {string} cwd
 * @param {{ estado?: Record<string, any>, archivoTareas?: string, firma?: boolean, env?: NodeJS.ProcessEnv }} [o]
 *   `firma`: leer también lo que cubre la firma única
 * @returns {{ huella: Huella, resumen: string, datos: { secciones: Record<string, string[]>, orden: string, guiones: Record<string, string>, propias: any[], extra: any[]|null } }}
 *   `datos`: lo leído, para contarlo de otra forma sin volver a leer (core/firma-clara.js)
 */
export function leerEjecucion(cwd, o = {}) {
  const estado = o.estado ?? estadoOParar(cwd);
  const secciones = seccionesDelMotor(cwd);
  let decision = null;
  try { decision = leerDecision(cwd, estado); } catch (e) { throw new ErrorEjecucion(/** @type {Error} */ (e).message); }
  const codigo = raizDeCodigo(cwd);   // con una copia de trabajo, la orden y los guiones que se ejecutan son los de ella
  const orden = String(detectStack(codigo).test_cmd ?? '');
  // E4-04: con la carpeta vacía se firman también los guiones del manifiesto que creará el paso preparar
  const guiones = { ...guionesPrevistos(codigo, decision), ...guionesDelProyecto(codigo) };
  const propias = tareasDelProyecto(cwd, estado);
  const extra = o.archivoTareas === undefined ? null : tareasDeArchivo(cwd, o.archivoTareas);
  const firma = o.firma ? leerFirma(cwd, estado, o.env) : null;
  /** @type {Huella} */
  const huella = {
    version: VERSION_HUELLA,
    config: Object.fromEntries(Object.keys(secciones).sort().map((k) => [k, huellaDe(secciones[k].join('\n'))])),
    orden: huellaDe(ordenParaFirma(orden)),
    guiones: Object.fromEntries(Object.entries(guiones).map(([k, v]) => [k, huellaDe(v)])),
    tareas: huellaDeTareas(propias),
    ...(extra ? { archivo: { ruta: String(o.archivoTareas), tareas: huellaDeTareas(extra) } } : {}),
    ...(firma ? { firma } : {}),
  };
  const aviso = decision ? avisoDeTecnologia(leerRuta(cwd), decision.lenguaje) : null;
  const configuracion = Object.entries(secciones).flatMap(([k, v]) => [`    ${k}:`, ...v.map((l) => `    ${visible(l)}`)]);
  const resumen = [
    'Tu firma cubre también esto (si cambia, no se construye hasta que vuelvas a firmar):',
    ...(firma ? resumenDeFirma(firma) : []),
    ...(recorridoDelProyecto(cwd, estado) === 'pequeno' ? ['  Recorrido: cambio pequeño (menos documentos; las mismas comprobaciones)'] : []),
    ...(decision ? [`  Tecnología decidida: ${visible([decision.lenguaje, decision.marco, decision.datos].filter(Boolean).join(', '))}`] : []),
    ...(aviso ? [`  ${aviso}`] : []),
    '  La orden de pruebas y los guiones solo se comparan si las pruebas corren en tu equipo.',
    `  Orden de pruebas: ${visible(orden)}`,
    ...(Object.keys(guiones).length > 0 ? ['  Guiones de package.json:', ...acotadas(Object.entries(guiones).map(([k, v]) => `    ${visible(k, 60)}: ${visible(v)}`), 30)] : []),
    ...(configuracion.length > 0 ? ['  Configuración que se aplica:', ...acotadas(configuracion, 60)] : ['  Configuración: sin secciones propias del motor']),
    ...(propias.length > 0 ? [`  Tareas del proyecto (${propias.length}):`, ...lineasDeTareas(propias)] : ['  Tareas del proyecto: todavía ninguna; cuando existan tendrás que volver a aprobar']),
    ...(extra ? [`  Tareas de ${visible(o.archivoTareas)} (${extra.length}):`, ...lineasDeTareas(extra)] : []),
  ].join('\n');
  return { huella, resumen, datos: { secciones, orden, guiones, propias, extra } };
}

/** @param {Record<string, unknown>} antes @param {Record<string, unknown>} ahora @param {(k: string) => string} nombre */
function cambios(antes, ahora, nombre) {
  /** @type {string[]} */ const r = [];
  for (const k of [...new Set([...Object.keys(antes ?? {}), ...Object.keys(ahora)])].sort()) {
    const a = antes?.[k];
    const b = ahora[k];
    if (canonico(a ?? null) === canonico(b ?? null)) continue;
    r.push(`${nombre(visible(k, 60))} (${a === undefined ? 'nueva' : b === undefined ? 'quitada' : 'cambiada'})`);
  }
  return r;
}

/**
 * Qué ha cambiado desde que se aprobó. Lista vacía: nada.
 * @param {Huella} aprobada @param {Huella} actual
 * @param {{ soloEntorno?: boolean, aislado?: boolean, tareas?: any[] }} [o]  `soloEntorno`: configuración y órdenes de prueba;
 *   `aislado`: con Docker las órdenes de prueba no se comparan; `tareas`: las que se van a ejecutar
 * @returns {string[]}
 */
export function diferenciasDeEjecucion(aprobada, actual, o = {}) {
  if (aprobada?.version !== VERSION_HUELLA) return ['el formato de lo aprobado no es el de esta versión'];
  const r = [
    ...cambios(aprobada.config, actual.config, (k) => `la sección «${k}:» de .sdd/sdd.config.yaml`),
    ...(o.aislado || aprobada.orden === actual.orden ? [] : ['la orden de pruebas del proyecto (cambiada)']),
    ...(o.aislado ? [] : cambios(aprobada.guiones, actual.guiones, (k) => `el guion «${k}» de package.json`)),
  ];
  if (o.soloEntorno) return r;
  if (aprobada.firma && actual.firma) r.push(...diferenciasDeFirma(aprobada.firma, actual.firma));
  r.push(...cambios(aprobada.tareas, actual.tareas, (k) => `la tarea ${k}`));
  for (const t of o.tareas ?? []) {
    const id = String(t?.id ?? '');
    const h = huellaDe(canonico(definicion(t)));
    const aprobadas = [...(aprobada.tareas?.[id] ?? []), ...(aprobada.archivo?.tareas?.[id] ?? [])];
    if (!aprobadas.includes(h)) r.push(`la tarea ${visible(id, 60) || '(sin identificador)'} que se va a ejecutar no es ninguna de las que aprobaste (si viene de un archivo: fragua aprobar spec --tasks <archivo>)`);
  }
  return [...new Set(r)];
}
