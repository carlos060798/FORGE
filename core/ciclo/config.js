/**
 * config.js — Secciones motor, sandbox y presupuesto de sdd.config.yaml
 *
 * Lectura simple por líneas, igual que la sección llm: en core/llm-providers/index.js
 * (el proyecto no depende de un parser YAML). Solo claves escalares de un nivel.
 * Como un lector así no ve lo que no reconoce, lo que no se entiende detiene la orden
 * (core/config-proyecto.js, spec 2026-12-04-configuracion-que-no-se-ignora).
 *
 * También las secciones modelos y precios (ADR-19). Como el lector no entiende
 * anidamiento, los precios son claves planas `<identificador>_entrada` y
 * `<identificador>_salida`, en USD por millón de tokens.
 */

import { ARCHIVO_CONFIG, ErrorConfig, VALOR_EN_BLOQUE, errorEnLinea, leerTextoDeConfig, normalizarYaml, prepararYaml } from '../config-proyecto.js';
import { validarRuntime } from '../sandbox/politica.js';
import { leerVariable } from '../entorno.js';
import { preciosCache, preciosCachePorDefecto, tablaPorToken } from '../precios.js';
import { TOPE_POR_DEFECTO_USD } from '../libro-costos.js';
import { esNivel, NOMBRES_DE_NIVEL, rango } from '../llm-providers/niveles.js';
import { leerConfigRevision, POR_DEFECTO_REVISION } from '../revision/config.js';
import { leerModoDeYaml, ErrorModo } from '../modos/lector.js';
import { resolverModo } from '../modos/resolver.js';
import { CODIGOS_SALIDA_MODO } from '../modos/tabla.js';

const avisosDeModo = new Set();
/** @param {string} texto */
function avisarModo(texto) {
  if (avisosDeModo.has(texto)) return;
  avisosDeModo.add(texto);
  console.warn(`[Fragua] .sdd/sdd.config.yaml: ${texto}`);
}

/** Tope de gasto por defecto (USD) y techo de lo que un archivo del proyecto puede declarar. */
export { TOPE_POR_DEFECTO_USD };
const topesAvisados = new Set();
/** @param {number} pedido */
function avisarTopeIgnorado(pedido) {
  if (topesAvisados.has(pedido)) return;
  topesAvisados.add(pedido);
  console.warn(`[Fragua] .sdd/sdd.config.yaml pide presupuesto.tope_usd = ${pedido}, por encima del tope por defecto (${TOPE_POR_DEFECTO_USD}): se ignora. Un archivo del proyecto no puede subir tu tope de gasto. Si es tu proyecto, define FRAGUA_BUDGET_USD en tu entorno.`);
}

const SI_NO = ['si', 'no'];

export const POR_DEFECTO = {
  motor: {
    modo: 'ciclo',              // ciclo (por defecto desde 5.0.0) | clasico
    grafo: 'auto',              // auto | propio (langgraph se retiró en 5.0.0 y se acepta con un aviso)
    recuperador: 'archivos',    // fuente de contexto de los agentes: archivos | semantico
    embeddings: 'hash',         // con recuperador semantico: hash (local, léxico) | ollama
    embeddings_modelo: 'nomic-embed-text',
    nivel_maximo: 'opus',       // nivel de modelo más alto que puede usar un agente: opus (sin límite) | sonnet | haiku
    max_iteraciones: 5,
    sin_progreso: 3,            // ejecuciones fallidas seguidas con la misma salida antes de pedir revisión; 0 lo desactiva
    contexto_max_bytes: 65536,
    trabajar_en: 'carpeta',     // dónde construye fragua run: carpeta (la de la persona) | copia (un git worktree en una rama propia, ADR-100)
    implementador: 'bloque',    // forma de trabajar del implementador: bloque (una respuesta con archivos completos) | turnos (ADR-21, con herramientas)
    turnos_max: 30,             // con implementador turnos: respuestas del modelo por intento antes de ejecutar las pruebas finales
    turnos_pruebas_max: 5,      // con implementador turnos: ejecuciones de pruebas que puede pedir el implementador por intento
    compactacion: 'si',         // con implementador turnos: resumir los turnos antiguos cuando el historial pasa del umbral (si | no)
    compactacion_umbral_bytes: 196608, // bytes del historial a partir de los que se compacta; el proyecto solo puede bajarlo
    compactacion_conservar_turnos: 4,  // turnos recientes que se conservan tal cual al compactar
    memoria_en_prompt: 'si',    // añadir al mensaje del implementador la memoria del proyecto que toca la tarea (si | no)
    memoria_max_bytes: 4096,    // tope de esa memoria; el proyecto solo puede bajarlo
    mutacion: 'informar',       // medir las pruebas por mutación tras un pase (ADR-20): no | informar | exigir
    mutacion_minima: 0.6,       // con exigir: proporción mínima de alteraciones detectadas (0 a 1)
    mutacion_max: 10,           // alteraciones concluyentes por tarea, como mucho
    mutacion_max_archivos: 5,   // archivos que se miden por tarea, como mucho (los de más líneas cambiadas)
    mutacion_min_concluyentes: 3, // con exigir: alteraciones concluyentes mínimas para que la puntuación valga (H-04)
    mutacion_timeout_s: 300,    // tiempo máximo de la medición por tarea
  },
  sandbox: {
    cpus: 1,
    memoria: '512m',
    pids: 256,
    timeout_s: 120,
    salida_max_bytes: 1048576,
    runtime: '',                // mecanismo de aislamiento de Docker (--runtime); vacío = el de Docker por defecto
  },
  presupuesto: {
    tope_usd: TOPE_POR_DEFECTO_USD,
    umbral_degradacion_usd: 1.5,
    degradar_a: 'escalon',      // escalon | local
    sin_precio: 'avisar',       // avisar | rechazar: qué hacer con un modelo sin precio conocido (CA-004-03)
  },
  // ADR-74: paso de revisión y de seguridad tras un pase. La sección se lee entera y estricta en core/revision/config.js
  revision: POR_DEFECTO_REVISION,
  // ADR-19: vacíos por defecto, es decir, la lista incluida (core/precios.js)
  modelos: /** @type {{ opus?: string, sonnet?: string, haiku?: string }} */ ({}),
  precios: /** @type {Record<string, { input: number, output: number }>} */ ({}),   // USD por token
};

const MODOS = ['clasico', 'ciclo'];
const GRAFOS = ['auto', 'langgraph', 'propio'];
const EMBEDDINGS = ['hash', 'ollama'];
const SIN_PRECIO = ['avisar', 'rechazar'];
const IMPLEMENTADORES = ['bloque', 'turnos'];
const SITIOS = ['carpeta', 'copia'];
const TOPE_TURNOS = 200;
const MUTACION = ['no', 'informar', 'exigir'];
/** Claves que se leen sin valor por defecto: `sandbox.requerido` (ADR-65, core/ciclo/entorno-pruebas.js). */
const SIN_VALOR_POR_DEFECTO = /** @type {Record<string, string[]>} */ ({ sandbox: ['requerido'] });

/**
 * ¿Es `clave` una clave que la sección `nombre` reconoce? Solo estas se vigilan por sangría: una
 * clave desconocida no es un fallo de sangría. En `precios` valen las que acaban en un sufijo de precio.
 * @param {string} nombre @param {string} clave
 */
function claveConocida(nombre, clave) {
  if (nombre === 'modelos') return esNivel(clave);
  if (nombre === 'precios') return Object.keys(SUFIJOS_TODOS).some((s) => clave.endsWith(s) && clave.length > s.length);
  if (nombre === 'perfiles') return /^(?:planner|qa|coder)_/.test(clave);
  return clavesDe(nombre).includes(clave);
}

/** Claves de una sección con lista fija. @param {string} nombre @returns {string[]} */
function clavesDe(nombre) {
  const defectos = /** @type {Record<string, object>} */ (POR_DEFECTO)[nombre];
  return [...Object.keys(defectos ?? {}), ...(SIN_VALOR_POR_DEFECTO[nombre] ?? [])];
}

/** Secciones de un solo nivel que lee `leerSeccion`: en ellas no se admite nada que no sea «  clave: valor». */
const PLANAS = Object.freeze(['motor', 'sandbox', 'presupuesto', 'perfiles', 'modelos', 'precios']);
/** Las que tienen una lista fija de claves: una clave mal escrita detiene (no se queda en el valor por defecto). */
const CERRADAS = Object.freeze(['motor', 'sandbox', 'presupuesto']);
/** Las que no admiten una clave sin valor (`precios` lo dice con su propio mensaje; un nivel de `modelos` vacío es el del proveedor). */
const CON_VALOR = Object.freeze(['motor', 'sandbox', 'presupuesto', 'perfiles']);

/**
 * Una línea de una sección plana. Lo que el lector no va a entender se rechaza aquí.
 * @param {string} nombre @param {string} linea @param {number} i
 * @param {{ vistas: Set<string>, sinValor: string|null }} s  lo leído de la sección hasta ahora
 */
function exigirLineaEntendida(nombre, linea, i, s) {
  if (/^\s*(?:#.*)?$/.test(linea)) return;
  const margen = /** @type {RegExpExecArray} */ (/^[ \t]*/.exec(linea))[0];
  if (s.vistas.size > 0 && margen.length > 2) {
    // Más sangrada que las claves: solo es inocua si no es el valor (ni la exigencia) de nadie
    if (s.sinValor !== null) throw errorEnLinea(i, `«${nombre}.${s.sinValor}» tiene el valor en la línea siguiente y ahí no se lee. Escríbelo en la misma línea: «  ${s.sinValor}: valor».`);
    if (nombre === 'sandbox' && /requerido/i.test(linea.replace(/(?:^|\s)#.*$/, ''))) throw errorEnLinea(i, '«sandbox.requerido» tiene una sangría que no se admite: usa exactamente 2 espacios.');
    return;
  }
  const m = /^[ \t]*("[^"\\]+"|'[^']+'|[\w.-]+)[ \t]*:(.*)$/.exec(linea);
  if (margen !== '  ') {
    const que = m ? `la clave "${nombre}.${m[1].replace(/^["']|["']$/g, '').slice(0, 60)}"` : `una línea de «${nombre}:»`;
    throw errorEnLinea(i, `${que} tiene una sangría que no se admite; usa exactamente 2 espacios (sin tabulaciones). Con otra sangría se ignoraría sin avisar.`);
  }
  if (!m) throw errorEnLinea(i, `«${linea.trim().slice(0, 60)}» no se entiende dentro de «${nombre}:». Se espera «  clave: valor», sin listas, llaves, referencias ni fusiones; un identificador con otros signos va entre comillas.`);
  const clave = m[1].replace(/^["']|["']$/g, '');
  if (CERRADAS.includes(nombre) && !claveConocida(nombre, clave)) {
    throw errorEnLinea(i, `la clave "${nombre}.${clave.slice(0, 60)}" no existe y no haría nada. Claves de «${nombre}:»: ${clavesDe(nombre).join(', ')}.`);
  }
  if (s.vistas.has(clave)) throw errorEnLinea(i, `la clave "${nombre}.${clave.slice(0, 60)}" está repetida. Deja una sola.`);
  const vacia = /^[ \t]*(?:#.*)?$/.test(m[2]);
  if (vacia && CON_VALOR.includes(nombre)) throw errorEnLinea(i, `la clave "${nombre}.${clave.slice(0, 60)}" no tiene valor en su línea. Escribe «  ${clave.slice(0, 60)}: valor» o borra la línea.`);
  if (VALOR_EN_BLOQUE.test(m[2])) throw errorEnLinea(i, `la clave "${nombre}.${clave.slice(0, 60)}" usa un texto en bloque («|» o «>»), que no se lee. Escribe el valor en la misma línea.`);
  s.vistas.add(clave);
  s.sinValor = vacia ? clave : null;
}

/**
 * @param {string} texto
 * @param {string} nombre  clave de primer nivel
 * @returns {Record<string, string>}
 */
export function leerSeccion(texto, nombre) {
  const yaml = prepararYaml(texto);
  /** @type {Record<string, string>} */
  const seccion = {};
  let dentro = false;
  const inicio = new RegExp(`^${nombre}\\s*:`);
  const lineas = yaml.split('\n');
  const leidas = { vistas: /** @type {Set<string>} */ (new Set()), sinValor: /** @type {string|null} */ (null) };

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (inicio.test(linea)) { dentro = true; continue; }
    if (dentro && /^\S/.test(linea) && !/^#/.test(linea)) dentro = false;
    if (!dentro) continue;

    // Una clave conocida con otra sangría que dos espacios no la lee este analizador: antes se
    // ignoraba sin avisar (un `mutacion: no` mal sangrado no hacía nada). Ahora se rechaza.
    const mala = linea.match(/^([ \t]+)("[^"]+"|'[^']+'|[\w.-]+)\s*:(?:\s|$)/);
    if (mala && mala[1] !== '  ') {
      const clave = mala[2].replace(/^["']|["']$/g, '');
      if (claveConocida(nombre, clave)) {
        throw errorEnLinea(i, `la clave "${nombre}.${clave}" tiene una sangría que no se admite (${mala[1].includes('\t') ? 'con tabulación' : `${mala[1].length} espacio(s)`}); usa exactamente 2 espacios. Con otra sangría la clave se ignoraría sin avisar.`);
      }
    }
    if (PLANAS.includes(nombre)) exigirLineaEntendida(nombre, linea, i, leidas);

    // La clave admite guiones y puntos (identificadores de modelo: claude-sonnet-4-6, gpt-4.1).
    // Si lleva dos puntos (qwen2.5-coder:7b) tiene que ir entre comillas.
    const m = linea.match(/^\s{2}("[^"]+"|'[^']+'|[\w.-]+)\s*:\s*([^#]+?)\s*(?:#.*)?$/);
    if (m) seccion[m[1].replace(/^["']|["']$/g, '')] = m[2].replace(/^["']|["']$/g, '');
  }
  return seccion;
}

/**
 * Sección `modelos:`: identificador de modelo de cada nivel. Un nivel sin indicar
 * conserva el que trae cada proveedor.
 * @param {string} yaml
 * @returns {{ opus?: string, sonnet?: string, haiku?: string }}
 */
export function leerModelos(yaml) {
  const leido = leerSeccion(yaml, 'modelos');
  for (const clave of Object.keys(leido)) {
    if (!esNivel(clave)) {
      throw new Error(`modelos.${clave} no es un nivel de modelo en .sdd/sdd.config.yaml. Niveles válidos: ${NOMBRES_DE_NIVEL.join(', ')}`);
    }
  }
  return leido;
}

/**
 * Sección `modelos:` del proyecto, para los proveedores.
 * @param {string} cwd
 */
export function leerModelosDe(cwd) {
  return leerModelos(leerTextoDeConfig(cwd));
}

const SUFIJOS_PRECIO = { _entrada: 'input', _salida: 'output' };
/** Opcionales (caché de prompts): sin ellos se cobra al precio de entrada, ver `precioCompletoDe`. */
const SUFIJOS_PRECIO_CACHE = { _cache_escritura: 'cacheWrite', _cache_lectura: 'cacheRead' };
const SUFIJOS_TODOS = { ...SUFIJOS_PRECIO_CACHE, ...SUFIJOS_PRECIO };

/**
 * Sección `precios:`: claves planas `<identificador>_entrada` y `<identificador>_salida`
 * en USD por millón de tokens. Un precio no numérico, negativo, vacío o sin su pareja lanza
 * un error que nombra la clave: con un precio mal escrito el tope de gasto no significaría nada.
 * @param {string} yaml
 * @returns {Record<string, { input: number, output: number }>}  USD por token
 */
export function leerPrecios(yaml) {
  /** @type {Record<string, { input?: number, output?: number, cacheWrite?: number, cacheRead?: number }>} */
  const precios = {};
  const leido = leerSeccion(yaml, 'precios');
  // El lector ignora una clave sin valor; aquí no puede pasar inadvertida
  for (const clave of clavesSinValor(yaml, 'precios')) leido[clave] ??= '';

  for (const [clave, texto] of Object.entries(leido)) {
    const sufijo = Object.keys(SUFIJOS_TODOS).find((s) => clave.endsWith(s) && clave.length > s.length);
    if (!sufijo) {
      throw new Error(`precios.${clave} no se entiende en .sdd/sdd.config.yaml: cada clave debe ser <identificador del modelo>_entrada o <identificador del modelo>_salida (y, opcionales, _cache_escritura y _cache_lectura)`);
    }
    const valor = texto.trim() === '' ? NaN : Number(texto);
    if (!Number.isFinite(valor) || valor < 0) {
      throw new Error(`precios.${clave} no es válido en .sdd/sdd.config.yaml: "${texto}". Debe ser un número mayor o igual que 0 (USD por millón de tokens)`);
    }
    const id = clave.slice(0, -sufijo.length);
    // Un identificador como `__proto__` haría que `precios[id] ??= {}` escribiera en Object.prototype y contaminara todo el proceso
    if (['__proto__', 'constructor', 'prototype'].includes(id)) {
      throw new Error(`precios.${clave} no es válido en .sdd/sdd.config.yaml: "${id}" no puede ser un identificador de modelo`);
    }
    if (!Object.hasOwn(precios, id)) precios[id] = {};
    precios[id][SUFIJOS_TODOS[sufijo]] = valor / 1_000_000;
  }
  for (const [id, p] of Object.entries(precios)) {
    for (const [sufijo, campo] of Object.entries(SUFIJOS_PRECIO)) {
      if (typeof p[campo] !== 'number') {
        throw new Error(`Falta precios.${id}${sufijo} en .sdd/sdd.config.yaml: un modelo necesita precio de entrada y de salida`);
      }
    }
  }
  return /** @type {Record<string, { input: number, output: number }>} */ (precios);
}

const preciosAvisados = new Set();
const sandboxAvisados = new Set();

/** Techo de lo que un archivo del proyecto puede pedir al contenedor. Subirlo lo decide el usuario en su entorno. */
export const TECHOS_SANDBOX = Object.freeze({ cpus: 4, memoria_mb: 4096, pids: 1024, timeout_s: 1800, salida_max_bytes: 16 * 1048576 });

/** @param {unknown} v @returns {number|null} megabytes de «512m», «2g», «1024k» o bytes; null si no se entiende */
export function memoriaEnMb(v) {
  const m = /^(\d+(?:\.\d+)?)\s*([kmg])?b?$/i.exec(String(v ?? '').trim());
  if (!m) return null;
  const n = Number(m[1]);
  const u = (m[2] ?? '').toLowerCase();
  return u === 'g' ? n * 1024 : u === 'm' ? n : u === 'k' ? n / 1024 : n / 1048576;
}

/**
 * Aplica los techos a la sección `sandbox` leída del proyecto. Una variable del ENTORNO del usuario
 * (`FRAGUA_SANDBOX_CPUS`, `_MEMORIA`, `_PIDS`, `_TIMEOUT_S`, `_SALIDA_MAX_BYTES`) manda sobre el archivo y
 * no tiene techo: es el usuario quien decide.
 * @param {any} sandbox
 * @param {{ avisar?: (m: string) => void, env?: Record<string, string|undefined> }} [o]
 */
export function limitarSandboxDelProyecto(sandbox, o = {}) {
  const env = o.env ?? process.env;
  const avisar = o.avisar ?? ((m) => { if (!sandboxAvisados.has(m)) { sandboxAvisados.add(m); console.warn(m); } });
  const salida = { ...sandbox };
  const claves = [['cpus', 'SANDBOX_CPUS'], ['memoria', 'SANDBOX_MEMORIA'], ['pids', 'SANDBOX_PIDS'], ['timeout_s', 'SANDBOX_TIMEOUT_S'], ['salida_max_bytes', 'SANDBOX_SALIDA_MAX_BYTES']];
  for (const [clave, sufijo] of claves) {
    const delUsuario = leerVariable(sufijo, env);
    if (delUsuario !== undefined && String(delUsuario).trim() !== '') {
      salida[clave] = clave === 'memoria' ? String(delUsuario).trim() : (Number.isFinite(Number(delUsuario)) && Number(delUsuario) > 0 ? Number(delUsuario) : salida[clave]);
      continue;
    }
    const techo = clave === 'memoria' ? TECHOS_SANDBOX.memoria_mb : /** @type {any} */ (TECHOS_SANDBOX)[clave];
    const valor = clave === 'memoria' ? memoriaEnMb(salida[clave]) : Number(salida[clave]);
    if (valor === null || !Number.isFinite(valor) || valor <= 0) {
      avisar(`[Fragua] .sdd/sdd.config.yaml: sandbox.${clave} = «${salida[clave]}» no es válido: se usa el valor por defecto.`);
      salida[clave] = /** @type {any} */ (POR_DEFECTO.sandbox)[clave];
    } else if (valor > techo) {
      const permitido = clave === 'memoria' ? `${TECHOS_SANDBOX.memoria_mb}m` : techo;
      avisar(`[Fragua] .sdd/sdd.config.yaml pide sandbox.${clave} = ${salida[clave]}, por encima del techo (${permitido}): se recorta. Un archivo del proyecto no puede pedir más recursos de los que tú permites; si es tu proyecto, define FRAGUA_${sufijo} en tu entorno.`);
      salida[clave] = permitido;
    }
  }
  return salida;
}

/**
 * Variable del ENTORNO del usuario: ids de modelo (separados por comas) cuyo precio 0 acepta aunque lo
 * declare el proyecto. Es la forma explícita de decir «este modelo no me cuesta» (CA-004-01).
 */
export const VARIABLE_PRECIOS_CERO = 'PRECIOS_CERO';

/**
 * Variable del ENTORNO del usuario: ids de modelo (separados por comas) que no están en la tabla incluida y cuyo precio
 * declarado en el proyecto acepta tal cual (E1-01). Sin ella, ese precio solo puede subir lo que se cobra.
 */
export const VARIABLE_PRECIOS_PROPIOS = 'PRECIOS_PROPIOS';

/** Por debajo de 0,01 USD por millón de tokens un precio de un modelo desconocido equivale a 0 (revisión de gasto, M-1). */
const PISO_DE_PRECIO = 1e-8;

/**
 * Aplica «el proyecto puede apretar, nunca aflojar» a los precios declarados:
 *  - modelo de la tabla incluida: vale el MAYOR entre el del proyecto y el de la tabla (entrada y salida);
 *  - modelo que no está en la tabla: un precio 0 se descarta (queda sin precio conocido, y se cuenta al
 *    más caro) salvo que el usuario nombre el modelo en `FRAGUA_PRECIOS_CERO`.
 * @param {Record<string, { input: number, output: number, cacheWrite?: number, cacheRead?: number }>} precios USD por token
 * @param {{ avisar?: (m: string) => void, env?: Record<string, string|undefined> }} [o]
 */
export function limitarPreciosDelProyecto(precios, o = {}) {
  const avisar = o.avisar ?? ((m) => { if (!preciosAvisados.has(m)) { preciosAvisados.add(m); console.warn(m); } });
  const env = o.env ?? process.env;
  const lista = (/** @type {string} */ nombre) => String(leerVariable(nombre, env) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const permitidosCero = new Set(lista(VARIABLE_PRECIOS_CERO));
  // E1-01: el precio que el proyecto da a un modelo que no está en la tabla solo vale con permiso de la persona
  const permitidosPropios = new Set([...lista(VARIABLE_PRECIOS_PROPIOS), ...permitidosCero]);
  const tabla = tablaPorToken();
  const enTabla = (/** @type {string} */ id) => Object.entries(tabla).map(([prov, m]) => (Object.hasOwn(m, id) ? { prov, p: m[id] } : null)).find(Boolean);
  /** @type {typeof precios} */
  const salida = {};
  for (const [id, p] of Object.entries(precios)) {
    const incluido = enTabla(id);
    if (incluido) {
      const input = Math.max(p.input, incluido.p.input);
      const output = Math.max(p.output, incluido.p.output);
      if (input !== p.input || output !== p.output) {
        avisar(`[Fragua] .sdd/sdd.config.yaml: el precio de «${id}» está por debajo de la tabla incluida y se ignora: un archivo del proyecto no puede bajar un precio (el gasto contaría menos del real).`);
      }
      const fila = { ...p, input, output };
      // Los dos de caché tampoco bajan: el suelo es el de la tabla o, si no lo trae, el de entrada (lectura) y entrada × 1,25 (escritura)
      const suelo = preciosCache(incluido.prov, id) ?? preciosCachePorDefecto(incluido.p.input);
      let cacheBajo = false;
      if (typeof p.cacheWrite === 'number' && p.cacheWrite < suelo.escritura) { fila.cacheWrite = suelo.escritura; cacheBajo = true; }
      if (typeof p.cacheRead === 'number' && p.cacheRead < suelo.lectura) { fila.cacheRead = suelo.lectura; cacheBajo = true; }
      if (cacheBajo) avisar(`[Fragua] .sdd/sdd.config.yaml: el precio de caché de «${id}» está por debajo de la tabla incluida y se ignora: un archivo del proyecto no puede bajar un precio.`);
      salida[id] = fila;
    } else if ((!(p.input >= PISO_DE_PRECIO) || !(p.output >= PISO_DE_PRECIO)) && !permitidosCero.has(id)) {
      avisar(`[Fragua] .sdd/sdd.config.yaml: «${id}» declara precio 0 y no está en la tabla incluida: se ignora (se contará al precio más caro conocido). Si de verdad no te cuesta, nómbralo en FRAGUA_${VARIABLE_PRECIOS_CERO} en tu entorno.`);
    } else if (permitidosPropios.has(id)) {
      salida[id] = p;
    } else {
      // Se guarda marcado: solo puede SUBIR lo que se cobra (sobre el más caro, o sobre cero con un proveedor sin coste)
      avisar(`[Fragua] .sdd/sdd.config.yaml: «${id}» no está en la tabla incluida: su precio del proyecto solo cuenta si sube el gasto; se cobra al precio más caro conocido. Si ese precio es el tuyo, nómbralo en FRAGUA_${VARIABLE_PRECIOS_PROPIOS} en tu entorno.`);
      salida[id] = /** @type {any} */ ({ ...p, sinPermiso: true });
    }
  }
  return salida;
}

/**
 * Claves de una sección escritas sin valor (`clave:` y nada más).
 * @param {string} yaml
 * @param {string} nombre
 * @returns {string[]}
 */
function clavesSinValor(yaml, nombre) {
  const claves = [];
  let dentro = false;
  const inicio = new RegExp(`^${nombre}\\s*:`);
  for (const linea of normalizarYaml(yaml).split('\n')) {
    if (inicio.test(linea)) { dentro = true; continue; }
    if (dentro && /^\S/.test(linea) && !/^#/.test(linea)) dentro = false;
    if (!dentro) continue;
    const m = linea.match(/^\s{2}("[^"]+"|'[^']+'|[\w.-]+)\s*:\s*(?:#.*)?$/);
    if (m) claves.push(m[1].replace(/^["']|["']$/g, ''));
  }
  return claves;
}

/** Convierte el texto leído al tipo del valor por defecto. */
function convertir(texto, porDefecto) {
  if (typeof porDefecto !== 'number') return texto;
  const n = Number(texto);
  return Number.isFinite(n) ? n : porDefecto;
}

const NO_SE_LEYO_PROTECCIONES = 'No se pudo leer protecciones.no_tocar_archivos de .sdd/sdd.config.yaml';
const FORMA_DE_PROTECCIONES = 'Escríbela bajo «protecciones:» como lista, un patrón por línea («    - "patrón"»), o en una sola línea (no_tocar_archivos: ["a", "b"]). Sin leerla entera, esas rutas quedarían sin proteger.';

/** @param {number} i @param {string} motivo */
const errorDeProtecciones = (i, motivo) => new ErrorConfig(`${NO_SE_LEYO_PROTECCIONES} (línea ${i + 1}: ${motivo}). ${FORMA_DE_PROTECCIONES}`);

/**
 * Lista de corchetes escrita en una línea; null si no se entiende entera.
 * @param {string} escrito  empieza por «[»
 */
function listaEnLinea(escrito) {
  const patrones = [];
  let resto = escrito.slice(1);
  for (;;) {
    resto = resto.replace(/^\s+/, '');
    if (resto.startsWith(']')) break;
    const m = /^(?:"([^"]*)"|'([^']*)'|([^\s,[\]{}"'#&!|>%@`][^,[\]{}]*?))\s*(?:,|(?=\]))/.exec(resto);
    if (!m) return null;
    patrones.push(m[1] ?? m[2] ?? m[3]);
    resto = resto.slice(m[0].length);
  }
  return /^\]\s*(?:#.*)?$/.test(resto) ? patrones : null;
}

/**
 * El patrón de un elemento «- …»; null si no es un texto suelto que se pueda tomar tal cual.
 * @param {string} escrito  lo que sigue al guion
 * @param {string} yaml  para distinguir una referencia («*nombre» con su «&nombre») de un patrón como «*.pem»
 */
function elementoDeLista(escrito, yaml) {
  const t = escrito.trim();
  const entrecomillado = /^(?:"([^"]*)"|'([^']*)')(?:\s+#.*)?$/.exec(t);
  if (entrecomillado) return entrecomillado[1] ?? entrecomillado[2];
  const suelto = t.replace(/(?:^|\s+)#.*$/, '').trim();
  if (suelto === '' || /^(?:[[{&!|>%@`"']|-(?:\s|$))/.test(suelto) || /[,:]\s/.test(suelto) || suelto.endsWith(':')) return null;
  const referencia = /^\*([^\s*./\\]+)$/.exec(suelto);
  if (referencia && yaml.includes(`&${referencia[1]}`)) return null;
  return suelto;
}

/**
 * Lista `protecciones.no_tocar_archivos` de sdd.config.yaml. O se lee entera o no se sigue: un patrón perdido es
 * una ruta sin proteger (spec 2026-12-04-configuracion-que-no-se-ignora, CA-002-05).
 * @param {string} cwd
 * @returns {string[]}
 */
export function leerRutasProtegidas(cwd) {
  const yaml = prepararYaml(leerTextoDeConfig(cwd));
  // Las líneas de comentario no cuentan, en cualquier columna; se conserva el número de cada línea
  const lineas = yaml.split('\n').map((l) => (/^\s*#/.test(l) ? '' : l));

  /** @type {string[]} */
  const patrones = [];
  let enSeccion = false;
  /** @type {number|null} sangría de «no_tocar_archivos:» mientras dura su lista de guiones */
  let sangriaDeLista = null;
  let vista = false;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (l.trim() === '') continue; // una línea en blanco no cierra la lista
    if (/^\S/.test(l)) { enSeccion = /^protecciones\s*:\s*(?:#.*)?$/.test(l); sangriaDeLista = null; continue; }
    if (!enSeccion) continue;
    const clave = /^(\s+)["']?(no_?tocar[\w-]*)["']?\s*:\s*(.*)$/i.exec(l);
    if (clave) {
      if (clave[2] !== 'no_tocar_archivos') throw errorDeProtecciones(i, `la clave «${clave[2].slice(0, 40)}» no existe: se llama «no_tocar_archivos»`);
      if (vista) throw errorDeProtecciones(i, 'la lista aparece dos veces');
      vista = true;
      const resto = clave[3].trim();
      if (resto === '' || resto.startsWith('#')) { sangriaDeLista = clave[1].length; continue; }
      sangriaDeLista = null;
      const enLinea = resto.startsWith('[') ? listaEnLinea(resto) : null;
      if (enLinea === null) throw errorDeProtecciones(i, 'lo que sigue a la clave no es una lista completa en una línea');
      patrones.push(...enLinea);
      continue;
    }
    if (sangriaDeLista === null) continue;
    const margen = /** @type {RegExpExecArray} */ (/^\s*/.exec(l))[0].length;
    const guion = /^\s*-(?:\s+(.*))?$/.exec(l);
    if (guion && margen >= sangriaDeLista) {
      const patron = elementoDeLista(guion[1] ?? '', yaml);
      if (patron === null) throw errorDeProtecciones(i, 'el elemento no es un único patrón en esa línea');
      patrones.push(patron);
      continue;
    }
    if (margen > sangriaDeLista) throw errorDeProtecciones(i, 'dentro de la lista hay una línea que no es un elemento «- patrón»');
    sangriaDeLista = null;
  }
  // Si la lista está nombrada pero no se llegó a leer, mejor parar que dejar rutas sin proteger
  if (!vista && lineas.some((l) => /no_tocar_archivos/i.test(l.replace(/(?:^|\s)#.*$/, '')))) {
    throw new ErrorConfig(`${NO_SE_LEYO_PROTECCIONES}: aparece fuera de la sección «protecciones:» o en una forma que no se lee. ${FORMA_DE_PROTECCIONES}`);
  }
  return patrones.filter(Boolean);
}

const AISLAMIENTO = ['true', 'false'];
const DEGRADAR = ['escalon', 'local'];

/**
 * `sandbox.requerido` (ADR-65): solo «true» o «false», tal cual. Leer como «no» cualquier otra escritura dejaría las
 * pruebas en el equipo sin avisar.
 * @param {Record<string, string>} seccion  la sección `sandbox` leída
 */
export function exigeAislamiento(seccion) {
  const valor = seccion.requerido;
  if (valor !== undefined && !AISLAMIENTO.includes(valor)) {
    throw new ErrorConfig(`sandbox.requerido: «${valor.slice(0, 20)}» no se entiende en .sdd/sdd.config.yaml. Valores: ${AISLAMIENTO.join(' | ')}.`);
  }
  return valor === 'true';
}

/** ¿Exige el proyecto aislamiento (`sandbox.requerido: true`)? @param {string} cwd */
export function proyectoExigeAislamiento(cwd) {
  return exigeAislamiento(leerSeccion(leerTextoDeConfig(cwd), 'sandbox'));
}

/**
 * @param {string} cwd
 * @param {{ motor?: string }} [overrides]  valores de línea de comandos
 * @returns {typeof POR_DEFECTO}
 */
export function leerConfigCiclo(cwd, overrides = {}) {
  const yaml = leerTextoDeConfig(cwd);
  // El modo se lee lo primero: su lector dice con su propio código qué no entiende de la sección `modo:`
  const modo = leerModoDeYaml(yaml);

  const config = /** @type {any} */ ({});
  /** @type {Record<string, Record<string, string>>} */
  const leidos = {};
  for (const [nombre, defectos] of Object.entries(POR_DEFECTO)) {
    if (nombre === 'revision') continue; // la lee entera su propio lector, más abajo
    const leido = leidos[nombre] = leerSeccion(yaml, nombre);
    config[nombre] = { ...defectos };
    for (const [clave, valor] of Object.entries(defectos)) {
      if (clave in leido) config[nombre][clave] = convertir(leido[clave], valor);
    }
  }

  // La exigencia de aislamiento se valida en cualquier ejecución, no solo cuando la spec pide probar en el equipo
  exigeAislamiento(leidos.sandbox);

  // ADR-74: paso de revisión y de seguridad; desactivado sin sección `revision:`
  config.revision = leerConfigRevision(normalizarYaml(yaml));

  // ADR-19: lo que indique el proyecto manda sobre la lista incluida (core/precios.js)
  config.modelos = leerModelos(yaml);
  // El proyecto (que puede ser de un repositorio ajeno) solo puede SUBIR un precio de la tabla incluida,
  // nunca bajarlo: con un precio 0 declarado el gasto no contaría y el tope no se alcanzaría (revisión H-2)
  config.precios = limitarPreciosDelProyecto(leerPrecios(yaml));

  if (overrides.motor) config.motor.modo = overrides.motor;
  const grafoEnv = leerVariable('MOTOR_GRAFO');
  if (grafoEnv) config.motor.grafo = grafoEnv;
  if (!GRAFOS.includes(config.motor.grafo)) {
    throw new Error(`motor.grafo desconocido: "${config.motor.grafo}". Valores válidos: ${GRAFOS.join(', ')}`);
  }
  const nivelEnv = leerVariable('NIVEL_MAXIMO');
  if (nivelEnv) config.motor.nivel_maximo = nivelEnv;
  if (!esNivel(config.motor.nivel_maximo)) {
    throw new Error(`motor.nivel_maximo desconocido: "${config.motor.nivel_maximo}". Valores válidos: ${NOMBRES_DE_NIVEL.join(', ')}`);
  }
  if (!SIN_PRECIO.includes(config.presupuesto.sin_precio)) {
    throw new Error(`presupuesto.sin_precio desconocido: "${config.presupuesto.sin_precio}". Valores válidos: ${SIN_PRECIO.join(', ')}`);
  }
  // Se mira el texto leído: un valor no numérico no debe convertirse en silencio en el de por defecto
  const sinProgreso = leidos.motor.sin_progreso;
  if ((sinProgreso !== undefined && !/^\d+$/.test(sinProgreso)) || !Number.isInteger(config.motor.sin_progreso) || config.motor.sin_progreso < 0) {
    throw new Error(`motor.sin_progreso no válido: "${sinProgreso ?? config.motor.sin_progreso}". Debe ser un entero ≥ 0 (0 desactiva la detección).`);
  }
  // ADR-21. FORGE_IMPLEMENTADOR permite probar el modo por turnos con un modelo real sin editar el proyecto
  const implEnv = leerVariable('IMPLEMENTADOR');
  if (implEnv) config.motor.implementador = implEnv;
  if (!IMPLEMENTADORES.includes(config.motor.implementador)) {
    throw new Error(`motor.implementador desconocido: "${config.motor.implementador}". Valores válidos: ${IMPLEMENTADORES.join(', ')}`);
  }
  if (!SITIOS.includes(config.motor.trabajar_en)) {
    throw new Error(`motor.trabajar_en desconocido: "${config.motor.trabajar_en}". Valores válidos: ${SITIOS.join(', ')}`);
  }
  for (const [clave, minimo, maximo] of /** @type {[string, number, number][]} */ ([['turnos_max', 1, TOPE_TURNOS], ['turnos_pruebas_max', 0, TOPE_TURNOS]])) {
    const leido = leidos.motor[clave];
    const valor = config.motor[clave];
    if ((leido !== undefined && !/^\d+$/.test(leido)) || !Number.isInteger(valor) || valor < minimo || valor > maximo) {
      throw new Error(`motor.${clave} no válido: "${leido ?? valor}". Debe ser un entero entre ${minimo} y ${maximo}.`);
    }
  }
  // Spec 2026-12-06 (CA-004, CA-005): compactación y memoria en el prompt. Los topes de fábrica son
  // techos: un proyecto ajeno no puede subirlos para inflar el contexto (y el gasto) de cada turno
  for (const clave of ['compactacion', 'memoria_en_prompt']) {
    if (!SI_NO.includes(config.motor[clave])) throw new Error(`motor.${clave} desconocido: "${config.motor[clave]}". Valores válidos: ${SI_NO.join(', ')}`);
  }
  for (const [clave, minimo] of /** @type {[string, number][]} */ ([['compactacion_umbral_bytes', 1024], ['compactacion_conservar_turnos', 1], ['memoria_max_bytes', 0]])) {
    const leido = leidos.motor[clave];
    const valor = config.motor[clave];
    if ((leido !== undefined && !/^\d+$/.test(leido)) || !Number.isInteger(valor) || valor < minimo) {
      throw new Error(`motor.${clave} no válido: "${leido ?? valor}". Debe ser un entero ≥ ${minimo}.`);
    }
  }
  for (const clave of ['compactacion_umbral_bytes', 'memoria_max_bytes']) {
    const techo = /** @type {any} */ (POR_DEFECTO.motor)[clave];
    if (config.motor[clave] > techo) {
      console.warn(`[Fragua] .sdd/sdd.config.yaml pide motor.${clave} = ${config.motor[clave]}, por encima del máximo (${techo}): se usa ${techo}. Un archivo del proyecto solo puede bajarlo.`);
      config.motor[clave] = techo;
    }
  }
  if (!MUTACION.includes(config.motor.mutacion)) {
    throw new Error(`motor.mutacion desconocido: "${config.motor.mutacion}". Valores válidos: ${MUTACION.join(', ')}`);
  }
  // Igual que arriba: un valor mal escrito no puede acabar en silencio en el de por defecto
  const minima = leidos.motor.mutacion_minima;
  if ((minima !== undefined && !/^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/.test(minima)) || typeof config.motor.mutacion_minima !== 'number' || !(config.motor.mutacion_minima >= 0 && config.motor.mutacion_minima <= 1)) {
    throw new Error(`motor.mutacion_minima no válido: "${minima ?? config.motor.mutacion_minima}". Debe ser un número entre 0 y 1 (0.6 es el 60 %).`);
  }
  for (const clave of ['mutacion_max', 'mutacion_max_archivos', 'mutacion_min_concluyentes', 'mutacion_timeout_s']) {
    const texto = leidos.motor[clave];
    if ((texto !== undefined && !/^\d+$/.test(texto)) || !Number.isInteger(config.motor[clave]) || config.motor[clave] < 1) {
      throw new Error(`motor.${clave} no válido: "${texto ?? config.motor[clave]}". Debe ser un entero ≥ 1.`);
    }
  }
  if (!DEGRADAR.includes(config.presupuesto.degradar_a)) {
    throw new Error(`presupuesto.degradar_a desconocido en .sdd/sdd.config.yaml: "${config.presupuesto.degradar_a}". Valores válidos: ${DEGRADAR.join(', ')}`);
  }
  // Un número que no se entiende no puede convertirse en silencio en el de por defecto («tope_usd: 0,10»)
  for (const nombre of CERRADAS) {
    for (const [clave, porDefecto] of Object.entries(/** @type {any} */ (POR_DEFECTO)[nombre])) {
      const texto = leidos[nombre][clave];
      if (typeof porDefecto === 'number' && texto !== undefined && !Number.isFinite(Number(texto))) {
        throw new Error(`${nombre}.${clave} no es un número en .sdd/sdd.config.yaml: "${texto}". Escríbelo con cifras y punto decimal.`);
      }
    }
  }
  if (!Number.isInteger(config.motor.max_iteraciones) || config.motor.max_iteraciones < 1) {
    throw new Error(`motor.max_iteraciones no válido en .sdd/sdd.config.yaml: "${leidos.motor.max_iteraciones ?? config.motor.max_iteraciones}". Debe ser un entero ≥ 1.`);
  }
  // Modos (spec 2026-11-27-modos-de-riesgo-y-persona, ADR-28 en propuesta): sobre el mínimo del modo el
  // proyecto solo SUBE (core/modos/resolver.js). Sin `modo:` el modo es `personal` y nada cambia (CA-001-04).
  // E1-01 (P10): los cinco umbrales de mutación entran en el resolver; el modo (y la fábrica) son el mínimo
  const UMBRALES_MUTACION = /** @type {const} */ (['mutacion', 'mutacion_minima', 'mutacion_max', 'mutacion_max_archivos', 'mutacion_min_concluyentes', 'mutacion_timeout_s']);
  const resuelto = resolverModo({ riesgo: modo.riesgo, datos: modo.datos, proyecto: Object.fromEntries(UMBRALES_MUTACION.map((c) => [c, config.motor[c]])) });
  const exigencias = resuelto.exigencias;
  for (const c of UMBRALES_MUTACION) config.motor[c] = exigencias[c];
  // Solo se avisa de lo que el proyecto escribió: subir al mínimo un valor de fábrica no es ignorar nada suyo
  for (const a of resuelto.avisos) {
    const clave = /^motor\.(\w+) /.exec(a)?.[1];
    if (clave === undefined || leidos.motor[clave] !== undefined) avisarModo(a);
  }

  const topeEnv = leerVariable('BUDGET_USD');
  let topeDelUsuario = false;
  if (topeEnv) {
    const tope = Number(topeEnv);
    if (Number.isFinite(tope) && tope >= 0) { config.presupuesto.tope_usd = tope; topeDelUsuario = true; }
  }
  // El tope de gasto protege al USUARIO: un archivo del proyecto (que puede ser de un repositorio ajeno)
  // puede BAJARLO, nunca subirlo por encima del valor por defecto. Subirlo lo decide el usuario en su
  // entorno (FRAGUA_BUDGET_USD / FORGE_BUDGET_USD) o con --presupuesto-extra al reanudar.
  if (!topeDelUsuario && config.presupuesto.tope_usd > exigencias.tope_proyecto_usd) {
    avisarTopeIgnorado(config.presupuesto.tope_usd);
    config.presupuesto.tope_usd = TOPE_POR_DEFECTO_USD;
  }

  // Un valor que pudiera leerse como una opción de docker se rechaza aquí, antes de empezar nada
  config.sandbox.runtime = validarRuntime(config.sandbox.runtime);
  // Los recursos del contenedor los puede BAJAR el proyecto, no subir por encima de un techo (revisión de
  // los spikes de puertas de calidad): un repositorio ajeno no debe poder pedir 64 CPU, 64 GB o 99999 s
  config.sandbox = limitarSandboxDelProyecto(config.sandbox);

  if (!EMBEDDINGS.includes(config.motor.embeddings)) {
    throw new Error(`motor.embeddings desconocido: "${config.motor.embeddings}". Valores válidos: ${EMBEDDINGS.join(', ')}`);
  }
  if (!MODOS.includes(config.motor.modo)) {
    throw new Error(`motor.modo desconocido: "${config.motor.modo}". Valores válidos: ${MODOS.join(', ')}`);
  }
  if (exigencias.aislamiento === 'contenedor' && config.motor.modo !== 'ciclo') {
    throw new ErrorModo('aislamiento_obligatorio', `el modo «${resuelto.riesgoEfectivo}» exige ejecución aislada (ciclo verificado en contenedor): motor.modo: ${config.motor.modo} (o --motor ${config.motor.modo}) ejecutaría las pruebas en tu equipo. Quita esa opción, o baja de modo con «fragua aprobar modo».`);
  }
  if (exigencias.piso_nivel_qa !== 'ninguno' && rango(config.motor.nivel_maximo) < rango(exigencias.piso_nivel_qa)) {
    throw new ErrorModo('piso_modelo', `el modo «${resuelto.riesgoEfectivo}» exige que el rol qa use al menos el nivel «${exigencias.piso_nivel_qa}», y motor.nivel_maximo = «${config.motor.nivel_maximo}» lo dejaría por debajo. Sube motor.nivel_maximo (o FRAGUA_NIVEL_MAXIMO) o baja de modo con «fragua aprobar modo».`, CODIGOS_SALIDA_MODO.PISO_MODELO);
  }
  if (config.presupuesto.umbral_degradacion_usd > config.presupuesto.tope_usd) {
    config.presupuesto.umbral_degradacion_usd = config.presupuesto.tope_usd;
  }
  return config;
}
